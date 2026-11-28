"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AuditLogEntry,
  CashDrawerSession,
  CashMovement,
  CurrencyCode,
  DaypartSchedule,
  DiningTable,
  GroupCartItem,
  GuestReview,
  IngredientItem,
  ItemAllocation,
  KitchenStation,
  MenuItem,
  NotificationType,
  Order,
  OrderItem,
  PaymentMethod,
  PaymentRequest,
  PlateBeamState,
  PosTerminal,
  RecipeBomEntry,
  RestaurantSettings,
  SplitMode,
  StaffingMode,
  StaffNotification,
  StaffRole,
  StaffUser,
  TableSession,
  TableStatus,
  WaiterCall,
  ZReport,
} from "./types";
import {
  calculateBillBreakdown,
  INITIAL_DAYPARTS,
  INITIAL_STATE,
} from "./seed-data";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  dismissConflictPacket,
  enqueueSnfPackets,
  flushSnfQueue,
  getInFlightEntityIds,
  makeIdempotencyKey,
  readSnfQueue,
} from "./sync/offline-queue";
import {
  mapAuditRow,
  mapCashDrawerRow,
  mapCashMovementRow,
  mapDaypartRow,
  mapGroupCartRow,
  mapGuestReviewRow,
  mapIngredientRow,
  mapMenuItemRow,
  mapNotificationRow,
  mapOrderItemRow,
  mapOrderRow,
  mapPaymentRow,
  mapPosTerminalRow,
  mapRecipeBomRow,
  mapSessionRow,
  mapSettingsRow,
  mapStaffUserRow,
  mapTableRow,
  mapWaiterCallRow,
  mapZReportRow,
} from "./sync/realtime-mapper";
import type { SyncPacket, SyncStatus } from "./sync/types";

const STORAGE_KEY = "platebeam_v2_state_v2";
const CHANNEL_NAME = "platebeam_v2_sync_v2";

function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-" + Math.random().toString(16).slice(2, 14).padEnd(12, "0");
}

function makeSessionToken(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function businessDateFor(cutoffHour: number): string {
  const now = new Date();
  if (now.getHours() < cutoffHour) {
    now.setDate(now.getDate() - 1);
  }
  return now.toISOString().slice(0, 10);
}

function readLocalState(): PlateBeamState {
  if (typeof window === "undefined") return INITIAL_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<PlateBeamState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      settings: { ...INITIAL_STATE.settings, ...(parsed.settings ?? {}) },
      tables: parsed.tables?.length ? parsed.tables : INITIAL_STATE.tables,
      sessions: parsed.sessions ?? [],
      groupCart: parsed.groupCart ?? [],
      daypartSchedules: parsed.daypartSchedules?.length ? parsed.daypartSchedules : INITIAL_DAYPARTS,
      menuItems: parsed.menuItems?.length ? parsed.menuItems : INITIAL_STATE.menuItems,
      ingredients: parsed.ingredients?.length ? parsed.ingredients : INITIAL_STATE.ingredients,
      recipeBom: parsed.recipeBom?.length ? parsed.recipeBom : INITIAL_STATE.recipeBom,
      orders: parsed.orders ?? [],
      waiterCalls: parsed.waiterCalls ?? [],
      payments: parsed.payments ?? [],
      posTerminals: parsed.posTerminals?.length ? parsed.posTerminals : INITIAL_STATE.posTerminals,
      notifications: parsed.notifications ?? [],
      staffUsers: parsed.staffUsers?.length ? parsed.staffUsers : INITIAL_STATE.staffUsers,
      cashDrawers: parsed.cashDrawers ?? [],
      cashMovements: parsed.cashMovements ?? [],
      zReports: parsed.zReports ?? [],
      auditLogs: parsed.auditLogs ?? [],
      guestReviews: parsed.guestReviews ?? [],
    };
  } catch {
    return INITIAL_STATE;
  }
}

