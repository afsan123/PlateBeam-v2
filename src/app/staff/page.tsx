"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { TopRail } from "@/components/TopRail";
import { calculateBillBreakdown, formatMoney } from "@/lib/seed-data";
import { usePlateBeamStore } from "@/lib/store";
import { DiningTable } from "@/lib/types";
import {
  ArrowRightLeft,
  Banknote,
  BellRing,
  CheckCheck,
  ChefHat,
  CreditCard,
  ExternalLink,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Utensils,
  Wallet,
} from "lucide-react";

type FilterMode = "all" | "active" | "billing" | "turnover";

export default function StaffDashboardPage() {
  const {
    state,
    hydrated,
    isSupabaseConfigured,
    syncStatus,
    pendingSyncCount,
    retrySnfSync,
    setCurrency,
    updateWaiterCall,
    advanceOrderStatus,
    fireCourse,
    confirmPayment,
    requestPayment,
    advanceTurnoverStatus,
    mergeTables,
    unmergeTable,
    transferTable,
    handoverTable,
    voidOrderItem,
    writeOffWalkout,
    openCashDrawer,
    recordCashMovement,
    blindCloseDrawer,
    markNotificationsRead,
  } = usePlateBeamStore();

  const [filter, setFilter] = useState<FilterMode>("all");
  const [transferTarget, setTransferTarget] = useState<Record<number, number>>({});
  const [mergeTarget, setMergeTarget] = useState<Record<number, number>>({});
  const [openingFloat, setOpeningFloat] = useState("5000");
  const [blindCountInput, setBlindCountInput] = useState("");
  const [moveAmount, setMoveAmount] = useState("");
  const [moveReason, setMoveReason] = useState("Vendor COD");
  const [managerPin, setManagerPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [partialCashInput, setPartialCashInput] = useState<Record<number, string>>({});

  const activeCalls = useMemo(
    () => state.waiterCalls.filter((c) => c.status !== "resolved"),
    [state.waiterCalls]
  );

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const activeKitchenCount = useMemo(
    () => state.orders.filter((o) => o.status === "ordered" || o.status === "preparing").length,
    [state.orders]
  );

  const openDrawer = useMemo(
    () => state.cashDrawers.find((d) => d.status === "open") ?? null,
    [state.cashDrawers]
  );

  const filteredTables = useMemo(() => {
    if (filter === "active") return state.tables.filter((t) => t.status !== "available");
    if (filter === "billing") {
      return state.tables.filter(
        (t) => t.status === "payment_requested" || t.status === "paid"
      );
    }
    if (filter === "turnover") {
      return state.tables.filter(
        (t) =>
          t.status === "dirty" ||
          t.status === "bussing" ||
          t.status === "cleaning" ||
          t.status === "paid"
      );
    }
    return state.tables;
  }, [state.tables, filter]);

  const availableTables = useMemo(
    () => state.tables.filter((t) => t.status === "available"),
    [state.tables]
  );

  const verifyManagerPin = async (): Promise<string | null> => {
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: managerPin.trim(), requiredScope: "override" }),
      });
      const data = (await res.json()) as {
        authorized?: boolean;
        authorizedBy?: string;
        error?: string;
      };
      if (!res.ok || !data.authorized || !data.authorizedBy) {
        setPinError(data.error || "Enter valid Manager/Owner PIN (demo: 9999)");
        return null;
      }
      setPinError(null);
      return data.authorizedBy;
    } catch {
      setPinError("Unable to verify override PIN.");
      return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1E1916]">
      <TopRail
        restaurantName={state.settings.name}
        currency={state.settings.currency}
        onCurrencyChange={setCurrency}
        unreadCount={unreadCount}
        kitchenQueueCount={activeKitchenCount}
        isSupabaseConfigured={isSupabaseConfigured}
        syncStatus={syncStatus}
        pendingSyncCount={pendingSyncCount}
        onRetrySync={retrySnfSync}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Header & Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DED4C6] pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E1916]">
              FOH Staff & Floor Console
            </h1>
            <p className="mt-1 text-sm text-[#5C5046]">
              Host floor map, waiter calls, food delivery, table turnover, and cashier drawer.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "All Tables" },
                { id: "active", label: "Active" },
                { id: "turnover", label: "Turnover" },
                { id: "billing", label: "Billing" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  filter === tab.id
                    ? "border-[#1E1916] bg-[#1E1916] text-[#FAF7F2]"
                    : "border-[#DED4C6] bg-white text-[#5C5046]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Manager PIN Bar for Sensitive Actions (Voids / Walkouts) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DED4C6] bg-white px-4 py-2.5 text-xs">
          <span className="flex items-center gap-2 font-semibold text-[#5C5046]">
            <ShieldAlert className="h-4 w-4 text-[#B47B2B]" />
            Manager Override PIN (required for Voids & Walkout Write-Offs; demo PIN:{" "}
            <code className="font-mono-tabular font-bold text-[#1E1916]">9999</code>)
          </span>
          <div className="flex items-center gap-2">
            <input
              type="password"
              value={managerPin}
              onChange={(e) => setManagerPin(e.target.value)}
              placeholder="Manager PIN"
              className="w-28 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2.5 py-1 font-mono-tabular text-xs"
            />
            {pinError && <span className="font-semibold text-[#B91C1C]">{pinError}</span>}
          </div>
        </div>

        {/* Active Waiter Calls Banner */}
        {activeCalls.length > 0 && (
          <section className="mt-4 rounded-lg border border-[#B47B2B] bg-[#FEF3C7] p-4">
            <div className="mb-2.5 flex items-center gap-2 text-sm font-bold text-[#78350F]">
              <BellRing className="h-4 w-4" />
              Active Waiter Calls ({activeCalls.length})
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {activeCalls.map((call) => (
                <div
                  key={call.id}
                  className="flex items-center justify-between gap-2 rounded border border-[#B47B2B]/40 bg-white px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono-tabular font-bold">
                      Table {String(call.tableNumber).padStart(2, "0")}
                    </span>
                    <span className="ml-1.5 text-[#5C5046]">· {call.reason}</span>
                  </div>
                  <div className="flex gap-1">
                    {call.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => updateWaiterCall(call.id, "acknowledged")}
                        className="rounded bg-[#FEF3C7] px-2 py-1 font-semibold text-[#92400E]"
                      >
                        Ack
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateWaiterCall(call.id, "resolved")}
                      className="rounded bg-[#2D6A4F] px-2 py-1 font-semibold text-white"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* Floor Table Cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            {filteredTables.map((table: DiningTable) => {
              const tableOrders = state.orders.filter((o) => o.tableNumber === table.tableNumber);
              const tablePayments = state.payments.filter(
                (p) => p.tableNumber === table.tableNumber
              );
              const activeSession = state.sessions.find((s) => s.id === table.activeSessionId);
              const subtotal = tableOrders.reduce((s, o) => s + o.totalBdt, 0);
              const breakdown = calculateBillBreakdown(subtotal, state.settings);
              const confirmedPaid = tablePayments
                .filter((p) => p.status === "confirmed")
                .reduce((s, p) => s + p.amountBdt, 0);
              const remainingBalance = Math.max(0, breakdown.totalBdt - confirmedPaid);

              return (
                <article
                  key={table.tableNumber}
                  className="flex flex-col justify-between rounded-lg border border-[#DED4C6] bg-white p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="font-mono-tabular text-lg font-bold">
                            {table.label}
                          </h2>
                          <span className="text-xs text-[#5C5046]">· {table.section}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5C5046]">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {table.guestCount > 0
                              ? `${table.guestCount} Guests`
                              : `${table.capacity} Seats`}
                          </span>
                          <span>· Waiter: {table.assignedWaiter}</span>
                          {activeSession?.sessionToken && (
                            <span className="rounded bg-[#EDE5D9] px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-[#1E1916]">
                              Code: {activeSession.sessionToken}
                            </span>
                          )}
                          {table.mergedIntoTable && (
                            <button
                              type="button"
                              onClick={() => unmergeTable(table.tableNumber, table.assignedWaiter)}
                              className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-bold text-[#78350F] underline"
                            >
                              Merged → T{table.mergedIntoTable} (Unmerge)
                            </button>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={hydrated ? table.status : "available"} />
                    </div>

                    {/* Orders Summary */}
                    {tableOrders.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-[#EDE5D9] pt-3">
                        {tableOrders.map((order) => (
                          <div
                            key={order.id}
                            className="rounded border border-[#EDE5D9] bg-[#FAF7F2] p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span className="font-mono-tabular">
                                Order #{order.id.slice(-4)} · {order.status.toUpperCase()}
                              </span>
                              <span className="font-mono-tabular">
                                {formatMoney(order.totalBdt, state.settings.currency)}
                              </span>
                            </div>
                            <ul className="mt-1.5 space-y-1">
                              {order.items.map((it) => (
                                <li
                                  key={it.id}
                                  className={`flex items-center justify-between ${
                                    it.itemStatus === "voided" || it.itemStatus === "cancelled"
                                      ? "line-through opacity-50"
                                      : ""
                                  }`}
                                >
                                  <span>
                                    {it.quantity}× {it.name} (S{it.seatNumber})
                                  </span>
                                    {it.itemStatus === "active" && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const mgr = await verifyManagerPin();
                                          if (mgr) {
                                            voidOrderItem(
                                              order.id,
                                              it.id,
                                              "FOH_VOID",
                                              mgr
                                            );
                                          }
                                        }}
                                        className="text-[10px] font-semibold text-[#B91C1C] underline"
                                      >
                                        Void
                                      </button>
                                    )}
                                </li>
                              ))}
                            </ul>

                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {order.courseStatus === "held" && (
                                <button
                                  type="button"
                                  onClick={() => fireCourse(order.id, table.assignedWaiter)}
                                  className="inline-flex items-center gap-1 rounded bg-[#B47B2B] px-2 py-1 font-semibold text-white"
                                >
                                  Fire Course {order.courseNumber}
                                </button>
                              )}
                              {order.status === "ordered" && order.courseStatus !== "held" && (
                                <button
                                  type="button"
                                  onClick={() => advanceOrderStatus(order.id, "preparing")}
                                  className="inline-flex items-center gap-1 rounded bg-[#B47B2B] px-2 py-1 font-semibold text-white"
                                >
                                  <ChefHat className="h-3 w-3" />
                                  Prep
                                </button>
                              )}
                              {order.status === "preparing" && (
                                <button
                                  type="button"
                                  onClick={() => advanceOrderStatus(order.id, "ready")}
                                  className="inline-flex items-center gap-1 rounded bg-[#1E1916] px-2 py-1 font-semibold text-white"
                                >
                                  <Utensils className="h-3 w-3" />
                                  Ready
                                </button>
                              )}
                              {order.status === "ready" && (
                                <button
                                  type="button"
                                  onClick={() => advanceOrderStatus(order.id, "served")}
                                  className="inline-flex items-center gap-1 rounded bg-[#2D6A4F] px-2 py-1 font-semibold text-white"
                                >
                                  <CheckCheck className="h-3 w-3" />
                                  Serve
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Payment Requests */}
                    {tablePayments.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-[#EDE5D9] pt-2.5">
                        {tablePayments.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded bg-[#FEF3C7] px-2.5 py-2 text-xs"
                          >
                            <span className="font-semibold">
                              {p.method === "cash" ? (
                                <Banknote className="mr-1 inline h-3.5 w-3.5" />
                              ) : (
                                <CreditCard className="mr-1 inline h-3.5 w-3.5" />
                              )}
                              {p.method.toUpperCase()} ·{" "}
                              {formatMoney(p.amountBdt, state.settings.currency)}
                            </span>
                            {p.status === "requested" ? (
                              <button
                                type="button"
                                onClick={() => confirmPayment(p.id, "FOH Cashier")}
                                className="rounded bg-[#2D6A4F] px-2.5 py-1 font-bold text-white"
                              >
                                Confirm Paid
                              </button>
                            ) : (
                              <span className="font-bold text-[#2D6A4F]">CONFIRMED</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Table Operations Footer */}
                  <div className="mt-4 space-y-2 border-t border-[#EDE5D9] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <Link
                        href={`/t/${table.tableNumber}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#8C5C1A] hover:underline"
                      >
                        QR Portal <ExternalLink className="h-3 w-3" />
                      </Link>
                      {subtotal > 0 && (
                        <span className="font-mono-tabular font-bold">
                          Est. Total: {formatMoney(breakdown.totalBdt, state.settings.currency)}
                        </span>
                      )}
                    </div>

                    {/* Turnover & Floor Buttons */}
                    <div className="flex flex-wrap gap-1.5">
                      {table.status === "paid" && (
                        <button
                          type="button"
                          onClick={() => advanceTurnoverStatus(table.tableNumber, "dirty")}
                          className="inline-flex items-center gap-1 rounded border border-[#C2410C]/40 bg-[#FFEDD5] px-2.5 py-1 text-xs font-semibold text-[#9A3412]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Guests Departed (Dirty)
                        </button>
                      )}
                      {table.status === "dirty" && (
                        <button
                          type="button"
                          onClick={() => advanceTurnoverStatus(table.tableNumber, "bussing")}
                          className="inline-flex items-center gap-1 rounded bg-[#EA580C] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Start Bussing
                        </button>
                      )}
                      {table.status === "bussing" && (
                        <button
                          type="button"
                          onClick={() => advanceTurnoverStatus(table.tableNumber, "cleaning")}
                          className="inline-flex items-center gap-1 rounded bg-[#0284C7] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Sanitize
                        </button>
                      )}
                      {(table.status === "cleaning" || table.status === "paid") && (
                        <button
                          type="button"
                          onClick={() => advanceTurnoverStatus(table.tableNumber, "available")}
                          className="inline-flex items-center gap-1 rounded bg-[#2D6A4F] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          <Sparkles className="h-3 w-3" />
                          Mark Ready
                        </button>
                      )}
                      {table.status !== "available" &&
                        table.status !== "dirty" &&
                        table.status !== "bussing" &&
                        table.status !== "cleaning" && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const nextWaiter =
                                  table.assignedWaiter === "Karim"
                                    ? "Nadia"
                                    : table.assignedWaiter === "Nadia"
                                    ? "Rafi"
                                    : "Karim";
                                handoverTable(table.tableNumber, nextWaiter, table.assignedWaiter);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1 text-[11px] font-semibold"
                            >
                              <UserCheck className="h-3 w-3" />
                              Handover
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const mgr = await verifyManagerPin();
                                if (mgr) writeOffWalkout(table.tableNumber, mgr, "Walkout write-off");
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[#B91C1C]/40 bg-white px-2 py-1 text-[11px] font-semibold text-[#B91C1C]"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Walkout
                            </button>
                          </>
                        )}
                    </div>

                    {/* Transfer Table */}
                    {table.status !== "available" &&
                      table.status !== "dirty" &&
                      availableTables.length > 0 && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <select
                            value={transferTarget[table.tableNumber] ?? availableTables[0].tableNumber}
                            onChange={(e) =>
                              setTransferTarget((prev) => ({
                                ...prev,
                                [table.tableNumber]: Number(e.target.value),
                              }))
                            }
                            className="flex-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1 text-xs"
                          >
                            {availableTables.map((at) => (
                              <option key={at.tableNumber} value={at.tableNumber}>
                                Move to {at.label} ({at.section})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              transferTable(
                                table.tableNumber,
                                transferTarget[table.tableNumber] ?? availableTables[0].tableNumber
                              )
                            }
                            className="inline-flex items-center gap-1 rounded bg-[#1E1916] px-2.5 py-1 text-xs font-semibold text-white"
                          >
                            <ArrowRightLeft className="h-3 w-3" />
                            Move
                          </button>
                        </div>
                      )}

                    {/* Merge Table & Mixed-Tender Partial Settlement */}
                    {table.status !== "available" &&
                      table.status !== "dirty" &&
                      !table.mergedIntoTable &&
                      availableTables.length > 0 && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <select
                            value={mergeTarget[table.tableNumber] ?? availableTables[0].tableNumber}
                            onChange={(e) =>
                              setMergeTarget((prev) => ({
                                ...prev,
                                [table.tableNumber]: Number(e.target.value),
                              }))
                            }
                            className="flex-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1 text-xs"
                          >
                            {availableTables.map((at) => (
                              <option key={at.tableNumber} value={at.tableNumber}>
                                Merge +{at.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              mergeTables(
                                table.tableNumber,
                                mergeTarget[table.tableNumber] ?? availableTables[0].tableNumber,
                                table.assignedWaiter
                              )
                            }
                            className="rounded border border-[#B47B2B] bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#78350F]"
                          >
                            Merge
                          </button>
                        </div>
                      )}

                    {remainingBalance > 0 && (
                      <div className="flex items-center gap-1.5 pt-1 text-xs">
                        <input
                          type="number"
                          min={1}
                          max={remainingBalance}
                          value={partialCashInput[table.tableNumber] ?? ""}
                          onChange={(e) =>
                            setPartialCashInput((prev) => ({
                              ...prev,
                              [table.tableNumber]: e.target.value,
                            }))
                          }
                          placeholder={`Partial (Bal: ${remainingBalance})`}
                          className="w-36 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1 font-mono-tabular text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const amt = Number(partialCashInput[table.tableNumber] || remainingBalance);
                            if (amt <= 0) return;
                            requestPayment({
                              tableNumber: table.tableNumber,
                              method: "cash",
                              splitMode: "by_item",
                              subtotalBdt: amt,
                              itemIds: [],
                              receiptRequested: true,
                              overrideAmountBdt: amt,
                            });
                            setPartialCashInput((prev) => ({ ...prev, [table.tableNumber]: "" }));
                          }}
                          className="rounded border border-[#DED4C6] bg-white px-2 py-1 text-[11px] font-semibold hover:border-[#1E1916]"
                        >
                          +Cash
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const amt = Number(partialCashInput[table.tableNumber] || remainingBalance);
                            if (amt <= 0) return;
                            requestPayment({
                              tableNumber: table.tableNumber,
                              method: "pos",
                              splitMode: "by_item",
                              subtotalBdt: amt,
                              itemIds: [],
                              receiptRequested: true,
                              overrideAmountBdt: amt,
                            });
                            setPartialCashInput((prev) => ({ ...prev, [table.tableNumber]: "" }));
                          }}
                          className="rounded border border-[#DED4C6] bg-white px-2 py-1 text-[11px] font-semibold hover:border-[#1E1916]"
                        >
                          +POS
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Right Rail: Cashier Drawer + Live Notification Feed */}
          <aside className="space-y-4">
            {/* Cashier Drawer */}
            <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E1916]">
                <Wallet className="h-4 w-4 text-[#B47B2B]" />
                Cashier Drawer Session
              </h2>
              {!openDrawer ? (
                <div className="mt-3 space-y-2.5">
                  <label className="block text-xs text-[#5C5046]">
                    Opening Float ({state.settings.currency})
                  </label>
                  <input
                    type="number"
                    value={openingFloat}
                    onChange={(e) => setOpeningFloat(e.target.value)}
                    className="w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 font-mono-tabular text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => openCashDrawer("Farhana", Number(openingFloat) || 5000)}
                    className="w-full rounded bg-[#1E1916] px-3 py-2 text-xs font-bold text-white"
                  >
                    Open Shift Cash Drawer
                  </button>
                </div>
              ) : (
                <div className="mt-3 space-y-3 text-xs">
                  <div className="rounded bg-[#FAF7F2] p-2.5">
                    <div className="flex justify-between">
                      <span className="text-[#5C5046]">Cashier</span>
                      <span className="font-bold">{openDrawer.cashierName}</span>
                    </div>
                    <div className="mt-1 flex justify-between">
                      <span className="text-[#5C5046]">Opening Float</span>
                      <span className="font-mono-tabular font-bold">
                        {formatMoney(openDrawer.openingFloatBdt, state.settings.currency)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] italic text-[#8C5C1A]">
                      Expected cash hidden until Blind Close.
                    </p>
                  </div>

                  {/* Paid-Out / Safe Drop */}
                  <div className="space-y-1.5 border-t border-[#EDE5D9] pt-2.5">
                    <div className="font-semibold text-[#5C5046]">Petty Cash / Safe Drop</div>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        placeholder="Amount"
                        value={moveAmount}
                        onChange={(e) => setMoveAmount(e.target.value)}
                        className="w-24 rounded border border-[#DED4C6] px-2 py-1 font-mono-tabular"
                      />
                      <input
                        type="text"
                        value={moveReason}
                        onChange={(e) => setMoveReason(e.target.value)}
                        className="flex-1 rounded border border-[#DED4C6] px-2 py-1"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!Number(moveAmount)) return;
                          recordCashMovement(
                            openDrawer.id,
                            "paid_out",
                            Number(moveAmount),
                            moveReason,
                            openDrawer.cashierName
                          );
                          setMoveAmount("");
                        }}
                        className="rounded border border-[#DED4C6] bg-[#FAF7F2] py-1 font-semibold"
                      >
                        Paid-Out
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!Number(moveAmount)) return;
                          recordCashMovement(
                            openDrawer.id,
                            "safe_drop",
                            Number(moveAmount),
                            "SAFE_DROP",
                            openDrawer.cashierName
                          );
                          setMoveAmount("");
                        }}
                        className="rounded border border-[#DED4C6] bg-[#FAF7F2] py-1 font-semibold"
                      >
                        Safe Drop
                      </button>
                    </div>
                  </div>

                  {/* Blind Close */}
                  <div className="space-y-1.5 border-t border-[#EDE5D9] pt-2.5">
                    <div className="font-semibold text-[#1E1916]">Blind Close Drawer</div>
                    <input
                      type="number"
                      placeholder="Counted physical cash"
                      value={blindCountInput}
                      onChange={(e) => setBlindCountInput(e.target.value)}
                      className="w-full rounded border border-[#DED4C6] px-2.5 py-1.5 font-mono-tabular"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!blindCountInput) return;
                        blindCloseDrawer(
                          openDrawer.id,
                          Number(blindCountInput),
                          openDrawer.cashierName
                        );
                        setBlindCountInput("");
                      }}
                      className="w-full rounded bg-[#B47B2B] py-2 font-bold text-[#1E1916]"
                    >
                      Submit Blind Cash Count
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Live Notification Feed */}
            <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold">Live Service Feed</h2>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markNotificationsRead}
                    className="text-xs font-semibold text-[#8C5C1A] underline"
                  >
                    Mark read
                  </button>
                )}
              </div>
              {state.notifications.length === 0 ? (
                <p className="text-xs text-[#5C5046]">No events yet.</p>
              ) : (
                <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {state.notifications.map((n) => (
                    <li
                      key={n.id}
                      className={`rounded border px-3 py-2 text-xs ${
                        n.read
                          ? "border-[#EDE5D9] bg-[#FAF7F2] text-[#5C5046]"
                          : "border-[#B47B2B]/50 bg-[#FEF3C7]/60 font-medium text-[#1E1916]"
                      }`}
                    >
                      <div>{n.message}</div>
                      <div className="mt-1 font-mono-tabular text-[10px] opacity-70">
                        {new Date(n.createdAt).toLocaleTimeString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
