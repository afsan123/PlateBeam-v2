"use client";

import { useCallback, useEffect, useState } from "react";
import { INITIAL_STATE } from "./seed-data";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  AuditLogEntry,
  CashDrawerSession,
  CashMovement,
  CurrencyCode,
  DiningTable,
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentRequest,
  PlateBeamState,
  RestaurantSettings,
  SplitMode,
  StaffNotification,
  StaffUser,
  TableSession,
  TableStatus,
  WaiterCall,
  ZReport,
} from "./types";

const STORAGE_KEY = "platebeam_v2_state_v2";
const CHANNEL_NAME = "platebeam_v2_sync_v2";

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function uuidOrNull(val?: string | null): string | null {
  if (!val) return null;
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(val) ? val : null;
}

function readLocalState(): PlateBeamState {
  if (typeof window === "undefined") return INITIAL_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<PlateBeamState>;
    if (!parsed.tables || !Array.isArray(parsed.tables)) return INITIAL_STATE;
    return {
      ...INITIAL_STATE,
      ...parsed,
      settings: { ...INITIAL_STATE.settings, ...(parsed.settings ?? {}) },
      menuItems: parsed.menuItems?.length ? parsed.menuItems : INITIAL_STATE.menuItems,
      ingredients: parsed.ingredients?.length ? parsed.ingredients : INITIAL_STATE.ingredients,
      recipeBom: parsed.recipeBom?.length ? parsed.recipeBom : INITIAL_STATE.recipeBom,
      staffUsers: parsed.staffUsers?.length ? parsed.staffUsers : INITIAL_STATE.staffUsers,
    };
  } catch {
    return INITIAL_STATE;
  }
}

function writeLocalState(next: PlateBeamState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

async function syncSettingsToSupabase(settings: RestaurantSettings) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("restaurant_settings").upsert({
    id: "default",
    name: settings.name,
    currency: settings.currency,
    vat_pct: settings.vatPct,
    service_charge_pct: settings.serviceChargePct,
    auto_grat_min_party: settings.autoGratMinParty,
    business_day_cutoff_hour: settings.businessDayCutoffHour,
    updated_at: new Date().toISOString(),
  });
}

async function syncTableToSupabase(t: DiningTable) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("dining_tables").upsert(
    {
      table_number: t.tableNumber,
      label: t.label,
      capacity: t.capacity,
      section: t.section,
      status: t.status,
      guest_count: t.guestCount,
      assigned_waiter: t.assignedWaiter,
      seated_at: t.seatedAt,
      active_session_id: uuidOrNull(t.activeSessionId),
      merged_into_table: t.mergedIntoTable ?? null,
      departed_dirty_at: t.departedDirtyAt ?? null,
      ready_at: t.readyAt ?? null,
    },
    { onConflict: "table_number" }
  );
}

async function appendAuditToSupabase(entry: AuditLogEntry) {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from("audit_logs").insert({
    actor_name: entry.actorName,
    actor_role: entry.actorRole,
    authorizer_name: entry.authorizerName ?? null,
    action_type: entry.actionType,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    delta_amount_bdt: entry.deltaAmountBdt,
    reason_code: entry.reasonCode ?? null,
    note: entry.note ?? null,
    occurred_at: entry.occurredAt,
  });
}

