"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { TopRail } from "@/components/TopRail";
import { formatMoney } from "@/lib/seed-data";
import { usePlateBeamStore } from "@/lib/store";
import { OrderStatus } from "@/lib/types";
import {
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  ChefHat,
  CreditCard,
  RotateCcw,
  Utensils,
} from "lucide-react";

type FilterTab = "all" | "active" | "payment";

const NEXT_ORDER_STEP: Record<OrderStatus, { next: OrderStatus; label: string } | null> = {
  ordered: { next: "preparing", label: "Start Preparing" },
  preparing: { next: "ready", label: "Mark Ready" },
  ready: { next: "served", label: "Mark Served" },
  served: null,
};

export default function StaffDashboardPage() {
  const {
    state,
    hydrated,
    isSupabaseConfigured,
    setCurrency,
    updateWaiterCall,
    advanceOrderStatus,
    confirmPayment,
    resetTable,
    markNotificationsRead,
  } = usePlateBeamStore();

  const [filter, setFilter] = useState<FilterTab>("all");

  const unreadCount = state.notifications.filter((n) => !n.read).length;
  const pendingCalls = state.waiterCalls.filter((c) => c.status !== "resolved");

  const filteredTables = useMemo(() => {
    if (filter === "active") return state.tables.filter((t) => t.status !== "available");
    if (filter === "payment")
      return state.tables.filter(
        (t) => t.status === "payment_requested" || t.status === "paid"
      );
    return state.tables;
  }, [state.tables, filter]);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1E1916]">
      <TopRail
        restaurantName={state.settings.name}
        currency={state.settings.currency}
        onCurrencyChange={setCurrency}
        unreadCount={unreadCount}
        isSupabaseConfigured={isSupabaseConfigured}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#DED4C6] pb-5 md:flex-row md:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E1916]">
              Staff &amp; Kitchen Live Ledger
            </h1>
            <p className="mt-1 text-sm text-[#5C5046]">
              Real-time table arrivals, kitchen course progression, waiter calls, and bill
              confirmations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `All Tables (${state.tables.length})` },
                {
                  id: "active",
                  label: `Active (${state.tables.filter((t) => t.status !== "available").length})`,
                },
                {
                  id: "payment",
                  label: `Billing (${state.tables.filter((t) => t.status === "payment_requested" || t.status === "paid").length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? "border-[#1E1916] bg-[#1E1916] text-[#FAF7F2]"
                    : "border-[#DED4C6] bg-white text-[#5C5046] hover:border-[#B47B2B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Waiter Calls Banner */}
        {hydrated && pendingCalls.length > 0 && (
          <section className="mb-6 rounded-lg border border-[#B91C1C] bg-[#FEF2F2] p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#991B1B]">
              <BellRing className="h-4 w-4" />
              <span>Active Waiter Calls ({pendingCalls.length})</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {pendingCalls.map((call) => (
                <div
                  key={call.id}
                  className="flex items-center justify-between gap-3 rounded border border-[#B91C1C]/30 bg-white px-3.5 py-2.5"
                >
                  <div>
                    <div className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                      Table {String(call.tableNumber).padStart(2, "0")}
                    </div>
                    <div className="text-xs text-[#5C5046]">{call.reason}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {call.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => updateWaiterCall(call.id, "acknowledged")}
                        className="rounded border border-[#B47B2B] bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#78350F]"
                      >
                        On My Way
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateWaiterCall(call.id, "resolved")}
                      className="inline-flex items-center gap-1 rounded bg-[#2D6A4F] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Done
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Table & Order Ledger */}
          <section className="space-y-4 lg:col-span-8">
            {filteredTables.map((table) => {
              const orders = state.orders.filter((o) => o.tableNumber === table.tableNumber);
              const payment = state.payments.find((p) => p.tableNumber === table.tableNumber);
              const totalBdt = orders.reduce((s, o) => s + o.totalBdt, 0);

              return (
                <div
                  key={table.tableNumber}
                  className={`rounded-lg border p-5 transition-colors ${
                    table.status === "available"
                      ? "border-[#DED4C6] bg-white/70"
                      : "border-[#B47B2B]/60 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE5D9] pb-3">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular text-lg font-bold text-[#1E1916]">
                        {table.label}
                      </span>
                      <StatusBadge status={hydrated ? table.status : "available"} />
                      {table.guestCount > 0 && (
                        <span className="font-mono-tabular text-xs font-semibold text-[#5C5046]">
                          {table.guestCount} Guests · Waiter: {table.assignedWaiter}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {totalBdt > 0 && (
                        <span className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                          {formatMoney(totalBdt, state.settings.currency)}
                        </span>
                      )}
                      <Link
                        href={`/t/${table.tableNumber}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2.5 py-1 text-xs font-semibold text-[#1E1916] hover:border-[#B47B2B]"
                      >
                        <span>Customer View</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                      {table.status !== "available" && (
                        <button
                          type="button"
                          onClick={() => resetTable(table.tableNumber)}
                          title="Clear table for next guests"
                          className="inline-flex items-center gap-1 rounded border border-[#DED4C6] px-2.5 py-1 text-xs font-medium text-[#5C5046] hover:border-[#B91C1C] hover:text-[#991B1B]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Orders for this table */}
                  {orders.length > 0 && (
                    <div className="mt-3 space-y-2.5">
                      {orders.map((ord) => {
                        const step = NEXT_ORDER_STEP[ord.status];
                        return (
                          <div
                            key={ord.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#EDE5D9] bg-[#FAF7F2] px-3.5 py-2.5"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 text-xs font-semibold">
                                <span className="font-mono-tabular text-[#5C5046]">
                                  {ord.id.slice(0, 10).toUpperCase()}
                                </span>
                                <span className="rounded bg-[#1E1916] px-2 py-0.5 text-[10px] uppercase text-[#FAF7F2]">
                                  {ord.status}
                                </span>
                              </div>
                              <div className="text-sm text-[#1E1916]">
                                {ord.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}
                              </div>
                            </div>

                            {step && (
                              <button
                                type="button"
                                onClick={() => advanceOrderStatus(ord.id, step.next)}
                                className="inline-flex items-center gap-1.5 rounded bg-[#B47B2B] px-3 py-1.5 text-xs font-bold text-[#1E1916] hover:bg-[#9E6A22] hover:text-white"
                              >
                                {step.next === "preparing" ? (
                                  <ChefHat className="h-3.5 w-3.5" />
                                ) : (
                                  <Utensils className="h-3.5 w-3.5" />
                                )}
                                <span>{step.label}</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Payment Confirmation Section */}
                  {payment && (
                    <div
                      className={`mt-3 flex flex-wrap items-center justify-between gap-3 rounded border px-3.5 py-2.5 ${
                        payment.status === "confirmed"
                          ? "border-[#2D6A4F]/40 bg-[#E6F4EA] text-[#1E4620]"
                          : "border-[#B91C1C]/40 bg-[#FEF2F2] text-[#991B1B]"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        {payment.status === "confirmed" ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <CreditCard className="h-4 w-4" />
                        )}
                        <span>
                          {payment.status === "confirmed"
                            ? `Bill Confirmed (${payment.method.toUpperCase()}) · ${formatMoney(payment.amountBdt, state.settings.currency)}`
                            : payment.method === "cash"
                              ? `Cash Payment — Send Receipt (${formatMoney(payment.amountBdt, state.settings.currency)})`
                              : `POS Card Machine Requested (${formatMoney(payment.amountBdt, state.settings.currency)})`}
                        </span>
                      </div>

                      {payment.status === "requested" && (
                        <button
                          type="button"
                          onClick={() => confirmPayment(payment.id)}
                          className="rounded bg-[#2D6A4F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#23533D]"
                        >
                          {payment.method === "cash"
                            ? "Confirm Cash & Receipt"
                            : "Confirm POS Payment"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Right: Real-Time Notification Stream */}
          <aside className="rounded-lg border border-[#DED4C6] bg-white p-5 lg:col-span-4">
            <div className="mb-4 flex items-center justify-between border-b border-[#EDE5D9] pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#B47B2B]" />
                <h2 className="text-base font-bold text-[#1E1916]">Live Notifications</h2>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markNotificationsRead}
                  className="text-xs font-semibold text-[#8C5C1A] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            {!hydrated || state.notifications.length === 0 ? (
              <div className="rounded border border-dashed border-[#DED4C6] bg-[#FAF7F2] p-5 text-center text-xs text-[#5C5046]">
                No alerts yet. Open any table QR portal (e.g.{" "}
                <Link href="/t/2" className="font-semibold text-[#8C5C1A] underline">
                  Table 2
                </Link>
                ) and check in guests to see live notifications appear here.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {state.notifications.map((n) => (
                  <li
                    key={n.id}
                    className={`rounded border p-3 text-xs ${
                      n.read
                        ? "border-[#EDE5D9] bg-[#FAF7F2] text-[#5C5046]"
                        : "border-[#B47B2B] bg-[#FEF9EE] font-medium text-[#1E1916]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[11px] font-bold uppercase text-[#8C5C1A]">
                        {n.type.replace("_", " ")}
                      </span>
                      <span className="font-mono-tabular text-[10px] text-[#8A7B6E]">
                        {new Date(n.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-sm">{n.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
