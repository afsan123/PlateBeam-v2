"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { TopRail } from "@/components/TopRail";
import { useLocale } from "@/lib/i18n/locale-context";
import { calculateBillBreakdown, formatMoney } from "@/lib/seed-data";
import { usePlateBeamStore } from "@/lib/store";
import { DiningTable, StaffRole } from "@/lib/types";
import {
  ArrowRightLeft,
  Banknote,
  BellRing,
  CheckCheck,
  ChefHat,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Flame,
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
type RoleLens = "all" | "host" | "waiter" | "runner" | "busser" | "cashier";

interface SessionUser {
  sub: string;
  name: string;
  role: StaffRole;
}

const FOH_LENSES: RoleLens[] = ["all", "host", "waiter", "runner", "busser", "cashier"];

function resolveDefaultLens(role: StaffRole): RoleLens {
  if (
    role === "host" ||
    role === "waiter" ||
    role === "runner" ||
    role === "busser" ||
    role === "cashier"
  ) {
    return role;
  }
  return "all";
}

export default function StaffDashboardPage() {
  const {
    state,
    hydrated,
    isSupabaseConfigured,
    syncStatus,
    pendingSyncCount,
    retrySnfSync,
    setCurrency,
    checkInTable,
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

  const { t } = useLocale();

  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [roleLens, setRoleLens] = useState<RoleLens>("all");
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

  useEffect(() => {
    let active = true;
    fetch("/api/auth/pin")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: SessionUser } | null) => {
        if (!active || !data?.user) return;
        setSessionUser(data.user);
        setRoleLens(resolveDefaultLens(data.user.role));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const canSwitchLens =
    !sessionUser || sessionUser.role === "manager" || sessionUser.role === "owner";

  const activeCalls = useMemo(
    () => state.waiterCalls.filter((c) => c.status !== "resolved"),
    [state.waiterCalls]
  );

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const activeKitchenCount = useMemo(
    () =>
      state.orders.filter(
        (o) => (o.status === "ordered" || o.status === "preparing") && o.courseStatus !== "held"
      ).length,
    [state.orders]
  );

  const openDrawer = useMemo(
    () => state.cashDrawers.find((d) => d.status === "open") ?? null,
    [state.cashDrawers]
  );

  const availableTables = useMemo(
    () => state.tables.filter((t) => t.status === "available"),
    [state.tables]
  );

  const runnerOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === "ready" || o.status === "preparing")
        .sort((a, b) => {
          if (a.status === "ready" && b.status !== "ready") return -1;
          if (a.status !== "ready" && b.status === "ready") return 1;
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }),
    [state.orders]
  );

  const turnoverTables = useMemo(
    () =>
      state.tables.filter(
        (tbl) =>
          tbl.status === "paid" ||
          tbl.status === "dirty" ||
          tbl.status === "bussing" ||
          tbl.status === "cleaning"
      ),
    [state.tables]
  );

  const filteredTables = useMemo(() => {
    if (filter === "active") return state.tables.filter((tbl) => tbl.status !== "available");
    if (filter === "billing") {
      return state.tables.filter(
        (tbl) => tbl.status === "payment_requested" || tbl.status === "paid"
      );
    }
    if (filter === "turnover") return turnoverTables;
    return state.tables;
  }, [state.tables, filter, turnoverTables]);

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

  const renderPrimaryTableAction = (table: DiningTable, remainingBalance: number) => {
    const tableOrders = state.orders.filter(
      (o) => o.tableNumber === table.tableNumber && o.status !== "served"
    );
    const heldOrder = tableOrders.find((o) => o.courseStatus === "held");
    const readyOrder = tableOrders.find((o) => o.status === "ready");
    const pendingPay = state.payments.find(
      (p) => p.tableNumber === table.tableNumber && p.status === "requested"
    );

    if (table.status === "available") {
      return (
        <button
          type="button"
          onClick={() => checkInTable(table.tableNumber, 2)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#B47B2B] px-3 py-2 text-xs font-bold text-[#1E1916] transition-colors hover:bg-[#9E6A22] hover:text-white"
        >
          <UserCheck className="h-3.5 w-3.5" />
          <span>{t.staff.actions.seatGuests}</span>
        </button>
      );
    }

    if (table.status === "dirty") {
      return (
        <button
          type="button"
          onClick={() => advanceTurnoverStatus(table.tableNumber, "bussing")}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#EA580C] px-3 py-2 text-xs font-bold text-white"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{t.staff.actions.startBussing}</span>
        </button>
      );
    }

    if (table.status === "bussing") {
      return (
        <button
          type="button"
          onClick={() => advanceTurnoverStatus(table.tableNumber, "cleaning")}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#0284C7] px-3 py-2 text-xs font-bold text-white"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t.staff.actions.sanitize}</span>
        </button>
      );
    }

    if (table.status === "cleaning") {
      return (
        <button
          type="button"
          onClick={() => advanceTurnoverStatus(table.tableNumber, "available")}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#2D6A4F] px-3 py-2 text-xs font-bold text-white"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t.staff.actions.markCleanReady}</span>
        </button>
      );
    }

    if (table.status === "paid" && remainingBalance === 0) {
      return (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => advanceTurnoverStatus(table.tableNumber, "dirty")}
            className="inline-flex items-center justify-center gap-1 rounded border border-[#C2410C]/40 bg-[#FFEDD5] px-2.5 py-2 text-xs font-bold text-[#9A3412]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t.staff.actions.markDirty}</span>
          </button>
          <button
            type="button"
            onClick={() => advanceTurnoverStatus(table.tableNumber, "available")}
            className="inline-flex items-center justify-center gap-1 rounded bg-[#2D6A4F] px-2.5 py-2 text-xs font-bold text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t.staff.actions.markCleanReady}</span>
          </button>
        </div>
      );
    }

    if (pendingPay && (roleLens === "cashier" || roleLens === "all")) {
      return (
        <button
          type="button"
          onClick={() => confirmPayment(pendingPay.id, sessionUser?.name || "FOH Cashier")}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#2D6A4F] px-3 py-2 text-xs font-bold text-white"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          <span>
            {t.staff.actions.confirmPaid} ·{" "}
            {formatMoney(pendingPay.amountBdt, state.settings.currency)}
          </span>
        </button>
      );
    }

    if (heldOrder && (roleLens === "waiter" || roleLens === "all")) {
      return (
        <button
          type="button"
          onClick={() => fireCourse(heldOrder.id, table.assignedWaiter)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#B47B2B] px-3 py-2 text-xs font-bold text-white"
        >
          <Flame className="h-3.5 w-3.5" />
          <span>
            {t.staff.actions.fireCourse} {heldOrder.courseNumber}
          </span>
        </button>
      );
    }

    if (readyOrder && (roleLens === "waiter" || roleLens === "runner" || roleLens === "all")) {
      return (
        <button
          type="button"
          onClick={() => advanceOrderStatus(readyOrder.id, "served")}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#2D6A4F] px-3 py-2 text-xs font-bold text-white"
        >
          <CheckCheck className="h-3.5 w-3.5" />
          <span>{t.staff.actions.markServed}</span>
        </button>
      );
    }

    return null;
  };

  const showUrgentCalls = roleLens === "all" || roleLens === "waiter" || roleLens === "host";
  const showCashierRail = roleLens === "all" || roleLens === "cashier";
  const showManagerPinRail = roleLens === "all" || roleLens === "waiter";
  const showTableOrders = roleLens === "all" || roleLens === "waiter" || roleLens === "runner";
  const showBillingControls = roleLens === "all" || roleLens === "cashier";
  const showHostTools = roleLens === "all" || roleLens === "host" || roleLens === "waiter";

  const activeSummary = t.staff.roleSummaries[roleLens];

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
        {/* Role-Scoped Header + Workspace Lens Switcher */}
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#DED4C6] pb-4 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[#1E1916]">
                {t.staff.consoleTitle}
              </h1>
              {sessionUser && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DED4C6] bg-white px-3 py-0.5 text-xs font-semibold text-[#5C5046]">
                  <span>{t.staff.signedInAs}:</span>
                  <span className="text-[#1E1916]">{sessionUser.name}</span>
                  <span className="rounded bg-[#F1EAE0] px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold text-[#8C5C1A]">
                    {t.common.roles[sessionUser.role]}
                  </span>
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#5C5046]">{activeSummary}</p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            {canSwitchLens && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#5C5046]">
                  {t.staff.roleLensLabel}:
                </span>
                {FOH_LENSES.map((lens) => (
                  <button
                    key={lens}
                    type="button"
                    onClick={() => setRoleLens(lens)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      roleLens === lens
                        ? "border-[#1E1916] bg-[#1E1916] text-[#FAF7F2]"
                        : "border-[#DED4C6] bg-white text-[#5C5046] hover:border-[#B47B2B]"
                    }`}
                  >
                    {lens === "all" ? t.staff.allFoh : t.common.roles[lens]}
                  </button>
                ))}
              </div>
            )}

            {(roleLens === "all" || roleLens === "host" || roleLens === "waiter") && (
              <div className="flex flex-wrap gap-1.5">
                {(["all", "active", "billing", "turnover"] as FilterMode[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded border px-3 py-1 text-xs font-semibold transition-colors ${
                      filter === f
                        ? "border-[#B47B2B] bg-[#B47B2B] text-[#1E1916]"
                        : "border-[#DED4C6] bg-white text-[#5C5046] hover:border-[#B47B2B]"
                    }`}
                  >
                    {t.staff.filters[f]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Urgent Waiter Call Banner */}
        {showUrgentCalls && activeCalls.length > 0 && (
          <section className="mb-6 rounded-lg border-2 border-[#B91C1C] bg-[#FEF2F2] p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#991B1B]">
              <BellRing className="h-4 w-4 animate-pulse" />
              <span>
                {t.staff.urgentCalls} ({activeCalls.length})
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {activeCalls.map((call) => (
                <div
                  key={call.id}
                  className="flex items-center justify-between gap-3 rounded border border-[#FECACA] bg-white p-3"
                >
                  <div>
                    <div className="font-mono-tabular text-xs font-bold text-[#991B1B]">
                      {t.common.table} {call.tableNumber} · {call.reason}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#5C5046]">
                      {new Date(call.createdAt).toLocaleTimeString()} ·{" "}
                      {call.status.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {call.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => updateWaiterCall(call.id, "acknowledged")}
                        className="rounded border border-[#B47B2B] bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#78350F]"
                      >
                        {t.staff.acknowledge}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateWaiterCall(call.id, "resolved")}
                      className="rounded bg-[#2D6A4F] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      {t.staff.resolve}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Dedicated Runner Pass Queue */}
        {roleLens === "runner" && (
          <section className="mb-6 rounded-lg border border-[#DED4C6] bg-white p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1E1916]">
              <Utensils className="h-4 w-4 text-[#B47B2B]" />
              <span>{t.staff.runnerQueueTitle}</span>
            </h2>
            {runnerOrders.length === 0 ? (
              <p className="text-xs text-[#5C5046]">{t.staff.runnerEmpty}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {runnerOrders.map((order) => (
                  <div
                    key={order.id}
                    className={`rounded-lg border p-3.5 ${
                      order.status === "ready"
                        ? "border-[#2D6A4F] bg-[#E6F4EA]/50"
                        : "border-[#DED4C6] bg-[#FAF7F2]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                        {t.common.table} {order.tableNumber} · C{order.courseNumber}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono-tabular text-[11px] font-bold uppercase ${
                          order.status === "ready"
                            ? "bg-[#2D6A4F] text-white"
                            : "bg-[#B47B2B] text-white"
                        }`}
                      >
                        {t.common.statuses[order.status]}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1 text-xs">
                      {order.items
                        .filter((i) => i.itemStatus !== "voided" && i.itemStatus !== "cancelled")
                        .map((i) => (
                          <li key={i.id} className="flex justify-between">
                            <span>
                              <strong className="font-mono-tabular">{i.quantity}×</strong> {i.name}
                            </span>
                            <span className="text-[#5C5046]">{i.station}</span>
                          </li>
                        ))}
                    </ul>
                    {order.status === "ready" && (
                      <button
                        type="button"
                        onClick={() => advanceOrderStatus(order.id, "served")}
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#2D6A4F] px-3 py-2 text-xs font-bold text-white"
                      >
                        <CheckCheck className="h-4 w-4" />
                        <span>{t.staff.actions.markServed}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Dedicated Busser Turnover Queue */}
        {roleLens === "busser" && (
          <section className="mb-6 rounded-lg border border-[#DED4C6] bg-white p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1E1916]">
              <Sparkles className="h-4 w-4 text-[#B47B2B]" />
              <span>{t.staff.busserQueueTitle}</span>
            </h2>
            {turnoverTables.length === 0 ? (
              <p className="text-xs text-[#5C5046]">{t.staff.busserEmpty}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {turnoverTables.map((tbl) => (
                  <div
                    key={tbl.tableNumber}
                    className="flex flex-col justify-between rounded-lg border border-[#DED4C6] bg-[#FAF7F2] p-4"
                  >
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono-tabular text-base font-bold">{tbl.label}</div>
                        <div className="text-xs text-[#5C5046]">{tbl.section}</div>
                      </div>
                      <StatusBadge status={tbl.status} />
                    </div>
                    {renderPrimaryTableAction(tbl, 0)}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Main Floor / Cashier Workspace */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-2">
            {(roleLens === "cashier"
              ? state.tables.filter((tbl) => {
                  const hasPendingPay = state.payments.some(
                    (p) => p.tableNumber === tbl.tableNumber && p.status === "requested"
                  );
                  return (
                    hasPendingPay ||
                    tbl.status === "payment_requested" ||
                    tbl.status === "served" ||
                    tbl.status === "paid"
                  );
                })
              : filteredTables
            ).map((table) => {
              const tableOrders = state.orders.filter(
                (o) => o.tableNumber === table.tableNumber
              );
              const tablePayments = state.payments.filter(
                (p) => p.tableNumber === table.tableNumber
              );
              const subtotal = tableOrders.reduce(
                (acc, o) =>
                  acc +
                  o.items
                    .filter((i) => i.itemStatus !== "voided" && i.itemStatus !== "cancelled")
                    .reduce(
                      (s, i) => s + (i.unitPriceBdt + i.modifierUpchargeBdt) * i.quantity,
                      0
                    ),
                0
              );
              const breakdown = calculateBillBreakdown(subtotal, state.settings);
              const confirmedPaidTotal = tablePayments
                .filter((p) => p.status === "confirmed")
                .reduce((s, p) => s + p.amountBdt, 0);
              const remainingBalance = Math.max(0, breakdown.totalBdt - confirmedPaidTotal);

              const activeSession = table.activeSessionId
                ? state.sessions.find((s) => s.id === table.activeSessionId)
                : null;
              const primaryAction = renderPrimaryTableAction(table, remainingBalance);

              return (
                <article
                  key={table.tableNumber}
                  className="flex flex-col justify-between rounded-lg border border-[#DED4C6] bg-white p-4"
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-mono-tabular text-base font-bold text-[#1E1916]">
                            {table.label}
                          </h2>
                          <span className="rounded bg-[#F1EAE0] px-1.5 py-0.5 text-[11px] font-medium text-[#5C5046]">
                            {table.section}
                          </span>
                          {table.mergedIntoTable && (
                            <span className="inline-flex items-center gap-1 rounded bg-[#FEF3C7] px-1.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#92400E]">
                              {t.staff.mergedInto}
                              {table.mergedIntoTable}
                              {showHostTools && (
                                <button
                                  type="button"
                                  onClick={() => unmergeTable(table.tableNumber, table.assignedWaiter)}
                                  className="ml-1 underline"
                                >
                                  {t.staff.unmerge}
                                </button>
                              )}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5C5046]">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {table.guestCount}/{table.capacity}
                          </span>
                          <span>· {table.assignedWaiter}</span>
                          {activeSession && (
                            <span className="rounded bg-[#FAF7F2] px-1.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#8C5C1A]">
                              {t.staff.sessionCode}: {activeSession.sessionToken}
                            </span>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={hydrated ? table.status : "available"} />
                    </div>

                    {/* Primary Next Action (1 prominent, unambiguous button) */}
                    {primaryAction && <div className="mt-3">{primaryAction}</div>}

                    {/* Active Orders (shown for Waiter / Runner / All) */}
                    {showTableOrders && tableOrders.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-[#EDE5D9] pt-2.5">
                        {tableOrders.map((order) => (
                          <div
                            key={order.id}
                            className="rounded border border-[#EDE5D9] bg-[#FAF7F2] p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono-tabular font-bold">
                                #{order.id.slice(0, 6)} · C{order.courseNumber}
                                {order.courseStatus === "held" ? " (HELD)" : ""}
                              </span>
                              <span className="font-mono-tabular uppercase text-[#8C5C1A]">
                                {t.common.statuses[order.status]}
                              </span>
                            </div>

                            <ul className="mt-1.5 space-y-1">
                              {order.items.map((item) => (
                                <li
                                  key={item.id}
                                  className={`flex items-center justify-between gap-2 ${
                                    item.itemStatus === "voided" ? "line-through opacity-50" : ""
                                  }`}
                                >
                                  <span>
                                    <span className="font-mono-tabular font-semibold">
                                      {item.quantity}×
                                    </span>{" "}
                                    {item.name}
                                    {item.allergyNote ? ` (${item.allergyNote})` : ""}
                                  </span>
                                  {item.itemStatus !== "voided" &&
                                    (roleLens === "all" || roleLens === "waiter") && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const mgr = await verifyManagerPin();
                                          if (mgr) {
                                            voidOrderItem(order.id, item.id, mgr, "FOH Void");
                                          }
                                        }}
                                        className="rounded border border-[#B91C1C]/40 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#B91C1C]"
                                      >
                                        {t.staff.actions.voidItem}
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
                                  <Flame className="h-3 w-3" />
                                  {t.staff.actions.fireCourse} {order.courseNumber}
                                </button>
                              )}
                              {order.status === "ordered" && order.courseStatus !== "held" && (
                                <button
                                  type="button"
                                  onClick={() => advanceOrderStatus(order.id, "preparing")}
                                  className="inline-flex items-center gap-1 rounded bg-[#B47B2B] px-2 py-1 font-semibold text-white"
                                >
                                  <ChefHat className="h-3 w-3" />
                                  {t.staff.actions.startPrep}
                                </button>
                              )}
                              {order.status === "preparing" && (
                                <button
                                  type="button"
                                  onClick={() => advanceOrderStatus(order.id, "ready")}
                                  className="inline-flex items-center gap-1 rounded bg-[#1E1916] px-2 py-1 font-semibold text-white"
                                >
                                  <Utensils className="h-3 w-3" />
                                  {t.staff.actions.markReady}
                                </button>
                              )}
                              {order.status === "ready" && (
                                <button
                                  type="button"
                                  onClick={() => advanceOrderStatus(order.id, "served")}
                                  className="inline-flex items-center gap-1 rounded bg-[#2D6A4F] px-2 py-1 font-semibold text-white"
                                >
                                  <CheckCheck className="h-3 w-3" />
                                  {t.staff.actions.markServed}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Payment Requests (shown for Cashier / All) */}
                    {showBillingControls && tablePayments.length > 0 && (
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
                                onClick={() =>
                                  confirmPayment(p.id, sessionUser?.name || "FOH Cashier")
                                }
                                className="rounded bg-[#2D6A4F] px-2.5 py-1 font-bold text-white"
                              >
                                {t.staff.actions.confirmPaid}
                              </button>
                            ) : (
                              <span className="font-bold text-[#2D6A4F]">
                                {t.staff.actions.confirmed}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Clean Table Footer + Collapsible Secondary Tools */}
                  <div className="mt-4 space-y-2.5 border-t border-[#EDE5D9] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <Link
                        href={`/t/${table.tableNumber}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#8C5C1A] hover:underline"
                      >
                        {t.staff.qrPortal} <ExternalLink className="h-3 w-3" />
                      </Link>
                      {subtotal > 0 && (
                        <span className="font-mono-tabular font-bold text-[#1E1916]">
                          {t.staff.estTotal}:{" "}
                          {formatMoney(breakdown.totalBdt, state.settings.currency)}
                          {remainingBalance > 0 && remainingBalance < breakdown.totalBdt
                            ? ` (${t.staff.remainingBal}: ${formatMoney(
                                remainingBalance,
                                state.settings.currency
                              )})`
                            : ""}
                        </span>
                      )}
                    </div>

                    {/* Mixed-Tender Partial Settlement (Cashier / All) */}
                    {showBillingControls && remainingBalance > 0 && (
                      <div className="flex items-center gap-1.5 text-xs">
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
                          placeholder={`${t.staff.actions.partialPlaceholder} (${remainingBalance})`}
                          className="w-32 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1 font-mono-tabular text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const amt = Number(
                              partialCashInput[table.tableNumber] || remainingBalance
                            );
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
                            setPartialCashInput((prev) => ({
                              ...prev,
                              [table.tableNumber]: "",
                            }));
                          }}
                          className="rounded border border-[#DED4C6] bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-[#1E1916]"
                        >
                          {t.staff.actions.collectCash}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const amt = Number(
                              partialCashInput[table.tableNumber] || remainingBalance
                            );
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
                            setPartialCashInput((prev) => ({
                              ...prev,
                              [table.tableNumber]: "",
                            }));
                          }}
                          className="rounded border border-[#DED4C6] bg-white px-2.5 py-1 text-[11px] font-semibold hover:border-[#1E1916]"
                        >
                          {t.staff.actions.collectPos}
                        </button>
                      </div>
                    )}

                    {/* Collapsible Secondary Floor & Override Tools */}
                    {showHostTools &&
                      table.status !== "available" &&
                      table.status !== "dirty" &&
                      table.status !== "bussing" &&
                      table.status !== "cleaning" && (
                        <details className="rounded border border-[#EDE5D9] bg-[#FAF7F2] px-2.5 py-1.5 text-xs">
                          <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-[#5C5046]">
                            <span>{t.staff.moreActions}</span>
                            <ChevronDown className="h-3.5 w-3.5" />
                          </summary>
                          <div className="mt-2.5 space-y-2 border-t border-[#EDE5D9] pt-2">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextWaiter =
                                    table.assignedWaiter === "Karim"
                                      ? "Nadia"
                                      : table.assignedWaiter === "Nadia"
                                      ? "Rafi"
                                      : "Karim";
                                  handoverTable(
                                    table.tableNumber,
                                    nextWaiter,
                                    table.assignedWaiter
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded border border-[#DED4C6] bg-white px-2 py-1 text-[11px] font-semibold"
                              >
                                <UserCheck className="h-3 w-3" />
                                {t.staff.actions.handover}
                              </button>
                              {(roleLens === "all" || roleLens === "waiter") && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const mgr = await verifyManagerPin();
                                    if (mgr) {
                                      writeOffWalkout(
                                        table.tableNumber,
                                        mgr,
                                        "Walkout write-off"
                                      );
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-[#B91C1C]/40 bg-white px-2 py-1 text-[11px] font-semibold text-[#B91C1C]"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  {t.staff.actions.walkout}
                                </button>
                              )}
                            </div>

                            {availableTables.length > 0 && (
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={
                                    transferTarget[table.tableNumber] ??
                                    availableTables[0].tableNumber
                                  }
                                  onChange={(e) =>
                                    setTransferTarget((prev) => ({
                                      ...prev,
                                      [table.tableNumber]: Number(e.target.value),
                                    }))
                                  }
                                  className="flex-1 rounded border border-[#DED4C6] bg-white px-2 py-1 text-xs"
                                >
                                  {availableTables.map((at) => (
                                    <option key={at.tableNumber} value={at.tableNumber}>
                                      {at.label} ({at.section})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    transferTable(
                                      table.tableNumber,
                                      transferTarget[table.tableNumber] ??
                                        availableTables[0].tableNumber
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-[#1E1916] px-2.5 py-1 text-xs font-semibold text-white"
                                >
                                  <ArrowRightLeft className="h-3 w-3" />
                                  {t.staff.actions.moveTable}
                                </button>
                              </div>
                            )}

                            {!table.mergedIntoTable && availableTables.length > 0 && (
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={
                                    mergeTarget[table.tableNumber] ??
                                    availableTables[0].tableNumber
                                  }
                                  onChange={(e) =>
                                    setMergeTarget((prev) => ({
                                      ...prev,
                                      [table.tableNumber]: Number(e.target.value),
                                    }))
                                  }
                                  className="flex-1 rounded border border-[#DED4C6] bg-white px-2 py-1 text-xs"
                                >
                                  {availableTables.map((at) => (
                                    <option key={at.tableNumber} value={at.tableNumber}>
                                      +{at.label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    mergeTables(
                                      table.tableNumber,
                                      mergeTarget[table.tableNumber] ??
                                        availableTables[0].tableNumber,
                                      table.assignedWaiter
                                    )
                                  }
                                  className="rounded border border-[#B47B2B] bg-[#FEF3C7] px-2.5 py-1 text-xs font-semibold text-[#78350F]"
                                >
                                  {t.staff.actions.mergeTable}
                                </button>
                              </div>
                            )}
                          </div>
                        </details>
                      )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Right Rail: Scoped by Role */}
          <aside className="space-y-4">
            {/* Manager Override PIN (only for All FOH & Waiter) */}
            {showManagerPinRail && (
              <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E1916]">
                  <ShieldAlert className="h-4 w-4 text-[#B47B2B]" />
                  {t.staff.managerPinTitle}
                </h2>
                <p className="mt-1 text-xs text-[#5C5046]">{t.staff.managerPinHint}</p>
                <input
                  type="password"
                  value={managerPin}
                  onChange={(e) => {
                    setManagerPin(e.target.value);
                    setPinError(null);
                  }}
                  placeholder={t.staff.managerPinPlaceholder}
                  className="mt-2.5 w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 font-mono-tabular text-sm"
                />
                {pinError && <p className="mt-1.5 text-xs font-semibold text-[#B91C1C]">{pinError}</p>}
              </section>
            )}

            {/* Cashier Drawer (only for All FOH & Cashier) */}
            {showCashierRail && (
              <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E1916]">
                  <Wallet className="h-4 w-4 text-[#B47B2B]" />
                  {t.staff.cashDrawerTitle}
                </h2>
                {!openDrawer ? (
                  <div className="mt-3 space-y-2.5">
                    <label className="block text-xs text-[#5C5046]">
                      {t.staff.openingFloat} ({state.settings.currency})
                    </label>
                    <input
                      type="number"
                      value={openingFloat}
                      onChange={(e) => setOpeningFloat(e.target.value)}
                      className="w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 font-mono-tabular text-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        openCashDrawer(
                          sessionUser?.name || "Farhana",
                          Number(openingFloat) || 5000
                        )
                      }
                      className="w-full rounded bg-[#1E1916] px-3 py-2 text-xs font-bold text-white"
                    >
                      {t.staff.openDrawerBtn}
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 space-y-3 text-xs">
                    <div className="rounded bg-[#FAF7F2] p-2.5">
                      <div className="flex justify-between">
                        <span className="text-[#5C5046]">{t.staff.cashierLabel}</span>
                        <span className="font-bold">{openDrawer.cashierName}</span>
                      </div>
                      <div className="mt-1 flex justify-between">
                        <span className="text-[#5C5046]">{t.staff.openingFloat}</span>
                        <span className="font-mono-tabular font-bold">
                          {formatMoney(openDrawer.openingFloatBdt, state.settings.currency)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] italic text-[#8C5C1A]">
                        {t.staff.blindCloseHint}
                      </p>
                    </div>

                    <div className="space-y-1.5 border-t border-[#EDE5D9] pt-2.5">
                      <div className="font-semibold text-[#5C5046]">{t.staff.pettyCashTitle}</div>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          placeholder={t.staff.amountPlaceholder}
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
                          {t.staff.paidOut}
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
                          {t.staff.cashDrop}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-[#EDE5D9] pt-2.5">
                      <div className="font-semibold text-[#1E1916]">{t.staff.blindCloseTitle}</div>
                      <input
                        type="number"
                        placeholder={t.staff.countedCashPlaceholder}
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
                        {t.staff.closeDrawerBtn}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Live Floor Alerts */}
            <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold">{t.staff.notificationsTitle}</h2>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markNotificationsRead}
                    className="text-xs font-semibold text-[#8C5C1A] underline"
                  >
                    {t.staff.markAllRead}
                  </button>
                )}
              </div>
              {state.notifications.length === 0 ? (
                <p className="text-xs text-[#5C5046]">{t.staff.noNotifications}</p>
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
