"use client";

import { useCallback, useEffect, useState } from "react";
import { INITIAL_STATE } from "./seed-data";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import {
  CurrencyCode,
  DiningTable,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentRequest,
  PlateBeamState,
  StaffNotification,
  TableStatus,
  WaiterCall,
} from "./types";

const STORAGE_KEY = "platebeam_v2_state_v1";
const CHANNEL_NAME = "platebeam_v2_sync";

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function readLocalState(): PlateBeamState {
  if (typeof window === "undefined") return INITIAL_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as PlateBeamState;
    if (!parsed.tables || !Array.isArray(parsed.tables)) return INITIAL_STATE;
    return parsed;
  } catch {
    return INITIAL_STATE;
  }
}

function writeLocalState(next: PlateBeamState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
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

    // Optional Supabase Realtime listener when env vars are present
    const sb = getSupabaseClient();
    const channel = sb
      ? sb
          .channel("platebeam-live")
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
  }, []);

  const broadcastSupabase = useCallback((next: PlateBeamState) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    sb.channel("platebeam-live").send({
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

  // 1 & 2. Customer scans QR -> auto-selects table -> enters guest count -> staff notified
  const checkInTable = useCallback(
    (tableNumber: number, guestCount: number) => {
      const now = new Date().toISOString();
      const waiters = ["Karim", "Nadia", "Rafi"];
      const assigned = waiters[(tableNumber - 1) % waiters.length];

      updateAndSync((prev) => {
        const tables: DiningTable[] = prev.tables.map((t) =>
          t.tableNumber === tableNumber
            ? {
                ...t,
                status: "seated" as TableStatus,
                guestCount,
                assignedWaiter: assigned,
                seatedAt: t.seatedAt ?? now,
              }
            : t
        );

        const notif: StaffNotification = {
          id: uid("notif"),
          type: "arrival",
          tableNumber,
          message: `Table ${tableNumber} — ${guestCount} ${guestCount === 1 ? "Guest" : "Guests"} arrived (QR scanned)`,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          tables,
          notifications: [notif, ...prev.notifications].slice(0, 50),
        };
      });
    },
    [updateAndSync]
  );

  // 3. Customer places order -> staff notified
  const placeOrder = useCallback(
    (tableNumber: number, items: OrderItem[]) => {
      if (items.length === 0) return;
      const now = new Date().toISOString();
      const totalBdt = items.reduce((sum, i) => sum + i.unitPriceBdt * i.quantity, 0);

      updateAndSync((prev) => {
        const order: Order = {
          id: uid("ord"),
          tableNumber,
          status: "ordered",
          items,
          totalBdt,
          createdAt: now,
        };

        const tables = prev.tables.map((t) =>
          t.tableNumber === tableNumber ? { ...t, status: "ordered" as TableStatus } : t
        );

        const itemCount = items.reduce((s, i) => s + i.quantity, 0);
        const notif: StaffNotification = {
          id: uid("notif"),
          type: "order",
          tableNumber,
          message: `Table ${tableNumber} placed a new order (${itemCount} items)`,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          tables,
          orders: [order, ...prev.orders],
          notifications: [notif, ...prev.notifications].slice(0, 50),
        };
      });
    },
    [updateAndSync]
  );

  // 3b. Customer calls waiter -> staff notified
  const callWaiter = useCallback(
    (tableNumber: number, reason = "Table Assistance") => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        const call: WaiterCall = {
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
          message: `Waiter Call from Table ${tableNumber}: ${reason}`,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          waiterCalls: [call, ...prev.waiterCalls],
          notifications: [notif, ...prev.notifications].slice(0, 50),
        };
      });
    },
    [updateAndSync]
  );

  // 4. Staff acknowledges or resolves waiter call
  const updateWaiterCall = useCallback(
    (callId: string, status: "acknowledged" | "resolved") => {
      updateAndSync((prev) => ({
        ...prev,
        waiterCalls: prev.waiterCalls.map((c) => (c.id === callId ? { ...c, status } : c)),
      }));
    },
    [updateAndSync]
  );

  // 4 & 5. Staff/Kitchen advances order: ordered -> preparing -> ready -> served
  const advanceOrderStatus = useCallback(
    (orderId: string, nextStatus: OrderStatus) => {
      updateAndSync((prev) => {
        let targetTable: number | null = null;
        const orders = prev.orders.map((o) => {
          if (o.id === orderId) {
            targetTable = o.tableNumber;
            return { ...o, status: nextStatus };
          }
          return o;
        });

        const tables = prev.tables.map((t) => {
          if (t.tableNumber === targetTable && t.status !== "payment_requested" && t.status !== "paid") {
            return { ...t, status: nextStatus as TableStatus };
          }
          return t;
        });

        return { ...prev, orders, tables };
      });
    },
    [updateAndSync]
  );

  // 6. Customer requests bill settlement (Cash + receipt, POS Machine, or Digital)
  const requestPayment = useCallback(
    (tableNumber: number, method: PaymentMethod, amountBdt: number, reference?: string) => {
      const now = new Date().toISOString();
      const isDigital = method === "digital";

      updateAndSync((prev) => {
        const payment: PaymentRequest = {
          id: uid("pay"),
          tableNumber,
          method,
          amountBdt,
          status: isDigital ? "confirmed" : "requested",
          receiptRequested: method === "cash",
          reference: reference ?? (isDigital ? `DIG-${Math.floor(100000 + Math.random() * 900000)}` : null),
          createdAt: now,
        };

        const tables = prev.tables.map((t) =>
          t.tableNumber === tableNumber
            ? { ...t, status: (isDigital ? "paid" : "payment_requested") as TableStatus }
            : t
        );

        const methodMsg =
          method === "cash"
            ? `Table ${tableNumber} paying Cash — please send receipt`
            : method === "pos"
              ? `Table ${tableNumber} requested POS Card Machine`
              : `Table ${tableNumber} paid Digitally — bill confirmed`;

        const notif: StaffNotification = {
          id: uid("notif"),
          type: isDigital ? "payment_confirmed" : "payment_request",
          tableNumber,
          message: methodMsg,
          read: false,
          createdAt: now,
        };

        return {
          ...prev,
          tables,
          payments: [payment, ...prev.payments],
          notifications: [notif, ...prev.notifications].slice(0, 50),
        };
      });
    },
    [updateAndSync]
  );

  // 7. Staff confirms Cash / POS payment
  const confirmPayment = useCallback(
    (paymentId: string) => {
      const now = new Date().toISOString();
      updateAndSync((prev) => {
        let targetTable: number | null = null;
        const payments = prev.payments.map((p) => {
          if (p.id === paymentId) {
            targetTable = p.tableNumber;
            return { ...p, status: "confirmed" as const };
          }
          return p;
        });

        const tables = prev.tables.map((t) =>
          t.tableNumber === targetTable ? { ...t, status: "paid" as TableStatus } : t
        );

        const notif: StaffNotification | null = targetTable
          ? {
              id: uid("notif"),
              type: "payment_confirmed",
              tableNumber: targetTable,
              message: `Table ${targetTable} bill confirmed by staff`,
              read: false,
              createdAt: now,
            }
          : null;

        return {
          ...prev,
          tables,
          payments,
          notifications: notif ? [notif, ...prev.notifications].slice(0, 50) : prev.notifications,
        };
      });
    },
    [updateAndSync]
  );

  const resetTable = useCallback(
    (tableNumber: number) => {
      updateAndSync((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.tableNumber === tableNumber
            ? { ...t, status: "available", guestCount: 0, seatedAt: null }
            : t
        ),
        orders: prev.orders.filter((o) => o.tableNumber !== tableNumber),
        waiterCalls: prev.waiterCalls.filter((c) => c.tableNumber !== tableNumber),
        payments: prev.payments.filter((p) => p.tableNumber !== tableNumber),
      }));
    },
    [updateAndSync]
  );

  const markNotificationsRead = useCallback(() => {
    updateAndSync((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [updateAndSync]);

  const setCurrency = useCallback(
    (currency: CurrencyCode) => {
      updateAndSync((prev) => ({
        ...prev,
        settings: { ...prev.settings, currency },
      }));
    },
    [updateAndSync]
  );

  const setRestaurantName = useCallback(
    (name: string) => {
      updateAndSync((prev) => ({
        ...prev,
        settings: { ...prev.settings, name },
      }));
    },
    [updateAndSync]
  );

  return {
    state,
    hydrated,
    isSupabaseConfigured,
    checkInTable,
    placeOrder,
    callWaiter,
    updateWaiterCall,
    advanceOrderStatus,
    requestPayment,
    confirmPayment,
    resetTable,
    markNotificationsRead,
    setCurrency,
    setRestaurantName,
  };
}
