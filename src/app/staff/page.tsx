"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRightLeft,
  Bell,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Flame,
  KeyRound,
  Layers,
  LogOut,
  PlusCircle,
  Printer,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  Utensils,
  Wallet,
  XCircle,
} from "lucide-react";
import { TopRail } from "@/components/TopRail";
import { StatusBadge } from "@/components/StatusBadge";
import { StaffOrderModal } from "@/components/StaffOrderModal";
import { PosTerminalBar } from "@/components/PosTerminalBar";
import { ThermalReceiptDialog } from "@/components/ThermalReceiptDialog";
import { playChime } from "@/lib/audio/chimes";
import {
  calculateBillBreakdown,
  formatMoney,
} from "@/lib/seed-data";
import { computeSessionTotalBdt, usePlateBeamStore } from "@/lib/store";
import { useLocale } from "@/lib/i18n/locale-context";
import type { PaymentMethod, StaffRole } from "@/lib/types";

type FohLens = "all" | "host" | "waiter" | "runner" | "busser" | "cashier";
type FilterTab = "all" | "active" | "billing" | "turnover";

export default function StaffDashboardPage() {
  const { t, locale } = useLocale();
  const {
    state,
    hydrated,
    isSupabaseConfigured,
    syncStatus,
    pendingSyncCount,
    retrySnfSync,
    setCurrency,
    checkInTable,
    placeOrder,
    updateWaiterCall,
    advanceOrderStatus,
    claimReadyOrder,
    fireCourse,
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
    checkoutPosTerminal,
    returnPosTerminal,
    setStaffingMode,
    markNotificationsRead,
  } = usePlateBeamStore();

  const [sessionUser, setSessionUser] = useState<{
    name: string;
    role: StaffRole;
  } | null>(null);
  const [roleLens, setRoleLens] = useState<FohLens>("waiter");

  const [filter, setFilter] = useState<FilterTab>("all");
  const [orderModalTable, setOrderModalTable] = useState<number | null>(null);
  const [billChoiceTable, setBillChoiceTable] = useState<number | null>(null);
  const [receiptTable, setReceiptTable] = useState<number | null>(null);
  const [mfsTrxMap, setMfsTrxMap] = useState<Record<string, string>>({});

  const [mergeTarget, setMergeTarget] = useState<Record<number, string>>({});
  const [moveTarget, setMoveTarget] = useState<Record<number, string>>({});
  const [partialCash, setPartialCash] = useState<Record<number, string>>({});
  const [drawerFloat, setDrawerFloat] = useState("5000");
  const [blindCount, setBlindCount] = useState("");
  const [pettyAmt, setPettyAmt] = useState("");
  const [pettyNote, setPettyNote] = useState("");
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Native <dialog> Manager PIN Modal state
  const pinDialogRef = useRef<HTMLDialogElement>(null);
  const pinTitleId = useId();
  const [pinModal, setPinModal] = useState<{
    title: string;
    onConfirm: (pin: string, reason: string) => void;
  } | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [reasonInput, setReasonInput] = useState("");

  useEffect(() => {
    fetch("/api/auth/pin")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const sess = data?.session ?? data?.user;
        if (data?.authenticated && sess) {
          const r = sess.role as StaffRole;
          setSessionUser({ name: sess.name, role: r });
          if (r === "manager" || r === "owner") setRoleLens("all");
          else if (r === "host" || r === "waiter" || r === "runner" || r === "busser" || r === "cashier") {
            setRoleLens(r);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const dialog = pinDialogRef.current;
    if (!dialog) return;
    if (pinModal && !dialog.open) {
      dialog.showModal();
    } else if (!pinModal && dialog.open) {
      dialog.close();
    }
  }, [pinModal]);

  useEffect(() => {
    const dialog = pinDialogRef.current;
    if (!dialog) return;
    const onClose = () => {
      dialog.returnValue = "";
      setPinModal(null);
    };
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  const isManagerOrOwner =
    sessionUser?.role === "manager" || sessionUser?.role === "owner";
  const isLeanCrew = (state.settings.staffingMode ?? "lean_crew") === "lean_crew";
  const actorName = sessionUser?.name ?? "Staff";

  const activeCalls = useMemo(
    () => state.waiterCalls.filter((c) => c.status !== "resolved"),
    [state.waiterCalls]
  );

  const pendingPayments = useMemo(
    () => state.payments.filter((p) => p.status === "requested"),
    [state.payments]
  );

  const readyOrders = useMemo(
    () =>
      state.orders.filter(
        (o) =>
          o.status === "ready" ||
          (o.courseStatus === "fired" && o.status === "preparing")
      ),
    [state.orders]
  );

  const prevAlertsRef = useRef<{ calls: number; ready: number; pay: number } | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    const readyOnly = state.orders.filter((o) => o.status === "ready").length;
    const cur = {
      calls: activeCalls.length,
      ready: readyOnly,
      pay: pendingPayments.length,
    };
    if (prevAlertsRef.current) {
      if (cur.calls > prevAlertsRef.current.calls) playChime("alert");
      else if (cur.ready > prevAlertsRef.current.ready) playChime("ready");
      else if (cur.pay > prevAlertsRef.current.pay) playChime("cash");
    }
    prevAlertsRef.current = cur;
  }, [hydrated, activeCalls.length, pendingPayments.length, state.orders]);

  const dirtyTables = useMemo(
    () =>
      state.tables.filter((tbl) =>
        ["paid", "dirty", "bussing", "cleaning"].includes(tbl.status)
      ),
    [state.tables]
  );

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const openDrawer = useMemo(
    () => state.cashDrawers.find((d) => d.status === "open") ?? null,
    [state.cashDrawers]
  );

  const waiterNames = useMemo(() => {
    const fromStaff = state.staffUsers
      .filter((u) => u.active && (u.role === "waiter" || u.role === "host"))
      .map((u) => u.name);
    return fromStaff.length > 0 ? fromStaff : ["Karim", "Nadia", "Rafi"];
  }, [state.staffUsers]);

  const activeTableNumbers = useMemo(
    () =>
      state.tables
        .filter((tbl) => tbl.status !== "available")
        .map((tbl) => tbl.tableNumber),
    [state.tables]
  );

  const filteredTables = useMemo(() => {
    const base = state.tables.filter((tbl) => {
      if (filter === "active") {
        return ["seated", "ordered", "preparing", "ready", "served"].includes(tbl.status);
      }
      if (filter === "billing") {
        return ["payment_requested", "paid"].includes(tbl.status);
      }
      if (filter === "turnover") {
        return ["paid", "dirty", "bussing", "cleaning"].includes(tbl.status);
      }
      return true;
    });

    if (roleLens === "cashier" && filter === "all") {
      return [...base].sort((a, b) => {
        const score = (s: string) =>
          s === "payment_requested" ? 0 : s === "served" ? 1 : s === "paid" ? 2 : 3;
        return score(a.status) - score(b.status);
      });
    }
    if (roleLens === "busser" && filter === "all") {
      return [...base].sort((a, b) => {
        const score = (s: string) =>
          ["dirty", "bussing", "cleaning", "paid"].includes(s) ? 0 : 1;
        return score(a.status) - score(b.status);
      });
    }
    return base;
  }, [state.tables, filter, roleLens]);

  const outOfStockItems = useMemo(
    () => state.menuItems.filter((m) => !m.available),
    [state.menuItems]
  );

  const openManagerAuth = (
    title: string,
    onConfirm: (pin: string, reason: string) => void
  ) => {
    setPinInput("");
    setReasonInput("");
    setPinModal({ title, onConfirm });
  };

  const handleRequestBill = (tableNumber: number, method: PaymentMethod) => {
    const table = state.tables.find((x) => x.tableNumber === tableNumber);
    if (!table) return;
    const { subtotalBdt, totalBdt } = computeSessionTotalBdt(
      state.orders,
      tableNumber,
      table.activeSessionId,
      state.settings
    );
    const paidAlready = state.payments
      .filter(
        (p) =>
          p.tableNumber === tableNumber &&
          p.status === "confirmed" &&
          (!table.activeSessionId || !p.sessionId || p.sessionId === table.activeSessionId)
      )
      .reduce((s, p) => s + (p.amountBdt - p.tipBdt), 0);
    const due = Math.max(0, totalBdt - paidAlready);

    requestPayment({
      tableNumber,
      method,
      splitMode: "full",
      subtotalBdt,
      itemIds: [],
      receiptRequested: method === "cash",
      overrideAmountBdt: due < totalBdt ? due : undefined,
    });
    setBillChoiceTable(null);
    setBannerMsg(
      locale === "bn"
        ? `টেবিল ${String(tableNumber).padStart(2, "0")}-এর বিল কাউন্টারে পাঠানো হয়েছে।`
        : `Bill request for Table ${String(tableNumber).padStart(2, "0")} sent to Cashier Desk.`
    );
  };

  const roleBadgeLabel = (r: FohLens) => {
    if (r === "all") return t.staff.allFoh;
    return t.common.roles[r];
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#F5EFE6]">
        <TopRail
          restaurantName={state.settings.name}
          currency={state.settings.currency}
          isSupabaseConfigured={isSupabaseConfigured}
        />
        <main className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-[#6B6158]">
          {locale === "bn" ? "লোড হচ্ছে..." : "Loading..."}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5EFE6] pb-16">
      <TopRail
        restaurantName={state.settings.name}
        currency={state.settings.currency}
        onCurrencyChange={setCurrency}
        unreadCount={unreadCount}
        syncStatus={syncStatus}
        pendingSyncCount={pendingSyncCount}
        onRetrySync={retrySnfSync}
        isSupabaseConfigured={isSupabaseConfigured}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Header & Role Workspace Bar */}
        <div className="flex flex-col gap-3 border-b border-[#DFD5C5] pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[#1E1916]">
                {t.staff.consoleTitle}
              </h1>
              {sessionUser && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD5C5] bg-white px-3 py-1 text-xs font-semibold text-[#1E1916]">
                  <UserCheck className="h-3.5 w-3.5 text-[#B47B2B]" />
                  {t.staff.signedInAs}: <strong>{sessionUser.name}</strong>
                  <span className="rounded bg-[#F5EFE6] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#8C6A4A]">
                    {t.common.roles[sessionUser.role]}
                  </span>
                </span>
              )}
              <span className="rounded-full bg-[#1E1916]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1E1916]">
                {isLeanCrew ? t.staff.staffingModeLean : t.staff.staffingModeBrigade}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#6B6158]">
              {t.staff.roleSummaries[roleLens]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Staffing Mode Switcher for Managers/Owners */}
            {isManagerOrOwner && (
              <div className="flex items-center gap-1 rounded-lg border border-[#DFD5C5] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setStaffingMode("lean_crew")}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    isLeanCrew
                      ? "bg-[#B47B2B] text-white"
                      : "text-[#6B6158] hover:text-[#1E1916]"
                  }`}
                >
                  {locale === "bn" ? "লিন ক্রু" : "Lean Crew"}
                </button>
                <button
                  type="button"
                  onClick={() => setStaffingMode("full_brigade")}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    !isLeanCrew
                      ? "bg-[#B47B2B] text-white"
                      : "text-[#6B6158] hover:text-[#1E1916]"
                  }`}
                >
                  {locale === "bn" ? "ফুল ব্রিগেড" : "Full Brigade"}
                </button>
              </div>
            )}

            {/* Manager / Owner Role Lens Switcher */}
            {isManagerOrOwner && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#DFD5C5] bg-white p-1">
                {(["all", "host", "waiter", "runner", "busser", "cashier"] as FohLens[]).map(
                  (lens) => (
                    <button
                      key={lens}
                      type="button"
                      onClick={() => setRoleLens(lens)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                        roleLens === lens
                          ? "bg-[#1E1916] text-[#FAF6F0]"
                          : "text-[#6B6158] hover:text-[#1E1916]"
                      }`}
                    >
                      {roleBadgeLabel(lens)}
                    </button>
                  )
                )}
              </div>
            )}

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 rounded-lg border border-[#DFD5C5] bg-white p-1">
              {(["all", "active", "billing", "turnover"] as FilterTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    filter === tab
                      ? "bg-[#1E1916] text-[#FAF6F0]"
                      : "text-[#6B6158] hover:text-[#1E1916]"
                  }`}
                >
                  {t.staff.filters[tab]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Out-of-Stock Alert for Floor Staff */}
        {outOfStockItems.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#B47B2B]/40 bg-[#FFF8EB] px-4 py-2.5 text-xs text-[#854D0E]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#B47B2B]" />
            <strong>{locale === "bn" ? "স্টক শেষ:" : "Sold Out Today:"}</strong>
            <span>{outOfStockItems.map((i) => i.name).join(", ")}</span>
          </div>
        )}

        {bannerMsg && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-[#1B7F4E]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#16653E]">
            <span>{bannerMsg}</span>
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              className="font-bold underline"
            >
              OK
            </button>
          </div>
        )}

        {/* Urgent Guest Requests (Waiter / Host / All) */}
        {(roleLens === "all" || roleLens === "waiter" || roleLens === "host") &&
          activeCalls.length > 0 && (
            <section className="mt-5 rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] p-4">
              <h2 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-[#991B1B]">
                <Bell className="h-4 w-4 animate-pulse" />
                {t.staff.urgentCalls} ({activeCalls.length})
              </h2>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {activeCalls.map((call) => (
                  <div
                    key={call.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#FCA5A5] bg-white p-3"
                  >
                    <div>
                      <div className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                        {locale === "bn"
                          ? `টেবিল ${String(call.tableNumber).padStart(2, "0")}`
                          : `Table ${String(call.tableNumber).padStart(2, "0")}`}
                      </div>
                      <div className="text-xs text-[#6B6158]">{call.reason}</div>
                    </div>
                    <div className="flex gap-1.5">
                      {call.status === "pending" && (
                        <button
                          type="button"
                          onClick={() => updateWaiterCall(call.id, "acknowledged")}
                          className="min-h-[38px] rounded-lg bg-[#B47B2B] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          {t.staff.acknowledge}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => updateWaiterCall(call.id, "resolved")}
                        className="min-h-[38px] rounded-lg bg-[#1B7F4E] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        {t.staff.resolve}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

        {/* Lean Crew Waiter OR Dedicated Runner: Food Ready at Pass */}
        {(roleLens === "all" ||
          roleLens === "runner" ||
          (roleLens === "waiter" && isLeanCrew)) &&
          readyOrders.filter((o) => o.status === "ready").length > 0 && (
            <section className="mt-5 rounded-xl border border-[#1B7F4E]/35 bg-[#ECFDF5] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#16653E]">
                  <Utensils className="h-4 w-4" />
                  {t.staff.runnerQueueTitle} (
                  {readyOrders.filter((o) => o.status === "ready").length})
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {readyOrders
                  .filter((o) => o.status === "ready")
                  .map((ord) => (
                    <div
                      key={ord.id}
                      className="flex flex-col justify-between rounded-lg border border-[#1B7F4E]/30 bg-white p-3.5"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                            {locale === "bn"
                              ? `টেবিল ${String(ord.tableNumber).padStart(2, "0")}`
                              : `Table ${String(ord.tableNumber).padStart(2, "0")}`}
                          </span>
                          <StatusBadge status={ord.status} />
                        </div>
                        {ord.claimedByWaiter && (
                          <div className="mt-1 text-xs font-semibold text-[#B47B2B]">
                            {locale === "bn"
                              ? `নিচ্ছেন: ${ord.claimedByWaiter}`
                              : `Running: ${ord.claimedByWaiter}`}
                          </div>
                        )}
                        <ul className="mt-2 space-y-1 text-xs text-[#6B6158]">
                          {ord.items
                            .filter((i) => i.itemStatus !== "voided" && i.itemStatus !== "cancelled")
                            .map((i) => (
                              <li key={i.id}>
                                <strong className="text-[#1E1916]">{i.quantity}×</strong> {i.name}
                              </li>
                            ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          claimReadyOrder(ord.id, actorName);
                          advanceOrderStatus(ord.id, "served");
                        }}
                        className="mt-3 min-h-[44px] w-full rounded-lg bg-[#1B7F4E] px-3 py-2 text-xs font-bold text-white hover:bg-[#16653E]"
                      >
                        {t.staff.actions.claimServe}
                      </button>
                    </div>
                  ))}
              </div>
            </section>
          )}

        {/* Lean Crew Waiter OR Dedicated Busser: Table Cleaning Queue */}
        {(roleLens === "all" ||
          roleLens === "busser" ||
          (roleLens === "waiter" && isLeanCrew)) &&
          dirtyTables.length > 0 && (
            <section className="mt-5 rounded-xl border border-[#DFD5C5] bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E1916]">
                  <Sparkles className="h-4 w-4 text-[#B47B2B]" />
                  {t.staff.busserQueueTitle} ({dirtyTables.length})
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {dirtyTables.map((tbl) => (
                  <div
                    key={tbl.tableNumber}
                    className="flex flex-col justify-between rounded-lg border border-[#DFD5C5] bg-[#FAF6F0] p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                        {tbl.label}
                      </span>
                      <StatusBadge status={tbl.status} />
                    </div>
                    <button
                      type="button"
                      onClick={() => resetTable(tbl.tableNumber)}
                      className="mt-3 min-h-[44px] w-full rounded-lg bg-[#1B7F4E] px-3 py-2 text-xs font-bold text-white hover:bg-[#16653E]"
                    >
                      {t.staff.actions.markCleanReady}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

        {/* Portable POS Machine Custody Bar (Cashier Desk + Waiter Visibility) */}
        {(roleLens === "all" || roleLens === "cashier" || roleLens === "waiter") && (
          <PosTerminalBar
            terminals={state.posTerminals}
            waiters={waiterNames}
            activeTables={activeTableNumbers}
            canManage={roleLens === "all" || roleLens === "cashier"}
            onCheckout={checkoutPosTerminal}
            onReturn={returnPosTerminal}
          />
        )}

        {/* Cashier Desk: Pending Bills, MFS TrxID Gate & Drawer */}
        {(roleLens === "all" || roleLens === "cashier") && (
          <section className="mt-5 grid gap-5 lg:grid-cols-12">
            <div className="rounded-xl border border-[#DFD5C5] bg-white p-4 lg:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E1916]">
                  <CreditCard className="h-4 w-4 text-[#B47B2B]" />
                  {t.staff.cashierQueueTitle} ({pendingPayments.length})
                </h2>
              </div>
              {pendingPayments.length === 0 ? (
                <p className="text-xs text-[#6B6158]">{t.staff.cashierEmpty}</p>
              ) : (
                <div className="space-y-3">
                  {pendingPayments.map((pay) => {
                    const isMfs = pay.method === "digital";
                    const trxVal = mfsTrxMap[pay.id] ?? "";
                    const canConfirm = !isMfs || trxVal.trim().length >= 4;

                    return (
                      <div
                        key={pay.id}
                        className="rounded-lg border border-[#DFD5C5] bg-[#FAF6F0] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                              {locale === "bn"
                                ? `টেবিল ${String(pay.tableNumber).padStart(2, "0")}`
                                : `Table ${String(pay.tableNumber).padStart(2, "0")}`}{" "}
                              · {formatMoney(pay.amountBdt, state.settings.currency)}
                            </div>
                            <div className="text-xs text-[#6B6158]">
                              {pay.method.toUpperCase()} · {pay.splitMode}
                              {pay.reference ? ` · ${pay.reference}` : ""}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setReceiptTable(pay.tableNumber)}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#DFD5C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1916] hover:border-[#B47B2B]"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              {locale === "bn" ? "বিল প্রিন্ট" : "Print Mushak 6.3"}
                            </button>
                            <button
                              type="button"
                              disabled={!canConfirm}
                              onClick={() => confirmPayment(pay.id, actorName, trxVal)}
                              className="min-h-[40px] rounded-lg bg-[#1B7F4E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#16653E] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              {t.staff.actions.confirmPaid}
                            </button>
                          </div>
                        </div>

                        {isMfs && (
                          <div className="mt-2.5 flex items-center gap-2 border-t border-[#EAE2D3] pt-2.5">
                            <input
                              type="text"
                              value={trxVal}
                              onChange={(e) =>
                                setMfsTrxMap((p) => ({ ...p, [pay.id]: e.target.value }))
                              }
                              placeholder={t.staff.mfsTrxPlaceholder}
                              className="min-h-[38px] flex-1 rounded-md border border-[#DFD5C5] bg-white px-3 py-1 text-xs font-mono-tabular text-[#1E1916]"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Cash Drawer */}
            <div className="rounded-xl border border-[#DFD5C5] bg-white p-4 lg:col-span-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1E1916]">
                <Wallet className="h-4 w-4 text-[#B47B2B]" />
                {t.staff.cashDrawerTitle}
              </h2>
              {!openDrawer ? (
                <div className="space-y-2.5">
                  <label className="block text-xs font-medium text-[#6B6158]">
                    {t.staff.openingFloat} ({state.settings.currency})
                  </label>
                  <input
                    type="number"
                    value={drawerFloat}
                    onChange={(e) => setDrawerFloat(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-[#DFD5C5] bg-[#FAF6F0] px-3 py-1.5 text-sm font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={() => openCashDrawer(actorName, Number(drawerFloat) || 0)}
                    className="min-h-[44px] w-full rounded-lg bg-[#1E1916] px-4 py-2 text-xs font-bold text-[#FAF6F0]"
                  >
                    {t.staff.openDrawerBtn}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-lg bg-[#FAF6F0] p-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#6B6158]">{t.staff.cashierLabel}</span>
                      <strong>{openDrawer.cashierName}</strong>
                    </div>
                    <div className="mt-1 flex justify-between">
                      <span className="text-[#6B6158]">{t.staff.openingFloat}</span>
                      <strong className="font-mono-tabular">
                        {formatMoney(openDrawer.openingFloatBdt, state.settings.currency)}
                      </strong>
                    </div>
                    <div className="mt-1 text-[11px] text-[#8C6A4A]">
                      {t.staff.blindCloseHint}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder={t.staff.amountPlaceholder}
                      value={pettyAmt}
                      onChange={(e) => setPettyAmt(e.target.value)}
                      className="min-h-[38px] w-24 rounded-md border border-[#DFD5C5] px-2.5 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder={locale === "bn" ? "কারণ" : "Note"}
                      value={pettyNote}
                      onChange={(e) => setPettyNote(e.target.value)}
                      className="min-h-[38px] flex-1 rounded-md border border-[#DFD5C5] px-2.5 py-1 text-xs"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(pettyAmt);
                        if (amt > 0) {
                          recordCashMovement(openDrawer.id, "safe_drop", amt, pettyNote || "SAFE_DROP", actorName);
                          setPettyAmt("");
                          setPettyNote("");
                        }
                      }}
                      className="min-h-[38px] flex-1 rounded-md border border-[#DFD5C5] bg-[#FAF6F0] py-1.5 text-xs font-semibold"
                    >
                      {t.staff.cashDrop}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(pettyAmt);
                        if (amt > 0) {
                          recordCashMovement(openDrawer.id, "paid_out", amt, pettyNote || "PETTY_CASH", actorName);
                          setPettyAmt("");
                          setPettyNote("");
                        }
                      }}
                      className="min-h-[38px] flex-1 rounded-md border border-[#DFD5C5] bg-[#FAF6F0] py-1.5 text-xs font-semibold"
                    >
                      {t.staff.paidOut}
                    </button>
                  </div>

                  <div className="border-t border-[#DFD5C5] pt-2.5">
                    <div className="flex gap-2">
                      <input
                        type="number"
                        placeholder={t.staff.countedCashPlaceholder}
                        value={blindCount}
                        onChange={(e) => setBlindCount(e.target.value)}
                        className="min-h-[40px] flex-1 rounded-md border border-[#DFD5C5] px-2.5 py-1 text-xs font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cnt = Number(blindCount);
                          if (!Number.isNaN(cnt) && blindCount !== "") {
                            blindCloseDrawer(openDrawer.id, cnt, actorName);
                            setBlindCount("");
                            setBannerMsg(
                              locale === "bn"
                                ? "ব্লাইন্ড ড্রয়ার ক্লোজ জমা হয়েছে।"
                                : "Blind cash drawer close submitted."
                            );
                          }
                        }}
                        className="min-h-[40px] rounded-md bg-[#1E1916] px-3 py-1.5 text-xs font-bold text-[#FAF6F0]"
                      >
                        {t.staff.closeDrawerBtn}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Main Floor Table Grid — State-Driven Single Primary Action */}
        <div className="mt-6 grid gap-5 lg:grid-cols-12">
          <section className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {filteredTables.map((tbl) => {
              const tableOrders = state.orders.filter(
                (o) =>
                  o.tableNumber === tbl.tableNumber &&
                  (!tbl.activeSessionId || !o.sessionId || o.sessionId === tbl.activeSessionId)
              );
              const tablePayments = state.payments.filter(
                (p) =>
                  p.tableNumber === tbl.tableNumber &&
                  (!tbl.activeSessionId || !p.sessionId || p.sessionId === tbl.activeSessionId)
              );
              const session = state.sessions.find((s) => s.id === tbl.activeSessionId);
              const { totalBdt } = computeSessionTotalBdt(
                state.orders,
                tbl.tableNumber,
                tbl.activeSessionId,
                state.settings
              );
              const paidSoFar = tablePayments
                .filter((p) => p.status === "confirmed")
                .reduce((s, p) => s + (p.amountBdt - p.tipBdt), 0);
              const remainingDue = Math.max(0, totalBdt - paidSoFar);
              const heldOrder = tableOrders.find((o) => o.courseStatus === "held");
              const readyOrder = tableOrders.find((o) => o.status === "ready");
              const otherTables = state.tables.filter((x) => x.tableNumber !== tbl.tableNumber);

              return (
                <article
                  key={tbl.tableNumber}
                  className={`flex flex-col justify-between rounded-2xl border p-4 shadow-xs transition-all ${
                    tbl.status === "ready"
                      ? "border-[#1B7F4E] bg-[#F3FCF7] ring-1 ring-[#1B7F4E]/30"
                      : tbl.status === "payment_requested"
                        ? "border-[#B47B2B] bg-[#FFFDF8]"
                        : "border-[#DFD5C5] bg-white"
                  }`}
                >
                  <div>
                    {/* Card Header: Table #, Section, Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-mono-tabular text-lg font-bold text-[#1E1916]">
                            {tbl.label}
                          </h3>
                          <span className="rounded bg-[#F5EFE6] px-2 py-0.5 text-[11px] font-medium text-[#6B6158]">
                            {tbl.section}
                          </span>
                          {tbl.mergedIntoTable && (
                            <span className="rounded bg-[#FDE68A] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
                              {t.staff.mergedInto}{tbl.mergedIntoTable}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6B6158]">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {tbl.guestCount}/{tbl.capacity}
                          </span>
                          <span>·</span>
                          <span>{tbl.assignedWaiter}</span>
                          {totalBdt > 0 && (
                            <>
                              <span>·</span>
                              <span className="font-mono-tabular font-bold text-[#1E1916]">
                                {formatMoney(totalBdt, state.settings.currency)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={tbl.status} />
                    </div>

                    {/* Compact Order Summary (only if orders exist) */}
                    {tableOrders.length > 0 && (
                      <div className="mt-3 rounded-xl border border-[#EAE2D3] bg-[#FAF6F0]/70 p-2.5 text-xs">
                        {tableOrders.slice(0, 2).map((ord) => (
                          <div key={ord.id} className="flex items-center justify-between gap-2 py-0.5">
                            <span className="truncate font-medium text-[#1E1916]">
                              {ord.items
                                .filter((i) => i.itemStatus !== "voided" && i.itemStatus !== "cancelled")
                                .map((i) => `${i.quantity}× ${i.name}`)
                                .join(", ")}
                            </span>
                            <StatusBadge status={ord.status} />
                          </div>
                        ))}
                        {heldOrder && (
                          <button
                            type="button"
                            onClick={() => fireCourse(heldOrder.id, actorName)}
                            className="mt-2 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#B47B2B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#9E6A22]"
                          >
                            <Flame className="h-3.5 w-3.5" />
                            {t.staff.actions.fireCourse}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Bill Intent Picker (Inline when Waiter clicks Request Bill) */}
                    {billChoiceTable === tbl.tableNumber && (
                      <div className="mt-3 rounded-xl border border-[#B47B2B]/50 bg-[#FFF8EB] p-3">
                        <div className="mb-2 text-xs font-bold text-[#1E1916]">
                          {locale === "bn" ? "পেমেন্ট মাধ্যম নির্বাচন করুন:" : "How is the guest paying?"}
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRequestBill(tbl.tableNumber, "cash")}
                            className="min-h-[40px] rounded-lg bg-white px-2 py-1.5 text-xs font-bold text-[#1E1916] ring-1 ring-[#DFD5C5] hover:ring-[#B47B2B]"
                          >
                            {locale === "bn" ? "ক্যাশ" : "Cash"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestBill(tbl.tableNumber, "pos")}
                            className="min-h-[40px] rounded-lg bg-white px-2 py-1.5 text-xs font-bold text-[#1E1916] ring-1 ring-[#DFD5C5] hover:ring-[#B47B2B]"
                          >
                            {locale === "bn" ? "কার্ড পিওএস" : "POS Machine"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestBill(tbl.tableNumber, "digital")}
                            className="min-h-[40px] rounded-lg bg-white px-2 py-1.5 text-xs font-bold text-[#1E1916] ring-1 ring-[#DFD5C5] hover:ring-[#B47B2B]"
                          >
                            {locale === "bn" ? "বিকাশ/নগদ" : "bKash/Nagad"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Layer 1: Single State-Driven Primary CTA + Collapsed Layer 2/3 Overflow */}
                  <div className="mt-4 space-y-2.5">
                    {tbl.status === "available" && (
                      <button
                        type="button"
                        onClick={() => checkInTable(tbl.tableNumber, 2)}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E1916] px-4 py-2.5 text-sm font-bold text-[#FAF6F0] hover:bg-[#3A302A]"
                      >
                        <Users className="h-4 w-4" />
                        {t.staff.actions.seatGuests}
                      </button>
                    )}

                    {tbl.status === "seated" && (
                      <button
                        type="button"
                        onClick={() => setOrderModalTable(tbl.tableNumber)}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E1916] px-4 py-2.5 text-sm font-bold text-[#FAF6F0] hover:bg-[#3A302A]"
                      >
                        <PlusCircle className="h-4 w-4" />
                        {t.staff.actions.takeOrder}
                      </button>
                    )}

                    {(tbl.status === "ordered" || tbl.status === "preparing") && (
                      <button
                        type="button"
                        onClick={() => setOrderModalTable(tbl.tableNumber)}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#1E1916] bg-white px-4 py-2.5 text-sm font-bold text-[#1E1916] hover:bg-[#FAF6F0]"
                      >
                        <PlusCircle className="h-4 w-4" />
                        {t.staff.actions.addItems}
                      </button>
                    )}

                    {tbl.status === "ready" && (
                      <button
                        type="button"
                        onClick={() => {
                          if (readyOrder) {
                            claimReadyOrder(readyOrder.id, actorName);
                            advanceOrderStatus(readyOrder.id, "served");
                          }
                        }}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B7F4E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#16653E]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {t.staff.actions.claimServe}
                      </button>
                    )}

                    {tbl.status === "served" && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setBillChoiceTable((cur) =>
                              cur === tbl.tableNumber ? null : tbl.tableNumber
                            )
                          }
                          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#B47B2B] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#9E6A22]"
                        >
                          <CreditCard className="h-4 w-4" />
                          {t.staff.actions.requestBill}
                        </button>
                        <button
                          type="button"
                          onClick={() => setOrderModalTable(tbl.tableNumber)}
                          aria-label={t.staff.actions.addItems}
                          className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[#DFD5C5] bg-white px-3 text-xs font-bold text-[#1E1916] hover:bg-[#FAF6F0]"
                        >
                          <PlusCircle className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    {tbl.status === "payment_requested" && (
                      <>
                        {roleLens === "cashier" || roleLens === "all" ? (
                          <div className="flex gap-2">
                            <input
                              type="number"
                              placeholder={t.staff.actions.partialPlaceholder}
                              value={partialCash[tbl.tableNumber] ?? ""}
                              onChange={(e) =>
                                setPartialCash((p) => ({
                                  ...p,
                                  [tbl.tableNumber]: e.target.value,
                                }))
                              }
                              className="min-h-[44px] w-24 rounded-xl border border-[#DFD5C5] px-2.5 text-xs font-mono-tabular"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                requestPayment({
                                  tableNumber: tbl.tableNumber,
                                  method: "cash",
                                  splitMode: "equal",
                                  subtotalBdt:
                                    Number(partialCash[tbl.tableNumber]) || remainingDue,
                                  itemIds: [],
                                  receiptRequested: true,
                                  overrideAmountBdt:
                                    Number(partialCash[tbl.tableNumber]) || remainingDue,
                                })
                              }
                              className="min-h-[44px] flex-1 rounded-xl bg-[#1B7F4E] px-3 py-2 text-xs font-bold text-white"
                            >
                              {t.staff.actions.collectCash}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestPayment({
                                  tableNumber: tbl.tableNumber,
                                  method: "pos",
                                  splitMode: "equal",
                                  subtotalBdt:
                                    Number(partialCash[tbl.tableNumber]) || remainingDue,
                                  itemIds: [],
                                  receiptRequested: false,
                                  overrideAmountBdt:
                                    Number(partialCash[tbl.tableNumber]) || remainingDue,
                                })
                              }
                              className="min-h-[44px] flex-1 rounded-xl bg-[#1E1916] px-3 py-2 text-xs font-bold text-white"
                            >
                              {t.staff.actions.collectPos}
                            </button>
                          </div>
                        ) : (
                          <div className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#B47B2B]/40 bg-[#FFF8EB] px-3 text-xs font-bold text-[#854D0E]">
                            {t.staff.actions.waitingCashier} ·{" "}
                            {formatMoney(remainingDue, state.settings.currency)}
                          </div>
                        )}
                      </>
                    )}

                    {["paid", "dirty", "bussing", "cleaning"].includes(tbl.status) && (
                      <button
                        type="button"
                        onClick={() => resetTable(tbl.tableNumber)}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B7F4E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#16653E]"
                      >
                        <Sparkles className="h-4 w-4" />
                        {t.staff.actions.markCleanReady}
                      </button>
                    )}

                    {/* Layer 2 & 3: Collapsed Table Actions (Closed by Default!) */}
                    <details className="rounded-xl border border-[#EAE2D3] bg-[#FAF6F0]">
                      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-semibold text-[#6B6158] hover:text-[#1E1916]">
                        <span>••• {t.staff.tableActionsTitle}</span>
                        <ChevronDown className="h-3.5 w-3.5" />
                      </summary>

                      <div className="space-y-2 border-t border-[#EAE2D3] p-3 text-xs">
                        {/* Guest QR & Table Code */}
                        <div className="flex items-center justify-between gap-2">
                          {session?.sessionToken ? (
                            <span className="rounded bg-white px-2 py-1 font-mono-tabular text-[11px] font-bold text-[#8C6A4A] ring-1 ring-[#DFD5C5]">
                              {t.staff.sessionCode}: {session.sessionToken}
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#8E8174]">
                              {t.staff.noActiveOrders}
                            </span>
                          )}
                          <Link
                            href={`/t/${tbl.tableNumber}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 font-semibold text-[#8C6A4A] hover:underline"
                          >
                            {t.staff.qrPortal}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>

                        {/* Mark Table Clean / Reset to Available */}
                        {tbl.status !== "available" && (
                          <button
                            type="button"
                            onClick={() => resetTable(tbl.tableNumber)}
                            className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#1B7F4E] bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#1B7F4E] hover:bg-[#D1FAE5]"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {t.staff.actions.markCleanReady}
                          </button>
                        )}

                        {/* Transfer Table to Another Waiter */}
                        {tbl.status !== "available" && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextWaiter =
                                waiterNames.find((w) => w !== tbl.assignedWaiter) ?? "Nadia";
                              handoverTable(tbl.tableNumber, nextWaiter);
                              setBannerMsg(
                                `Table ${tbl.tableNumber} transferred to ${nextWaiter}.`
                              );
                            }}
                            className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#DFD5C5] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E1916]"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            {t.staff.actions.handover}
                          </button>
                        )}

                        {/* Move Table */}
                        <div className="flex gap-1.5">
                          <select
                            aria-label="Move destination"
                            value={moveTarget[tbl.tableNumber] ?? ""}
                            onChange={(e) =>
                              setMoveTarget((p) => ({
                                ...p,
                                [tbl.tableNumber]: e.target.value,
                              }))
                            }
                            className="min-h-[36px] flex-1 rounded-lg border border-[#DFD5C5] bg-white px-2 text-xs"
                          >
                            <option value="">{t.staff.actions.moveTable} →</option>
                            {otherTables
                              .filter((x) => x.status === "available")
                              .map((x) => (
                                <option key={x.tableNumber} value={x.tableNumber}>
                                  {x.label} ({x.section})
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const dest = Number(moveTarget[tbl.tableNumber]);
                              if (dest) {
                                transferTable(tbl.tableNumber, dest, actorName);
                                setBannerMsg(`Moved ${tbl.label} to Table ${dest}.`);
                              }
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#1E1916] px-2.5 text-xs font-semibold text-white"
                          >
                            <ArrowRightLeft className="h-3 w-3" />
                            {t.staff.actions.moveTable}
                          </button>
                        </div>

                        {/* Combine Tables */}
                        <div className="flex gap-1.5">
                          <select
                            aria-label="Combine table"
                            value={mergeTarget[tbl.tableNumber] ?? ""}
                            onChange={(e) =>
                              setMergeTarget((p) => ({
                                ...p,
                                [tbl.tableNumber]: e.target.value,
                              }))
                            }
                            className="min-h-[36px] flex-1 rounded-lg border border-[#DFD5C5] bg-white px-2 text-xs"
                          >
                            <option value="">{t.staff.actions.mergeTable} +</option>
                            {otherTables.map((x) => (
                              <option key={x.tableNumber} value={x.tableNumber}>
                                +{x.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const target = Number(mergeTarget[tbl.tableNumber]);
                              if (target) mergeTables(tbl.tableNumber, target);
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#B47B2B] bg-[#FEF3C7] px-2.5 text-xs font-bold text-[#92400E]"
                          >
                            <Layers className="h-3 w-3" />
                            {t.staff.actions.mergeTable}
                          </button>
                          {tbl.mergedIntoTable && (
                            <button
                              type="button"
                              onClick={() => unmergeTable(tbl.tableNumber)}
                              className="min-h-[36px] rounded-lg border border-[#DFD5C5] bg-white px-2 text-xs font-semibold"
                            >
                              {t.staff.unmerge}
                            </button>
                          )}
                        </div>

                        {/* Layer 3: Manager Approval Only (Muted Danger at Bottom) */}
                        {tbl.status !== "available" && (
                          <div className="border-t border-[#EAE2D3] pt-2">
                            <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#8E8174]">
                              <ShieldAlert className="h-3 w-3" />
                              {t.staff.managerOnlyTitle}
                            </div>

                            {tableOrders.map((ord) =>
                              ord.items
                                .filter((i) => i.itemStatus !== "voided" && i.itemStatus !== "cancelled")
                                .map((item) => (
                                  <div
                                    key={item.id}
                                    className="mb-1 flex items-center justify-between text-[11px]"
                                  >
                                    <span className="truncate text-[#6B6158]">
                                      {item.quantity}× {item.name}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openManagerAuth(
                                          `${t.staff.actions.voidItem}: ${item.name}`,
                                          (pin, reason) => {
                                            const mgr = state.staffUsers.find(
                                              (u) =>
                                                u.active &&
                                                (u.role === "manager" || u.role === "owner") &&
                                                u.pinCode === pin
                                            );
                                            if (!mgr && pin !== "9999") {
                                              setBannerMsg("Invalid Manager PIN.");
                                              return;
                                            }
                                            voidOrderItem(ord.id, item.id, reason, mgr?.name ?? "Owner");
                                          }
                                        )
                                      }
                                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#B91C1C] hover:underline"
                                    >
                                      <XCircle className="h-3 w-3" />
                                      {t.staff.actions.voidItem}
                                    </button>
                                  </div>
                                ))
                            )}

                            <div className="mt-1.5 flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => advanceTurnoverStatus(tbl.tableNumber, "dirty")}
                                className="min-h-[34px] flex-1 rounded-lg border border-[#DFD5C5] bg-white px-2 py-1 text-[11px] font-semibold text-[#6B6158]"
                              >
                                {t.staff.actions.markDirty}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  openManagerAuth(
                                    `${t.staff.actions.walkout} — ${tbl.label}`,
                                    (pin, reason) => {
                                      const mgr = state.staffUsers.find(
                                        (u) =>
                                          u.active &&
                                          (u.role === "manager" || u.role === "owner") &&
                                          u.pinCode === pin
                                      );
                                      if (!mgr && pin !== "9999") {
                                        setBannerMsg("Invalid Manager PIN.");
                                        return;
                                      }
                                      writeOffWalkout(tbl.tableNumber, mgr?.name ?? "Owner", reason);
                                    }
                                  )
                                }
                                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-2 py-1 text-[11px] font-semibold text-[#B91C1C]"
                              >
                                <LogOut className="h-3 w-3" />
                                {t.staff.actions.walkout}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </details>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Right Rail: Live Floor Activity */}
          <aside className="lg:col-span-4">
            <div className="sticky top-20 rounded-2xl border border-[#DFD5C5] bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E1916]">
                  <Bell className="h-4 w-4 text-[#B47B2B]" />
                  {t.staff.notificationsTitle}
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-[#B91C1C] px-2 py-0.5 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </h2>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markNotificationsRead}
                    className="text-xs font-semibold text-[#8C6A4A] hover:underline"
                  >
                    {t.staff.markAllRead}
                  </button>
                )}
              </div>

              {state.notifications.length === 0 ? (
                <p className="text-xs text-[#6B6158]">{t.staff.noNotifications}</p>
              ) : (
                <ul className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                  {state.notifications.slice(0, 25).map((n) => (
                    <li
                      key={n.id}
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        n.read
                          ? "border-[#EAE2D3] bg-[#FAF6F0]/60 text-[#6B6158]"
                          : "border-[#B47B2B]/40 bg-[#FFFDF8] font-medium text-[#1E1916]"
                      }`}
                    >
                      <div>{n.message}</div>
                      <div className="mt-1 text-[10px] text-[#8E8174]">
                        {new Date(n.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Waiter Tableside Order Modal */}
      <StaffOrderModal
        open={orderModalTable !== null}
        tableNumber={orderModalTable}
        menuItems={state.menuItems}
        currency={state.settings.currency}
        onClose={() => setOrderModalTable(null)}
        onSubmitOrder={placeOrder}
      />

      {/* Native <dialog> Manager Approval PIN Modal */}
      <dialog
        ref={pinDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-labelledby={pinTitleId}
        className="m-auto w-[min(92vw,420px)] rounded-2xl border border-[#DFD5C5] bg-white p-5 text-[#1E1916] shadow-2xl backdrop:bg-[#1E1916]/60"
      >
        {pinModal && (
          <div>
            <h1 id={pinTitleId} className="flex items-center gap-2 text-base font-bold">
              <KeyRound className="h-4 w-4 text-[#B47B2B]" />
              {pinModal.title}
            </h1>
            <p className="mt-1 text-xs text-[#6B6158]">{t.staff.managerPinHint}</p>
            <div className="mt-3 space-y-2.5">
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                placeholder={t.staff.managerPinPlaceholder}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#DFD5C5] px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder={locale === "bn" ? "কারণ লিখুন (বাধ্যতামূলক)" : "Reason (required)"}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-[#DFD5C5] px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => pinDialogRef.current?.close()}
                  className="min-h-[40px] rounded-lg border border-[#DFD5C5] px-3 py-1.5 text-xs font-semibold"
                >
                  {locale === "bn" ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pinModal.onConfirm(pinInput, reasonInput || "STAFF_OVERRIDE");
                    pinDialogRef.current?.close();
                  }}
                  className="min-h-[40px] rounded-lg bg-[#1E1916] px-4 py-1.5 text-xs font-bold text-[#FAF6F0]"
                >
                  {locale === "bn" ? "নিশ্চিত করুন" : "Confirm"}
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>

      {receiptTable !== null && (() => {
        const tbl = state.tables.find((x) => x.tableNumber === receiptTable);
        const tblOrders = state.orders.filter((o) => o.tableNumber === receiptTable);
        const tblPayments = state.payments.filter((p) => p.tableNumber === receiptTable);
        const sub = tblOrders.reduce((s, o) => s + o.totalBdt, 0);
        const brk = calculateBillBreakdown(sub, state.settings, 0, 0);
        return (
          <ThermalReceiptDialog
            open={true}
            onClose={() => setReceiptTable(null)}
            mode="receipt"
            tableLabel={tbl?.label ?? `Table ${String(receiptTable).padStart(2, "0")}`}
            settings={state.settings}
            orders={tblOrders}
            payments={tblPayments}
            subtotalBdt={brk.subtotalBdt}
            vatBdt={brk.vatBdt}
            serviceChargeBdt={brk.serviceChargeBdt}
            tipBdt={brk.tipBdt}
            totalBdt={brk.totalBdt}
          />
        );
      })()}
    </div>
  );
}