export function usePlateBeamStore() {
  const [state, setState] = useState<PlateBeamState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);

  const commit = useCallback((updater: (prev: PlateBeamState) => PlateBeamState) => {
    setState((prev) => {
      const next = updater(prev);
      writeLocalState(next);
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.postMessage({ type: "STATE_SYNC", payload: next });
        ch.close();
      }
      return next;
    });
  }, []);

  useEffect(() => {
    setState(readLocalState());
    setHydrated(true);

    let bc: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (event) => {
        if (event.data?.type === "STATE_SYNC" && event.data.payload) {
          setState(event.data.payload as PlateBeamState);
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as PlateBeamState);
        } catch {
          // ignore malformed storage
        }
      }
    };
    window.addEventListener("storage", onStorage);

    const sb = getSupabaseClient();
    if (sb) {
      // Hydrate initial menu/settings/tables/staff from Supabase if present
      void (async () => {
        try {
          const [settingsRes, tablesRes, menuRes, ingRes, staffRes] = await Promise.all([
            sb.from("restaurant_settings").select("*").eq("id", "default").maybeSingle(),
            sb.from("dining_tables").select("*").order("table_number", { ascending: true }),
            sb.from("menu_items").select("*"),
            sb.from("ingredients").select("*"),
            sb.from("staff_users").select("*"),
          ]);

          commit((prev) => {
            const next = { ...prev };
            if (settingsRes.data) {
              next.settings = {
                name: settingsRes.data.name ?? prev.settings.name,
                currency: (settingsRes.data.currency as CurrencyCode) ?? prev.settings.currency,
                vatPct: Number(settingsRes.data.vat_pct ?? prev.settings.vatPct),
                serviceChargePct: Number(settingsRes.data.service_charge_pct ?? prev.settings.serviceChargePct),
                autoGratMinParty: Number(settingsRes.data.auto_grat_min_party ?? prev.settings.autoGratMinParty),
                businessDayCutoffHour: Number(settingsRes.data.business_day_cutoff_hour ?? prev.settings.businessDayCutoffHour),
              };
            }
            if (tablesRes.data && tablesRes.data.length > 0 && prev.orders.length === 0) {
              next.tables = tablesRes.data.map((r) => ({
                tableNumber: r.table_number,
                label: r.label,
                capacity: r.capacity,
                section: r.section ?? "Main Hall",
                status: r.status as TableStatus,
                guestCount: r.guest_count,
                assignedWaiter: r.assigned_waiter,
                seatedAt: r.seated_at,
                activeSessionId: r.active_session_id,
                mergedIntoTable: r.merged_into_table,
                departedDirtyAt: r.departed_dirty_at,
                readyAt: r.ready_at,
              }));
            }
            if (menuRes.data && menuRes.data.length > 0) {
              next.menuItems = prev.menuItems.map((localItem) => {
                const remote = menuRes.data.find((m) => m.id === localItem.id);
                if (!remote) return localItem;
                return {
                  ...localItem,
                  name: remote.name ?? localItem.name,
                  priceBdt: Number(remote.price_bdt ?? localItem.priceBdt),
                  available: typeof remote.available === "boolean" ? remote.available : localItem.available,
                };
              });
            }
            if (ingRes.data && ingRes.data.length > 0) {
              next.ingredients = ingRes.data.map((i) => ({
                id: i.id,
                name: i.name,
                unit: i.unit,
                stockQty: Number(i.stock_qty),
                lowStockThreshold: Number(i.low_stock_threshold),
                is86d: Boolean(i.is_86d),
              }));
            }
            if (staffRes.data && staffRes.data.length > 0) {
              next.staffUsers = staffRes.data.map((s) => ({
                id: s.id,
                name: s.name,
                role: s.role,
                pinCode: s.pin_code,
                station: s.station,
                active: s.active,
              }));
            }
            return next;
          });
        } catch {
          // Graceful fallback to local state
        }
      })();
    }

    const channel = sb
      ? sb
          .channel("platebeam-live-v2")
          .on("broadcast", { event: "state-update" }, ({ payload }) => {
            if (payload) {
              setState(payload as PlateBeamState);
              writeLocalState(payload as PlateBeamState);
            }
          })
          .subscribe()
      : null;

    return () => {
      bc?.close();
      window.removeEventListener("storage", onStorage);
      if (channel && sb) sb.removeChannel(channel);
    };
  }, [commit]);

  const broadcastSupabase = useCallback((next: PlateBeamState) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    sb.channel("platebeam-live-v2").send({
      type: "broadcast",
      event: "state-update",
      payload: next,
    });
  }, []);

  const updateAndSync = useCallback(
    (updater: (prev: PlateBeamState) => PlateBeamState) => {
      commit((prev) => {
        const next = updater(prev);
        broadcastSupabase(next);
        return next;
      });
    },
    [commit, broadcastSupabase]
  );

  // 1. Customer QR Check-in (creates TableSession with rotating token)
  const checkInTable = useCallback(
    (tableNumber: number, guestCount: number, sourceType: "walk_in" | "waitlist" | "reservation" = "walk_in") => {
      const now = new Date().toISOString();
      const waiters = ["Karim", "Nadia", "Rafi"];
      const assigned = waiters[(tableNumber - 1) % waiters.length];
      const sessionId = uid("sess");
      const sessionToken = Math.random().toString(36).slice(2, 8).toUpperCase();

      updateAndSync((prev) => {
        const existingSession = prev.sessions.find(
          (s) => s.tableNumber === tableNumber && s.status === "active"
        );
        const activeSession: TableSession = existingSession
          ? { ...existingSession, guestCount }
          : {
              id: sessionId,
              tableNumber,
              sessionToken,
              guestCount,
              sourceType,
              assignedWaiter: assigned,
              vipFlags: [],
              allergenFlags: [],
              status: "active",
              seatedAt: now,
            };

        const tables: DiningTable[] = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          const updated: DiningTable = {
            ...t,
            status: "seated",
            guestCount,
            assignedWaiter: assigned,
            seatedAt: t.seatedAt ?? now,
            activeSessionId: activeSession.id,
          };
          void syncTableToSupabase(updated);
          return updated;
        });

        const notif: StaffNotification = {
          id: uid("notif"),
          type: "arrival",
          tableNumber,
          message: `Table ${tableNumber} — ${guestCount} ${guestCount === 1 ? "Guest" : "Guests"} arrived (Assigned: ${assigned})`,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          tables,
          sessions: existingSession
            ? prev.sessions.map((s) => (s.id === existingSession.id ? activeSession : s))
            : [activeSession, ...prev.sessions],
          notifications: [notif, ...prev.notifications].slice(0, 60),
        };
      });
    },
    [updateAndSync]
  );

  // 2. Place Order (with Modifiers, Seat Tags, Allergies, Auto-86 BOM decrement)
  const placeOrder = useCallback(
    (
      tableNumber: number,
      items: Array<
        Omit<
          OrderItem,
          "id" | "itemStatus" | "ticketType" | "createdAt"
        > & { id?: string }
      >,
      courseNumber = 1
    ) => {
      if (items.length === 0) return;
      const now = new Date().toISOString();

      updateAndSync((prev) => {
        const orderId = uid("ord");
        const activeSession = prev.sessions.find(
          (s) => s.tableNumber === tableNumber && s.status === "active"
        );

        const normalizedItems: OrderItem[] = items.map((i) => ({
          ...i,
          id: i.id ?? uid("oi"),
          itemStatus: "active",
          ticketType: "standard",
          createdAt: now,
        }));

        const totalBdt = normalizedItems.reduce(
          (sum, item) =>
            sum + (item.unitPriceBdt + (item.modifierUpchargeBdt || 0)) * item.quantity,
          0
        );

        const newOrder: Order = {
          id: orderId,
          tableNumber,
          sessionId: activeSession?.id ?? null,
          status: "ordered",
          courseNumber,
          courseStatus: "fired",
          items: normalizedItems,
          totalBdt,
          firedAt: now,
          createdAt: now,
        };

        // Decrement ingredient stock via recipeBom & auto-86 if depleted
        const nextIngredients = prev.ingredients.map((ing) => {
          let used = 0;
          for (const oi of normalizedItems) {
            const bom = prev.recipeBom.find(
              (b) => b.menuItemId === oi.menuItemId && b.ingredientId === ing.id
            );
            if (bom) used += bom.qtyPerServing * oi.quantity;
          }
          if (used === 0) return ing;
          const nextQty = Math.max(0, ing.stockQty - used);
          return {
            ...ing,
            stockQty: nextQty,
            is86d: nextQty <= 0 ? true : ing.is86d,
          };
        });

        const depletedIds = new Set(
          nextIngredients.filter((i) => i.is86d).map((i) => i.id)
        );
        const nextMenuItems = prev.menuItems.map((m) => {
          const usesDepleted = prev.recipeBom.some(
            (b) => b.menuItemId === m.id && depletedIds.has(b.ingredientId)
          );
          return usesDepleted ? { ...m, available: false } : m;
        });

        const hasSevereAllergy = normalizedItems.some(
          (i) => i.allergySeverity === "severe_allergy"
        );

        const tables: DiningTable[] = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          const updated: DiningTable = {
            ...t,
            status: t.status === "seated" || t.status === "available" ? "ordered" : t.status,
          };
          void syncTableToSupabase(updated);
          return updated;
        });

        const summary = normalizedItems.map((i) => `${i.quantity}× ${i.name}`).join(", ");
        const notif: StaffNotification = {
          id: uid("notif"),
          type: "order",
          tableNumber,
          message: `Table ${tableNumber} ${hasSevereAllergy ? "⚠ ALLERGY " : ""}order: ${summary}`,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          tables,
          ingredients: nextIngredients,
          menuItems: nextMenuItems,
          orders: [newOrder, ...prev.orders],
          notifications: [notif, ...prev.notifications].slice(0, 60),
        };
      });
    },
    [updateAndSync]
  );

  // 3. 45-second Self-Cancel Window (Customer)
  const selfCancelOrderItem = useCallback(
    (orderId: string, itemId: string) => {
      updateAndSync((prev) => {
        const orders = prev.orders.map((o) => {
          if (o.id !== orderId || o.status !== "ordered") return o;
          const nextItems = o.items.map((it) =>
            it.id === itemId ? { ...it, itemStatus: "cancelled" as const } : it
          );
          const nextTotal = nextItems
            .filter((it) => it.itemStatus !== "cancelled" && it.itemStatus !== "voided")
            .reduce(
              (s, it) => s + (it.unitPriceBdt + (it.modifierUpchargeBdt || 0)) * it.quantity,
              0
            );
          return { ...o, items: nextItems, totalBdt: nextTotal };
        });
        return { ...prev, orders };
      });
    },
    [updateAndSync]
  );

  // 4. Call Waiter
  const callWaiter = useCallback(
    (tableNumber: number, reason = "Table Assistance") => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const newCall: WaiterCall = {
          id: uid("call"),
          tableNumber,
          reason,
          status: "pending",
          createdAt: now,
        };
        const notif: StaffNotification = {
          id: uid("notif"),
          type: "waiter_call",
          tableNumber,
          message: `Table ${tableNumber} called waiter: ${reason}`,
          read: false,
          createdAt: now,
        };
        return {
          ...prev,
          waiterCalls: [newCall, ...prev.waiterCalls],
          notifications: [notif, ...prev.notifications].slice(0, 60),
        };
      });
    },
    [updateAndSync]
  );

  const updateWaiterCall = useCallback(
    (callId: string, status: WaiterCall["status"]) => {
      updateAndSync((prev) => ({
        ...prev,
        waiterCalls: prev.waiterCalls.map((c) => (c.id === callId ? { ...c, status } : c)),
      }));
    },
    [updateAndSync]
  );

  // 5. Kitchen / Order Lifecycle & KDS Bump / Recall / 86
  const advanceOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        let targetTable = 0;
        const orders = prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          targetTable = o.tableNumber;
          return {
            ...o,
            status,
            courseStatus:
              status === "ready"
                ? ("ready_at_pass" as const)
                : status === "served"
                ? ("bumped" as const)
                : o.courseStatus,
            bumpedAt: status === "served" ? now : o.bumpedAt,
          };
        });

        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== targetTable) return t;
          if (t.status === "payment_requested" || t.status === "paid") return t;
          const updated: DiningTable = { ...t, status: status as TableStatus };
          void syncTableToSupabase(updated);
          return updated;
        });

        return { ...prev, orders, tables };
      });
    },
    [updateAndSync]
  );

  const bumpStationItem = useCallback(
    (orderId: string, itemId: string) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        let targetTable = 0;
        const orders = prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          targetTable = o.tableNumber;
          const items = o.items.map((it) =>
            it.id === itemId
              ? { ...it, itemStatus: "station_bumped" as const, stationBumpedAt: now }
              : it
          );
          const allActiveBumped = items
            .filter((it) => it.itemStatus !== "cancelled" && it.itemStatus !== "voided")
            .every((it) => it.itemStatus === "station_bumped" || it.itemStatus === "expo_bumped");

          return {
            ...o,
            items,
            status: allActiveBumped ? ("ready" as OrderStatus) : ("preparing" as OrderStatus),
            courseStatus: allActiveBumped ? ("ready_at_pass" as const) : o.courseStatus,
          };
        });

        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== targetTable) return t;
          if (t.status === "payment_requested" || t.status === "paid") return t;
          const orderForTable = orders.find((o) => o.id === orderId);
          const nextStatus = orderForTable?.status === "ready" ? "ready" : "preparing";
          return { ...t, status: nextStatus as TableStatus };
        });

        return { ...prev, orders, tables };
      });
    },
    [updateAndSync]
  );

  const undoBumpItem = useCallback(
    (orderId: string, itemId: string) => {
      updateAndSync((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            status: "preparing",
            courseStatus: "fired",
            items: o.items.map((it) =>
              it.id === itemId ? { ...it, itemStatus: "active", stationBumpedAt: null } : it
            ),
          };
        }),
      }));
    },
    [updateAndSync]
  );

  const triggerRefire = useCallback(
    (orderId: string, itemId: string, reasonCode: string, actorName: string) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const origOrder = prev.orders.find((o) => o.id === orderId);
        const origItem = origOrder?.items.find((i) => i.id === itemId);
        if (!origOrder || !origItem) return prev;

        const refireOrder: Order = {
          id: uid("ord"),
          tableNumber: origOrder.tableNumber,
          sessionId: origOrder.sessionId,
          status: "preparing",
          courseNumber: origOrder.courseNumber,
          courseStatus: "fired",
          items: [
            {
              ...origItem,
              id: uid("oi"),
              unitPriceBdt: 0,
              modifierUpchargeBdt: 0,
              itemStatus: "active",
              ticketType: "refire",
              reasonCode,
              stationBumpedAt: null,
              createdAt: now,
            },
          ],
          totalBdt: 0,
          firedAt: now,
          createdAt: now,
        };

        const audit: AuditLogEntry = {
          id: uid("aud"),
          actorName,
          actorRole: "expo",
          actionType: "KITCHEN_REFIRE",
          entityType: "order_item",
          entityId: itemId,
          deltaAmountBdt: 0,
          reasonCode,
          note: `Refire ${origItem.name} for Table ${origOrder.tableNumber}`,
          occurredAt: now,
        };
        void appendAuditToSupabase(audit);

        return {
          ...prev,
          orders: [refireOrder, ...prev.orders],
          auditLogs: [audit, ...prev.auditLogs].slice(0, 100),
        };
      });
    },
    [updateAndSync]
  );

  const toggleItem86 = useCallback(
    (menuItemId: string, actorName = "Kitchen") => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const target = prev.menuItems.find((m) => m.id === menuItemId);
        if (!target) return prev;
        const nextAvailable = !target.available;
        const sb = getSupabaseClient();
        if (sb) {
          void sb.from("menu_items").update({ available: nextAvailable }).eq("id", menuItemId);
        }
        const notif: StaffNotification = {
          id: uid("notif"),
          type: "kitchen_86",
          tableNumber: 0,
          message: `${actorName} marked "${target.name}" as ${nextAvailable ? "AVAILABLE" : "86'd (OUT OF STOCK)"}`,
          read: false,
          createdAt: now,
        };
        return {
          ...prev,
          menuItems: prev.menuItems.map((m) =>
            m.id === menuItemId ? { ...m, available: nextAvailable } : m
          ),
          notifications: [notif, ...prev.notifications].slice(0, 60),
        };
      });
    },
    [updateAndSync]
  );

  const toggleIngredient86 = useCallback(
    (ingredientId: string, actorName = "Kitchen") => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const nextIngredients = prev.ingredients.map((i) =>
          i.id === ingredientId ? { ...i, is86d: !i.is86d } : i
        );
        const depletedIds = new Set(nextIngredients.filter((i) => i.is86d).map((i) => i.id));
        const nextMenuItems = prev.menuItems.map((m) => {
          const usesBom = prev.recipeBom.some((b) => b.menuItemId === m.id && b.ingredientId === ingredientId);
          if (!usesBom) return m;
          const anyDepleted = prev.recipeBom.some(
            (b) => b.menuItemId === m.id && depletedIds.has(b.ingredientId)
          );
          return { ...m, available: !anyDepleted };
        });

        const ing = nextIngredients.find((i) => i.id === ingredientId);
        const notif: StaffNotification = {
          id: uid("notif"),
          type: "kitchen_86",
          tableNumber: 0,
          message: `${actorName} ${ing?.is86d ? "86'd" : "restored"} ingredient "${ing?.name}" (auto-synced menu)`,
          read: false,
          createdAt: now,
        };
        return {
          ...prev,
          ingredients: nextIngredients,
          menuItems: nextMenuItems,
          notifications: [notif, ...prev.notifications].slice(0, 60),
        };
      });
    },
    [updateAndSync]
  );

  // 6. Billing & Settlement (Full, Split Equal, Split by Item, VAT/Service/Tip)
  const requestPayment = useCallback(
    (
      tableNumber: number,
      method: PaymentMethod,
      amountBdt: number,
      receiptRequested: boolean,
      reference?: string,
      extras?: {
        splitMode?: SplitMode;
        subtotalBdt?: number;
        vatBdt?: number;
        serviceChargeBdt?: number;
        discountBdt?: number;
        tipBdt?: number;
        itemIds?: string[];
      }
    ) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const isDigital = method === "digital";
        const newPayment: PaymentRequest = {
          id: uid("pay"),
          tableNumber,
          method,
          splitMode: extras?.splitMode ?? "full",
          amountBdt,
          subtotalBdt: extras?.subtotalBdt ?? amountBdt,
          vatBdt: extras?.vatBdt ?? 0,
          serviceChargeBdt: extras?.serviceChargeBdt ?? 0,
          discountBdt: extras?.discountBdt ?? 0,
          tipBdt: extras?.tipBdt ?? 0,
          itemIds: extras?.itemIds ?? [],
          status: isDigital ? "confirmed" : "requested",
          receiptRequested,
          reference: reference ?? (isDigital ? `DIGI-${Math.floor(100000 + Math.random() * 900000)}` : null),
          confirmedBy: isDigital ? "Digital Gateway" : null,
          confirmedAt: isDigital ? now : null,
          createdAt: now,
        };

        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          const updated: DiningTable = {
            ...t,
            status: isDigital && (extras?.splitMode ?? "full") === "full" ? "paid" : "payment_requested",
          };
          void syncTableToSupabase(updated);
          return updated;
        });

        const methodLabel =
          method === "cash"
            ? "Cash (Receipt Requested)"
            : method === "pos"
            ? "POS Card Machine"
            : `Digital Pay (${newPayment.reference})`;

        const notif: StaffNotification = {
          id: uid("notif"),
          type: isDigital ? "payment_confirmed" : "payment_request",
          tableNumber,
          message: `Table ${tableNumber} ${isDigital ? "paid via" : "requests"} ${methodLabel}`,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          tables,
          payments: [newPayment, ...prev.payments],
          notifications: [notif, ...prev.notifications].slice(0, 60),
        };
      });
    },
    [updateAndSync]
  );

  const confirmPayment = useCallback(
    (paymentId: string, confirmedBy = "Cashier") => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        let targetTable = 0;
        let cashAmount = 0;
        const payments = prev.payments.map((p) => {
          if (p.id !== paymentId) return p;
          targetTable = p.tableNumber;
          if (p.method === "cash" && p.status !== "confirmed") {
            cashAmount = p.amountBdt;
          }
          return {
            ...p,
            status: "confirmed" as const,
            confirmedBy,
            confirmedAt: now,
          };
        });

        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== targetTable) return t;
          const updated: DiningTable = { ...t, status: "paid" };
          void syncTableToSupabase(updated);
          return updated;
        });

        // Credit open cash drawer if cash tender
        const cashDrawers =
          cashAmount > 0
            ? prev.cashDrawers.map((d) =>
                d.status === "open"
                  ? { ...d, expectedCashBdt: d.expectedCashBdt + cashAmount }
                  : d
              )
            : prev.cashDrawers;

        const notif: StaffNotification = {
          id: uid("notif"),
          type: "payment_confirmed",
          tableNumber: targetTable,
          message: `Table ${targetTable} payment confirmed by ${confirmedBy}`,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          tables,
          payments,
          cashDrawers,
          notifications: [notif, ...prev.notifications].slice(0, 60),
        };
      });
    },
    [updateAndSync]
  );

  // 7. Table Turnover (DIRTY -> BUSSING -> CLEANING -> AVAILABLE), Transfer, Merge, Handover
  const advanceTurnoverStatus = useCallback(
    (tableNumber: number, nextStatus: "dirty" | "bussing" | "cleaning" | "available") => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const isAvailable = nextStatus === "available";
        const tables = prev.tables.map((t) => {
          if (t.tableNumber !== tableNumber) return t;
          const updated: DiningTable = {
            ...t,
            status: nextStatus,
            guestCount: isAvailable ? 0 : t.guestCount,
            seatedAt: isAvailable ? null : t.seatedAt,
            activeSessionId: isAvailable ? null : t.activeSessionId,
            mergedIntoTable: isAvailable ? null : t.mergedIntoTable,
            departedDirtyAt: nextStatus === "dirty" ? now : isAvailable ? null : t.departedDirtyAt,
            readyAt: isAvailable ? now : t.readyAt,
          };
          void syncTableToSupabase(updated);
          return updated;
        });

        return {
          ...prev,
          tables,
          orders: isAvailable ? prev.orders.filter((o) => o.tableNumber !== tableNumber) : prev.orders,
          waiterCalls: isAvailable
            ? prev.waiterCalls.filter((c) => c.tableNumber !== tableNumber)
            : prev.waiterCalls,
          payments: isAvailable
            ? prev.payments.filter((p) => p.tableNumber !== tableNumber)
            : prev.payments,
          sessions: isAvailable
            ? prev.sessions.map((s) =>
                s.tableNumber === tableNumber && s.status !== "closed"
                  ? { ...s, status: "closed", closedAt: now }
                  : s
              )
            : prev.sessions,
        };
      });
    },
    [updateAndSync]
  );

  const resetTable = useCallback(
    (tableNumber: number) => {
      advanceTurnoverStatus(tableNumber, "available");
    },
    [advanceTurnoverStatus]
  );

  const transferTable = useCallback(
    (fromTable: number, toTable: number, actorName = "Host") => {
      if (fromTable === toTable) return;
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const source = prev.tables.find((t) => t.tableNumber === fromTable);
        const dest = prev.tables.find((t) => t.tableNumber === toTable);
        if (!source || !dest || dest.status !== "available") return prev;

        const tables = prev.tables.map((t) => {
          if (t.tableNumber === toTable) {
            return {
              ...t,
              status: source.status,
              guestCount: source.guestCount,
              assignedWaiter: source.assignedWaiter,
              seatedAt: source.seatedAt,
              activeSessionId: source.activeSessionId,
            };
          }
          if (t.tableNumber === fromTable) {
            return {
              ...t,
              status: "dirty" as TableStatus,
              guestCount: 0,
              seatedAt: null,
              activeSessionId: null,
              departedDirtyAt: now,
            };
          }
          return t;
        });

        const audit: AuditLogEntry = {
          id: uid("aud"),
          actorName,
          actorRole: "host",
          actionType: "TABLE_TRANSFER",
          entityType: "dining_table",
          entityId: `${fromTable}->${toTable}`,
          deltaAmountBdt: 0,
          reasonCode: "GUEST_REQUEST",
          note: `Transferred Table ${fromTable} to Table ${toTable}`,
          occurredAt: now,
        };
        void appendAuditToSupabase(audit);

        return {
          ...prev,
          tables,
          orders: prev.orders.map((o) =>
            o.tableNumber === fromTable ? { ...o, tableNumber: toTable } : o
          ),
          waiterCalls: prev.waiterCalls.map((c) =>
            c.tableNumber === fromTable ? { ...c, tableNumber: toTable } : c
          ),
          payments: prev.payments.map((p) =>
            p.tableNumber === fromTable ? { ...p, tableNumber: toTable } : p
          ),
          auditLogs: [audit, ...prev.auditLogs].slice(0, 100),
        };
      });
    },
    [updateAndSync]
  );

  const handoverTable = useCallback(
    (tableNumber: number, toWaiter: string, fromWaiter: string) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const tables = prev.tables.map((t) =>
          t.tableNumber === tableNumber ? { ...t, assignedWaiter: toWaiter } : t
        );
        const audit: AuditLogEntry = {
          id: uid("aud"),
          actorName: fromWaiter,
          actorRole: "waiter",
          authorizerName: toWaiter,
          actionType: "SHIFT_HANDOVER",
          entityType: "dining_table",
          entityId: String(tableNumber),
          deltaAmountBdt: 0,
          reasonCode: "SHIFT_CHANGE",
          note: `Table ${tableNumber} handed over: ${fromWaiter} → ${toWaiter}`,
          occurredAt: now,
        };
        void appendAuditToSupabase(audit);
        return {
          ...prev,
          tables,
          auditLogs: [audit, ...prev.auditLogs].slice(0, 100),
        };
      });
    },
    [updateAndSync]
  );

  // 8. Manager Overrides: Void Item, Walkout Write-Off, Cash Drawer, Z-Report
  const voidOrderItem = useCallback(
    (orderId: string, itemId: string, reasonCode: string, actorName: string, authorizerName: string) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        let delta = 0;
        const orders = prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const items = o.items.map((it) => {
            if (it.id !== itemId) return it;
            delta = (it.unitPriceBdt + (it.modifierUpchargeBdt || 0)) * it.quantity;
            return { ...it, itemStatus: "voided" as const, reasonCode };
          });
          const nextTotal = items
            .filter((it) => it.itemStatus !== "voided" && it.itemStatus !== "cancelled")
            .reduce(
              (s, it) => s + (it.unitPriceBdt + (it.modifierUpchargeBdt || 0)) * it.quantity,
              0
            );
          return { ...o, items, totalBdt: nextTotal };
        });

        const audit: AuditLogEntry = {
          id: uid("aud"),
          actorName,
          actorRole: "staff",
          authorizerName,
          actionType: "POST_FIRE_VOID",
          entityType: "order_item",
          entityId: itemId,
          deltaAmountBdt: -delta,
          reasonCode,
          note: `Voided item on order ${orderId}`,
          occurredAt: now,
        };
        void appendAuditToSupabase(audit);

        return {
          ...prev,
          orders,
          auditLogs: [audit, ...prev.auditLogs].slice(0, 100),
        };
      });
    },
    [updateAndSync]
  );

  const writeOffWalkout = useCallback(
    (tableNumber: number, actorName: string, authorizerName: string) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const unpaidTotal = prev.orders
          .filter((o) => o.tableNumber === tableNumber)
          .reduce((s, o) => s + o.totalBdt, 0);

        const audit: AuditLogEntry = {
          id: uid("aud"),
          actorName,
          actorRole: "manager",
          authorizerName,
          actionType: "WALKOUT_WRITEOFF",
          entityType: "dining_table",
          entityId: String(tableNumber),
          deltaAmountBdt: -unpaidTotal,
          reasonCode: "WALKOUT",
          note: `Table ${tableNumber} closed as Walkout write-off`,
          occurredAt: now,
        };
        void appendAuditToSupabase(audit);

        return {
          ...prev,
          tables: prev.tables.map((t) =>
            t.tableNumber === tableNumber
              ? { ...t, status: "dirty", guestCount: 0, departedDirtyAt: now }
              : t
          ),
          orders: prev.orders.filter((o) => o.tableNumber !== tableNumber),
          auditLogs: [audit, ...prev.auditLogs].slice(0, 100),
        };
      });
    },
    [updateAndSync]
  );

  const openCashDrawer = useCallback(
    (cashierName: string, openingFloatBdt: number) => {
      const now = new Date().toISOString();
      const drawer: CashDrawerSession = {
        id: uid("drw"),
        cashierName,
        status: "open",
        businessDate: now.slice(0, 10),
        openingFloatBdt,
        expectedCashBdt: openingFloatBdt,
        countedCashBdt: null,
        varianceBdt: null,
        openedAt: now,
        closedAt: null,
      };
      updateAndSync((prev) => ({
        ...prev,
        cashDrawers: [drawer, ...prev.cashDrawers],
      }));
    },
    [updateAndSync]
  );

  const recordCashMovement = useCallback(
    (
      drawerSessionId: string,
      type: CashMovement["type"],
      amountBdt: number,
      reasonCode: string,
      note: string,
      createdBy: string
    ) => {
      const now = new Date().toISOString();
      const move: CashMovement = {
        id: uid("cm"),
        drawerSessionId,
        type,
        amountBdt,
        reasonCode,
        note,
        createdBy,
        createdAt: now,
      };
      updateAndSync((prev) => ({
        ...prev,
        cashMovements: [move, ...prev.cashMovements],
        cashDrawers: prev.cashDrawers.map((d) => {
          if (d.id !== drawerSessionId) return d;
          const delta = type === "paid_in" ? amountBdt : -amountBdt;
          return { ...d, expectedCashBdt: d.expectedCashBdt + delta };
        }),
      }));
    },
    [updateAndSync]
  );

  const blindCloseDrawer = useCallback(
    (drawerSessionId: string, countedCashBdt: number, approvedBy: string) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        let variance = 0;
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
        const audit: AuditLogEntry = {
          id: uid("aud"),
          actorName: approvedBy,
          actorRole: "cashier",
          actionType: "BLIND_DRAWER_CLOSE",
          entityType: "cash_drawer",
          entityId: drawerSessionId,
          deltaAmountBdt: variance,
          reasonCode: variance === 0 ? "BALANCED" : "VARIANCE",
          note: `Blind count submitted: counted ${countedCashBdt}, variance ${variance}`,
          occurredAt: now,
        };
        void appendAuditToSupabase(audit);
        return {
          ...prev,
          cashDrawers,
          auditLogs: [audit, ...prev.auditLogs].slice(0, 100),
        };
      });
    },
    [updateAndSync]
  );

  const generateZReport = useCallback(
    (generatedBy: string) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const confirmed = prev.payments.filter((p) => p.status === "confirmed");
        const cashTotalBdt = confirmed
          .filter((p) => p.method === "cash")
          .reduce((s, p) => s + p.amountBdt, 0);
        const posTotalBdt = confirmed
          .filter((p) => p.method === "pos")
          .reduce((s, p) => s + p.amountBdt, 0);
        const digitalTotalBdt = confirmed
          .filter((p) => p.method === "digital")
          .reduce((s, p) => s + p.amountBdt, 0);
        const vatBdt = confirmed.reduce((s, p) => s + p.vatBdt, 0);
        const serviceChargeBdt = confirmed.reduce((s, p) => s + p.serviceChargeBdt, 0);
        const tipsBdt = confirmed.reduce((s, p) => s + p.tipBdt, 0);
        const discountsBdt = confirmed.reduce((s, p) => s + p.discountBdt, 0);
        const voidsBdt = Math.abs(
          prev.auditLogs
            .filter((a) => a.actionType === "POST_FIRE_VOID" || a.actionType === "WALKOUT_WRITEOFF")
            .reduce((s, a) => s + a.deltaAmountBdt, 0)
        );
        const grossSalesBdt = cashTotalBdt + posTotalBdt + digitalTotalBdt;

        const z: ZReport = {
          id: uid("zrep"),
          sequentialZNumber: prev.zReports.length + 1,
          businessDate: now.slice(0, 10),
          grossSalesBdt,
          discountsBdt,
          voidsBdt,
          netSalesBdt: Math.max(0, grossSalesBdt - vatBdt - serviceChargeBdt - tipsBdt),
          vatBdt,
          serviceChargeBdt,
          tipsBdt,
          cashTotalBdt,
          posTotalBdt,
          digitalTotalBdt,
          generatedBy,
          lockedAt: now,
        };
        return {
          ...prev,
          zReports: [z, ...prev.zReports],
        };
      });
    },
    [updateAndSync]
  );

  // 9. Settings & Admin CRUD
  const markNotificationsRead = useCallback(() => {
    updateAndSync((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [updateAndSync]);

  const setCurrency = useCallback(
    (currency: CurrencyCode) => {
      updateAndSync((prev) => {
        const settings = { ...prev.settings, currency };
        void syncSettingsToSupabase(settings);
        return { ...prev, settings };
      });
    },
    [updateAndSync]
  );

  const setRestaurantName = useCallback(
    (name: string) => {
      updateAndSync((prev) => {
        const settings = { ...prev.settings, name };
        void syncSettingsToSupabase(settings);
        return { ...prev, settings };
      });
    },
    [updateAndSync]
  );

  const updateSettings = useCallback(
    (partial: Partial<RestaurantSettings>) => {
      updateAndSync((prev) => {
        const settings = { ...prev.settings, ...partial };
        void syncSettingsToSupabase(settings);
        return { ...prev, settings };
      });
    },
    [updateAndSync]
  );

  const upsertMenuItem = useCallback(
    (item: MenuItem) => {
      updateAndSync((prev) => {
        const exists = prev.menuItems.some((m) => m.id === item.id);
        return {
          ...prev,
          menuItems: exists
            ? prev.menuItems.map((m) => (m.id === item.id ? item : m))
            : [...prev.menuItems, item],
        };
      });
    },
    [updateAndSync]
  );

  const upsertStaffUser = useCallback(
    (user: StaffUser) => {
      updateAndSync((prev) => {
        const exists = prev.staffUsers.some((u) => u.id === user.id);
        return {
          ...prev,
          staffUsers: exists
            ? prev.staffUsers.map((u) => (u.id === user.id ? user : u))
            : [...prev.staffUsers, user],
        };
      });
    },
    [updateAndSync]
  );

  return {
    state,
    hydrated,
    isSupabaseConfigured,
    checkInTable,
    placeOrder,
    selfCancelOrderItem,
    callWaiter,
    updateWaiterCall,
    advanceOrderStatus,
    bumpStationItem,
    undoBumpItem,
    triggerRefire,
    toggleItem86,
    toggleIngredient86,
    requestPayment,
    confirmPayment,
    advanceTurnoverStatus,
    resetTable,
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
    updateSettings,
    upsertMenuItem,
    upsertStaffUser,
  };
}
