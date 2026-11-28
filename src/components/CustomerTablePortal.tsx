"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ModifierDialog } from "@/components/ModifierDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { useLocale } from "@/lib/i18n/locale-context";
import { calculateBillBreakdown, formatMoney } from "@/lib/seed-data";
import {
  getActiveDaypart,
  isItemInActiveDaypart,
  usePlateBeamStore,
} from "@/lib/store";
import {
  AllergySeverity,
  MenuItem,
  PaymentMethod,
  SelectedModifier,
  SplitMode,
} from "@/lib/types";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Lock,
  Minus,
  Plus,
  Receipt,
  Share2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
} from "lucide-react";

const CATEGORIES = ["All", "Starters", "Grills", "Mains", "Beverages", "Desserts"] as const;

const WAITER_REASONS = [
  "Water & Glasses",
  "Extra Cutlery / Napkins",
  "Menu / Allergy Question",
  "Bring POS Machine",
  "Table Assistance",
];

interface CartEntry {
  cartKey: string;
  item: MenuItem;
  quantity: number;
  seatNumber: number;
  guestName: string;
  modifiers: SelectedModifier[];
  modifierUpchargeBdt: number;
  allergySeverity: AllergySeverity;
  allergenTags: string[];
  allergyNote: string;
}

export function CustomerTablePortal({
  tableNumber,
  initialToken = null,
}: {
  tableNumber: number;
  initialToken?: string | null;
}) {
  const {
    state,
    hydrated,
    checkInTable,
    addToGroupCart,
    adjustGroupCartQty,
    placeOrder,
    selfCancelOrderItem,
    callWaiter,
    requestPayment,
  } = usePlateBeamStore();
  const { locale, toggleLocale, t } = useLocale();

  const rawTable = useMemo(
    () =>
      state.tables.find((t) => t.tableNumber === tableNumber) ?? {
        tableNumber,
        label: `Table ${String(tableNumber).padStart(2, "0")}`,
        capacity: 4,
        section: "Main Hall",
        status: "available" as const,
        guestCount: 0,
        assignedWaiter: "Karim",
        seatedAt: null,
      },
    [state.tables, tableNumber]
  );

  const effectiveTableNumber = rawTable.mergedIntoTable ?? tableNumber;
  const table = useMemo(
    () =>
      state.tables.find((t) => t.tableNumber === effectiveTableNumber) ?? rawTable,
    [state.tables, effectiveTableNumber, rawTable]
  );

  const activeSession = useMemo(
    () => state.sessions.find((s) => s.id === table.activeSessionId) ?? null,
    [state.sessions, table.activeSessionId]
  );

  const [selectedGuests, setSelectedGuests] = useState<number>(Math.min(4, table.capacity));
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [view, setView] = useState<"menu" | "bill">("menu");
  const [waiterPanelOpen, setWaiterPanelOpen] = useState(false);
  const [waiterToast, setWaiterToast] = useState<string | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<PaymentMethod>("digital");
  const [splitMode, setSplitMode] = useState<SplitMode>("full");
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [holdSecondaryCourses, setHoldSecondaryCourses] = useState(false);
  const [tipPct, setTipPct] = useState<number>(0);
  const [digitalChannel, setDigitalChannel] = useState<"bKash" | "Nagad" | "Card">("bKash");
  const [digitalProcessing, setDigitalProcessing] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [verifiedToken, setVerifiedToken] = useState<string | null>(initialToken);
  const [shareCopied, setShareCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `pb_table_token_${effectiveTableNumber}`;
    if (initialToken) {
      window.localStorage.setItem(key, initialToken.toUpperCase());
      setVerifiedToken(initialToken.toUpperCase());
      return;
    }
    const saved = window.localStorage.getItem(key);
    if (saved) setVerifiedToken(saved.toUpperCase());
  }, [effectiveTableNumber, initialToken]);

  const groupCart = useMemo(
    () => state.groupCart.filter((c) => c.tableNumber === effectiveTableNumber),
    [state.groupCart, effectiveTableNumber]
  );

  const tableOrders = useMemo(
    () => state.orders.filter((o) => o.tableNumber === effectiveTableNumber),
    [state.orders, effectiveTableNumber]
  );

  const activeCalls = useMemo(
    () =>
      state.waiterCalls.filter(
        (c) => c.tableNumber === effectiveTableNumber && c.status !== "resolved"
      ),
    [state.waiterCalls, effectiveTableNumber]
  );

  const tablePayments = useMemo(
    () => state.payments.filter((p) => p.tableNumber === effectiveTableNumber),
    [state.payments, effectiveTableNumber]
  );

  const paidItemIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const p of tablePayments) {
      if (p.status === "confirmed") {
        for (const id of p.itemIds) set.add(id);
      }
    }
    return set;
  }, [tablePayments]);

  const orderedSubtotalBdt = useMemo(
    () => tableOrders.reduce((sum, o) => sum + o.totalBdt, 0),
    [tableOrders]
  );

  const alreadyPaidBdt = useMemo(
    () =>
      tablePayments
        .filter((p) => p.status === "confirmed")
        .reduce((sum, p) => sum + p.amountBdt, 0),
    [tablePayments]
  );

  const selectedItemsSubtotalBdt = useMemo(() => {
    if (splitMode !== "by_item") return orderedSubtotalBdt;
    let sum = 0;
    for (const ord of tableOrders) {
      for (const it of ord.items) {
        if (
          selectedItemIds.includes(it.id) &&
          it.itemStatus !== "cancelled" &&
          it.itemStatus !== "voided" &&
          !paidItemIdSet.has(it.id)
        ) {
          sum += (it.unitPriceBdt + it.modifierUpchargeBdt) * it.quantity;
        }
      }
    }
    return sum;
  }, [orderedSubtotalBdt, paidItemIdSet, selectedItemIds, splitMode, tableOrders]);

  const billBreakdown = useMemo(() => {
    const baseSub = splitMode === "by_item" ? selectedItemsSubtotalBdt : orderedSubtotalBdt;
    const tipBdt = Math.round((baseSub * tipPct) / 100);
    return calculateBillBreakdown(baseSub, state.settings, 0, tipBdt);
  }, [orderedSubtotalBdt, selectedItemsSubtotalBdt, splitMode, state.settings, tipPct]);

  const dueNowBdt = useMemo(() => {
    if (splitMode === "by_item") return billBreakdown.totalBdt;
    const remaining = Math.max(0, billBreakdown.totalBdt - alreadyPaidBdt);
    if (splitMode === "equal" && table.guestCount > 1) {
      return Math.ceil(remaining / table.guestCount);
    }
    return remaining;
  }, [billBreakdown.totalBdt, alreadyPaidBdt, splitMode, table.guestCount]);

  const cartTotalBdt = useMemo(
    () =>
      groupCart.reduce((sum, c) => {
        const m = state.menuItems.find((x) => x.id === c.menuItemId);
        const modUp = c.selectedModifiers.reduce((s, mod) => s + mod.upchargeBdt, 0);
        return sum + ((m?.priceBdt ?? 0) + modUp) * c.quantity;
      }, 0),
    [groupCart, state.menuItems]
  );

  const cartCount = useMemo(
    () => groupCart.reduce((sum, c) => sum + c.quantity, 0),
    [groupCart]
  );

  const activeDaypart = useMemo(
    () => getActiveDaypart(state.daypartSchedules),
    [state.daypartSchedules]
  );

  const filteredMenu = useMemo(
    () =>
      state.menuItems.filter((m) => {
        const catOk = activeCategory === "All" || m.category === activeCategory;
        const dpOk = isItemInActiveDaypart(m, activeDaypart);
        return catOk && dpOk;
      }),
    [activeCategory, activeDaypart, state.menuItems]
  );

  const handleAddConfiguredItem = (payload: {
    item: MenuItem;
    quantity: number;
    seatNumber: number;
    guestName: string;
    modifiers: SelectedModifier[];
    modifierUpchargeBdt: number;
    allergySeverity: AllergySeverity;
    allergenTags: string[];
    allergyNote: string;
  }) => {
    addToGroupCart({
      tableNumber: effectiveTableNumber,
      sessionId: table.activeSessionId ?? null,
      menuItemId: payload.item.id,
      seatNumber: payload.seatNumber,
      guestName: payload.guestName || `Seat ${payload.seatNumber}`,
      quantity: payload.quantity,
      selectedModifiers: payload.modifiers,
      notes: payload.allergyNote || undefined,
      allergenTags: payload.allergenTags,
      allergySeverity: payload.allergySeverity,
    });
  };

  const handleQuickAdd = (item: MenuItem) => {
    if (!item.available) return;
    if (item.modifierGroups.length > 0) {
      setCustomizingItem(item);
      return;
    }
    addToGroupCart({
      tableNumber: effectiveTableNumber,
      sessionId: table.activeSessionId ?? null,
      menuItemId: item.id,
      seatNumber: 1,
      guestName: "Seat 1",
      quantity: 1,
      selectedModifiers: [],
      allergenTags: [],
      allergySeverity: "none",
    });
  };

  const handlePlaceOrder = () => {
    if (groupCart.length === 0) return;
    const mapped = groupCart
      .map((c) => {
        const menuItem = state.menuItems.find((m) => m.id === c.menuItemId);
        if (!menuItem) return null;
        return {
          menuItem,
          quantity: c.quantity,
          seatNumber: c.seatNumber,
          guestName: c.guestName,
          modifiers: c.selectedModifiers,
          allergySeverity: c.allergySeverity ?? "none",
          allergyNote: c.notes,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const res = placeOrder(effectiveTableNumber, mapped, { holdSecondaryCourses });
    if (!res.ok && res.error) {
      setWaiterToast(res.error);
      setTimeout(() => setWaiterToast(null), 5000);
    }
  };

  const handleCallWaiter = (reason: string) => {
    callWaiter(effectiveTableNumber, reason);
    setWaiterPanelOpen(false);
    setWaiterToast(`Waiter notified (${reason})`);
    setTimeout(() => setWaiterToast(null), 4000);
  };

  const handleSettleBill = () => {
    if (dueNowBdt <= 0) return;
    const payload = {
      tableNumber: effectiveTableNumber,
      method: selectedPayMethod,
      splitMode,
      subtotalBdt: billBreakdown.subtotalBdt,
      discountBdt: billBreakdown.discountBdt,
      tipBdt: billBreakdown.tipBdt,
      itemIds: splitMode === "by_item" ? selectedItemIds : [],
      receiptRequested: selectedPayMethod === "cash" || selectedPayMethod === "digital",
      overrideAmountBdt: dueNowBdt,
    };

    if (selectedPayMethod === "digital") {
      setDigitalProcessing(true);
      setTimeout(() => {
        const res = requestPayment(payload);
        setDigitalProcessing(false);
        if (!res.ok && res.error) {
          setWaiterToast(res.error);
          setTimeout(() => setWaiterToast(null), 5000);
        }
      }, 600);
    } else {
      const res = requestPayment(payload);
      if (!res.ok && res.error) {
        setWaiterToast(res.error);
        setTimeout(() => setWaiterToast(null), 5000);
      }
    }
  };

  const isTableBlockedForTurnover =
    hydrated &&
    (table.status === "dirty" ||
      table.status === "bussing" ||
      table.status === "cleaning" ||
      table.status === "reserved_locked");

  const isSeated =
    hydrated &&
    !isTableBlockedForTurnover &&
    table.status !== "available" &&
    table.guestCount > 0;

  const needsSessionTokenGate =
    isSeated &&
    Boolean(activeSession?.sessionToken) &&
    verifiedToken !== activeSession?.sessionToken;

  const isBillLocked =
    table.status === "payment_requested" || table.status === "paid";

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28 text-[#1E1916]">
      <header className="sticky top-0 z-20 border-b-2 border-[#B47B2B] bg-[#1E1916] px-4 py-3.5 text-[#FAF7F2]">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Back to QR directory"
              className="rounded border border-[#3E342D] bg-[#2C2520] p-1.5 text-[#E5D7C4] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-sm font-bold text-[#B47B2B]">
                  {table.label}
                </span>
                {isSeated && (
                  <span className="font-mono-tabular text-xs text-[#E5D7C4]">
                    · {table.guestCount} {table.guestCount === 1 ? "Guest" : "Guests"}
                  </span>
                )}
              </div>
              <div className="text-xs text-[#C9BFB5]">
                {state.settings.name} · {table.section}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLocale}
              className="rounded border border-[#3E342D] bg-[#2C2520] px-2 py-1 text-xs font-semibold text-[#FAF7F2] hover:border-[#B47B2B]"
            >
              {locale === "en" ? "বাংলা" : "EN"}
            </button>
            <StatusBadge status={hydrated ? table.status : "available"} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pt-5">
        {waiterToast && (
          <div className="mb-4 flex items-center justify-between rounded-md border border-[#B47B2B] bg-[#FEF3C7] px-4 py-2.5 text-sm font-medium text-[#78350F]">
            <span className="flex items-center gap-2">
              <BellRing className="h-4 w-4" />
              {waiterToast}
            </span>
          </div>
        )}

        {/* Turnover / Reservation Guard */}
        {isTableBlockedForTurnover ? (
          <section className="mt-6 rounded-lg border border-[#DED4C6] bg-white p-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF3C7] text-[#92400E]">
              {table.status === "reserved_locked" ? (
                <Lock className="h-6 w-6" />
              ) : (
                <Sparkles className="h-6 w-6" />
              )}
            </span>
            <h1 className="mt-4 text-xl font-bold text-[#1E1916]">
              {table.status === "reserved_locked"
                ? `${table.label} is Currently Reserved`
                : `${table.label} is Being Prepared`}
            </h1>
            <p className="mt-1.5 text-sm text-[#5C5046]">
              {table.status === "reserved_locked"
                ? "Please check with our Host stand before ordering."
                : "Our team is sanitizing and resetting this table. Ordering will unlock momentarily."}
            </p>
            <button
              type="button"
              onClick={() => handleCallWaiter("Table Readiness Check")}
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#1E1916] px-4 py-2.5 text-sm font-semibold text-[#FAF7F2]"
            >
              <BellRing className="h-4 w-4" />
              Ping Host / Busser
            </button>
          </section>
        ) : !isSeated ? (
          <section className="mt-4 rounded-lg border border-[#DED4C6] bg-white p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[#1E1916] text-[#B47B2B]">
                <UtensilsCrossed className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[#1E1916]">
                  Welcome to {table.label}
                </h1>
                <p className="text-sm text-[#5C5046]">
                  Your table is locked automatically from the QR code.
                </p>
              </div>
            </div>

            <div className="border-t border-[#EDE5D9] pt-5">
              <label className="block text-sm font-semibold text-[#1E1916]">
                How many guests are seated?
              </label>
              <p className="mt-0.5 text-xs text-[#5C5046]">
                Staff will be notified immediately so your waiter can attend {table.label}.
              </p>

              <div className="mt-4 grid grid-cols-4 gap-2.5">
                {[1, 2, 4, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setSelectedGuests(n)}
                    className={`flex flex-col items-center justify-center rounded-md border py-3 font-mono-tabular text-base font-bold transition-colors ${
                      selectedGuests === n
                        ? "border-[#1E1916] bg-[#1E1916] text-[#FAF7F2]"
                        : "border-[#DED4C6] bg-[#FAF7F2] text-[#1E1916] hover:border-[#B47B2B]"
                    }`}
                  >
                    <span>{n}</span>
                    <span className="font-sans text-[11px] font-medium opacity-80">
                      {n === 1 ? "Solo" : "Guests"}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between rounded-md border border-[#DED4C6] bg-[#FAF7F2] px-4 py-2.5">
                <span className="flex items-center gap-2 text-sm font-medium text-[#5C5046]">
                  <Users className="h-4 w-4" />
                  Custom party size
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedGuests((g) => Math.max(1, g - 1))}
                    aria-label="Decrease guests"
                    className="rounded border border-[#DED4C6] bg-white p-1.5 hover:border-[#1E1916]"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-6 text-center font-mono-tabular text-base font-bold">
                    {selectedGuests}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedGuests((g) => Math.min(12, g + 1))}
                    aria-label="Increase guests"
                    className="rounded border border-[#DED4C6] bg-white p-1.5 hover:border-[#1E1916]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const tok = checkInTable(effectiveTableNumber, selectedGuests);
                  setVerifiedToken(tok);
                  if (typeof window !== "undefined") {
                    window.localStorage.setItem(`pb_table_token_${effectiveTableNumber}`, tok);
                  }
                }}
                className="mt-5 w-full rounded-md bg-[#B47B2B] px-5 py-3 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22]"
              >
                Confirm {selectedGuests} {selectedGuests === 1 ? "Guest" : "Guests"} & Open Menu
              </button>
            </div>
          </section>
        ) : needsSessionTokenGate ? (
          <section className="mt-6 rounded-lg border border-[#DED4C6] bg-white p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[#FEF3C7] text-[#92400E]">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-lg font-bold text-[#1E1916]">
                  {t.customer.joinSessionTitle}
                </h1>
                <p className="text-xs text-[#5C5046]">
                  {t.customer.joinSessionDesc} ({table.assignedWaiter})
                </p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                placeholder={t.customer.enterCodePlaceholder}
                maxLength={8}
                className="flex-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-sm uppercase"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = tokenInput.trim().toUpperCase();
                  if (clean === activeSession?.sessionToken) {
                    setVerifiedToken(clean);
                    if (typeof window !== "undefined") {
                      window.localStorage.setItem(`pb_table_token_${effectiveTableNumber}`, clean);
                    }
                  } else {
                    setWaiterToast(t.customer.invalidCode);
                    setTimeout(() => setWaiterToast(null), 3500);
                  }
                }}
                className="rounded-md bg-[#1E1916] px-4 py-2 text-sm font-bold text-[#FAF7F2]"
              >
                {t.customer.joinTableBtn}
              </button>
            </div>
          </section>
        ) : (
          <>
            {rawTable.mergedIntoTable && (
              <div className="mb-3 rounded-lg border border-[#B47B2B]/40 bg-[#FEF3C7] px-3.5 py-2 text-xs font-semibold text-[#78350F]">
                Merged into Table {String(rawTable.mergedIntoTable).padStart(2, "0")} — shared group cart & bill active.
              </div>
            )}
            {/* Quick Action Strip: Waiter Call + Share + Menu/Bill Switch */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DED4C6] bg-white p-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setView("menu")}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-semibold ${
                    view === "menu"
                      ? "bg-[#1E1916] text-[#FAF7F2]"
                      : "text-[#5C5046] hover:bg-[#F1EAE0]"
                  }`}
                >
                  <ShoppingBag className="h-4 w-4" />
                  {t.customer.menuTab}
                </button>
                <button
                  type="button"
                  onClick={() => setView("bill")}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-semibold ${
                    view === "bill"
                      ? "bg-[#1E1916] text-[#FAF7F2]"
                      : "text-[#5C5046] hover:bg-[#F1EAE0]"
                  }`}
                >
                  <Receipt className="h-4 w-4" />
                  {t.customer.ordersBillTab}
                  {orderedSubtotalBdt > 0 && (
                    <span className="font-mono-tabular text-xs opacity-80">
                      ({formatMoney(billBreakdown.totalBdt, state.settings.currency)})
                    </span>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {activeSession?.sessionToken && (
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/t/${effectiveTableNumber}?token=${activeSession.sessionToken}`;
                      void navigator.clipboard?.writeText(url);
                      setShareCopied(true);
                      setTimeout(() => setShareCopied(false), 2500);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-semibold text-[#1E1916] hover:border-[#B47B2B]"
                    title={`Session code: ${activeSession.sessionToken}`}
                  >
                    {shareCopied ? <Copy className="h-3.5 w-3.5 text-[#2D6A4F]" /> : <Share2 className="h-3.5 w-3.5" />}
                    <span>
                      {shareCopied ? t.customer.copiedLink : `${t.customer.shareLink} (${activeSession.sessionToken})`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setWaiterPanelOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded border border-[#B47B2B] bg-[#FEF3C7] px-3 py-1.5 text-xs font-bold text-[#78350F] hover:bg-[#FDE68A]"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  {t.customer.callWaiter}
                  {activeCalls.length > 0 && (
                    <span className="font-mono-tabular">({activeCalls.length})</span>
                  )}
                </button>
              </div>
            </div>

            {waiterPanelOpen && (
              <div className="mb-4 rounded-lg border border-[#B47B2B] bg-white p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#5C5046]">
                    Quick Request for {table.assignedWaiter}
                  </span>
                  <button
                    type="button"
                    onClick={() => setWaiterPanelOpen(false)}
                    className="text-xs text-[#5C5046] underline"
                  >
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {WAITER_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleCallWaiter(r)}
                      className="rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 text-left text-xs font-semibold text-[#1E1916] hover:border-[#B47B2B]"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {view === "menu" ? (
              <>
                {isBillLocked && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#B91C1C]/40 bg-[#FEE2E2] px-4 py-3 text-sm font-medium text-[#991B1B]">
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>
                      Bill checkout is active. Ask {table.assignedWaiter} if you need to add more items.
                    </span>
                  </div>
                )}

                {/* Category Filter */}
                <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                        activeCategory === cat
                          ? "border-[#1E1916] bg-[#1E1916] text-white"
                          : "border-[#DED4C6] bg-white text-[#5C5046] hover:border-[#B47B2B]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Menu Grid */}
                <div className="space-y-3">
                  {filteredMenu.map((item) => (
                    <article
                      key={item.id}
                      className={`rounded-lg border p-4 transition-colors ${
                        item.available
                          ? "border-[#DED4C6] bg-white"
                          : "border-[#DED4C6] bg-[#F1EAE0]/70 opacity-65"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold text-[#1E1916]">{item.name}</h2>
                            {!item.available && (
                              <span className="rounded bg-[#991B1B] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                                Sold Out (86)
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[#5C5046]">{item.description}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#5C5046]">
                            <span className="font-mono-tabular font-bold text-[#1E1916] text-sm">
                              {formatMoney(item.priceBdt, state.settings.currency)}
                            </span>
                            <span>· ~{item.prepMinutes}m</span>
                            {item.allergenTags.length > 0 && (
                              <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-medium text-[#92400E]">
                                Contains: {item.allergenTags.join(", ")}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5">
                          <button
                            type="button"
                            disabled={!item.available || isBillLocked}
                            onClick={() => handleQuickAdd(item)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#1E1916] px-3 py-1.5 text-xs font-bold text-[#FAF7F2] hover:bg-[#2C2520] disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {item.modifierGroups.length > 0 ? "Customize" : "Add"}
                          </button>
                          {item.available && !isBillLocked && (
                            <button
                              type="button"
                              onClick={() => setCustomizingItem(item)}
                              className="text-[11px] font-medium text-[#8C5C1A] underline"
                            >
                              Allergy / Seat
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Pending Collaborative Group Cart Summary */}
                {groupCart.length > 0 && (
                  <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-[#B47B2B] bg-[#1E1916] px-4 py-3 text-[#FAF7F2] shadow-2xl">
                    <div className="mx-auto max-w-xl space-y-2.5">
                      <div className="flex items-center justify-between text-[11px] text-[#E5D7C4]">
                        <span className="font-semibold uppercase tracking-wide">
                          Live Group Cart ({cartCount} items)
                        </span>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={holdSecondaryCourses}
                            onChange={(e) => setHoldSecondaryCourses(e.target.checked)}
                            className="accent-[#B47B2B]"
                          />
                          <span>{t.customer.holdMainsLabel}</span>
                        </label>
                      </div>
                      <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1">
                        {groupCart.map((c) => {
                          const m = state.menuItems.find((x) => x.id === c.menuItemId);
                          return (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 rounded bg-[#2C2520] px-2.5 py-1.5 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="font-semibold">
                                  {m?.name ?? c.menuItemId}
                                </span>
                                <span className="ml-1.5 text-[#C9BFB5]">
                                  (Seat {c.seatNumber}
                                  {c.guestName ? ` · ${c.guestName}` : ""})
                                </span>
                                {c.allergySeverity === "severe_allergy" && (
                                  <span className="ml-1.5 rounded bg-[#B91C1C] px-1.5 py-0.5 text-[10px] font-bold">
                                    ALLERGY
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => adjustGroupCartQty(c.id, -1)}
                                  className="rounded border border-[#3E342D] px-1.5 py-0.5"
                                >
                                  -
                                </button>
                                <span className="font-mono-tabular font-bold">{c.quantity}</span>
                                <button
                                  type="button"
                                  onClick={() => adjustGroupCartQty(c.id, 1)}
                                  className="rounded border border-[#3E342D] px-1.5 py-0.5"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={handlePlaceOrder}
                        className="flex w-full items-center justify-between rounded-md bg-[#B47B2B] px-4 py-2.5 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22]"
                      >
                        <span>
                          {holdSecondaryCourses
                            ? `Fire Starters & Hold Mains (${cartCount})`
                            : `Fire ${cartCount} Items to Kitchen`}
                        </span>
                        <span className="font-mono-tabular">
                          {formatMoney(cartTotalBdt, state.settings.currency)}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* Orders & 3-Way / Split Bill View */
              <div className="space-y-4">
                {/* Active Orders with 45s Self-Cancel */}
                <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                  <h2 className="text-base font-bold text-[#1E1916]">Table Orders</h2>
                  {tableOrders.length === 0 ? (
                    <p className="mt-2 text-sm text-[#5C5046]">No orders placed yet.</p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {tableOrders.map((order) => (
                        <div
                          key={order.id}
                          className="rounded-md border border-[#EDE5D9] bg-[#FAF7F2] p-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono-tabular text-xs font-semibold text-[#5C5046]">
                              Ticket #{order.id.slice(-4)} · {order.status.toUpperCase()}
                            </span>
                            <span className="font-mono-tabular text-sm font-bold">
                              {formatMoney(order.totalBdt, state.settings.currency)}
                            </span>
                          </div>
                          <ul className="mt-2 space-y-1.5">
                            {order.items.map((it) => {
                              const ageSec = Math.floor(
                                (nowMs - new Date(it.createdAt).getTime()) / 1000
                              );
                              const canSelfCancel =
                                order.status === "ordered" &&
                                it.itemStatus === "active" &&
                                ageSec <= 45;
                              return (
                                <li
                                  key={it.id}
                                  className={`flex items-center justify-between text-xs ${
                                    it.itemStatus === "cancelled" || it.itemStatus === "voided"
                                      ? "line-through opacity-50"
                                      : ""
                                  }`}
                                >
                                  <div>
                                    <span className="font-semibold">
                                      {it.quantity}× {it.name}
                                    </span>
                                    <span className="ml-1.5 text-[#5C5046]">
                                      [Seat {it.seatNumber}
                                      {it.guestName ? ` · ${it.guestName}` : ""}]
                                    </span>
                                    {it.allergySeverity === "severe_allergy" && (
                                      <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-bold text-[#991B1B]">
                                        <AlertTriangle className="h-3 w-3" />
                                        ALLERGY
                                      </span>
                                    )}
                                  </div>
                                  {canSelfCancel && (
                                    <button
                                      type="button"
                                      onClick={() => selfCancelOrderItem(order.id, it.id)}
                                      className="inline-flex items-center gap-1 rounded border border-[#B91C1C]/40 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      Undo ({45 - ageSec}s)
                                    </button>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Bill Breakdown & 3-Way Checkout */}
                {orderedSubtotalBdt > 0 && (
                  <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#1E1916]">Bill Summary</h2>
                      {table.status === "paid" && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#2D6A4F] px-2.5 py-1 text-xs font-bold text-white">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Paid
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-1.5 border-b border-[#EDE5D9] pb-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-[#5C5046]">Subtotal</span>
                        <span className="font-mono-tabular">
                          {formatMoney(billBreakdown.subtotalBdt, state.settings.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5C5046]">
                          VAT ({state.settings.vatPct}%)
                        </span>
                        <span className="font-mono-tabular">
                          {formatMoney(billBreakdown.vatBdt, state.settings.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5C5046]">
                          Service Charge ({state.settings.serviceChargePct}%)
                        </span>
                        <span className="font-mono-tabular">
                          {formatMoney(billBreakdown.serviceChargeBdt, state.settings.currency)}
                        </span>
                      </div>
                      {billBreakdown.tipBdt > 0 && (
                        <div className="flex justify-between">
                          <span className="text-[#5C5046]">Waiter Tip ({tipPct}%)</span>
                          <span className="font-mono-tabular">
                            {formatMoney(billBreakdown.tipBdt, state.settings.currency)}
                          </span>
                        </div>
                      )}
                      {alreadyPaidBdt > 0 && (
                        <div className="flex justify-between text-[#2D6A4F]">
                          <span>Already Paid</span>
                          <span className="font-mono-tabular">
                            -{formatMoney(alreadyPaidBdt, state.settings.currency)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 text-base font-bold">
                        <span>{splitMode === "equal" ? "Your Share Due" : "Total Due"}</span>
                        <span className="font-mono-tabular">
                          {formatMoney(dueNowBdt, state.settings.currency)}
                        </span>
                      </div>
                    </div>

                    {dueNowBdt > 0 && table.status !== "paid" && (
                      <div className="mt-4 space-y-4">
                        {/* Split & Tip Controls */}
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setSplitMode("full")}
                            className={`rounded border px-2 py-2 text-xs font-semibold ${
                              splitMode === "full"
                                ? "border-[#1E1916] bg-[#1E1916] text-white"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                            }`}
                          >
                            Full Bill
                          </button>
                          <button
                            type="button"
                            onClick={() => setSplitMode("equal")}
                            disabled={table.guestCount < 2}
                            className={`rounded border px-2 py-2 text-xs font-semibold disabled:opacity-40 ${
                              splitMode === "equal"
                                ? "border-[#1E1916] bg-[#1E1916] text-white"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                            }`}
                          >
                            Split (÷ {table.guestCount})
                          </button>
                          <button
                            type="button"
                            onClick={() => setSplitMode("by_item")}
                            className={`rounded border px-2 py-2 text-xs font-semibold ${
                              splitMode === "by_item"
                                ? "border-[#1E1916] bg-[#1E1916] text-white"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                            }`}
                          >
                            By Item
                          </button>
                        </div>

                        {splitMode === "by_item" && (
                          <div className="space-y-1.5 rounded border border-[#EDE5D9] bg-[#FAF7F2] p-2.5 text-xs">
                            <div className="font-semibold text-[#5C5046]">
                              Select items to pay now:
                            </div>
                            {tableOrders.flatMap((o) => o.items).filter((i) => i.itemStatus !== "cancelled" && i.itemStatus !== "voided").map((it) => {
                              const alreadyPaid = paidItemIdSet.has(it.id);
                              const checked = selectedItemIds.includes(it.id);
                              const lineAmt = (it.unitPriceBdt + it.modifierUpchargeBdt) * it.quantity;
                              return (
                                <label
                                  key={it.id}
                                  className={`flex items-center justify-between gap-2 rounded px-2 py-1 ${
                                    alreadyPaid ? "opacity-45" : "cursor-pointer hover:bg-white"
                                  }`}
                                >
                                  <span className="flex items-center gap-2">
                                    <input
                                      type="checkbox"
                                      disabled={alreadyPaid}
                                      checked={checked}
                                      onChange={(e) => {
                                        setSelectedItemIds((prev) =>
                                          e.target.checked
                                            ? [...prev, it.id]
                                            : prev.filter((id) => id !== it.id)
                                        );
                                      }}
                                      className="accent-[#1E1916]"
                                    />
                                    <span>
                                      {it.quantity}× {it.name} (S{it.seatNumber})
                                      {alreadyPaid ? " · PAID" : ""}
                                    </span>
                                  </span>
                                  <span className="font-mono-tabular font-semibold">
                                    {formatMoney(lineAmt, state.settings.currency)}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#5C5046]">
                            Add Waiter Tip
                          </span>
                          <div className="flex gap-1.5">
                            {[0, 5, 10].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => setTipPct(pct)}
                                className={`rounded border px-2.5 py-1 font-mono-tabular text-xs font-semibold ${
                                  tipPct === pct
                                    ? "border-[#B47B2B] bg-[#FEF3C7] text-[#78350F]"
                                    : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                                }`}
                              >
                                {pct === 0 ? "No Tip" : `${pct}%`}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 3-Way Payment Method */}
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: "cash" as const, label: "Cash + Receipt", Icon: Banknote },
                            { id: "pos" as const, label: "POS Machine", Icon: CreditCard },
                            { id: "digital" as const, label: "Digital Pay", Icon: Smartphone },
                          ].map(({ id, label, Icon }) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setSelectedPayMethod(id)}
                              className={`flex flex-col items-center gap-1.5 rounded-md border p-3 text-center text-xs font-bold ${
                                selectedPayMethod === id
                                  ? "border-[#1E1916] bg-[#1E1916] text-white"
                                  : "border-[#DED4C6] bg-[#FAF7F2] text-[#1E1916]"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                              <span>{label}</span>
                            </button>
                          ))}
                        </div>

                        {selectedPayMethod === "digital" && (
                          <div className="flex gap-2">
                            {(["bKash", "Nagad", "Card"] as const).map((ch) => (
                              <button
                                key={ch}
                                type="button"
                                onClick={() => setDigitalChannel(ch)}
                                className={`flex-1 rounded border py-1.5 text-xs font-semibold ${
                                  digitalChannel === ch
                                    ? "border-[#B47B2B] bg-[#FEF3C7] text-[#78350F]"
                                    : "border-[#DED4C6] bg-white text-[#5C5046]"
                                }`}
                              >
                                {ch}
                              </button>
                            ))}
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={digitalProcessing}
                          onClick={handleSettleBill}
                          className="w-full rounded-md bg-[#B47B2B] px-4 py-3 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22] disabled:opacity-50"
                        >
                          {digitalProcessing
                            ? "Processing Digital Payment..."
                            : selectedPayMethod === "cash"
                            ? `Request Cash Receipt (${formatMoney(dueNowBdt, state.settings.currency)})`
                            : selectedPayMethod === "pos"
                            ? `Request POS Machine (${formatMoney(dueNowBdt, state.settings.currency)})`
                            : `Pay ${formatMoney(dueNowBdt, state.settings.currency)} via ${digitalChannel}`}
                        </button>
                      </div>
                    )}

                    {tablePayments.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-[#EDE5D9] pt-3">
                        {tablePayments.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded bg-[#FAF7F2] px-3 py-2 text-xs"
                          >
                            <span className="flex items-center gap-1.5 font-semibold">
                              <Clock className="h-3.5 w-3.5 text-[#8C5C1A]" />
                              {p.method.toUpperCase()} · {p.status.toUpperCase()}
                              {p.reference ? ` (${p.reference})` : ""}
                            </span>
                            <span className="font-mono-tabular font-bold">
                              {formatMoney(p.amountBdt, state.settings.currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </main>

      <ModifierDialog
        item={customizingItem}
        currency={state.settings.currency}
        guestCount={table.guestCount || 2}
        onClose={() => setCustomizingItem(null)}
        onConfirm={handleAddConfiguredItem}
      />
    </div>
  );
}
