"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ModifierDialog } from "@/components/ModifierDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { calculateBillBreakdown, formatMoney } from "@/lib/seed-data";
import { usePlateBeamStore } from "@/lib/store";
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
  CreditCard,
  Lock,
  Minus,
  Plus,
  Receipt,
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

export function CustomerTablePortal({ tableNumber }: { tableNumber: number }) {
  const {
    state,
    hydrated,
    checkInTable,
    placeOrder,
    selfCancelOrderItem,
    callWaiter,
    requestPayment,
  } = usePlateBeamStore();

  const table = useMemo(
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

  const [selectedGuests, setSelectedGuests] = useState<number>(Math.min(4, table.capacity));
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [view, setView] = useState<"menu" | "bill">("menu");
  const [waiterPanelOpen, setWaiterPanelOpen] = useState(false);
  const [waiterToast, setWaiterToast] = useState<string | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<PaymentMethod>("digital");
  const [splitMode, setSplitMode] = useState<SplitMode>("full");
  const [tipPct, setTipPct] = useState<number>(0);
  const [digitalChannel, setDigitalChannel] = useState<"bKash" | "Nagad" | "Card">("bKash");
  const [digitalProcessing, setDigitalProcessing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const tableOrders = useMemo(
    () => state.orders.filter((o) => o.tableNumber === tableNumber),
    [state.orders, tableNumber]
  );

  const activeCalls = useMemo(
    () => state.waiterCalls.filter((c) => c.tableNumber === tableNumber && c.status !== "resolved"),
    [state.waiterCalls, tableNumber]
  );

  const tablePayments = useMemo(
    () => state.payments.filter((p) => p.tableNumber === tableNumber),
    [state.payments, tableNumber]
  );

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

  const billBreakdown = useMemo(() => {
    const tipBdt = Math.round((orderedSubtotalBdt * tipPct) / 100);
    return calculateBillBreakdown(orderedSubtotalBdt, state.settings, 0, tipBdt);
  }, [orderedSubtotalBdt, state.settings, tipPct]);

  const dueNowBdt = useMemo(() => {
    const remaining = Math.max(0, billBreakdown.totalBdt - alreadyPaidBdt);
    if (splitMode === "equal" && table.guestCount > 1) {
      return Math.ceil(remaining / table.guestCount);
    }
    return remaining;
  }, [billBreakdown.totalBdt, alreadyPaidBdt, splitMode, table.guestCount]);

  const cartTotalBdt = useMemo(
    () =>
      cart.reduce(
        (sum, c) => sum + (c.item.priceBdt + c.modifierUpchargeBdt) * c.quantity,
        0
      ),
    [cart]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, c) => sum + c.quantity, 0),
    [cart]
  );

  const filteredMenu = useMemo(
    () =>
      activeCategory === "All"
        ? state.menuItems
        : state.menuItems.filter((m) => m.category === activeCategory),
    [activeCategory, state.menuItems]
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
    const cartKey = `${payload.item.id}_${payload.seatNumber}_${Date.now()}`;
    setCart((prev) => [...prev, { cartKey, ...payload }]);
  };

  const handleQuickAdd = (item: MenuItem) => {
    if (!item.available) return;
    if (item.modifierGroups.length > 0) {
      setCustomizingItem(item);
      return;
    }
    setCart((prev) => {
      const existing = prev.find(
        (c) =>
          c.item.id === item.id &&
          c.modifiers.length === 0 &&
          c.allergySeverity === "none" &&
          c.seatNumber === 1
      );
      if (existing) {
        return prev.map((c) =>
          c.cartKey === existing.cartKey ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          cartKey: `${item.id}_quick_${Date.now()}`,
          item,
          quantity: 1,
          seatNumber: 1,
          guestName: "",
          modifiers: [],
          modifierUpchargeBdt: 0,
          allergySeverity: "none",
          allergenTags: [],
          allergyNote: "",
        },
      ];
    });
  };

  const adjustCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const handlePlaceOrder = () => {
    if (cart.length === 0) return;
    placeOrder(
      tableNumber,
      cart.map((c) => ({
        menuItemId: c.item.id,
        name: c.item.name,
        quantity: c.quantity,
        unitPriceBdt: c.item.priceBdt,
        seatNumber: c.seatNumber,
        guestName: c.guestName || undefined,
        station: c.item.station,
        course: c.item.course,
        modifiers: c.modifiers,
        modifierUpchargeBdt: c.modifierUpchargeBdt,
        allergySeverity: c.allergySeverity,
        allergenTags: c.allergenTags,
        allergyNote: c.allergyNote || undefined,
      }))
    );
    setCart([]);
  };

  const handleCallWaiter = (reason: string) => {
    callWaiter(tableNumber, reason);
    setWaiterPanelOpen(false);
    setWaiterToast(`Waiter notified (${reason})`);
    setTimeout(() => setWaiterToast(null), 4000);
  };

  const handleSettleBill = () => {
    if (dueNowBdt <= 0) return;
    const extras = {
      splitMode,
      subtotalBdt: billBreakdown.subtotalBdt,
      vatBdt: billBreakdown.vatBdt,
      serviceChargeBdt: billBreakdown.serviceChargeBdt,
      discountBdt: billBreakdown.discountBdt,
      tipBdt: billBreakdown.tipBdt,
    };

    if (selectedPayMethod === "digital") {
      setDigitalProcessing(true);
      setTimeout(() => {
        requestPayment(
          tableNumber,
          "digital",
          dueNowBdt,
          true,
          `${digitalChannel}-${Date.now().toString().slice(-6)}`,
          extras
        );
        setDigitalProcessing(false);
      }, 600);
    } else {
      requestPayment(
        tableNumber,
        selectedPayMethod,
        dueNowBdt,
        selectedPayMethod === "cash",
        undefined,
        extras
      );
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
          <StatusBadge status={hydrated ? table.status : "available"} />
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
                onClick={() => checkInTable(tableNumber, selectedGuests)}
                className="mt-5 w-full rounded-md bg-[#B47B2B] px-5 py-3 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22]"
              >
                Confirm {selectedGuests} {selectedGuests === 1 ? "Guest" : "Guests"} & Open Menu
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Quick Action Strip: Waiter Call + Menu/Bill Switch */}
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
                  Menu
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
                  Orders & Bill
                  {orderedSubtotalBdt > 0 && (
                    <span className="font-mono-tabular text-xs opacity-80">
                      ({formatMoney(billBreakdown.totalBdt, state.settings.currency)})
                    </span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setWaiterPanelOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded border border-[#B47B2B] bg-[#FEF3C7] px-3 py-1.5 text-xs font-bold text-[#78350F] hover:bg-[#FDE68A]"
              >
                <BellRing className="h-3.5 w-3.5" />
                Call Waiter
                {activeCalls.length > 0 && (
                  <span className="font-mono-tabular">({activeCalls.length})</span>
                )}
              </button>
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

                {/* Pending Cart Summary */}
                {cart.length > 0 && (
                  <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-[#B47B2B] bg-[#1E1916] px-4 py-3 text-[#FAF7F2] shadow-2xl">
                    <div className="mx-auto max-w-xl space-y-2.5">
                      <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1">
                        {cart.map((c) => (
                          <div
                            key={c.cartKey}
                            className="flex items-center justify-between gap-2 rounded bg-[#2C2520] px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="font-semibold">
                                {c.item.name}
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
                                onClick={() => adjustCartQty(c.cartKey, -1)}
                                className="rounded border border-[#3E342D] px-1.5 py-0.5"
                              >
                                -
                              </button>
                              <span className="font-mono-tabular font-bold">{c.quantity}</span>
                              <button
                                type="button"
                                onClick={() => adjustCartQty(c.cartKey, 1)}
                                className="rounded border border-[#3E342D] px-1.5 py-0.5"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handlePlaceOrder}
                        className="flex w-full items-center justify-between rounded-md bg-[#B47B2B] px-4 py-2.5 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22]"
                      >
                        <span>Fire {cartCount} Items to Kitchen</span>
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
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setSplitMode("full")}
                            className={`rounded border px-3 py-2 text-xs font-semibold ${
                              splitMode === "full"
                                ? "border-[#1E1916] bg-[#1E1916] text-white"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                            }`}
                          >
                            Pay Full Bill
                          </button>
                          <button
                            type="button"
                            onClick={() => setSplitMode("equal")}
                            disabled={table.guestCount < 2}
                            className={`rounded border px-3 py-2 text-xs font-semibold disabled:opacity-40 ${
                              splitMode === "equal"
                                ? "border-[#1E1916] bg-[#1E1916] text-white"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                            }`}
                          >
                            Split Equally (÷ {table.guestCount})
                          </button>
                        </div>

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
