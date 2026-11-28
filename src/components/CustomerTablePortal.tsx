"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatMoney, MENU_ITEMS } from "@/lib/seed-data";
import { usePlateBeamStore } from "@/lib/store";
import { MenuItem, OrderItem, PaymentMethod } from "@/lib/types";
import {
  ArrowLeft,
  Banknote,
  BellRing,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Receipt,
  ShoppingBag,
  Smartphone,
  Users,
  UtensilsCrossed,
} from "lucide-react";

const CATEGORIES = ["All", "Starters", "Grills", "Mains", "Beverages", "Desserts"] as const;

const WAITER_REASONS = [
  "Water & Glasses",
  "Extra Cutlery / Napkins",
  "Menu Question",
  "Table Assistance",
];

export function CustomerTablePortal({ tableNumber }: { tableNumber: number }) {
  const {
    state,
    hydrated,
    checkInTable,
    placeOrder,
    callWaiter,
    requestPayment,
  } = usePlateBeamStore();

  const table = useMemo(
    () =>
      state.tables.find((t) => t.tableNumber === tableNumber) ?? {
        tableNumber,
        label: `Table ${String(tableNumber).padStart(2, "0")}`,
        capacity: 4,
        status: "available" as const,
        guestCount: 0,
        assignedWaiter: "Karim",
        seatedAt: null,
      },
    [state.tables, tableNumber]
  );

  const [selectedGuests, setSelectedGuests] = useState<number>(Math.min(4, table.capacity));
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [view, setView] = useState<"menu" | "bill">("menu");
  const [waiterPanelOpen, setWaiterPanelOpen] = useState(false);
  const [waiterToast, setWaiterToast] = useState<string | null>(null);
  const [selectedPayMethod, setSelectedPayMethod] = useState<PaymentMethod>("digital");
  const [digitalChannel, setDigitalChannel] = useState<"bKash" | "Nagad" | "Card">("bKash");
  const [digitalProcessing, setDigitalProcessing] = useState(false);

  const tableOrders = useMemo(
    () => state.orders.filter((o) => o.tableNumber === tableNumber),
    [state.orders, tableNumber]
  );

  const activeCalls = useMemo(
    () => state.waiterCalls.filter((c) => c.tableNumber === tableNumber && c.status !== "resolved"),
    [state.waiterCalls, tableNumber]
  );

  const tablePayment = useMemo(
    () => state.payments.find((p) => p.tableNumber === tableNumber),
    [state.payments, tableNumber]
  );

  const orderedTotalBdt = useMemo(
    () => tableOrders.reduce((sum, o) => sum + o.totalBdt, 0),
    [tableOrders]
  );

  const cartItems: OrderItem[] = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const item = MENU_ITEMS.find((m) => m.id === id)!;
        return {
          menuItemId: item.id,
          name: item.name,
          quantity: qty,
          unitPriceBdt: item.priceBdt,
        };
      });
  }, [cart]);

  const cartTotalBdt = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.unitPriceBdt * i.quantity, 0),
    [cartItems]
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.quantity, 0),
    [cartItems]
  );

  const filteredMenu = useMemo(
    () =>
      activeCategory === "All"
        ? MENU_ITEMS
        : MENU_ITEMS.filter((m) => m.category === activeCategory),
    [activeCategory]
  );

  const adjustQty = (item: MenuItem, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, (prev[item.id] ?? 0) + delta);
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return { ...prev, [item.id]: nextQty };
    });
  };

  const handlePlaceOrder = () => {
    if (cartItems.length === 0) return;
    placeOrder(tableNumber, cartItems);
    setCart({});
  };

  const handleCallWaiter = (reason: string) => {
    callWaiter(tableNumber, reason);
    setWaiterPanelOpen(false);
    setWaiterToast(`Waiter notified (${reason})`);
    setTimeout(() => setWaiterToast(null), 4000);
  };

  const handleSettleBill = () => {
    if (orderedTotalBdt <= 0) return;
    if (selectedPayMethod === "digital") {
      setDigitalProcessing(true);
      setTimeout(() => {
        requestPayment(tableNumber, "digital", orderedTotalBdt, `${digitalChannel}-${Date.now().toString().slice(-6)}`);
        setDigitalProcessing(false);
      }, 650);
    } else {
      requestPayment(tableNumber, selectedPayMethod, orderedTotalBdt);
    }
  };

  const isSeated = hydrated && table.status !== "available" && table.guestCount > 0;

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28 text-[#1E1916]">
      {/* Walnut Table-Locked Header */}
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
              <div className="text-xs text-[#C9BFB5]">{state.settings.name}</div>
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

        {/* Step 1: Welcome Onboarding when table is not yet checked in */}
        {!isSeated ? (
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
                className="mt-6 w-full rounded-md bg-[#B47B2B] px-5 py-3.5 text-sm font-bold text-[#1E1916] transition-colors hover:bg-[#9E6A22] hover:text-white"
              >
                Confirm {selectedGuests} {selectedGuests === 1 ? "Guest" : "Guests"} &amp; Open Menu
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Signature Move: Live Table & Course Timeline Strip */}
            <div className="mb-4 rounded-lg border border-[#DED4C6] bg-white p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5C5046]">
                <span>Service Timeline</span>
                <span className="font-mono-tabular">Waiter: {table.assignedWaiter}</span>
              </div>
              <div className="mt-2.5 grid grid-cols-5 gap-1.5 text-center text-[11px] font-semibold">
                {[
                  { key: "seated", label: "Seated" },
                  { key: "ordered", label: "Ordered" },
                  { key: "preparing", label: "Preparing" },
                  { key: "served", label: "Served" },
                  { key: "paid", label: "Settled" },
                ].map((step, idx) => {
                  const orderRank = ["seated", "ordered", "preparing", "ready", "served", "payment_requested", "paid"];
                  const curIdx = orderRank.indexOf(table.status);
                  const stepIdx = orderRank.indexOf(step.key);
                  const reached = curIdx >= stepIdx;
                  return (
                    <div
                      key={step.key}
                      className={`rounded border px-1 py-1.5 ${
                        reached
                          ? "border-[#B47B2B] bg-[#B47B2B]/15 text-[#1E1916]"
                          : "border-[#EDE5D9] bg-[#FAF7F2] text-[#8A7B6E]"
                      }`}
                    >
                      {idx + 1}. {step.label}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mode Switcher: Menu vs Bill & Orders */}
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg border border-[#DED4C6] bg-[#F1EAE0] p-1">
              <button
                type="button"
                onClick={() => setView("menu")}
                className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                  view === "menu"
                    ? "bg-[#1E1916] text-[#FAF7F2]"
                    : "text-[#5C5046] hover:text-[#1E1916]"
                }`}
              >
                Menu &amp; Order
              </button>
              <button
                type="button"
                onClick={() => setView("bill")}
                className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                  view === "bill"
                    ? "bg-[#1E1916] text-[#FAF7F2]"
                    : "text-[#5C5046] hover:text-[#1E1916]"
                }`}
              >
                Orders &amp; Bill ({formatMoney(orderedTotalBdt, state.settings.currency)})
              </button>
            </div>

            {/* Waiter Call Quick Sheet */}
            {waiterPanelOpen && (
              <div className="mb-4 rounded-lg border border-[#B91C1C] bg-white p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#991B1B]">Call Waiter to {table.label}</h2>
                  <button
                    type="button"
                    onClick={() => setWaiterPanelOpen(false)}
                    className="text-xs font-medium text-[#5C5046] hover:text-[#1E1916]"
                  >
                    Close
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {WAITER_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => handleCallWaiter(reason)}
                      className="rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 text-left text-xs font-semibold text-[#1E1916] hover:border-[#B91C1C] hover:bg-[#FEF2F2]"
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeCalls.length > 0 && (
              <div className="mb-4 flex items-center justify-between rounded-md border border-[#B91C1C]/40 bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#991B1B]">
                <span>
                  Waiter Call: {activeCalls[0].reason} (
                  {activeCalls[0].status === "acknowledged" ? "Waiter on the way" : "Notified"})
                </span>
              </div>
            )}

            {view === "menu" ? (
              <>
                <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`shrink-0 rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        activeCategory === cat
                          ? "border-[#1E1916] bg-[#1E1916] text-[#FAF7F2]"
                          : "border-[#DED4C6] bg-white text-[#5C5046] hover:border-[#B47B2B]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  {filteredMenu.map((item) => {
                    const qty = cart[item.id] ?? 0;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 rounded-lg border border-[#DED4C6] bg-white p-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-semibold text-[#1E1916]">{item.name}</h3>
                            <span className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                              {formatMoney(item.priceBdt, state.settings.currency)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#5C5046]">
                            {item.description}
                          </p>
                          <div className="mt-2 font-mono-tabular text-[11px] text-[#8A7B6E]">
                            {item.category} · ~{item.prepMinutes} min
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {qty > 0 ? (
                            <div className="flex items-center gap-2 rounded border border-[#B47B2B] bg-[#FAF7F2] px-2 py-1">
                              <button
                                type="button"
                                onClick={() => adjustQty(item, -1)}
                                aria-label={`Remove ${item.name}`}
                                className="p-0.5 text-[#1E1916]"
                              >
                                <Minus className="h-4 w-4" />
                              </button>
                              <span className="w-5 text-center font-mono-tabular text-sm font-bold">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustQty(item, 1)}
                                aria-label={`Add ${item.name}`}
                                className="p-0.5 text-[#1E1916]"
                              >
                                <Plus className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => adjustQty(item, 1)}
                              className="rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1E1916] hover:border-[#B47B2B] hover:bg-[#B47B2B]/15"
                            >
                              Add
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Orders & 3-Way Checkout View */
              <div className="space-y-4">
                <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                  <h2 className="text-sm font-bold text-[#1E1916]">Placed Orders</h2>
                  {tableOrders.length === 0 ? (
                    <p className="mt-2 text-xs text-[#5C5046]">
                      No orders placed yet. Add items from the Menu tab.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {tableOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="rounded border border-[#EDE5D9] bg-[#FAF7F2] p-3"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="font-mono-tabular text-[#5C5046]">
                              {ord.id.slice(0, 10).toUpperCase()}
                            </span>
                            <span className="rounded bg-[#1E1916] px-2 py-0.5 text-[11px] uppercase text-[#FAF7F2]">
                              {ord.status}
                            </span>
                          </div>
                          <ul className="mt-2 space-y-1 text-sm">
                            {ord.items.map((it) => (
                              <li key={it.menuItemId} className="flex justify-between">
                                <span>
                                  {it.quantity}× {it.name}
                                </span>
                                <span className="font-mono-tabular">
                                  {formatMoney(
                                    it.unitPriceBdt * it.quantity,
                                    state.settings.currency
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      <div className="flex items-center justify-between border-t border-[#DED4C6] pt-3 font-bold">
                        <span>Total Bill</span>
                        <span className="font-mono-tabular text-lg">
                          {formatMoney(orderedTotalBdt, state.settings.currency)}
                        </span>
                      </div>
                    </div>
                  )}
                </section>

                {/* Step 6 & 7: Settlement Options */}
                {orderedTotalBdt > 0 && (
                  <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                    <h2 className="text-sm font-bold text-[#1E1916]">
                      Choose Payment Method
                    </h2>

                    {tablePayment ? (
                      <div className="mt-3 rounded-md border border-[#2D6A4F]/40 bg-[#E6F4EA] p-4 text-sm text-[#1E4620]">
                        <div className="flex items-center gap-2 font-bold">
                          <CheckCircle2 className="h-5 w-5" />
                          <span>
                            {tablePayment.status === "confirmed"
                              ? "Bill Confirmed & Paid"
                              : tablePayment.method === "cash"
                                ? "Cash + Receipt Requested"
                                : "POS Card Machine Requested"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs">
                          {tablePayment.status === "confirmed"
                            ? `Settled ${formatMoney(tablePayment.amountBdt, state.settings.currency)} via ${tablePayment.method.toUpperCase()}${tablePayment.reference ? ` (${tablePayment.reference})` : ""}. Staff has been notified.`
                            : tablePayment.method === "cash"
                              ? "Waiter has been notified to bring your printed receipt and collect cash."
                              : "Waiter has been notified to bring the wireless POS card machine to your table."}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPayMethod("cash")}
                            className={`flex flex-col items-center gap-1.5 rounded-md border p-3 text-xs font-semibold transition-colors ${
                              selectedPayMethod === "cash"
                                ? "border-[#1E1916] bg-[#1E1916] text-[#FAF7F2]"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#1E1916]"
                            }`}
                          >
                            <Banknote className="h-5 w-5" />
                            <span>Cash</span>
                            <span className="text-[10px] opacity-80">Send Receipt</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedPayMethod("pos")}
                            className={`flex flex-col items-center gap-1.5 rounded-md border p-3 text-xs font-semibold transition-colors ${
                              selectedPayMethod === "pos"
                                ? "border-[#1E1916] bg-[#1E1916] text-[#FAF7F2]"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#1E1916]"
                            }`}
                          >
                            <CreditCard className="h-5 w-5" />
                            <span>POS Machine</span>
                            <span className="text-[10px] opacity-80">Bring Terminal</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedPayMethod("digital")}
                            className={`flex flex-col items-center gap-1.5 rounded-md border p-3 text-xs font-semibold transition-colors ${
                              selectedPayMethod === "digital"
                                ? "border-[#B47B2B] bg-[#B47B2B] text-[#1E1916]"
                                : "border-[#DED4C6] bg-[#FAF7F2] text-[#1E1916]"
                            }`}
                          >
                            <Smartphone className="h-5 w-5" />
                            <span>Digital Pay</span>
                            <span className="text-[10px] opacity-80">Pay on Site</span>
                          </button>
                        </div>

                        {selectedPayMethod === "digital" && (
                          <div className="mt-3 rounded border border-[#DED4C6] bg-[#FAF7F2] p-3">
                            <div className="text-xs font-semibold text-[#5C5046]">
                              Simulated Digital Wallet / Card
                            </div>
                            <div className="mt-2 flex gap-2">
                              {(["bKash", "Nagad", "Card"] as const).map((ch) => (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => setDigitalChannel(ch)}
                                  className={`flex-1 rounded border py-1.5 text-xs font-semibold ${
                                    digitalChannel === ch
                                      ? "border-[#1E1916] bg-[#1E1916] text-white"
                                      : "border-[#DED4C6] bg-white text-[#1E1916]"
                                  }`}
                                >
                                  {ch}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={digitalProcessing}
                          onClick={handleSettleBill}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-[#2D6A4F] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#23533D] disabled:opacity-60"
                        >
                          <Receipt className="h-4 w-4" />
                          <span>
                            {digitalProcessing
                              ? "Authorizing Digital Payment..."
                              : selectedPayMethod === "cash"
                                ? `Request Cash Receipt (${formatMoney(orderedTotalBdt, state.settings.currency)})`
                                : selectedPayMethod === "pos"
                                  ? `Request POS Machine (${formatMoney(orderedTotalBdt, state.settings.currency)})`
                                  : `Pay ${formatMoney(orderedTotalBdt, state.settings.currency)} via ${digitalChannel}`}
                          </span>
                        </button>
                      </>
                    )}
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Thumb-reachable Bottom Action Bar when seated */}
      {isSeated && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#DED4C6] bg-white px-4 py-3">
          <div className="mx-auto flex max-w-xl items-center gap-2.5">
            <button
              type="button"
              onClick={() => setWaiterPanelOpen((o) => !o)}
              className="flex items-center justify-center gap-1.5 rounded-md border border-[#B91C1C] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              <BellRing className="h-4 w-4" />
              <span>Call Waiter</span>
            </button>

            {cartCount > 0 ? (
              <button
                type="button"
                onClick={handlePlaceOrder}
                className="flex flex-1 items-center justify-between rounded-md bg-[#B47B2B] px-4 py-2.5 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22] hover:text-white"
              >
                <span className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4" />
                  Place Order ({cartCount})
                </span>
                <span className="font-mono-tabular">
                  {formatMoney(cartTotalBdt, state.settings.currency)}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setView(view === "menu" ? "bill" : "menu")}
                className="flex flex-1 items-center justify-center gap-2 rounded-md bg-[#1E1916] px-4 py-2.5 text-sm font-semibold text-[#FAF7F2]"
              >
                <Receipt className="h-4 w-4 text-[#B47B2B]" />
                <span>
                  {view === "menu"
                    ? `View Orders & Bill (${formatMoney(orderedTotalBdt, state.settings.currency)})`
                    : "Back to Menu"}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