function writeLocalState(state: PlateBeamState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function appendAudit(
  logs: AuditLogEntry[],
  entry: Omit<AuditLogEntry, "id" | "occurredAt">
): { logs: AuditLogEntry[]; created: AuditLogEntry } {
  const created: AuditLogEntry = {
    id: uid(),
    occurredAt: new Date().toISOString(),
    ...entry,
  };
  return { logs: [created, ...logs].slice(0, 250), created };
}

function appendNotification(
  notifications: StaffNotification[],
  type: NotificationType,
  tableNumber: number,
  message: string
): { notifications: StaffNotification[]; created: StaffNotification } {
  const created: StaffNotification = {
    id: uid(),
    type,
    tableNumber,
    message,
    read: false,
    createdAt: new Date().toISOString(),
  };
  return { notifications: [created, ...notifications].slice(0, 100), created };
}

function tableToPayload(table: DiningTable) {
  return {
    table_number: table.tableNumber,
    label: table.label,
    capacity: table.capacity,
    section: table.section,
    status: table.status,
    guest_count: table.guestCount,
    assigned_waiter: table.assignedWaiter,
    seated_at: table.seatedAt,
    active_session_id: table.activeSessionId ?? null,
    merged_into_table: table.mergedIntoTable ?? null,
    upcoming_reservation_at: table.upcomingReservationAt ?? null,
    departed_dirty_at: table.departedDirtyAt ?? null,
    ready_at: table.readyAt ?? null,
  };
}

function auditToPayload(entry: AuditLogEntry) {
  return {
    id: entry.id,
    actor_name: entry.actorName,
    actor_role: entry.actorRole,
    authorizer_name: entry.authorizerName ?? null,
    action_type: entry.actionType,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    delta_amount_bdt: entry.deltaAmountBdt,
    reason_code: entry.reasonCode ?? null,
    note: entry.note ?? null,
    idempotency_key: makeIdempotencyKey("audit_logs", entry.id),
    occurred_at: entry.occurredAt,
  };
}

export function getActiveDaypart(
  schedules: DaypartSchedule[],
  now = new Date()
): DaypartSchedule | null {
  const day = now.getDay();
  const minutesNow = now.getHours() * 60 + now.getMinutes();

  for (const dp of schedules) {
    if (!dp.active || !dp.daysOfWeek.includes(day)) continue;
    const [sh, sm] = dp.startTime.split(":").map(Number);
    const [eh, em] = dp.endTime.split(":").map(Number);
    const startMins = sh * 60 + sm;
    const endMins = eh * 60 + em;
    if (startMins <= endMins) {
      if (minutesNow >= startMins && minutesNow < endMins) return dp;
    } else {
      // overnight window e.g. 23:00 -> 02:00
      if (minutesNow >= startMins || minutesNow < endMins) return dp;
    }
  }
  return null;
}

export function isItemInActiveDaypart(
  item: MenuItem,
  activeDaypart: DaypartSchedule | null
): boolean {
  if (!item.dayparts || item.dayparts.length === 0) return true;
  if (!activeDaypart) return true;
  return item.dayparts.includes(activeDaypart.id);
}

export function computeSessionTotalBdt(
  orders: Order[],
  tableNumber: number,
  sessionId: string | null | undefined,
  settings: RestaurantSettings
) {
  const tableOrders = orders.filter(
    (o) =>
      o.tableNumber === tableNumber &&
      (!sessionId || !o.sessionId || o.sessionId === sessionId)
  );
  const subtotalBdt = tableOrders.reduce(
    (sum, o) =>
      sum +
      o.items
        .filter((i) => i.itemStatus !== "voided" && i.itemStatus !== "cancelled")
        .reduce(
          (s, i) => s + (i.unitPriceBdt + i.modifierUpchargeBdt) * i.quantity,
          0
        ),
    0
  );
  return {
    ...calculateBillBreakdown(subtotalBdt, settings),
    tableOrders,
  };
}

export function usePlateBeamStore() {
  const [state, setState] = useState<PlateBeamState>(INITIAL_STATE);
  const stateRef = useRef<PlateBeamState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("synced");
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [conflictPackets, setConflictPackets] = useState<SyncPacket[]>([]);

  const refreshQueueMetrics = useCallback((queue?: SyncPacket[]) => {
    const q = queue ?? readSnfQueue();
    setPendingSyncCount(q.filter((p) => p.status === "pending").length);
    const conflicts = q.filter((p) => p.status === "conflict");
    setConflictPackets(conflicts);
    if (conflicts.length > 0) {
      setSyncStatus("conflict");
    } else if (typeof navigator !== "undefined" && navigator.onLine === false && q.length > 0) {
      setSyncStatus("offline_queued");
    } else if (q.length > 0) {
      setSyncStatus("offline_queued");
    } else {
      setSyncStatus("synced");
    }
  }, []);

  const commit = useCallback(
    (updater: (prev: PlateBeamState) => PlateBeamState) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);
      writeLocalState(next);
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.postMessage({ type: "STATE_SYNC", payload: next });
        ch.close();
      }
    },
    []
  );

  const runFlush = useCallback(async () => {
    const sb = getSupabaseClient();
    if (!sb) {
      refreshQueueMetrics();
      return;
    }
    const q = readSnfQueue();
    if (q.some((p) => p.status === "pending")) {
      setSyncStatus("syncing");
    }
    const res = await flushSnfQueue(sb, (pkt, reason) => {
      commit((prev) => {
        const { notifications } = appendNotification(
          prev.notifications,
          "conflict_needs_review",
          0,
          `Sync conflict on ${pkt.entityType}: ${reason}`
        );
        return { ...prev, notifications };
      });
    });
    refreshQueueMetrics(res.remaining);
  }, [commit, refreshQueueMetrics]);

  const enqueueAndFlush = useCallback(
    (packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">>) => {
      if (packets.length === 0) return;
      const q = enqueueSnfPackets(packets);
      refreshQueueMetrics(q);
      void runFlush();
    },
    [refreshQueueMetrics, runFlush]
  );

  const hydrateFromSupabase = useCallback(async () => {
    const sb = getSupabaseClient();
    if (!sb) return;
    const inFlight = getInFlightEntityIds();

    const [
      settingsRes,
      tablesRes,
      sessionsRes,
      groupCartRes,
      daypartsRes,
      menuRes,
      ingRes,
      bomRes,
      ordersRes,
      orderItemsRes,
      callsRes,
      paymentsRes,
      notifsRes,
      staffRes,
      drawersRes,
      movementsRes,
      zRes,
      auditRes,
      posRes,
      reviewsRes,
    ] = await Promise.all([
      sb.from("restaurant_settings").select("*").eq("id", 1).maybeSingle(),
      sb.from("dining_tables").select("*").order("table_number"),
      sb.from("table_sessions").select("*").order("seated_at", { ascending: false }).limit(50),
      sb.from("group_cart_items").select("*").order("updated_at"),
      sb.from("daypart_schedules").select("*").order("start_time"),
      sb.from("menu_items").select("*").order("id"),
      sb.from("ingredients").select("*").order("name"),
      sb.from("recipe_bom").select("*"),
      sb.from("orders").select("*").order("created_at", { ascending: false }).limit(150),
      sb.from("order_items").select("*").order("created_at"),
      sb.from("waiter_calls").select("*").order("created_at", { ascending: false }).limit(100),
      sb.from("payments").select("*").order("created_at", { ascending: false }).limit(150),
      sb.from("staff_notifications").select("*").order("created_at", { ascending: false }).limit(100),
      sb.from("staff_users").select("id, name, role, station, active").order("name"),
      sb.from("cash_drawer_sessions").select("*").order("opened_at", { ascending: false }).limit(30),
      sb.from("cash_movements").select("*").order("created_at", { ascending: false }).limit(100),
      sb.from("z_reports").select("*").order("sequential_z_number", { ascending: false }).limit(30),
      sb.from("audit_logs").select("*").order("occurred_at", { ascending: false }).limit(200),
      sb.from("pos_terminals").select("*").order("id"),
      sb.from("guest_reviews").select("*").order("created_at", { ascending: false }).limit(50),
    ]);

    commit((prev) => {
      const itemsByOrder = new Map<string, OrderItem[]>();
      if (orderItemsRes.data) {
        for (const row of orderItemsRes.data) {
          const mapped = mapOrderItemRow(row as Record<string, unknown>);
          const list = itemsByOrder.get(mapped.orderId) ?? [];
          list.push(mapped);
          itemsByOrder.set(mapped.orderId, list);
        }
      }

      const hydratedOrders: Order[] = ordersRes.data
        ? ordersRes.data.map((row) => {
            const id = String((row as Record<string, unknown>).id);
            const existing = prev.orders.find((o) => o.id === id);
            if (inFlight.has(id) && existing) return existing;
            return mapOrderRow(row as Record<string, unknown>, itemsByOrder.get(id) ?? existing?.items ?? []);
          })
        : prev.orders;

      // Keep any in-flight optimistic orders not yet in Postgres
      for (const localOrd of prev.orders) {
        if (inFlight.has(localOrd.id) && !hydratedOrders.some((o) => o.id === localOrd.id)) {
          hydratedOrders.unshift(localOrd);
        }
      }

      const prevMenuMap = new Map(prev.menuItems.map((m) => [m.id, m]));
      const hydratedMenu = menuRes.data?.length
        ? menuRes.data.map((row) => {
            const r = row as Record<string, unknown>;
            return mapMenuItemRow(r, prevMenuMap.get(String(r.id)));
          })
        : prev.menuItems;

      const hydratedTables = tablesRes.data?.length
        ? tablesRes.data.map((row) => {
            const r = row as Record<string, unknown>;
            const num = Number(r.table_number);
            const existing = prev.tables.find((t) => t.tableNumber === num);
            if (inFlight.has(String(num)) && existing) return existing;
            return mapTableRow(r, existing);
          })
        : prev.tables;

      return {
        ...prev,
        settings: settingsRes.data ? mapSettingsRow(settingsRes.data as Record<string, unknown>) : prev.settings,
        tables: hydratedTables,
        sessions: sessionsRes.data
          ? sessionsRes.data.map((r) => mapSessionRow(r as Record<string, unknown>))
          : prev.sessions,
        groupCart: groupCartRes.data
          ? groupCartRes.data.map((r) => mapGroupCartRow(r as Record<string, unknown>))
          : prev.groupCart,
        daypartSchedules: daypartsRes.data?.length
          ? daypartsRes.data.map((r) => mapDaypartRow(r as Record<string, unknown>))
          : prev.daypartSchedules,
        menuItems: hydratedMenu,
        ingredients: ingRes.data?.length
          ? ingRes.data.map((r) => mapIngredientRow(r as Record<string, unknown>))
          : prev.ingredients,
        recipeBom: bomRes.data?.length
          ? bomRes.data.map((r) => mapRecipeBomRow(r as Record<string, unknown>))
          : prev.recipeBom,
        orders: hydratedOrders,
        waiterCalls: callsRes.data
          ? callsRes.data.map((r) => mapWaiterCallRow(r as Record<string, unknown>))
          : prev.waiterCalls,
        payments: paymentsRes.data
          ? paymentsRes.data.map((r) => mapPaymentRow(r as Record<string, unknown>))
          : prev.payments,
        posTerminals: posRes.data?.length
          ? posRes.data.map((r) => mapPosTerminalRow(r as Record<string, unknown>))
          : prev.posTerminals,
        notifications: notifsRes.data
          ? notifsRes.data.map((r) => mapNotificationRow(r as Record<string, unknown>))
          : prev.notifications,
        staffUsers: staffRes.data?.length
          ? staffRes.data.map((r) => mapStaffUserRow(r as Record<string, unknown>))
          : prev.staffUsers,
        cashDrawers: drawersRes.data
          ? drawersRes.data.map((r) => mapCashDrawerRow(r as Record<string, unknown>))
          : prev.cashDrawers,
        cashMovements: movementsRes.data
          ? movementsRes.data.map((r) => mapCashMovementRow(r as Record<string, unknown>))
          : prev.cashMovements,
        zReports: zRes.data
          ? zRes.data.map((r) => mapZReportRow(r as Record<string, unknown>))
          : prev.zReports,
        auditLogs: auditRes.data
          ? auditRes.data.map((r) => mapAuditRow(r as Record<string, unknown>))
          : prev.auditLogs,
        guestReviews: reviewsRes.data
          ? reviewsRes.data.map((r) => mapGuestReviewRow(r as Record<string, unknown>))
          : prev.guestReviews,
      };
    });
  }, [commit]);

  useEffect(() => {
    const initial = readLocalState();
    stateRef.current = initial;
    setState(initial);
    setHydrated(true);
    refreshQueueMetrics();

    if (typeof window === "undefined") return;

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as PlateBeamState;
          stateRef.current = parsed;
          setState(parsed);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", onStorage);

    const onOnline = () => {
      void runFlush().then(() => hydrateFromSupabase());
    };
    const onOffline = () => refreshQueueMetrics();
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const ch = "BroadcastChannel" in window ? new BroadcastChannel(CHANNEL_NAME) : null;
    if (ch) {
      ch.onmessage = (ev) => {
        if (ev.data?.type === "STATE_SYNC" && ev.data?.payload) {
          setState(ev.data.payload as PlateBeamState);
        }
      };
    }

    const sb = getSupabaseClient();
    const channel = sb
      ? sb
          .channel("platebeam-postgres-live")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "dining_tables" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.table_number) return;
              const num = Number(row.table_number);
              if (getInFlightEntityIds().has(String(num))) return;
              commit((prev) => ({
                ...prev,
                tables: prev.tables.map((t) =>
                  t.tableNumber === num ? mapTableRow(row, t) : t
                ),
              }));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "table_sessions" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const mapped = mapSessionRow(row);
              if (getInFlightEntityIds().has(mapped.id)) return;
              commit((prev) => ({
                ...prev,
                sessions: [mapped, ...prev.sessions.filter((s) => s.id !== mapped.id)].slice(0, 50),
              }));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "group_cart_items" },
            (payload) => {
              if (payload.eventType === "DELETE") {
                const oldRow = payload.old as Record<string, unknown>;
                if (!oldRow?.id) return;
                commit((prev) => ({
                  ...prev,
                  groupCart: prev.groupCart.filter((c) => c.id !== String(oldRow.id)),
                }));
                return;
              }
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const mapped = mapGroupCartRow(row);
              if (getInFlightEntityIds().has(mapped.id)) return;
              commit((prev) => ({
                ...prev,
                groupCart: [...prev.groupCart.filter((c) => c.id !== mapped.id), mapped],
              }));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "orders" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const id = String(row.id);
              if (getInFlightEntityIds().has(id)) return;
              commit((prev) => {
                const existing = prev.orders.find((o) => o.id === id);
                const mapped = mapOrderRow(row, existing?.items ?? []);
                return {
                  ...prev,
                  orders: existing
                    ? prev.orders.map((o) => (o.id === id ? mapped : o))
                    : [mapped, ...prev.orders],
                };
              });
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "order_items" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const mapped = mapOrderItemRow(row);
              if (getInFlightEntityIds().has(mapped.id) || getInFlightEntityIds().has(mapped.orderId)) {
                return;
              }
              commit((prev) => {
                const existsOrder = prev.orders.some((o) => o.id === mapped.orderId);
                if (!existsOrder) return prev;
                return {
                  ...prev,
                  orders: prev.orders.map((o) => {
                    if (o.id !== mapped.orderId) return o;
                    const hasItem = o.items.some((i) => i.id === mapped.id);
                    const items = hasItem
                      ? o.items.map((i) => (i.id === mapped.id ? mapped : i))
                      : [...o.items, mapped];
                    return { ...o, items };
                  }),
                };
              });
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "waiter_calls" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const mapped = mapWaiterCallRow(row);
              if (getInFlightEntityIds().has(mapped.id)) return;
              commit((prev) => ({
                ...prev,
                waiterCalls: [mapped, ...prev.waiterCalls.filter((c) => c.id !== mapped.id)],
              }));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "payments" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const mapped = mapPaymentRow(row);
              if (getInFlightEntityIds().has(mapped.id)) return;
              commit((prev) => ({
                ...prev,
                payments: [mapped, ...prev.payments.filter((p) => p.id !== mapped.id)],
              }));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "staff_notifications" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const mapped = mapNotificationRow(row);
              commit((prev) => ({
                ...prev,
                notifications: [mapped, ...prev.notifications.filter((n) => n.id !== mapped.id)].slice(0, 100),
              }));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "menu_items" },
            (payload) => {
              if (payload.eventType === "DELETE") {
                const oldRow = payload.old as Record<string, unknown>;
                if (!oldRow?.id) return;
                commit((prev) => ({
                  ...prev,
                  menuItems: prev.menuItems.filter((m) => m.id !== String(oldRow.id)),
                }));
                return;
              }
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const id = String(row.id);
              commit((prev) => {
                const existing = prev.menuItems.find((m) => m.id === id);
                const mapped = mapMenuItemRow(row, existing);
                return {
                  ...prev,
                  menuItems: existing
                    ? prev.menuItems.map((m) => (m.id === id ? mapped : m))
                    : [...prev.menuItems, mapped],
                };
              });
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "ingredients" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const mapped = mapIngredientRow(row);
              commit((prev) => ({
                ...prev,
                ingredients: prev.ingredients.some((i) => i.id === mapped.id)
                  ? prev.ingredients.map((i) => (i.id === mapped.id ? mapped : i))
                  : [...prev.ingredients, mapped],
              }));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "daypart_schedules" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row?.id) return;
              const mapped = mapDaypartRow(row);
              commit((prev) => ({
                ...prev,
                daypartSchedules: prev.daypartSchedules.some((d) => d.id === mapped.id)
                  ? prev.daypartSchedules.map((d) => (d.id === mapped.id ? mapped : d))
                  : [...prev.daypartSchedules, mapped],
              }));
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "restaurant_settings" },
            (payload) => {
              const row = payload.new as Record<string, unknown>;
              if (!row) return;
              commit((prev) => ({ ...prev, settings: mapSettingsRow(row) }));
            }
          )
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              void runFlush().then(() => hydrateFromSupabase());
            }
          })
      : null;

    const retryTimer = window.setInterval(() => {
      if (readSnfQueue().some((p) => p.status === "pending")) {
        void runFlush();
      }
    }, 10_000);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearInterval(retryTimer);
      ch?.close();
      if (channel && sb) {
        void sb.removeChannel(channel);
      }
    };
  }, [commit, hydrateFromSupabase, refreshQueueMetrics, runFlush]);

  // ---------- ACTIONS ----------

  const checkInTable = useCallback(
    (tableNumber: number, guestCount: number, sourceType: TableSession["sourceType"] = "walk_in"): string => {
      const now = new Date().toISOString();
      const sessionId = uid();
      const sessionToken = makeSessionToken();
      let updatedTable: DiningTable | null = null;
      let createdNotif: StaffNotification | null = null;
      let createdAudit: AuditLogEntry | null = null;

      commit((prev) => {
        const currentTable = prev.tables.find((t) => t.tableNumber === tableNumber);
        const session: TableSession = {
          id: sessionId,
          tableNumber,
          sessionToken,
          guestCount,
          sourceType,
          assignedWaiter: currentTable?.assignedWaiter ?? "Karim",
          vipFlags: [],
          allergenFlags: [],
          status: "active",
          seatedAt: now,
          closedAt: null,
        };
        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          updatedTable = {
            ...t,
            status: "seated",
            guestCount,
            seatedAt: now,
            activeSessionId: sessionId,
            readyAt: null,
            departedDirtyAt: null,
          };
          return updatedTable;
        });
        const notifRes = appendNotification(
          prev.notifications,
          "arrival",
          tableNumber,
          `Table ${tableNumber} seated (${guestCount} guests, ${sourceType}).`
        );
        createdNotif = notifRes.created;
        const auditRes = appendAudit(prev.auditLogs, {
          actorName: "Guest QR",
          actorRole: "guest",
          actionType: "TABLE_CHECKIN",
          entityType: "table_session",
          entityId: sessionId,
          deltaAmountBdt: 0,
          note: `Table ${tableNumber} checked in (${guestCount} guests)`,
        });
        createdAudit = auditRes.created;
        return {
          ...prev,
          tables,
          sessions: [session, ...prev.sessions],
          notifications: notifRes.notifications,
          auditLogs: auditRes.logs,
        };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      const sessPktId = uid();
      packets.push({
        id: sessPktId,
        entityType: "table_sessions",
        entityId: sessionId,
        operation: "upsert",
        conflictTarget: "id",
        payload: {
          id: sessionId,
          table_number: tableNumber,
          session_token: sessionToken,
          guest_count: guestCount,
          source_type: sourceType,
          assigned_waiter: updatedTable ? (updatedTable as DiningTable).assignedWaiter : "Karim",
          vip_flags: [],
          allergen_flags: [],
          status: "active",
          seated_at: now,
          idempotency_key: makeIdempotencyKey("table_sessions", sessionId),
        },
      });
      if (updatedTable) {
        packets.push({
          id: uid(),
          dependsOnPacketId: sessPktId,
          entityType: "dining_tables",
          entityId: String(tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      if (createdNotif) {
        const n = createdNotif as StaffNotification;
        packets.push({
          id: uid(),
          entityType: "staff_notifications",
          entityId: n.id,
          operation: "insert",
          payload: {
            id: n.id,
            type: n.type,
            table_number: n.tableNumber,
            message: n.message,
            read: n.read,
            created_at: n.createdAt,
          },
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
      return sessionToken;
    },
    [commit, enqueueAndFlush]
  );

  // Collaborative Group Cart Actions
  const addToGroupCart = useCallback(
    (entry: Omit<GroupCartItem, "id" | "updatedAt">) => {
      const id = uid();
      const now = new Date().toISOString();
      let mergedItem: GroupCartItem | null = null;
      let removedId: string | null = null;

      commit((prev) => {
        const existingIdx = prev.groupCart.findIndex(
          (c) =>
            c.tableNumber === entry.tableNumber &&
            c.menuItemId === entry.menuItemId &&
            c.seatNumber === entry.seatNumber &&
            (c.notes || "") === (entry.notes || "") &&
            JSON.stringify(c.selectedModifiers) === JSON.stringify(entry.selectedModifiers)
        );
        if (existingIdx >= 0) {
          const next = [...prev.groupCart];
          mergedItem = {
            ...next[existingIdx],
            quantity: next[existingIdx].quantity + entry.quantity,
            updatedAt: now,
          };
          next[existingIdx] = mergedItem;
          return { ...prev, groupCart: next };
        }
        mergedItem = { ...entry, id, updatedAt: now };
        return { ...prev, groupCart: [...prev.groupCart, mergedItem] };
      });

      if (mergedItem) {
        const item = mergedItem as GroupCartItem;
        enqueueAndFlush([
          {
            id: uid(),
            entityType: "group_cart_items",
            entityId: item.id,
            operation: "upsert",
            conflictTarget: "id",
            payload: {
              id: item.id,
              table_number: item.tableNumber,
              session_id: item.sessionId ?? null,
              menu_item_id: item.menuItemId,
              seat_number: item.seatNumber,
              guest_name: item.guestName,
              quantity: item.quantity,
              selected_modifiers: item.selectedModifiers,
              notes: item.notes ?? null,
              allergens: item.allergenTags,
              updated_at: item.updatedAt,
            },
          },
        ]);
      }
      void removedId;
    },
    [commit, enqueueAndFlush]
  );

  const adjustGroupCartQty = useCallback(
    (cartItemId: string, delta: number) => {
      let updated: GroupCartItem | null = null;
      let deleted = false;

      commit((prev) => {
        const target = prev.groupCart.find((c) => c.id === cartItemId);
        if (!target) return prev;
        const nextQty = target.quantity + delta;
        if (nextQty <= 0) {
          deleted = true;
          return {
            ...prev,
            groupCart: prev.groupCart.filter((c) => c.id !== cartItemId),
          };
        }
        updated = { ...target, quantity: nextQty, updatedAt: new Date().toISOString() };
        return {
          ...prev,
          groupCart: prev.groupCart.map((c) => (c.id === cartItemId ? updated! : c)),
        };
      });

      if (deleted) {
        enqueueAndFlush([
          {
            id: uid(),
            entityType: "group_cart_items",
            entityId: cartItemId,
            operation: "delete",
            match: { id: cartItemId },
            payload: {},
          },
        ]);
      } else if (updated) {
        const item = updated as GroupCartItem;
        enqueueAndFlush([
          {
            id: uid(),
            entityType: "group_cart_items",
            entityId: item.id,
            operation: "update",
            match: { id: item.id },
            payload: { quantity: item.quantity, updated_at: item.updatedAt },
          },
        ]);
      }
    },
    [commit, enqueueAndFlush]
  );

  const placeOrder = useCallback(
    (
      tableNumber: number,
      items: Array<{
        menuItem: MenuItem;
        quantity: number;
        seatNumber?: number;
        guestName?: string;
        modifiers?: OrderItem["modifiers"];
        allergySeverity?: OrderItem["allergySeverity"];
        allergyNote?: string;
      }>,
      options?: { holdSecondaryCourses?: boolean }
    ): { ok: boolean; error?: string } => {
      if (items.length === 0) return { ok: false, error: "Cart is empty." };

      // Atomic pre-order availability check against current state
      const unavailable = items.find((i) => !i.menuItem.available);
      if (unavailable) {
        return {
          ok: false,
          error: `${unavailable.menuItem.name} was just marked 86 (Sold Out). Remove it to place order.`,
        };
      }

      const now = new Date().toISOString();
      const createdOrders: Order[] = [];
      let updatedTable: DiningTable | null = null;
      const changedIngredients: IngredientItem[] = [];
      const changedMenuItems: MenuItem[] = [];
      const createdNotifs: StaffNotification[] = [];
      const createdAudits: AuditLogEntry[] = [];
      let sessionIdToClear: string | null = null;

      commit((prev) => {
        const table = prev.tables.find((t) => t.tableNumber === tableNumber);
        sessionIdToClear = table?.activeSessionId ?? null;
        const existingOrdersCount = prev.orders.filter(
          (o) => o.tableNumber === tableNumber && o.sessionId === sessionIdToClear
        ).length;

        // Partition into Course 1 (fired immediately) and Course 2+ (held if requested)
        const course1Raw = options?.holdSecondaryCourses
          ? items.filter((i) => i.menuItem.course === "beverage" || i.menuItem.course === "starter")
          : items;
        const course2Raw = options?.holdSecondaryCourses
          ? items.filter((i) => i.menuItem.course === "main" || i.menuItem.course === "dessert")
          : [];

        const groups = [
          { raw: course1Raw, courseNumber: existingOrdersCount + 1, courseStatus: "fired" as const },
          ...(course2Raw.length > 0
            ? [{ raw: course2Raw, courseNumber: existingOrdersCount + 2, courseStatus: "held" as const }]
            : []),
        ].filter((g) => g.raw.length > 0);

        for (const grp of groups) {
          const orderId = uid();
          const orderItems: OrderItem[] = grp.raw.map((i) => {
            const mods = i.modifiers ?? [];
            const upcharge = mods.reduce((s, m) => s + m.upchargeBdt, 0);
            return {
              id: uid(),
              menuItemId: i.menuItem.id,
              name: i.menuItem.name,
              quantity: i.quantity,
              unitPriceBdt: i.menuItem.priceBdt,
              seatNumber: i.seatNumber ?? 1,
              guestName: i.guestName,
              station: i.menuItem.station,
              course: i.menuItem.course,
              modifiers: mods,
              modifierUpchargeBdt: upcharge,
              allergySeverity: i.allergySeverity ?? "none",
              allergenTags: i.menuItem.allergenTags ?? [],
              allergyNote: i.allergyNote,
              itemStatus: "active",
              ticketType: "standard",
              stationBumpedAt: null,
              expoVerifiedBy: null,
              runnerAllergyAckAt: null,
              createdAt: now,
            };
          });

          const totalBdt = orderItems.reduce(
            (s, i) => s + (i.unitPriceBdt + i.modifierUpchargeBdt) * i.quantity,
            0
          );

          createdOrders.push({
            id: orderId,
            tableNumber,
            sessionId: sessionIdToClear,
            status: "ordered",
            courseNumber: grp.courseNumber,
            courseStatus: grp.courseStatus,
            items: orderItems,
            totalBdt,
            firedAt: now,
            idempotencyKey: makeIdempotencyKey("orders", orderId),
            createdAt: now,
          });
        }

        // BOM stock deduction & auto-86 cascade
        const nextIngredients = prev.ingredients.map((ing) => ({ ...ing }));
        const newly86dIds = new Set<string>();
        for (const item of items) {
          const boms = prev.recipeBom.filter((b) => b.menuItemId === item.menuItem.id);
          for (const bom of boms) {
            const ing = nextIngredients.find((x) => x.id === bom.ingredientId);
            if (!ing) continue;
            ing.stockQty = Math.max(0, Number((ing.stockQty - bom.qtyPerServing * item.quantity).toFixed(2)));
            if (ing.stockQty <= 0 && !ing.is86d) {
              ing.is86d = true;
              newly86dIds.add(ing.id);
            }
            if (!changedIngredients.some((c) => c.id === ing.id)) {
              changedIngredients.push(ing);
            }
          }
        }

        const nextMenuItems = prev.menuItems.map((m) => {
          const uses86d = prev.recipeBom.some(
            (b) => b.menuItemId === m.id && newly86dIds.has(b.ingredientId)
          );
          if (uses86d && m.available) {
            const updated = { ...m, available: false };
            changedMenuItems.push(updated);
            return updated;
          }
          return m;
        });

        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          const nextStatus: TableStatus = t.status === "available" || t.status === "seated" ? "ordered" : t.status;
          updatedTable = {
            ...t,
            status: nextStatus,
            guestCount: t.guestCount || 1,
            seatedAt: t.seatedAt ?? now,
          };
          return updatedTable;
        });

        let nextNotifs = prev.notifications;
        const summary = items.map((i) => `${i.quantity}x ${i.menuItem.name}`).join(", ");
        const ordNotif = appendNotification(
          nextNotifs,
          "order",
          tableNumber,
          `Table ${tableNumber} ordered: ${summary}`
        );
        nextNotifs = ordNotif.notifications;
        createdNotifs.push(ordNotif.created);

        for (const m of changedMenuItems) {
          const n86 = appendNotification(
            nextNotifs,
            "kitchen_86",
            tableNumber,
            `AUTO-86: ${m.name} sold out (stock depleted).`
          );
          nextNotifs = n86.notifications;
          createdNotifs.push(n86.created);
        }

        const totalAll = createdOrders.reduce((s, o) => s + o.totalBdt, 0);
        const auditRes = appendAudit(prev.auditLogs, {
          actorName: "Guest QR",
          actorRole: "guest",
          actionType: "ORDER_PLACED",
          entityType: "order",
          entityId: createdOrders[0].id,
          deltaAmountBdt: totalAll,
          note: `Table ${tableNumber} placed ${createdOrders.length} ticket(s)`,
        });
        createdAudits.push(auditRes.created);

        return {
          ...prev,
          tables,
          ingredients: nextIngredients,
          menuItems: nextMenuItems,
          orders: [...createdOrders, ...prev.orders],
          groupCart: prev.groupCart.filter((c) => c.tableNumber !== tableNumber),
          notifications: nextNotifs,
          auditLogs: auditRes.logs,
        };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (updatedTable) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      for (const ord of createdOrders) {
        const ordPktId = uid();
        packets.push({
          id: ordPktId,
          entityType: "orders",
          entityId: ord.id,
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id: ord.id,
            table_number: ord.tableNumber,
            session_id: ord.sessionId ?? null,
            status: ord.status,
            course_number: ord.courseNumber,
            course_status: ord.courseStatus,
            total_bdt: ord.totalBdt,
            fired_at: ord.firedAt,
            idempotency_key: ord.idempotencyKey,
            created_at: ord.createdAt,
          },
        });
        for (const it of ord.items) {
          packets.push({
            id: uid(),
            dependsOnPacketId: ordPktId,
            entityType: "order_items",
            entityId: it.id,
            operation: "upsert",
            conflictTarget: "id",
            payload: {
              id: it.id,
              order_id: ord.id,
              menu_item_id: it.menuItemId,
              name: it.name,
              quantity: it.quantity,
              unit_price_bdt: it.unitPriceBdt,
              seat_number: it.seatNumber,
              guest_name: it.guestName ?? null,
              station: it.station,
              course: it.course,
              modifiers: it.modifiers,
              modifier_upcharge_bdt: it.modifierUpchargeBdt,
              allergy_severity: it.allergySeverity,
              allergen_tags: it.allergenTags,
              allergy_note: it.allergyNote ?? null,
              item_status: it.itemStatus,
              ticket_type: it.ticketType,
              created_at: it.createdAt,
            },
          });
        }
      }
      for (const ing of changedIngredients) {
        packets.push({
          id: uid(),
          entityType: "ingredients",
          entityId: ing.id,
          operation: "update",
          match: { id: ing.id },
          payload: { stock_qty: ing.stockQty, is_86d: ing.is86d },
        });
      }
      for (const m of changedMenuItems) {
        packets.push({
          id: uid(),
          entityType: "menu_items",
          entityId: m.id,
          operation: "update",
          match: { id: m.id },
          payload: { available: m.available },
        });
      }
      packets.push({
        id: uid(),
        entityType: "group_cart_items",
        entityId: `clear-${tableNumber}`,
        operation: "delete",
        match: { table_number: tableNumber },
        payload: {},
      });
      for (const n of createdNotifs) {
        packets.push({
          id: uid(),
          entityType: "staff_notifications",
          entityId: n.id,
          operation: "insert",
          payload: {
            id: n.id,
            type: n.type,
            table_number: n.tableNumber,
            message: n.message,
            read: n.read,
            created_at: n.createdAt,
          },
        });
      }
      for (const a of createdAudits) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: a.id,
          operation: "insert",
          payload: auditToPayload(a),
        });
      }
      enqueueAndFlush(packets);
      return { ok: true };
    },
    [commit, enqueueAndFlush]
  );

  const selfCancelOrderItem = useCallback(
    (orderId: string, itemId: string) => {
      let updatedOrder: Order | null = null;
      let cancelledItem: OrderItem | null = null;
      const restockedIngredients: IngredientItem[] = [];
      let createdAudit: AuditLogEntry | null = null;

      commit((prev) => {
        const targetOrder = prev.orders.find((o) => o.id === orderId);
        if (!targetOrder || targetOrder.status !== "ordered") return prev;

        const targetItem = targetOrder.items.find((i) => i.id === itemId);
        if (!targetItem || targetItem.itemStatus !== "active") return prev;
        cancelledItem = targetItem;

        // Restock pre-prep ingredients
        const nextIngredients = prev.ingredients.map((ing) => ({ ...ing }));
        const boms = prev.recipeBom.filter((b) => b.menuItemId === targetItem.menuItemId);
        for (const bom of boms) {
          const ing = nextIngredients.find((x) => x.id === bom.ingredientId);
          if (!ing) continue;
          ing.stockQty = Number((ing.stockQty + bom.qtyPerServing * targetItem.quantity).toFixed(2));
          if (ing.stockQty > 0) ing.is86d = false;
          restockedIngredients.push(ing);
        }

        const orders = prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const items = o.items.map((i) =>
            i.id === itemId
              ? { ...i, itemStatus: "cancelled" as const, reasonCode: "GUEST_SELF_UNDO" }
              : i
          );
          const totalBdt = items
            .filter((i) => i.itemStatus !== "cancelled" && i.itemStatus !== "voided")
            .reduce((s, i) => s + (i.unitPriceBdt + i.modifierUpchargeBdt) * i.quantity, 0);
          updatedOrder = { ...o, items, totalBdt };
          return updatedOrder;
        });

        const auditRes = appendAudit(prev.auditLogs, {
          actorName: "Guest QR",
          actorRole: "guest",
          actionType: "SELF_CANCEL_ITEM",
          entityType: "order_item",
          entityId: itemId,
          deltaAmountBdt: -(targetItem.unitPriceBdt + targetItem.modifierUpchargeBdt) * targetItem.quantity,
          reasonCode: "GUEST_SELF_UNDO",
        });
        createdAudit = auditRes.created;

        return { ...prev, orders, ingredients: nextIngredients, auditLogs: auditRes.logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (cancelledItem && updatedOrder) {
        packets.push({
          id: uid(),
          entityType: "order_items",
          entityId: itemId,
          operation: "update",
          match: { id: itemId },
          payload: { item_status: "cancelled", reason_code: "GUEST_SELF_UNDO" },
        });
        packets.push({
          id: uid(),
          entityType: "orders",
          entityId: orderId,
          operation: "update",
          match: { id: orderId },
          payload: { total_bdt: (updatedOrder as Order).totalBdt },
        });
      }
      for (const ing of restockedIngredients) {
        packets.push({
          id: uid(),
          entityType: "ingredients",
          entityId: ing.id,
          operation: "update",
          match: { id: ing.id },
          payload: { stock_qty: ing.stockQty, is_86d: ing.is86d },
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const callWaiter = useCallback(
    (tableNumber: number, reason: string) => {
      const id = uid();
      const now = new Date().toISOString();
      let createdNotif: StaffNotification | null = null;
      commit((prev) => {
        const call: WaiterCall = { id, tableNumber, reason, status: "pending", createdAt: now };
        const notifRes = appendNotification(
          prev.notifications,
          "waiter_call",
          tableNumber,
          `Table ${tableNumber} requests assistance: ${reason}`
        );
        createdNotif = notifRes.created;
        return {
          ...prev,
          waiterCalls: [call, ...prev.waiterCalls],
          notifications: notifRes.notifications,
        };
      });
      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "waiter_calls",
          entityId: id,
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id,
            table_number: tableNumber,
            reason,
            status: "pending",
            idempotency_key: makeIdempotencyKey("waiter_calls", id),
            created_at: now,
          },
        },
      ];
      if (createdNotif) {
        const n = createdNotif as StaffNotification;
        packets.push({
          id: uid(),
          entityType: "staff_notifications",
          entityId: n.id,
          operation: "insert",
          payload: {
            id: n.id,
            type: n.type,
            table_number: n.tableNumber,
            message: n.message,
            read: n.read,
            created_at: n.createdAt,
          },
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const updateWaiterCall = useCallback(
    (callId: string, status: WaiterCall["status"]) => {
      commit((prev) => ({
        ...prev,
        waiterCalls: prev.waiterCalls.map((c) => (c.id === callId ? { ...c, status } : c)),
      }));
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "waiter_calls",
          entityId: callId,
          operation: "update",
          match: { id: callId },
          payload: { status },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const advanceOrderStatus = useCallback(
    (orderId: string, nextStatus: Order["status"]) => {
      let updatedOrder: Order | null = null;
      let updatedTable: DiningTable | null = null;
      const now = new Date().toISOString();

      commit((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        if (!target) return prev;
        const orders = prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          updatedOrder = {
            ...o,
            status: nextStatus,
            courseStatus: nextStatus === "served" ? "bumped" : o.courseStatus,
            bumpedAt: nextStatus === "served" ? now : o.bumpedAt,
          };
          return updatedOrder;
        });

        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== target.tableNumber) return t;
          if (t.status === "payment_requested" || t.status === "paid") return t;
          const mappedStatus: TableStatus =
            nextStatus === "preparing"
              ? "preparing"
              : nextStatus === "ready"
                ? "ready"
                : nextStatus === "served"
                  ? "served"
                  : t.status;
          updatedTable = {
            ...t,
            status: mappedStatus,
            readyAt: nextStatus === "ready" ? now : t.readyAt,
          };
          return updatedTable;
        });
        return { ...prev, orders, tables };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (updatedOrder) {
        const o = updatedOrder as Order;
        packets.push({
          id: uid(),
          entityType: "orders",
          entityId: orderId,
          operation: "update",
          match: { id: orderId },
          payload: { status: o.status, course_status: o.courseStatus, bumped_at: o.bumpedAt ?? null },
        });
      }
      if (updatedTable) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String((updatedTable as DiningTable).tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const fireCourse = useCallback(
    (orderId: string, actorName = "Expo") => {
      const now = new Date().toISOString();
      let tableNum = 0;
      let createdAudit: AuditLogEntry | null = null;
      commit((prev) => {
        const ord = prev.orders.find((o) => o.id === orderId);
        if (!ord) return prev;
        tableNum = ord.tableNumber;
        const orders = prev.orders.map((o) =>
          o.id === orderId ? { ...o, courseStatus: "fired" as const, firedAt: now } : o
        );
        const auditRes = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "expo",
          actionType: "COURSE_FIRED",
          entityType: "order",
          entityId: orderId,
          deltaAmountBdt: 0,
          note: `Table ${tableNum} course fired`,
        });
        createdAudit = auditRes.created;
        return { ...prev, orders, auditLogs: auditRes.logs };
      });
      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "orders",
          entityId: orderId,
          operation: "update",
          match: { id: orderId },
          payload: { course_status: "fired", fired_at: now },
        },
      ];
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const recallOrder = useCallback(
    (orderId: string, actorName = "Expo") => {
      let updatedTable: DiningTable | null = null;
      let createdAudit: AuditLogEntry | null = null;
      let itemIds: string[] = [];

      commit((prev) => {
        const ord = prev.orders.find((o) => o.id === orderId);
        if (!ord) return prev;
        itemIds = ord.items.filter((i) => i.itemStatus !== "voided" && i.itemStatus !== "cancelled").map((i) => i.id);
        const orders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "preparing" as const,
                courseStatus: "recalled" as const,
                bumpedAt: null,
                items: o.items.map((i) =>
                  i.itemStatus === "voided" || i.itemStatus === "cancelled"
                    ? i
                    : { ...i, itemStatus: "active" as const, stationBumpedAt: null }
                ),
              }
            : o
        );
        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== ord.tableNumber) return t;
          if (t.status === "payment_requested" || t.status === "paid") return t;
          updatedTable = { ...t, status: "preparing" };
          return updatedTable;
        });
        const auditRes = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "expo",
          actionType: "KDS_RECALL",
          entityType: "order",
          entityId: orderId,
          deltaAmountBdt: 0,
          note: `Recalled Table ${ord.tableNumber} ticket to KDS`,
        });
        createdAudit = auditRes.created;
        return { ...prev, orders, tables, auditLogs: auditRes.logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "orders",
          entityId: orderId,
          operation: "update",
          match: { id: orderId },
          payload: { status: "preparing", course_status: "recalled", bumped_at: null },
        },
        ...itemIds.map((id) => ({
          id: uid(),
          entityType: "order_items" as const,
          entityId: id,
          operation: "update" as const,
          match: { id },
          payload: { item_status: "active", station_bumped_at: null },
        })),
      ];
      if (updatedTable) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String((updatedTable as DiningTable).tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const bumpStationItem = useCallback(
    (orderId: string, itemId: string, actorName = "Station") => {
      const now = new Date().toISOString();
      let updatedOrder: Order | null = null;
      let updatedTable: DiningTable | null = null;

      commit((prev) => {
        const targetOrder = prev.orders.find((o) => o.id === orderId);
        if (!targetOrder) return prev;
        const orders = prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const items = o.items.map((i) =>
            i.id === itemId
              ? {
                  ...i,
                  itemStatus: "station_bumped" as const,
                  stationBumpedAt: now,
                  expoVerifiedBy: actorName,
                }
              : i
          );
          const allBumped = items
            .filter((i) => i.itemStatus !== "cancelled" && i.itemStatus !== "voided")
            .every((i) => i.itemStatus === "station_bumped" || i.itemStatus === "expo_bumped");
          updatedOrder = {
            ...o,
            items,
            status: allBumped ? "ready" : "preparing",
            courseStatus: allBumped ? "ready_at_pass" : o.courseStatus,
          };
          return updatedOrder;
        });

        const allReady = updatedOrder && (updatedOrder as Order).status === "ready";
        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== targetOrder.tableNumber) return t;
          if (t.status === "payment_requested" || t.status === "paid") return t;
          updatedTable = {
            ...t,
            status: allReady ? "ready" : "preparing",
            readyAt: allReady ? now : t.readyAt,
          };
          return updatedTable;
        });

        return { ...prev, orders, tables };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "order_items",
          entityId: itemId,
          operation: "update",
          match: { id: itemId },
          payload: { item_status: "station_bumped", station_bumped_at: now, expo_verified_by: actorName },
        },
      ];
      if (updatedOrder) {
        const o = updatedOrder as Order;
        packets.push({
          id: uid(),
          entityType: "orders",
          entityId: orderId,
          operation: "update",
          match: { id: orderId },
          payload: { status: o.status, course_status: o.courseStatus },
        });
      }
      if (updatedTable) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String((updatedTable as DiningTable).tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const undoBumpItem = useCallback(
    (orderId: string, itemId: string) => {
      commit((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            status: "preparing",
            courseStatus: "fired",
            items: o.items.map((i) =>
              i.id === itemId ? { ...i, itemStatus: "active", stationBumpedAt: null } : i
            ),
          };
        }),
      }));
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "order_items",
          entityId: itemId,
          operation: "update",
          match: { id: itemId },
          payload: { item_status: "active", station_bumped_at: null },
        },
        {
          id: uid(),
          entityType: "orders",
          entityId: orderId,
          operation: "update",
          match: { id: orderId },
          payload: { status: "preparing", course_status: "fired" },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const triggerRefire = useCallback(
    (orderId: string, itemId: string, reasonCode: string, actorName = "Expo") => {
      const now = new Date().toISOString();
      const refireItemId = uid();
      let refireItem: OrderItem | null = null;
      let createdNotif: StaffNotification | null = null;
      let createdAudit: AuditLogEntry | null = null;

      commit((prev) => {
        const origOrder = prev.orders.find((o) => o.id === orderId);
        const origItem = origOrder?.items.find((i) => i.id === itemId);
        if (!origOrder || !origItem) return prev;

        refireItem = {
          ...origItem,
          id: refireItemId,
          unitPriceBdt: 0,
          modifierUpchargeBdt: 0,
          itemStatus: "active",
          ticketType: "refire",
          reasonCode,
          stationBumpedAt: null,
          createdAt: now,
        };

        const orders = prev.orders.map((o) =>
          o.id === orderId
            ? { ...o, status: "preparing" as const, items: [...o.items, refireItem!] }
            : o
        );
        const notifRes = appendNotification(
          prev.notifications,
          "order",
          origOrder.tableNumber,
          `REFIRE (${reasonCode}): ${origItem.name} on Table ${origOrder.tableNumber}`
        );
        createdNotif = notifRes.created;
        const auditRes = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "expo",
          actionType: "KDS_REFIRE",
          entityType: "order_item",
          entityId: itemId,
          deltaAmountBdt: 0,
          reasonCode,
          note: `Refired ${origItem.name} (৳0 comp ticket)`,
        });
        createdAudit = auditRes.created;

        return { ...prev, orders, notifications: notifRes.notifications, auditLogs: auditRes.logs };
      });

      if (refireItem) {
        const it = refireItem as OrderItem;
        const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
          {
            id: uid(),
            entityType: "order_items",
            entityId: it.id,
            operation: "upsert",
            conflictTarget: "id",
            payload: {
              id: it.id,
              order_id: orderId,
              menu_item_id: it.menuItemId,
              name: it.name,
              quantity: it.quantity,
              unit_price_bdt: 0,
              seat_number: it.seatNumber,
              station: it.station,
              course: it.course,
              modifiers: it.modifiers,
              modifier_upcharge_bdt: 0,
              allergy_severity: it.allergySeverity,
              allergen_tags: it.allergenTags,
              item_status: "active",
              ticket_type: "refire",
              reason_code: reasonCode,
              created_at: now,
            },
          },
          {
            id: uid(),
            entityType: "orders",
            entityId: orderId,
            operation: "update",
            match: { id: orderId },
            payload: { status: "preparing" },
          },
        ];
        if (createdNotif) {
          const n = createdNotif as StaffNotification;
          packets.push({
            id: uid(),
            entityType: "staff_notifications",
            entityId: n.id,
            operation: "insert",
            payload: {
              id: n.id,
              type: n.type,
              table_number: n.tableNumber,
              message: n.message,
              read: n.read,
              created_at: n.createdAt,
            },
          });
        }
        if (createdAudit) {
          packets.push({
            id: uid(),
            entityType: "audit_logs",
            entityId: (createdAudit as AuditLogEntry).id,
            operation: "insert",
            payload: auditToPayload(createdAudit),
          });
        }
        enqueueAndFlush(packets);
      }
    },
    [commit, enqueueAndFlush]
  );

  const toggleItem86 = useCallback(
    (menuItemId: string, actorName = "Kitchen") => {
      let nextAvailable = false;
      let itemName = "";
      let createdNotif: StaffNotification | null = null;
      let createdAudit: AuditLogEntry | null = null;

      commit((prev) => {
        const target = prev.menuItems.find((m) => m.id === menuItemId);
        if (!target) return prev;
        nextAvailable = !target.available;
        itemName = target.name;
        const menuItems = prev.menuItems.map((m) =>
          m.id === menuItemId ? { ...m, available: nextAvailable } : m
        );
        const notifRes = appendNotification(
          prev.notifications,
          "kitchen_86",
          0,
          nextAvailable ? `RESTOCKED: ${itemName} is back on menu.` : `86'D: ${itemName} marked Sold Out.`
        );
        createdNotif = notifRes.created;
        const auditRes = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "kitchen",
          actionType: nextAvailable ? "MENU_UN86" : "MENU_86",
          entityType: "menu_item",
          entityId: menuItemId,
          deltaAmountBdt: 0,
        });
        createdAudit = auditRes.created;
        return { ...prev, menuItems, notifications: notifRes.notifications, auditLogs: auditRes.logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "menu_items",
          entityId: menuItemId,
          operation: "update",
          match: { id: menuItemId },
          payload: { available: nextAvailable },
        },
      ];
      if (createdNotif) {
        const n = createdNotif as StaffNotification;
        packets.push({
          id: uid(),
          entityType: "staff_notifications",
          entityId: n.id,
          operation: "insert",
          payload: {
            id: n.id,
            type: n.type,
            table_number: n.tableNumber,
            message: n.message,
            read: n.read,
            created_at: n.createdAt,
          },
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const toggleIngredient86 = useCallback(
    (ingredientId: string, actorName = "Kitchen") => {
      let next86 = false;
      const changedMenus: MenuItem[] = [];
      let createdNotif: StaffNotification | null = null;

      commit((prev) => {
        const target = prev.ingredients.find((i) => i.id === ingredientId);
        if (!target) return prev;
        next86 = !target.is86d;
        const ingredients = prev.ingredients.map((i) =>
          i.id === ingredientId ? { ...i, is86d: next86 } : i
        );
        const linkedMenuIds = new Set(
          prev.recipeBom.filter((b) => b.ingredientId === ingredientId).map((b) => b.menuItemId)
        );
        const menuItems = prev.menuItems.map((m) => {
          if (!linkedMenuIds.has(m.id)) return m;
          const updated = { ...m, available: !next86 };
          changedMenus.push(updated);
          return updated;
        });
        const notifRes = appendNotification(
          prev.notifications,
          "kitchen_86",
          0,
          next86
            ? `INGREDIENT 86: ${target.name} out — ${linkedMenuIds.size} dish(es) disabled.`
            : `INGREDIENT RESTOCKED: ${target.name} available.`
        );
        createdNotif = notifRes.created;
        return { ...prev, ingredients, menuItems, notifications: notifRes.notifications };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "ingredients",
          entityId: ingredientId,
          operation: "update",
          match: { id: ingredientId },
          payload: { is_86d: next86 },
        },
        ...changedMenus.map((m) => ({
          id: uid(),
          entityType: "menu_items" as const,
          entityId: m.id,
          operation: "update" as const,
          match: { id: m.id },
          payload: { available: m.available },
        })),
      ];
      if (createdNotif) {
        const n = createdNotif as StaffNotification;
        packets.push({
          id: uid(),
          entityType: "staff_notifications",
          entityId: n.id,
          operation: "insert",
          payload: {
            id: n.id,
            type: n.type,
            table_number: n.tableNumber,
            message: n.message,
            read: n.read,
            created_at: n.createdAt,
          },
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  // Payment & Split Billing (fixes partial split lock!)
  const requestPayment = useCallback(
    (params: {
      tableNumber: number;
      method: PaymentMethod;
      splitMode: SplitMode;
      subtotalBdt: number;
      discountBdt?: number;
      tipBdt?: number;
      itemIds: string[];
      itemAllocations?: ItemAllocation[];
      receiptRequested: boolean;
      overrideAmountBdt?: number;
    }): { ok: boolean; error?: string } => {
      const paymentId = uid();
      const now = new Date().toISOString();
      const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;

      if (params.method === "digital" && isOffline) {
        return {
          ok: false,
          error: "Online Digital payment requires connectivity. Choose Cash or POS card terminal.",
        };
      }

      let createdPayment: PaymentRequest | null = null;
      let updatedTable: DiningTable | null = null;
      let createdNotif: StaffNotification | null = null;
      let blockedBySnf = false;

      commit((prev) => {
        const table = prev.tables.find((t) => t.tableNumber === params.tableNumber);
        const breakdown = calculateBillBreakdown(
          params.subtotalBdt,
          prev.settings,
          params.discountBdt ?? 0,
          params.tipBdt ?? 0
        );
        const finalAmount =
          params.overrideAmountBdt && params.overrideAmountBdt > 0
            ? Math.round(params.overrideAmountBdt)
            : breakdown.totalBdt;

        if (
          isOffline &&
          params.method === "pos" &&
          prev.settings.snfMaxTxnBdt &&
          finalAmount > prev.settings.snfMaxTxnBdt
        ) {
          blockedBySnf = true;
          return prev;
        }

        const isDigitalFull = params.method === "digital" && params.splitMode === "full";
        createdPayment = {
          id: paymentId,
          tableNumber: params.tableNumber,
          sessionId: table?.activeSessionId ?? null,
          method: params.method,
          splitMode: params.splitMode,
          amountBdt: finalAmount,
          subtotalBdt: breakdown.subtotalBdt,
          vatBdt: breakdown.vatBdt,
          serviceChargeBdt: breakdown.serviceChargeBdt,
          discountBdt: breakdown.discountBdt,
          tipBdt: breakdown.tipBdt,
          itemIds: params.itemIds,
          itemAllocations: params.itemAllocations ?? [],
          idempotencyKey: makeIdempotencyKey("payments", paymentId),
          status: isDigitalFull ? "confirmed" : "requested",
          receiptRequested: params.receiptRequested,
          reference: isDigitalFull ? `DIG-${Math.random().toString(36).slice(2, 8).toUpperCase()}` : null,
          confirmedBy: isDigitalFull ? "Digital Gateway" : null,
          confirmedAt: isDigitalFull ? now : null,
          createdAt: now,
        };

        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== params.tableNumber) return t;
          updatedTable = {
            ...t,
            status: isDigitalFull ? "paid" : "payment_requested",
          };
          return updatedTable;
        });

        const notifRes = appendNotification(
          prev.notifications,
          isDigitalFull ? "payment_confirmed" : "payment_request",
          params.tableNumber,
          isDigitalFull
            ? `Table ${params.tableNumber} paid digitally (৳${finalAmount}).`
            : `Table ${params.tableNumber} requested ${params.method.toUpperCase()} (${params.splitMode}) ৳${finalAmount}.`
        );
        createdNotif = notifRes.created;

        return {
          ...prev,
          tables,
          payments: [createdPayment, ...prev.payments],
          notifications: notifRes.notifications,
        };
      });

      if (blockedBySnf) {
        return {
          ok: false,
          error: "Offline POS floor limit exceeded. Split the payment or pay with Cash.",
        };
      }

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (createdPayment) {
        const p = createdPayment as PaymentRequest;
        packets.push({
          id: uid(),
          entityType: "payments",
          entityId: p.id,
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id: p.id,
            table_number: p.tableNumber,
            session_id: p.sessionId ?? null,
            method: p.method,
            split_mode: p.splitMode,
            amount_bdt: p.amountBdt,
            subtotal_bdt: p.subtotalBdt,
            vat_bdt: p.vatBdt,
            service_charge_bdt: p.serviceChargeBdt,
            discount_bdt: p.discountBdt,
            tip_bdt: p.tipBdt,
            item_ids: p.itemIds,
            item_allocations: p.itemAllocations ?? [],
            idempotency_key: p.idempotencyKey,
            status: p.status,
            receipt_requested: p.receiptRequested,
            reference: p.reference,
            confirmed_by: p.confirmedBy ?? null,
            confirmed_at: p.confirmedAt ?? null,
            created_at: p.createdAt,
          },
        });
      }
      if (updatedTable) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(params.tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      if (createdNotif) {
        const n = createdNotif as StaffNotification;
        packets.push({
          id: uid(),
          entityType: "staff_notifications",
          entityId: n.id,
          operation: "insert",
          payload: {
            id: n.id,
            type: n.type,
            table_number: n.tableNumber,
            message: n.message,
            read: n.read,
            created_at: n.createdAt,
          },
        });
      }
      enqueueAndFlush(packets);
      return { ok: true };
    },
    [commit, enqueueAndFlush]
  );

  const confirmPayment = useCallback(
    (paymentId: string, staffName = "Cashier", mfsTrxId?: string) => {
      const now = new Date().toISOString();
      const trimmedTrx = mfsTrxId?.trim() || null;
      let confirmedPay: PaymentRequest | null = null;
      let updatedTable: DiningTable | null = null;
      let updatedDrawer: CashDrawerSession | null = null;
      let createdNotif: StaffNotification | null = null;
      let createdAudit: AuditLogEntry | null = null;

      commit((prev) => {
        const target = prev.payments.find((p) => p.id === paymentId);
        if (!target || target.status === "confirmed") return prev;

        const payments = prev.payments.map((p) => {
          if (p.id !== paymentId) return p;
          confirmedPay = {
            ...p,
            status: "confirmed",
            mfsTrxId: trimmedTrx ?? p.mfsTrxId ?? null,
            confirmedBy: staffName,
            confirmedAt: now,
          };
          return confirmedPay;
        });

        const table = prev.tables.find((t) => t.tableNumber === target.tableNumber);
        const sessionId = target.sessionId ?? table?.activeSessionId;
        const { totalBdt: totalBillBdt } = computeSessionTotalBdt(
          prev.orders,
          target.tableNumber,
          sessionId,
          prev.settings
        );

        const totalConfirmedForSession = payments
          .filter(
            (p) =>
              p.tableNumber === target.tableNumber &&
              p.status === "confirmed" &&
              (!sessionId || !p.sessionId || p.sessionId === sessionId)
          )
          .reduce((s, p) => s + (p.amountBdt - p.tipBdt), 0);

        const isFullySettled = totalBillBdt <= 0 || totalConfirmedForSession >= totalBillBdt - 1;

        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== target.tableNumber) return t;
          updatedTable = {
            ...t,
            status: isFullySettled ? "paid" : "payment_requested",
          };
          return updatedTable;
        });

        let cashDrawers = prev.cashDrawers;
        if (target.method === "cash") {
          cashDrawers = prev.cashDrawers.map((d) => {
            if (d.status !== "open") return d;
            updatedDrawer = { ...d, expectedCashBdt: d.expectedCashBdt + target.amountBdt };
            return updatedDrawer;
          });
        }

        const notifRes = appendNotification(
          prev.notifications,
          "payment_confirmed",
          target.tableNumber,
          isFullySettled
            ? `Table ${target.tableNumber} settled in full (৳${target.amountBdt} confirmed by ${staffName}).`
            : `Table ${target.tableNumber} partial payment ৳${target.amountBdt} confirmed (${Math.max(0, totalBillBdt - totalConfirmedForSession)} remaining).`
        );
        createdNotif = notifRes.created;

        const auditRes = appendAudit(prev.auditLogs, {
          actorName: staffName,
          actorRole: "cashier",
          actionType: "PAYMENT_CONFIRMED",
          entityType: "payment",
          entityId: paymentId,
          deltaAmountBdt: target.amountBdt,
          note: `${target.method.toUpperCase()} (${target.splitMode})`,
        });
        createdAudit = auditRes.created;

        return {
          ...prev,
          payments,
          tables,
          cashDrawers,
          notifications: notifRes.notifications,
          auditLogs: auditRes.logs,
        };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (confirmedPay) {
        packets.push({
          id: uid(),
          entityType: "payments",
          entityId: paymentId,
          operation: "update",
          match: { id: paymentId },
          payload: {
            status: "confirmed",
            confirmed_by: staffName,
            confirmed_at: now,
            ...(trimmedTrx ? { mfs_trx_id: trimmedTrx } : {}),
          },
        });
      }
      if (updatedTable) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String((updatedTable as DiningTable).tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      if (updatedDrawer) {
        const d = updatedDrawer as CashDrawerSession;
        packets.push({
          id: uid(),
          entityType: "cash_drawer_sessions",
          entityId: d.id,
          operation: "update",
          match: { id: d.id },
          payload: { expected_cash_bdt: d.expectedCashBdt },
        });
      }
      if (createdNotif) {
        const n = createdNotif as StaffNotification;
        packets.push({
          id: uid(),
          entityType: "staff_notifications",
          entityId: n.id,
          operation: "insert",
          payload: {
            id: n.id,
            type: n.type,
            table_number: n.tableNumber,
            message: n.message,
            read: n.read,
            created_at: n.createdAt,
          },
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  // Table Turnover, Merge, Transfer, Handover
  const advanceTurnoverStatus = useCallback(
    (tableNumber: number, nextStatus: "dirty" | "bussing" | "cleaning" | "available", actorName = "Staff") => {
      const now = new Date().toISOString();
      let updatedTable: DiningTable | null = null;
      let closedSessionId: string | null = null;

      commit((prev) => {
        const current = prev.tables.find((t) => t.tableNumber === tableNumber);
        closedSessionId = nextStatus === "available" ? current?.activeSessionId ?? null : null;
        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          if (nextStatus === "available") {
            updatedTable = {
              ...t,
              status: "available",
              guestCount: 0,
              seatedAt: null,
              activeSessionId: null,
              mergedIntoTable: null,
              departedDirtyAt: null,
              readyAt: null,
            };
          } else {
            updatedTable = {
              ...t,
              status: nextStatus,
              departedDirtyAt: t.departedDirtyAt ?? now,
            };
          }
          return updatedTable;
        });

        const sessions =
          nextStatus === "available" && closedSessionId
            ? prev.sessions.map((s) =>
                s.id === closedSessionId ? { ...s, status: "closed" as const, closedAt: now } : s
              )
            : prev.sessions;

        const orders =
          nextStatus === "available"
            ? prev.orders.filter((o) => o.tableNumber !== tableNumber)
            : prev.orders;
        const waiterCalls =
          nextStatus === "available"
            ? prev.waiterCalls.filter((c) => c.tableNumber !== tableNumber)
            : prev.waiterCalls;
        const payments =
          nextStatus === "available"
            ? prev.payments.filter((p) => p.tableNumber !== tableNumber)
            : prev.payments;
        const groupCart =
          nextStatus === "available"
            ? prev.groupCart.filter((c) => c.tableNumber !== tableNumber)
            : prev.groupCart;

        const { logs } = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "staff",
          actionType: "TABLE_TURNOVER",
          entityType: "dining_table",
          entityId: String(tableNumber),
          deltaAmountBdt: 0,
          note: `Table ${tableNumber} -> ${nextStatus}`,
        });

        return { ...prev, tables, sessions, orders, waiterCalls, payments, groupCart, auditLogs: logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (updatedTable) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      if (closedSessionId) {
        packets.push({
          id: uid(),
          entityType: "table_sessions",
          entityId: closedSessionId,
          operation: "update",
          match: { id: closedSessionId },
          payload: { status: "closed", closed_at: now },
        });
      }
      if (nextStatus === "available") {
        packets.push({
          id: uid(),
          entityType: "group_cart_items",
          entityId: `clear-${tableNumber}`,
          operation: "delete",
          match: { table_number: tableNumber },
          payload: {},
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const resetTable = useCallback(
    (tableNumber: number) => advanceTurnoverStatus(tableNumber, "available", "Staff"),
    [advanceTurnoverStatus]
  );

  const mergeTables = useCallback(
    (primaryTable: number, secondaryTable: number, actorName = "Host"): { ok: boolean; error?: string } => {
      if (primaryTable === secondaryTable) {
        return { ok: false, error: "Select two different tables to merge." };
      }
      let updatedPrimary: DiningTable | null = null;
      let updatedSecondary: DiningTable | null = null;
      let createdAudit: AuditLogEntry | null = null;
      let blockedReason: string | null = null;

      commit((prev) => {
        const p = prev.tables.find((t) => t.tableNumber === primaryTable);
        const s = prev.tables.find((t) => t.tableNumber === secondaryTable);
        if (!p || !s) return prev;
        if (s.status === "payment_requested" || p.status === "payment_requested") {
          blockedReason = "Cannot merge a table with an active payment request.";
          return prev;
        }

        const tables = prev.tables.map((t) => {
          if (t.tableNumber === primaryTable) {
            updatedPrimary = {
              ...t,
              guestCount: t.guestCount + s.guestCount,
            };
            return updatedPrimary;
          }
          if (t.tableNumber === secondaryTable) {
            updatedSecondary = {
              ...t,
              mergedIntoTable: primaryTable,
              status: p.status === "available" ? "available" : p.status,
            };
            return updatedSecondary;
          }
          return t;
        });

        const orders = prev.orders.map((o) =>
          o.tableNumber === secondaryTable ? { ...o, tableNumber: primaryTable } : o
        );
        const groupCart = prev.groupCart.map((c) =>
          c.tableNumber === secondaryTable ? { ...c, tableNumber: primaryTable } : c
        );

        const auditRes = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "host",
          actionType: "TABLE_MERGE",
          entityType: "dining_table",
          entityId: `${primaryTable}+${secondaryTable}`,
          deltaAmountBdt: 0,
          note: `Merged Table ${secondaryTable} into Table ${primaryTable}`,
        });
        createdAudit = auditRes.created;

        return { ...prev, tables, orders, groupCart, auditLogs: auditRes.logs };
      });

      if (blockedReason) return { ok: false, error: blockedReason };

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (updatedPrimary) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(primaryTable),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedPrimary),
        });
      }
      if (updatedSecondary) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(secondaryTable),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedSecondary),
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
      return { ok: true };
    },
    [commit, enqueueAndFlush]
  );

  const unmergeTable = useCallback(
    (secondaryTable: number, actorName = "Host") => {
      let updatedSecondary: DiningTable | null = null;
      let createdAudit: AuditLogEntry | null = null;
      commit((prev) => {
        const s = prev.tables.find((t) => t.tableNumber === secondaryTable);
        if (!s || !s.mergedIntoTable) return prev;
        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== secondaryTable) return t;
          updatedSecondary = {
            ...t,
            mergedIntoTable: null,
            status: "available",
            guestCount: 0,
            seatedAt: null,
            activeSessionId: null,
          };
          return updatedSecondary;
        });
        const auditRes = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "host",
          actionType: "TABLE_UNMERGE",
          entityType: "dining_table",
          entityId: String(secondaryTable),
          deltaAmountBdt: 0,
          note: `Unmerged Table ${secondaryTable}`,
        });
        createdAudit = auditRes.created;
        return { ...prev, tables, auditLogs: auditRes.logs };
      });
      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (updatedSecondary) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(secondaryTable),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedSecondary),
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const transferTable = useCallback(
    (fromTable: number, toTable: number, actorName = "Staff") => {
      if (fromTable === toTable) return;
      const now = new Date().toISOString();
      let updatedSource: DiningTable | null = null;
      let updatedDest: DiningTable | null = null;

      commit((prev) => {
        const source = prev.tables.find((t) => t.tableNumber === fromTable);
        const dest = prev.tables.find((t) => t.tableNumber === toTable);
        if (!source || !dest || dest.status !== "available") return prev;

        const tables = prev.tables.map((t) => {
          if (t.tableNumber === toTable) {
            updatedDest = {
              ...t,
              status: source.status,
              guestCount: source.guestCount,
              assignedWaiter: source.assignedWaiter,
              seatedAt: source.seatedAt,
              activeSessionId: source.activeSessionId,
            };
            return updatedDest;
          }
          if (t.tableNumber === fromTable) {
            updatedSource = {
              ...t,
              status: "dirty",
              guestCount: 0,
              seatedAt: null,
              activeSessionId: null,
              departedDirtyAt: now,
            };
            return updatedSource;
          }
          return t;
        });

        const orders = prev.orders.map((o) =>
          o.tableNumber === fromTable ? { ...o, tableNumber: toTable } : o
        );
        const waiterCalls = prev.waiterCalls.map((c) =>
          c.tableNumber === fromTable ? { ...c, tableNumber: toTable } : c
        );
        const payments = prev.payments.map((p) =>
          p.tableNumber === fromTable ? { ...p, tableNumber: toTable } : p
        );
        const { logs } = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "waiter",
          actionType: "TABLE_TRANSFER",
          entityType: "dining_table",
          entityId: `${fromTable}->${toTable}`,
          deltaAmountBdt: 0,
          note: `Transferred party from Table ${fromTable} to Table ${toTable}`,
        });
        return { ...prev, tables, orders, waiterCalls, payments, auditLogs: logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (updatedSource) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(fromTable),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedSource),
        });
      }
      if (updatedDest) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(toTable),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedDest),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const handoverTable = useCallback(
    (tableNumber: number, newWaiter: string, actorName = "Staff") => {
      let updatedTable: DiningTable | null = null;
      commit((prev) => {
        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          updatedTable = { ...t, assignedWaiter: newWaiter };
          return updatedTable;
        });
        const { logs } = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "waiter",
          actionType: "TABLE_HANDOVER",
          entityType: "dining_table",
          entityId: String(tableNumber),
          deltaAmountBdt: 0,
          note: `Handed over Table ${tableNumber} to ${newWaiter}`,
        });
        return { ...prev, tables, auditLogs: logs };
      });
      if (updatedTable) {
        enqueueAndFlush([
          {
            id: uid(),
            entityType: "dining_tables",
            entityId: String(tableNumber),
            operation: "upsert",
            conflictTarget: "table_number",
            payload: tableToPayload(updatedTable),
          },
        ]);
      }
    },
    [commit, enqueueAndFlush]
  );

  const voidOrderItem = useCallback(
    (orderId: string, itemId: string, reasonCode: string, authorizerName: string) => {
      let updatedOrder: Order | null = null;
      let createdAudit: AuditLogEntry | null = null;

      commit((prev) => {
        const ord = prev.orders.find((o) => o.id === orderId);
        const item = ord?.items.find((i) => i.id === itemId);
        if (!ord || !item) return prev;
        const delta = -(item.unitPriceBdt + item.modifierUpchargeBdt) * item.quantity;

        const orders = prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const items = o.items.map((i) =>
            i.id === itemId ? { ...i, itemStatus: "voided" as const, reasonCode } : i
          );
          const totalBdt = items
            .filter((i) => i.itemStatus !== "voided" && i.itemStatus !== "cancelled")
            .reduce((s, i) => s + (i.unitPriceBdt + i.modifierUpchargeBdt) * i.quantity, 0);
          updatedOrder = { ...o, items, totalBdt };
          return updatedOrder;
        });

        const auditRes = appendAudit(prev.auditLogs, {
          actorName: "Staff",
          actorRole: "waiter",
          authorizerName,
          actionType: "ITEM_VOID",
          entityType: "order_item",
          entityId: itemId,
          deltaAmountBdt: delta,
          reasonCode,
          note: `Voided ${item.name} on Table ${ord.tableNumber}`,
        });
        createdAudit = auditRes.created;
        return { ...prev, orders, auditLogs: auditRes.logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "order_items",
          entityId: itemId,
          operation: "update",
          match: { id: itemId },
          payload: { item_status: "voided", reason_code: reasonCode },
        },
      ];
      if (updatedOrder) {
        packets.push({
          id: uid(),
          entityType: "orders",
          entityId: orderId,
          operation: "update",
          match: { id: orderId },
          payload: { total_bdt: (updatedOrder as Order).totalBdt },
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const writeOffWalkout = useCallback(
    (tableNumber: number, authorizerName: string, note: string) => {
      const now = new Date().toISOString();
      let updatedTable: DiningTable | null = null;
      let createdAudit: AuditLogEntry | null = null;

      commit((prev) => {
        const unpaidTotal = prev.orders
          .filter((o) => o.tableNumber === tableNumber)
          .reduce((s, o) => s + o.totalBdt, 0);
        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          updatedTable = {
            ...t,
            status: "dirty",
            guestCount: 0,
            seatedAt: null,
            activeSessionId: null,
            departedDirtyAt: now,
          };
          return updatedTable;
        });
        const auditRes = appendAudit(prev.auditLogs, {
          actorName: "Staff",
          actorRole: "staff",
          authorizerName,
          actionType: "WALKOUT_WRITEOFF",
          entityType: "dining_table",
          entityId: String(tableNumber),
          deltaAmountBdt: -unpaidTotal,
          reasonCode: "WALKOUT",
          note,
        });
        createdAudit = auditRes.created;
        return { ...prev, tables, auditLogs: auditRes.logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (updatedTable) {
        packets.push({
          id: uid(),
          entityType: "dining_tables",
          entityId: String(tableNumber),
          operation: "upsert",
          conflictTarget: "table_number",
          payload: tableToPayload(updatedTable),
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  // Cash Drawer & Z-Report
  const openCashDrawer = useCallback(
    (cashierName: string, openingFloatBdt: number) => {
      const id = uid();
      const now = new Date().toISOString();
      let createdDrawer: CashDrawerSession | null = null;
      commit((prev) => {
        createdDrawer = {
          id,
          cashierName,
          status: "open",
          businessDate: businessDateFor(prev.settings.businessDayCutoffHour),
          openingFloatBdt,
          expectedCashBdt: openingFloatBdt,
          countedCashBdt: null,
          varianceBdt: null,
          openedAt: now,
          closedAt: null,
        };
        return { ...prev, cashDrawers: [createdDrawer, ...prev.cashDrawers] };
      });
      if (createdDrawer) {
        const d = createdDrawer as CashDrawerSession;
        enqueueAndFlush([
          {
            id: uid(),
            entityType: "cash_drawer_sessions",
            entityId: d.id,
            operation: "upsert",
            conflictTarget: "id",
            payload: {
              id: d.id,
              cashier_name: d.cashierName,
              status: d.status,
              business_date: d.businessDate,
              opening_float_bdt: d.openingFloatBdt,
              expected_cash_bdt: d.expectedCashBdt,
              opened_at: d.openedAt,
              idempotency_key: makeIdempotencyKey("cash_drawer_sessions", d.id),
            },
          },
        ]);
      }
    },
    [commit, enqueueAndFlush]
  );

  const recordCashMovement = useCallback(
    (drawerSessionId: string, type: CashMovement["type"], amountBdt: number, reasonCode: string, createdBy: string) => {
      const id = uid();
      const now = new Date().toISOString();
      let updatedExpected = 0;
      commit((prev) => {
        const mv: CashMovement = {
          id,
          drawerSessionId,
          type,
          amountBdt,
          reasonCode,
          createdBy,
          createdAt: now,
        };
        const delta = type === "paid_in" ? amountBdt : -amountBdt;
        const cashDrawers = prev.cashDrawers.map((d) => {
          if (d.id !== drawerSessionId) return d;
          updatedExpected = d.expectedCashBdt + delta;
          return { ...d, expectedCashBdt: updatedExpected };
        });
        return { ...prev, cashMovements: [mv, ...prev.cashMovements], cashDrawers };
      });
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "cash_movements",
          entityId: id,
          operation: "insert",
          payload: {
            id,
            drawer_session_id: drawerSessionId,
            type,
            amount_bdt: amountBdt,
            reason_code: reasonCode,
            created_by: createdBy,
            idempotency_key: makeIdempotencyKey("cash_movements", id),
            created_at: now,
          },
        },
        {
          id: uid(),
          entityType: "cash_drawer_sessions",
          entityId: drawerSessionId,
          operation: "update",
          match: { id: drawerSessionId },
          payload: { expected_cash_bdt: updatedExpected },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const blindCloseDrawer = useCallback(
    (drawerSessionId: string, countedCashBdt: number, approvedBy: string) => {
      const now = new Date().toISOString();
      let variance = 0;
      let createdAudit: AuditLogEntry | null = null;
      commit((prev) => {
        const cashDrawers = prev.cashDrawers.map((d) => {
          if (d.id !== drawerSessionId) return d;
          variance = countedCashBdt - d.expectedCashBdt;
          return {
            ...d,
            status: "closed_reconciled" as const,
            countedCashBdt,
            varianceBdt: variance,
            closedAt: now,
            approvedBy,
          };
        });
        const auditRes = appendAudit(prev.auditLogs, {
          actorName: approvedBy,
          actorRole: "cashier",
          actionType: "DRAWER_BLIND_CLOSE",
          entityType: "cash_drawer",
          entityId: drawerSessionId,
          deltaAmountBdt: variance,
          note: `Counted ৳${countedCashBdt}, variance ৳${variance}`,
        });
        createdAudit = auditRes.created;
        return { ...prev, cashDrawers, auditLogs: auditRes.logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "cash_drawer_sessions",
          entityId: drawerSessionId,
          operation: "update",
          match: { id: drawerSessionId },
          payload: {
            status: "closed_reconciled",
            counted_cash_bdt: countedCashBdt,
            variance_bdt: variance,
            closed_at: now,
            approved_by: approvedBy,
          },
        },
      ];
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const generateZReport = useCallback(
    (generatedBy: string) => {
      const id = uid();
      const now = new Date().toISOString();
      let createdReport: ZReport | null = null;
      let createdAudit: AuditLogEntry | null = null;

      commit((prev) => {
        const confirmed = prev.payments.filter((p) => p.status === "confirmed");
        const grossSalesBdt = confirmed.reduce((s, p) => s + p.subtotalBdt, 0);
        const discountsBdt = confirmed.reduce((s, p) => s + p.discountBdt, 0);
        const voidsBdt = Math.abs(
          prev.auditLogs
            .filter((a) => a.actionType === "ITEM_VOID" || a.actionType === "WALKOUT_WRITEOFF")
            .reduce((s, a) => s + a.deltaAmountBdt, 0)
        );
        const vatBdt = confirmed.reduce((s, p) => s + p.vatBdt, 0);
        const serviceChargeBdt = confirmed.reduce((s, p) => s + p.serviceChargeBdt, 0);
        const tipsBdt = confirmed.reduce((s, p) => s + p.tipBdt, 0);
        const cashTotalBdt = confirmed.filter((p) => p.method === "cash").reduce((s, p) => s + p.amountBdt, 0);
        const posTotalBdt = confirmed.filter((p) => p.method === "pos").reduce((s, p) => s + p.amountBdt, 0);
        const digitalTotalBdt = confirmed.filter((p) => p.method === "digital").reduce((s, p) => s + p.amountBdt, 0);
        const seqNum = (prev.zReports[0]?.sequentialZNumber ?? 0) + 1;

        createdReport = {
          id,
          sequentialZNumber: seqNum,
          businessDate: businessDateFor(prev.settings.businessDayCutoffHour),
          grossSalesBdt,
          discountsBdt,
          voidsBdt,
          netSalesBdt: Math.max(0, grossSalesBdt - discountsBdt),
          vatBdt,
          serviceChargeBdt,
          tipsBdt,
          cashTotalBdt,
          posTotalBdt,
          digitalTotalBdt,
          generatedBy,
          lockedAt: now,
        };

        const auditRes = appendAudit(prev.auditLogs, {
          actorName: generatedBy,
          actorRole: "owner",
          actionType: "Z_REPORT_CLOSE",
          entityType: "z_report",
          entityId: id,
          deltaAmountBdt: createdReport.netSalesBdt,
          note: `Locked Z-Report #${seqNum}`,
        });
        createdAudit = auditRes.created;
        return { ...prev, zReports: [createdReport, ...prev.zReports], auditLogs: auditRes.logs };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (createdReport) {
        const z = createdReport as ZReport;
        packets.push({
          id: uid(),
          entityType: "z_reports",
          entityId: z.id,
          operation: "insert",
          payload: {
            id: z.id,
            sequential_z_number: z.sequentialZNumber,
            business_date: z.businessDate,
            gross_sales_bdt: z.grossSalesBdt,
            discounts_bdt: z.discountsBdt,
            voids_bdt: z.voidsBdt,
            net_sales_bdt: z.netSalesBdt,
            vat_bdt: z.vatBdt,
            service_charge_bdt: z.serviceChargeBdt,
            tips_bdt: z.tipsBdt,
            cash_total_bdt: z.cashTotalBdt,
            pos_total_bdt: z.posTotalBdt,
            digital_total_bdt: z.digitalTotalBdt,
            generated_by: z.generatedBy,
            idempotency_key: makeIdempotencyKey("z_reports", z.id),
            locked_at: z.lockedAt,
          },
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  // Admin Menu, Ingredient, BOM & Daypart CRUD
  const upsertMenuItem = useCallback(
    (item: MenuItem) => {
      commit((prev) => {
        const exists = prev.menuItems.some((m) => m.id === item.id);
        return {
          ...prev,
          menuItems: exists
            ? prev.menuItems.map((m) => (m.id === item.id ? item : m))
            : [...prev.menuItems, item],
        };
      });
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "menu_items",
          entityId: item.id,
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id: item.id,
            name: item.name,
            description: item.description,
            category: item.category,
            price_bdt: item.priceBdt,
            cost_bdt: item.costBdt,
            prep_minutes: item.prepMinutes,
            available: item.available,
            station: item.station,
            course: item.course,
            allergen_tags: item.allergenTags,
            modifier_groups: item.modifierGroups,
            dayparts: item.dayparts ?? [],
          },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const deleteMenuItem = useCallback(
    (menuItemId: string) => {
      commit((prev) => ({
        ...prev,
        menuItems: prev.menuItems.filter((m) => m.id !== menuItemId),
        recipeBom: prev.recipeBom.filter((b) => b.menuItemId !== menuItemId),
      }));
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "menu_items",
          entityId: menuItemId,
          operation: "delete",
          match: { id: menuItemId },
          payload: {},
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const upsertIngredient = useCallback(
    (ing: IngredientItem) => {
      commit((prev) => {
        const exists = prev.ingredients.some((i) => i.id === ing.id);
        return {
          ...prev,
          ingredients: exists
            ? prev.ingredients.map((i) => (i.id === ing.id ? ing : i))
            : [...prev.ingredients, ing],
        };
      });
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "ingredients",
          entityId: ing.id,
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id: ing.id,
            name: ing.name,
            unit: ing.unit,
            stock_qty: ing.stockQty,
            low_stock_threshold: ing.lowStockThreshold,
            is_86d: ing.is86d,
          },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const restockIngredient = useCallback(
    (ingredientId: string, addQty: number) => {
      let updatedIng: IngredientItem | null = null;
      const reEnabledMenus: MenuItem[] = [];
      commit((prev) => {
        const ingredients = prev.ingredients.map((i) => {
          if (i.id !== ingredientId) return i;
          const nextQty = Number((i.stockQty + addQty).toFixed(2));
          updatedIng = { ...i, stockQty: nextQty, is86d: nextQty <= 0 };
          return updatedIng;
        });
        const linkedMenuIds = new Set(
          prev.recipeBom.filter((b) => b.ingredientId === ingredientId).map((b) => b.menuItemId)
        );
        const menuItems = prev.menuItems.map((m) => {
          if (linkedMenuIds.has(m.id) && updatedIng && !updatedIng.is86d && !m.available) {
            const nextM = { ...m, available: true };
            reEnabledMenus.push(nextM);
            return nextM;
          }
          return m;
        });
        return { ...prev, ingredients, menuItems };
      });
      if (updatedIng) {
        const ing = updatedIng as IngredientItem;
        enqueueAndFlush([
          {
            id: uid(),
            entityType: "ingredients",
            entityId: ing.id,
            operation: "update",
            match: { id: ing.id },
            payload: { stock_qty: ing.stockQty, is_86d: ing.is86d },
          },
          ...reEnabledMenus.map((m) => ({
            id: uid(),
            entityType: "menu_items" as const,
            entityId: m.id,
            operation: "update" as const,
            match: { id: m.id },
            payload: { available: true },
          })),
        ]);
      }
    },
    [commit, enqueueAndFlush]
  );

  const upsertRecipeBom = useCallback(
    (entry: RecipeBomEntry) => {
      commit((prev) => {
        const filtered = prev.recipeBom.filter(
          (b) => !(b.menuItemId === entry.menuItemId && b.ingredientId === entry.ingredientId)
        );
        return { ...prev, recipeBom: [...filtered, entry] };
      });
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "recipe_bom",
          entityId: `${entry.menuItemId}:${entry.ingredientId}`,
          operation: "upsert",
          conflictTarget: "menu_item_id,ingredient_id",
          payload: {
            menu_item_id: entry.menuItemId,
            ingredient_id: entry.ingredientId,
            qty_per_serving: entry.qtyPerServing,
          },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const removeRecipeBom = useCallback(
    (menuItemId: string, ingredientId: string) => {
      commit((prev) => ({
        ...prev,
        recipeBom: prev.recipeBom.filter(
          (b) => !(b.menuItemId === menuItemId && b.ingredientId === ingredientId)
        ),
      }));
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "recipe_bom",
          entityId: `${menuItemId}:${ingredientId}`,
          operation: "delete",
          match: { menu_item_id: menuItemId, ingredient_id: ingredientId },
          payload: {},
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const upsertDaypart = useCallback(
    (dp: DaypartSchedule) => {
      commit((prev) => ({
        ...prev,
        daypartSchedules: prev.daypartSchedules.some((d) => d.id === dp.id)
          ? prev.daypartSchedules.map((d) => (d.id === dp.id ? dp : d))
          : [...prev.daypartSchedules, dp],
      }));
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "daypart_schedules",
          entityId: dp.id,
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id: dp.id,
            name: dp.name,
            start_time: dp.startTime,
            end_time: dp.endTime,
            days_of_week: dp.daysOfWeek,
            grace_window_minutes: dp.graceWindowMinutes,
            active: dp.active,
          },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const toggleDaypart = useCallback(
    (daypartId: string) => {
      let nextActive = true;
      commit((prev) => ({
        ...prev,
        daypartSchedules: prev.daypartSchedules.map((d) => {
          if (d.id !== daypartId) return d;
          nextActive = !d.active;
          return { ...d, active: nextActive };
        }),
      }));
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "daypart_schedules",
          entityId: daypartId,
          operation: "update",
          match: { id: daypartId },
          payload: { active: nextActive },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const markNotificationsRead = useCallback(() => {
    commit((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [commit]);

  const updateSettings = useCallback(
    (partial: Partial<RestaurantSettings>, actorName = "Owner") => {
      let nextSettings: RestaurantSettings | null = null;
      let createdAudit: AuditLogEntry | null = null;
      commit((prev) => {
        nextSettings = { ...prev.settings, ...partial };
        const auditRes = appendAudit(prev.auditLogs, {
          actorName,
          actorRole: "owner",
          actionType: "SETTINGS_UPDATED",
          entityType: "restaurant_settings",
          entityId: "1",
          deltaAmountBdt: 0,
          note: `Updated settings: ${Object.keys(partial).join(", ")}`,
        });
        createdAudit = auditRes.created;
        return { ...prev, settings: nextSettings, auditLogs: auditRes.logs };
      });
      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [];
      if (nextSettings) {
        const s = nextSettings as RestaurantSettings;
        packets.push({
          id: uid(),
          entityType: "restaurant_settings",
          entityId: "1",
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id: 1,
            name: s.name,
            currency: s.currency,
            vat_pct: s.vatPct,
            service_charge_pct: s.serviceChargePct,
            auto_grat_min_party: s.autoGratMinParty,
            business_day_cutoff_hour: s.businessDayCutoffHour,
            snf_enabled: s.snfEnabled ?? true,
            snf_max_txn_bdt: s.snfMaxTxnBdt ?? 15000,
            allow_manual_key_in: s.allowManualKeyIn ?? false,
          },
        });
      }
      if (createdAudit) {
        packets.push({
          id: uid(),
          entityType: "audit_logs",
          entityId: (createdAudit as AuditLogEntry).id,
          operation: "insert",
          payload: auditToPayload(createdAudit),
        });
      }
      enqueueAndFlush(packets);
    },
    [commit, enqueueAndFlush]
  );

  const setCurrency = useCallback(
    (currency: CurrencyCode) => updateSettings({ currency }, "Staff"),
    [updateSettings]
  );

  const setRestaurantName = useCallback(
    (name: string) => updateSettings({ name }, "Owner"),
    [updateSettings]
  );

  const setStaffingMode = useCallback(
    (staffingMode: StaffingMode) => updateSettings({ staffingMode }, "Manager"),
    [updateSettings]
  );

  const checkoutPosTerminal = useCallback(
    (terminalId: string, waiterName: string, tableNumber: number | null) => {
      const now = new Date().toISOString();
      let updatedTerm: PosTerminal | null = null;
      commit((prev) => ({
        ...prev,
        posTerminals: prev.posTerminals.map((t) => {
          if (t.id !== terminalId) return t;
          updatedTerm = {
            ...t,
            status: "with_waiter",
            assignedWaiter: waiterName,
            tableNumber,
            checkedOutAt: now,
          };
          return updatedTerm;
        }),
      }));
      if (updatedTerm) {
        const term = updatedTerm as PosTerminal;
        enqueueAndFlush([
          {
            id: uid(),
            entityType: "pos_terminals",
            entityId: term.id,
            operation: "upsert",
            conflictTarget: "id",
            payload: {
              id: term.id,
              label: term.label,
              provider: term.provider,
              status: term.status,
              assigned_waiter: term.assignedWaiter,
              table_number: term.tableNumber,
              checked_out_at: term.checkedOutAt,
            },
          },
        ]);
      }
    },
    [commit, enqueueAndFlush]
  );

  const returnPosTerminal = useCallback(
    (terminalId: string) => {
      let updatedTerm: PosTerminal | null = null;
      commit((prev) => ({
        ...prev,
        posTerminals: prev.posTerminals.map((t) => {
          if (t.id !== terminalId) return t;
          updatedTerm = {
            ...t,
            status: "at_desk",
            assignedWaiter: null,
            tableNumber: null,
            checkedOutAt: null,
          };
          return updatedTerm;
        }),
      }));
      if (updatedTerm) {
        const term = updatedTerm as PosTerminal;
        enqueueAndFlush([
          {
            id: uid(),
            entityType: "pos_terminals",
            entityId: term.id,
            operation: "upsert",
            conflictTarget: "id",
            payload: {
              id: term.id,
              label: term.label,
              provider: term.provider,
              status: "at_desk",
              assigned_waiter: null,
              table_number: null,
              checked_out_at: null,
            },
          },
        ]);
      }
    },
    [commit, enqueueAndFlush]
  );

  const claimReadyOrder = useCallback(
    (orderId: string, waiterName: string) => {
      commit((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, claimedByWaiter: waiterName } : o
        ),
      }));
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "orders",
          entityId: orderId,
          operation: "update",
          match: { id: orderId },
          payload: { claimed_by_waiter: waiterName },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const upsertStaffUser = useCallback(
    (user: Omit<StaffUser, "id"> & { id?: string }) => {
      const id = user.id ?? uid();
      const full: StaffUser = { ...user, id };
      commit((prev) => {
        const exists = prev.staffUsers.some((u) => u.id === id);
        return {
          ...prev,
          staffUsers: exists
            ? prev.staffUsers.map((u) => (u.id === id ? full : u))
            : [...prev.staffUsers, full],
        };
      });
      enqueueAndFlush([
        {
          id: uid(),
          entityType: "staff_users",
          entityId: id,
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id,
            name: full.name,
            role: full.role,
            pin_code: full.pinCode,
            station: full.station ?? null,
            active: full.active,
          },
        },
      ]);
    },
    [commit, enqueueAndFlush]
  );

  const dismissSnfConflict = useCallback(
    (packetId: string) => {
      const next = dismissConflictPacket(packetId);
      refreshQueueMetrics(next);
    },
    [refreshQueueMetrics]
  );

  const submitGuestReview = useCallback(
    (tableNumber: number, rating: number, comment?: string): GuestReview => {
      const table = stateRef.current.tables.find((t) => t.tableNumber === tableNumber);
      const review: GuestReview = {
        id: uid(),
        tableNumber,
        sessionId: table?.activeSessionId ?? null,
        rating: Math.min(5, Math.max(1, Math.round(rating))),
        comment: comment?.trim() || null,
        routedTo: rating >= 4 ? "google_reviews" : "manager_recovery",
        resolved: rating >= 4,
        createdAt: new Date().toISOString(),
      };

      let createdNotif: StaffNotification | null = null;
      commit((prev) => {
        let notifications = prev.notifications;
        if (review.routedTo === "manager_recovery") {
          const notifRes = appendNotification(
            prev.notifications,
            "waiter_call",
            tableNumber,
            `URGENT Service Recovery: Table ${String(tableNumber).padStart(2, "0")} rated ${review.rating}★${review.comment ? ` — "${review.comment}"` : ""}`
          );
          notifications = notifRes.notifications;
          createdNotif = notifRes.created;
        }
        return {
          ...prev,
          guestReviews: [review, ...prev.guestReviews].slice(0, 100),
          notifications,
        };
      });

      const packets: Array<Omit<SyncPacket, "sequence" | "attempts" | "status" | "createdAt">> = [
        {
          id: uid(),
          entityType: "guest_reviews",
          entityId: review.id,
          operation: "upsert",
          conflictTarget: "id",
          payload: {
            id: review.id,
            table_number: review.tableNumber,
            session_id: review.sessionId,
            rating: review.rating,
            comment: review.comment,
            routed_to: review.routedTo,
            resolved: review.resolved,
            idempotency_key: makeIdempotencyKey("guest_reviews", review.id),
            created_at: review.createdAt,
          },
        },
      ];
      if (createdNotif) {
        const n = createdNotif as StaffNotification;
        packets.push({
          id: uid(),
          entityType: "staff_notifications",
          entityId: n.id,
          operation: "insert",
          payload: {
            id: n.id,
            type: n.type,
            table_number: n.tableNumber,
            message: n.message,
            read: n.read,
            created_at: n.createdAt,
          },
        });
      }
      enqueueAndFlush(packets);
      return review;
    },
    [commit, enqueueAndFlush]
  );

  return {
    state,
    hydrated,
    isSupabaseConfigured,
    syncStatus,
    pendingSyncCount,
    conflictPackets,
    retrySnfSync: runFlush,
    dismissSnfConflict,
    submitGuestReview,
    checkInTable,
    addToGroupCart,
    adjustGroupCartQty,
    placeOrder,
    selfCancelOrderItem,
    callWaiter,
    updateWaiterCall,
    advanceOrderStatus,
    fireCourse,
    recallOrder,
    bumpStationItem,
    undoBumpItem,
    triggerRefire,
    toggleItem86,
    toggleIngredient86,
    requestPayment,
    confirmPayment,
    advanceTurnoverStatus,
    resetTable,
    mergeTables,
    unmergeTable,
    transferTable,
    handoverTable,
    voidOrderItem,
    writeOffWalkout,
    openCashDrawer,
    recordCashMovement,
    blindCloseDrawer,
    generateZReport,
    markNotificationsRead,
    setCurrency,
    setRestaurantName,
    setStaffingMode,
    checkoutPosTerminal,
    returnPosTerminal,
    claimReadyOrder,
    updateSettings,
    upsertMenuItem,
    deleteMenuItem,
    upsertIngredient,
    restockIngredient,
    upsertRecipeBom,
    removeRecipeBom,
    upsertDaypart,
    toggleDaypart,
    upsertStaffUser,
  };
}
