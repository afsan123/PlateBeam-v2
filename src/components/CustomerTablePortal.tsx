"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ModifierDialog } from "@/components/ModifierDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { ThermalReceiptDialog } from "@/components/ThermalReceiptDialog";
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
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Flame,
  Lock,
  Minus,
  Plus,
  Receipt,
  Search,
  Share2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Users,
  UtensilsCrossed,
  Wifi,
} from "lucide-react";

const CATEGORIES = ["All", "Starters", "Grills", "Mains", "Beverages", "Desserts"] as const;

const WAITER_REASONS = [
  "Water & Glasses",
  "Extra Cutlery / Napkins",
  "Menu / Allergy Question",
  "Bring POS Machine",
  "Table Assistance",
];

type GuestTab = "menu" | "cart" | "status" | "help" | "bill";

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
    submitGuestReview,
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
  const [searchQuery, setSearchQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [nutFreeOnly, setNutFreeOnly] = useState(false);
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [activeTab, setActiveTab] = useState<GuestTab>("menu");
  const [waiterToast, setWaiterToast] = useState<string | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<PaymentMethod>("digital");
  const [splitMode, setSplitMode] = useState<SplitMode>("full");
  const [equalWays, setEqualWays] = useState<number>(Math.max(2, table.guestCount || 2));
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [holdSecondaryCourses, setHoldSecondaryCourses] = useState(false);
  const [tipPct, setTipPct] = useState<number>(0);
  const [digitalChannel, setDigitalChannel] = useState<"bKash" | "Nagad" | "Card">("bKash");
  const [digitalProcessing, setDigitalProcessing] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [verifiedToken, setVerifiedToken] = useState<string | null>(initialToken);
  const [shareCopied, setShareCopied] = useState(false);
  const [wifiCopied, setWifiCopied] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [reviewComment, setReviewComment] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const viewHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (table.guestCount > 1) {
      setEqualWays(table.guestCount);
    }
  }, [table.guestCount]);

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

  const switchTab = (next: GuestTab) => {
    if (next === activeTab) return;
    const apply = () => setActiveTab(next);
    const doc = typeof document !== "undefined" ? (document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }) : null;
    if (doc?.startViewTransition) {
      const vt = doc.startViewTransition(apply);
      vt.finished.finally(() => {
        viewHeadingRef.current?.focus();
      });
    } else {
      apply();
      setTimeout(() => viewHeadingRef.current?.focus(), 0);
    }
  };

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

  const tableReview = useMemo(
    () =>
      state.guestReviews.find(
        (r) =>
          r.tableNumber === effectiveTableNumber &&
          (!activeSession?.id || !r.sessionId || r.sessionId === activeSession.id)
      ) ?? null,
    [state.guestReviews, effectiveTableNumber, activeSession?.id]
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
    if (splitMode === "equal" && equalWays > 1) {
      return Math.ceil(remaining / equalWays);
    }
    return remaining;
  }, [billBreakdown.totalBdt, alreadyPaidBdt, splitMode, equalWays]);

  const cartTotalBdt = useMemo(
    () =>
      groupCart.reduce((sum, c) => {
        const m = state.menuItems.find((x) => x.id === c.menuItemId);
        const basePrice = m?.promoPriceBdt ?? m?.priceBdt ?? 0;
        const modUp = c.selectedModifiers.reduce((s, mod) => s + mod.upchargeBdt, 0);
        return sum + (basePrice + modUp) * c.quantity;
      }, 0),
    [groupCart, state.menuItems]
  );

  const cartCount = useMemo(
    () => groupCart.reduce((sum, c) => sum + c.quantity, 0),
    [groupCart]
  );

  const seatTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of groupCart) {
      const m = state.menuItems.find((x) => x.id === c.menuItemId);
      const basePrice = m?.promoPriceBdt ?? m?.priceBdt ?? 0;
      const modUp = c.selectedModifiers.reduce((s, mod) => s + mod.upchargeBdt, 0);
      const key = c.guestName || `Seat ${c.seatNumber}`;
      map.set(key, (map.get(key) ?? 0) + (basePrice + modUp) * c.quantity);
    }
    return Array.from(map.entries());
  }, [groupCart, state.menuItems]);

  const activeDaypart = useMemo(
    () => getActiveDaypart(state.daypartSchedules),
    [state.daypartSchedules]
  );

  const promoDealItem = useMemo(
    () =>
      state.menuItems.find(
        (m) =>
          m.available &&
          m.promoPriceBdt != null &&
          m.promoPriceBdt < m.priceBdt &&
          isItemInActiveDaypart(m, activeDaypart)
      ) ?? null,
    [state.menuItems, activeDaypart]
  );

  const filteredMenu = useMemo(
    () =>
      state.menuItems.filter((m) => {
        const catOk = activeCategory === "All" || m.category === activeCategory;
        const dpOk = isItemInActiveDaypart(m, activeDaypart);
        const vegOk = !vegOnly || Boolean(m.isVeg);
        const nutOk = !nutFreeOnly || !m.allergenTags.includes("Nuts");
        const q = searchQuery.trim().toLowerCase();
        const searchOk =
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q);
        return catOk && dpOk && vegOk && nutOk && searchOk;
      }),
    [activeCategory, activeDaypart, state.menuItems, vegOnly, nutFreeOnly, searchQuery]
  );

  const kitchenSummary = useMemo(() => {
    const preparing = tableOrders.filter(
      (o) => o.status === "ordered" || o.status === "preparing"
    );
    const ready = tableOrders.filter((o) => o.status === "ready");
    const maxPrepMins = preparing.reduce((max, o) => {
      const orderMax = o.items.reduce((m, it) => {
        const menu = state.menuItems.find((x) => x.id === it.menuItemId);
        return Math.max(m, menu?.prepMinutes ?? 10);
      }, 0);
      return Math.max(max, orderMax);
    }, 0);
    return {
      preparingCount: preparing.length,
      readyCount: ready.length,
      estMinutes: maxPrepMins,
    };
  }, [tableOrders, state.menuItems]);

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
    setWaiterToast(`Added ${item.name}`);
    setTimeout(() => setWaiterToast(null), 2200);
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
      return;
    }
    switchTab("status");
  };

  const handleCallWaiter = (reason: string) => {
    callWaiter(effectiveTableNumber, reason);
    setWaiterToast(`${t.customer.waiterCalled} (${reason})`);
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

  const sessionWasRotated =
    needsSessionTokenGate && Boolean(verifiedToken);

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
          <div
            role="status"
            className="mb-4 flex items-center justify-between rounded-md border border-[#B47B2B] bg-[#FEF3C7] px-4 py-2.5 text-sm font-medium text-[#78350F]"
          >
            <span className="flex items-center gap-2">
              <BellRing className="h-4 w-4 shrink-0" />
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
                  {sessionWasRotated
                    ? t.customer.sessionRotatedTitle
                    : t.customer.joinSessionTitle}
                </h1>
                <p className="text-xs text-[#5C5046]">
                  {sessionWasRotated
                    ? t.customer.sessionRotatedDesc
                    : `${t.customer.joinSessionDesc} (${table.assignedWaiter})`}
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
                {sessionWasRotated ? t.customer.rescanQr : t.customer.joinTableBtn}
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

            {/* Top Session Share Strip */}
            {activeSession?.sessionToken && (
              <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-[#DED4C6] bg-white px-3 py-2 text-xs">
                <span className="font-mono-tabular text-[#5C5046]">
                  {t.staff.sessionCode}:{" "}
                  <strong className="text-[#1E1916]">{activeSession.sessionToken}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/t/${effectiveTableNumber}?token=${activeSession.sessionToken}`;
                    void navigator.clipboard?.writeText(url);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2500);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2.5 py-1 font-semibold text-[#1E1916] hover:border-[#B47B2B]"
                >
                  {shareCopied ? (
                    <Copy className="h-3.5 w-3.5 text-[#2D6A4F]" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" />
                  )}
                  <span>{shareCopied ? t.customer.copiedLink : t.customer.shareLink}</span>
                </button>
              </div>
            )}

            {activeTab === "menu" && (
              <section aria-labelledby="guest-menu-heading">
                <h1
                  id="guest-menu-heading"
                  ref={viewHeadingRef}
                  tabIndex={-1}
                  className="sr-only"
                >
                  {t.customer.menuTab}
                </h1>

                {isBillLocked && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#B91C1C]/40 bg-[#FEE2E2] px-4 py-3 text-sm font-medium text-[#991B1B]">
                    <Lock className="h-4 w-4 shrink-0" />
                    <span>
                      Bill checkout is active. Ask {table.assignedWaiter} if you need to add more items.
                    </span>
                  </div>
                )}

                {/* Search & Dietary Filters */}
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[180px] flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C5046]" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.customer.searchPlaceholder}
                      aria-label={t.customer.searchPlaceholder}
                      className="w-full rounded-md border border-[#DED4C6] bg-white py-2 pl-9 pr-3 text-sm text-[#1E1916] placeholder:text-[#5C5046] focus:border-[#B47B2B] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setVegOnly((v) => !v)}
                    className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                      vegOnly
                        ? "border-[#2D6A4F] bg-[#2D6A4F] text-white"
                        : "border-[#DED4C6] bg-white text-[#2D6A4F] hover:border-[#2D6A4F]"
                    }`}
                  >
                    {t.customer.vegOnly}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNutFreeOnly((v) => !v)}
                    className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${
                      nutFreeOnly
                        ? "border-[#1E1916] bg-[#1E1916] text-white"
                        : "border-[#DED4C6] bg-white text-[#5C5046] hover:border-[#B47B2B]"
                    }`}
                  >
                    {t.customer.nutFree}
                  </button>
                </div>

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

                {/* Chef's Deal Upsell Strip */}
                {promoDealItem && !isBillLocked && (
                  <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#B47B2B] bg-[#FEF3C7]/60 p-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {promoDealItem.imageUrl && (
                        <img
                          src={promoDealItem.imageUrl}
                          alt={promoDealItem.name}
                          className="h-14 w-14 shrink-0 rounded-md border border-[#DED4C6] object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#8C5C1A]">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{t.customer.chefsDeal}</span>
                        </div>
                        <div className="mt-0.5 truncate text-sm font-bold text-[#1E1916]">
                          {promoDealItem.name}
                        </div>
                        <div className="flex items-center gap-2 font-mono-tabular text-xs">
                          <span className="font-bold text-[#2D6A4F]">
                            {formatMoney(promoDealItem.promoPriceBdt ?? promoDealItem.priceBdt, state.settings.currency)}
                          </span>
                          <span className="text-[#5C5046] line-through">
                            {formatMoney(promoDealItem.priceBdt, state.settings.currency)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleQuickAdd(promoDealItem)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#B47B2B] px-3 py-2 text-xs font-bold text-[#1E1916] hover:bg-[#9E6A22]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.customer.addToCart}
                    </button>
                  </div>
                )}

                {/* Menu Grid (Container-Query Responsive) */}
                <div className="pb-menu-container space-y-3">
                  {filteredMenu.length === 0 ? (
                    <div className="rounded-lg border border-[#DED4C6] bg-white p-6 text-center text-sm text-[#5C5046]">
                      No dishes match your current filters.
                    </div>
                  ) : (
                    filteredMenu.map((item) => {
                      const effectivePrice = item.promoPriceBdt ?? item.priceBdt;
                      const hasPromo =
                        item.promoPriceBdt != null && item.promoPriceBdt < item.priceBdt;
                      return (
                        <article
                          key={item.id}
                          className={`rounded-lg border p-4 transition-colors ${
                            item.available
                              ? "border-[#DED4C6] bg-white"
                              : "border-[#DED4C6] bg-[#F1EAE0]/70 opacity-65"
                          }`}
                        >
                          <div className="pb-menu-card-layout">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              {item.imageUrl && (
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  loading="lazy"
                                  className="h-20 w-20 shrink-0 rounded-md border border-[#DED4C6] object-cover"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    aria-label={item.isVeg ? "Vegetarian" : "Non-Vegetarian"}
                                    className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border ${
                                      item.isVeg ? "border-[#2D6A4F]" : "border-[#B91C1C]"
                                    }`}
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full ${
                                        item.isVeg ? "bg-[#2D6A4F]" : "bg-[#B91C1C]"
                                      }`}
                                    />
                                  </span>
                                  <h2 className="text-base font-bold text-[#1E1916]">{item.name}</h2>
                                  {!item.available && (
                                    <span className="rounded bg-[#991B1B] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                                      {t.customer.soldOut86}
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-xs text-[#5C5046]">{item.description}</p>
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#5C5046]">
                                  <span className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                                    {formatMoney(effectivePrice, state.settings.currency)}
                                  </span>
                                  {hasPromo && (
                                    <span className="font-mono-tabular line-through opacity-70">
                                      {formatMoney(item.priceBdt, state.settings.currency)}
                                    </span>
                                  )}
                                  <span className="font-mono-tabular">· ~{item.prepMinutes}m</span>
                                  {item.spiceLevel && item.spiceLevel !== "mild" && (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-[#F1EAE0] px-1.5 py-0.5 font-medium text-[#8C5C1A]">
                                      <Flame className="h-3 w-3" />
                                      {item.spiceLevel}
                                    </span>
                                  )}
                                  {item.allergenTags.length > 0 && (
                                    <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-medium text-[#92400E]">
                                      Contains: {item.allergenTags.join(", ")}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end">
                              <button
                                type="button"
                                disabled={!item.available || isBillLocked}
                                onClick={() => handleQuickAdd(item)}
                                className="inline-flex items-center gap-1 rounded-md bg-[#1E1916] px-3 py-2 text-xs font-bold text-[#FAF7F2] hover:bg-[#2C2520] disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                {item.modifierGroups.length > 0 ? "Customize" : t.customer.addToCart}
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
                      );
                    })
                  )}
                </div>

                {cartCount > 0 && (
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => switchTab("cart")}
                      className="flex w-full items-center justify-between rounded-md bg-[#B47B2B] px-4 py-3 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22]"
                    >
                      <span>
                        Review {t.customer.groupCartTitle} ({cartCount})
                      </span>
                      <span className="font-mono-tabular">
                        {formatMoney(cartTotalBdt, state.settings.currency)}
                      </span>
                    </button>
                  </div>
                )}
              </section>
            )}

            {activeTab === "cart" && (
              <section aria-labelledby="guest-cart-heading" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h1
                    id="guest-cart-heading"
                    ref={viewHeadingRef}
                    tabIndex={-1}
                    className="text-lg font-bold text-[#1E1916] focus:outline-none"
                  >
                    {t.customer.groupCartTitle} ({cartCount})
                  </h1>
                  <button
                    type="button"
                    onClick={() => switchTab("menu")}
                    className="text-xs font-bold text-[#8C5C1A] underline"
                  >
                    + Add More Items
                  </button>
                </div>

                {groupCart.length === 0 ? (
                  <div className="rounded-lg border border-[#DED4C6] bg-white p-6 text-center">
                    <ShoppingBag className="mx-auto h-8 w-8 text-[#5C5046]" />
                    <p className="mt-2 text-sm font-semibold text-[#1E1916]">
                      Your shared table cart is empty.
                    </p>
                    <button
                      type="button"
                      onClick={() => switchTab("menu")}
                      className="mt-4 rounded-md bg-[#B47B2B] px-4 py-2 text-xs font-bold text-[#1E1916]"
                    >
                      Browse Menu
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2.5">
                      {groupCart.map((c) => {
                        const m = state.menuItems.find((x) => x.id === c.menuItemId);
                        const unitPrice =
                          (m?.promoPriceBdt ?? m?.priceBdt ?? 0) +
                          c.selectedModifiers.reduce((s, mod) => s + mod.upchargeBdt, 0);
                        return (
                          <div
                            key={c.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-[#DED4C6] bg-white p-3.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-[#1E1916]">
                                {m?.name ?? c.menuItemId}
                              </div>
                              <div className="mt-0.5 text-xs text-[#5C5046]">
                                Seat {c.seatNumber}
                                {c.guestName ? ` · ${c.guestName}` : ""} ·{" "}
                                <span className="font-mono-tabular">
                                  {formatMoney(unitPrice, state.settings.currency)}
                                </span>
                              </div>
                              {c.selectedModifiers.length > 0 && (
                                <div className="mt-1 text-[11px] text-[#5C5046]">
                                  {c.selectedModifiers.map((mod) => mod.optionLabel).join(", ")}
                                </div>
                              )}
                              {c.allergySeverity === "severe_allergy" && (
                                <span className="mt-1 inline-flex items-center gap-1 rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-bold text-[#991B1B]">
                                  <AlertTriangle className="h-3 w-3" />
                                  ALLERGY
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() => adjustGroupCartQty(c.id, -1)}
                                className="rounded border border-[#DED4C6] bg-[#FAF7F2] p-1.5 hover:border-[#1E1916]"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center font-mono-tabular text-sm font-bold">
                                {c.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() => adjustGroupCartQty(c.id, 1)}
                                className="rounded border border-[#DED4C6] bg-[#FAF7F2] p-1.5 hover:border-[#1E1916]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {seatTotals.length > 1 && (
                      <div className="rounded-lg border border-[#DED4C6] bg-white p-3.5 text-xs">
                        <div className="mb-1.5 font-bold uppercase tracking-wide text-[#5C5046]">
                          Per-Guest Cart Breakdown
                        </div>
                        <div className="space-y-1">
                          {seatTotals.map(([guest, amt]) => (
                            <div key={guest} className="flex justify-between">
                              <span>{guest}</span>
                              <span className="font-mono-tabular font-semibold">
                                {formatMoney(amt, state.settings.currency)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="rounded-lg border border-[#DED4C6] bg-white p-4 space-y-3">
                      <label className="flex cursor-pointer items-start gap-2 text-xs text-[#1E1916]">
                        <input
                          type="checkbox"
                          checked={holdSecondaryCourses}
                          onChange={(e) => setHoldSecondaryCourses(e.target.checked)}
                          className="mt-0.5 accent-[#B47B2B]"
                        />
                        <span>
                          <strong className="block">{t.customer.holdMainsLabel}</strong>
                          <span className="text-[#5C5046]">{t.customer.holdMainsHint}</span>
                        </span>
                      </label>

                      <button
                        type="button"
                        disabled={isBillLocked}
                        onClick={handlePlaceOrder}
                        className="flex w-full items-center justify-between rounded-md bg-[#B47B2B] px-4 py-3 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22] disabled:opacity-40"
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
                  </>
                )}
              </section>
            )}

            {activeTab === "status" && (
              <section aria-labelledby="guest-status-heading" className="space-y-4">
                <h1
                  id="guest-status-heading"
                  ref={viewHeadingRef}
                  tabIndex={-1}
                  className="text-lg font-bold text-[#1E1916] focus:outline-none"
                >
                  {t.customer.liveKitchenStatus}
                </h1>

                {/* Live Kitchen Progress Banner */}
                <div className="rounded-lg border border-[#1E1916] bg-[#1E1916] p-4 text-[#FAF7F2]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#E5D7C4]">
                      {table.label} · KDS Sync
                    </span>
                    {kitchenSummary.estMinutes > 0 && (
                      <span className="font-mono-tabular rounded bg-[#2C2520] px-2 py-0.5 text-xs font-bold text-[#B47B2B]">
                        {t.customer.estWait}: ~{kitchenSummary.estMinutes}m
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 text-lg font-bold">
                    {kitchenSummary.readyCount > 0
                      ? "Ready at Kitchen Pass"
                      : kitchenSummary.preparingCount > 0
                        ? "Preparing in Kitchen"
                        : tableOrders.length > 0
                          ? "All Dishes Served"
                          : "No Active Kitchen Tickets"}
                  </div>
                </div>

                {/* Guest Wi-Fi 1-Tap Copy */}
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#DED4C6] bg-white p-3.5">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#F1EAE0] text-[#1E1916]">
                      <Wifi className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#5C5046]">
                        {t.customer.guestWifi}
                      </div>
                      <div className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                        {state.settings.wifiSsid || "Saffron_Guest"}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const pass = state.settings.wifiPassword || "platebeam2026";
                      void navigator.clipboard?.writeText(pass);
                      setWifiCopied(true);
                      setTimeout(() => setWifiCopied(false), 2500);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition-colors ${
                      wifiCopied
                        ? "border-[#2D6A4F] bg-[#2D6A4F] text-white"
                        : "border-[#DED4C6] bg-[#FAF7F2] text-[#1E1916] hover:border-[#B47B2B]"
                    }`}
                  >
                    {wifiCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{wifiCopied ? t.customer.copiedPassword : t.customer.copyPassword}</span>
                  </button>
                </div>

                {/* Active Orders with 45s Self-Cancel */}
                <div className="rounded-lg border border-[#DED4C6] bg-white p-4">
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
                </div>
              </section>
            )}

            {activeTab === "help" && (
              <section aria-labelledby="guest-help-heading" className="space-y-4">
                <div className="rounded-lg border border-[#DED4C6] bg-white p-5 text-center">
                  <h1
                    id="guest-help-heading"
                    ref={viewHeadingRef}
                    tabIndex={-1}
                    className="text-lg font-bold text-[#1E1916] focus:outline-none"
                  >
                    {t.customer.callWaiter} · {table.assignedWaiter}
                  </h1>
                  <p className="mt-1 text-xs text-[#5C5046]">
                    Tap below to alert your waiter immediately.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCallWaiter("Table Assistance")}
                    className="mx-auto mt-4 flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[#B47B2B] text-[#1E1916] transition-transform hover:bg-[#9E6A22] active:scale-95"
                  >
                    <BellRing className="h-7 w-7" />
                    <span className="mt-1 text-xs font-bold">{t.customer.callWaiter}</span>
                  </button>

                  <div className="mt-5 grid grid-cols-2 gap-2 text-left">
                    {WAITER_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => handleCallWaiter(r)}
                        className="rounded-md border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2.5 text-xs font-semibold text-[#1E1916] hover:border-[#B47B2B]"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {activeCalls.length > 0 && (
                  <div className="rounded-lg border border-[#DED4C6] bg-white p-4">
                    <h2 className="text-xs font-bold uppercase tracking-wide text-[#5C5046]">
                      Active Requests
                    </h2>
                    <div className="mt-2 space-y-2">
                      {activeCalls.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between rounded border border-[#EDE5D9] bg-[#FAF7F2] px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-[#1E1916]">{c.reason}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                              c.status === "acknowledged"
                                ? "bg-[#2D6A4F] text-white"
                                : "bg-[#FEF3C7] text-[#92400E]"
                            }`}
                          >
                            {c.status === "acknowledged" ? "Waiter On Way" : "Pending"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {activeTab === "bill" && (
              <section aria-labelledby="guest-bill-heading" className="space-y-4">
                <h1
                  id="guest-bill-heading"
                  ref={viewHeadingRef}
                  tabIndex={-1}
                  className="sr-only"
                >
                  {t.customer.ordersBillTab}
                </h1>

                {orderedSubtotalBdt === 0 ? (
                  <div className="rounded-lg border border-[#DED4C6] bg-white p-6 text-center text-sm text-[#5C5046]">
                    No items ordered yet. Add dishes from the Menu to view your running bill.
                  </div>
                ) : (
                  <div className="rounded-lg border border-[#DED4C6] bg-white p-4">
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
                        <span className="text-[#5C5046]">{t.customer.subtotal}</span>
                        <span className="font-mono-tabular">
                          {formatMoney(billBreakdown.subtotalBdt, state.settings.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5C5046]">
                          {t.customer.vat} ({state.settings.vatPct}%)
                        </span>
                        <span className="font-mono-tabular">
                          {formatMoney(billBreakdown.vatBdt, state.settings.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5C5046]">
                          {t.customer.serviceCharge} ({state.settings.serviceChargePct}%)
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
                          <span>{t.customer.paidSoFar}</span>
                          <span className="font-mono-tabular">
                            -{formatMoney(alreadyPaidBdt, state.settings.currency)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 text-base font-bold">
                        <span>{splitMode === "equal" ? "Your Share Due" : t.customer.remainingDue}</span>
                        <span className="font-mono-tabular">
                          {formatMoney(dueNowBdt, state.settings.currency)}
                        </span>
                      </div>
                    </div>

                    {dueNowBdt > 0 && table.status !== "paid" && (
                      <div className="mt-4 space-y-4">
                        {/* Split Mode */}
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
                            {t.customer.splitModes.full}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSplitMode("equal")}
                            className={`rounded border px-2 py-2 text-xs font-semibold ${
                              splitMode === "equal"
                                ? "border-[#1E1916] bg-[#1E1916] text-white"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                            }`}
                          >
                            {t.customer.splitModes.equal} (÷ {equalWays})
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
                            {t.customer.splitModes.by_item}
                          </button>
                        </div>

                        {splitMode === "equal" && (
                          <div className="grid grid-cols-4 gap-1.5">
                            {[2, 3, 4, Math.max(2, table.guestCount)].filter((v, idx, arr) => arr.indexOf(v) === idx).map((ways) => (
                              <button
                                key={ways}
                                type="button"
                                onClick={() => setEqualWays(ways)}
                                className={`rounded border py-1.5 font-mono-tabular text-xs font-bold ${
                                  equalWays === ways
                                    ? "border-[#B47B2B] bg-[#FEF3C7] text-[#78350F]"
                                    : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                                }`}
                              >
                                ÷ {ways}
                              </button>
                            ))}
                          </div>
                        )}

                        {splitMode === "by_item" && (
                          <div className="space-y-1.5 rounded border border-[#EDE5D9] bg-[#FAF7F2] p-2.5 text-xs">
                            <div className="font-semibold text-[#5C5046]">
                              Select items to pay now:
                            </div>
                            {tableOrders
                              .flatMap((o) => o.items)
                              .filter((i) => i.itemStatus !== "cancelled" && i.itemStatus !== "voided")
                              .map((it) => {
                                const alreadyPaid = paidItemIdSet.has(it.id);
                                const checked = selectedItemIds.includes(it.id);
                                const lineAmt =
                                  (it.unitPriceBdt + it.modifierUpchargeBdt) * it.quantity;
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
                            {[0, 5, 10, 15].map((pct) => (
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

                    {/* Thermal / Digital Receipt Trigger */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE5D9] pt-3">
                      <button
                        type="button"
                        onClick={() => setReceiptOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 text-xs font-bold text-[#1E1916] hover:border-[#B47B2B]"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        {t.customer.viewReceipt}
                      </button>
                    </div>

                    {tablePayments.length > 0 && (
                      <div className="mt-3 space-y-2">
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

                    {/* Post-Payment 1-5 Star Review & Service Recovery */}
                    {table.status === "paid" && (
                      <div className="mt-4 rounded-lg border border-[#DED4C6] bg-[#FAF7F2] p-4 text-center">
                        <h3 className="text-sm font-bold text-[#1E1916]">
                          {t.customer.rateExperience}
                        </h3>
                        {tableReview ? (
                          <div className="mt-2 space-y-1.5">
                            <div className="flex justify-center gap-1">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`h-5 w-5 ${
                                    s <= tableReview.rating
                                      ? "fill-[#B47B2B] text-[#B47B2B]"
                                      : "text-[#DED4C6]"
                                  }`}
                                />
                              ))}
                            </div>
                            <p
                              className={`text-xs font-semibold ${
                                tableReview.routedTo === "google_reviews"
                                  ? "text-[#2D6A4F]"
                                  : "text-[#B91C1C]"
                              }`}
                            >
                              {tableReview.routedTo === "google_reviews"
                                ? t.customer.reviewThanks
                                : t.customer.reviewRecovery}
                            </p>
                          </div>
                        ) : (
                          <>
                            <input
                              type="text"
                              value={reviewComment}
                              onChange={(e) => setReviewComment(e.target.value)}
                              placeholder="Optional feedback note..."
                              className="mt-2.5 w-full rounded border border-[#DED4C6] bg-white px-3 py-1.5 text-xs"
                            />
                            <div className="mt-3 flex justify-center gap-2">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  aria-label={`Rate ${s} stars`}
                                  onClick={() => submitGuestReview(effectiveTableNumber, s, reviewComment)}
                                  className="rounded-md border border-[#DED4C6] bg-white p-2 text-[#B47B2B] transition-colors hover:border-[#B47B2B] hover:bg-[#FEF3C7]"
                                >
                                  <Star className="h-5 w-5" />
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {/* 5-Tab Bottom Thumb-Zone Navigation (Seated & Verified Only) */}
      {isSeated && !needsSessionTokenGate && !isTableBlockedForTurnover && (
        <nav
          aria-label="Guest table navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DED4C6] bg-white/95 backdrop-blur-sm"
        >
          <div className="mx-auto grid max-w-xl grid-cols-5 gap-1 px-2 py-1.5">
            {(
              [
                { id: "menu" as const, label: t.customer.tabMenu, Icon: UtensilsCrossed, badge: 0 },
                { id: "cart" as const, label: t.customer.tabCart, Icon: ShoppingBag, badge: cartCount },
                { id: "status" as const, label: t.customer.tabStatus, Icon: Clock, badge: tableOrders.length },
                { id: "help" as const, label: t.customer.tabHelp, Icon: BellRing, badge: activeCalls.length },
                { id: "bill" as const, label: t.customer.tabBill, Icon: Receipt, badge: 0 },
              ] as const
            ).map(({ id, label, Icon, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchTab(id)}
                  className={`relative flex flex-col items-center justify-center rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                    active
                      ? "bg-[#1E1916] text-[#FAF7F2]"
                      : "text-[#5C5046] hover:bg-[#F1EAE0]"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-[#B47B2B]" : ""}`} />
                  <span className="mt-0.5">{label}</span>
                  {badge > 0 && (
                    <span className="font-mono-tabular absolute right-2 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B47B2B] px-1 text-[10px] font-bold text-[#1E1916]">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <ModifierDialog
        item={customizingItem}
        currency={state.settings.currency}
        guestCount={table.guestCount || 2}
        onClose={() => setCustomizingItem(null)}
        onConfirm={handleAddConfiguredItem}
      />

      <ThermalReceiptDialog
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        tableLabel={table.label}
        settings={state.settings}
        orders={tableOrders}
        payments={tablePayments}
        subtotalBdt={billBreakdown.subtotalBdt}
        vatBdt={billBreakdown.vatBdt}
        serviceChargeBdt={billBreakdown.serviceChargeBdt}
        tipBdt={billBreakdown.tipBdt}
        totalBdt={billBreakdown.totalBdt}
      />
    </div>
  );
}
