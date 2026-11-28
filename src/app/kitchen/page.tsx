"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TopRail } from "@/components/TopRail";
import { ThermalReceiptDialog } from "@/components/ThermalReceiptDialog";
import { playChime } from "@/lib/audio/chimes";
import { useLocale } from "@/lib/i18n/locale-context";
import { usePlateBeamStore } from "@/lib/store";
import { KitchenStation, Order } from "@/lib/types";
import {
  AlertTriangle,
  Ban,
  Check,
  ChefHat,
  Clock,
  Flame,
  History,
  Printer,
  RotateCcw,
  Utensils,
  X,
} from "lucide-react";

const STATIONS: Array<{ id: "all" | KitchenStation; label: string }> = [
  { id: "all", label: "All Stations (Expo)" },
  { id: "grill", label: "Grill" },
  { id: "fry", label: "Fry" },
  { id: "mains", label: "Mains / Tandoor" },
  { id: "bar_well", label: "Bar Well" },
  { id: "dessert", label: "Dessert" },
];

export default function KitchenKdsPage() {
  const {
    state,
    hydrated,
    isSupabaseConfigured,
    syncStatus,
    pendingSyncCount,
    retrySnfSync,
    setCurrency,
    bumpStationItem,
    undoBumpItem,
    advanceOrderStatus,
    fireCourse,
    recallOrder,
    triggerRefire,
    toggleItem86,
    toggleIngredient86,
  } = usePlateBeamStore();
  const { t, locale } = useLocale();
  const stationsList: Array<{ id: "all" | KitchenStation; label: string }> = [
    { id: "all", label: t.kitchen.stationAll },
    { id: "grill", label: t.kitchen.stationGrill },
    { id: "fry", label: t.kitchen.stationFry },
    { id: "mains", label: "Mains / Tandoor" },
    { id: "bar_well", label: t.kitchen.stationBar },
    { id: "dessert", label: "Dessert" },
  ];

  const [stationFilter, setStationFilter] = useState<"all" | KitchenStation>("all");
  const [show86Panel, setShow86Panel] = useState(false);
  const [kotOrder, setKotOrder] = useState<Order | null>(null);
  const recallDialogRef = useRef<HTMLDialogElement>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [undoToast, setUndoToast] = useState<{
    orderId: string;
    itemId: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!undoToast) return;
    const t = setTimeout(() => setUndoToast(null), 10000);
    return () => clearTimeout(t);
  }, [undoToast]);

  const heldOrders = useMemo(
    () =>
      state.orders.filter(
        (o) => o.courseStatus === "held" && o.status !== "served"
      ),
    [state.orders]
  );

  const activeOrders = useMemo(
    () =>
      state.orders.filter(
        (o) =>
          o.status !== "ready" &&
          o.status !== "served" &&
          o.courseStatus !== "held" &&
          o.items.some(
            (i) =>
              i.itemStatus === "active" &&
              (stationFilter === "all" || i.station === stationFilter)
          )
      ),
    [state.orders, stationFilter]
  );

  const prevOrderCountRef = useRef<number | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    if (prevOrderCountRef.current !== null && activeOrders.length > prevOrderCountRef.current) {
      playChime("order");
    }
    prevOrderCountRef.current = activeOrders.length;
  }, [hydrated, activeOrders.length]);

  const readyOrders = useMemo(
    () => state.orders.filter((o) => o.status === "ready"),
    [state.orders]
  );

  const bumpedHistoryOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === "served" || o.courseStatus === "bumped")
        .slice(0, 20),
    [state.orders]
  );

  // All-Day Batch Production Counts (excludes held/voided/cancelled, separates severe allergies)
  const allDayCounts = useMemo(() => {
    const map = new Map<string, { name: string; count: number; hasAllergy: boolean }>();
    for (const o of activeOrders) {
      for (const it of o.items) {
        if (it.itemStatus !== "active") continue;
        if (stationFilter !== "all" && it.station !== stationFilter) continue;
        const modKey = it.modifiers.map((m) => m.optionLabel).join(", ");
        const isAllergy = it.allergySeverity === "severe_allergy";
        const key = `${it.name}|${modKey}|${isAllergy ? "ALLERGY" : "STD"}`;
        const prev = map.get(key);
        const label = modKey ? `${it.name} (${modKey})` : it.name;
        map.set(key, {
          name: label,
          count: (prev?.count ?? 0) + it.quantity,
          hasAllergy: isAllergy,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [activeOrders, stationFilter]);

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const handleBump = (orderId: string, itemId: string, name: string) => {
    bumpStationItem(orderId, itemId);
    setUndoToast({ orderId, itemId, label: name });
  };

  return (
    <div className="kds-dark-surface min-h-screen pb-16">
      <TopRail
        restaurantName={state.settings.name}
        currency={state.settings.currency}
        onCurrencyChange={setCurrency}
        unreadCount={unreadCount}
        kitchenQueueCount={activeOrders.length}
        isSupabaseConfigured={isSupabaseConfigured}
        syncStatus={syncStatus}
        pendingSyncCount={pendingSyncCount}
        onRetrySync={retrySnfSync}
      />

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {/* KDS Control Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2C2520] pb-4">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight">
              <ChefHat className="h-6 w-6 text-[#B47B2B]" />
              {t.kitchen.title}
            </h1>
            <p className="mt-0.5 text-sm text-[#C9BFB5]">
              {t.kitchen.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => recallDialogRef.current?.showModal()}
              className="inline-flex items-center gap-2 rounded-md border border-[#3E342D] bg-[#2C2520] px-3.5 py-2 text-xs font-bold text-[#FAF7F2] transition-colors hover:border-[#B47B2B]"
            >
              <History className="h-4 w-4 text-[#B47B2B]" />
              {t.kitchen.recallBtn} ({bumpedHistoryOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setShow86Panel((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-bold transition-colors ${
                show86Panel
                  ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                  : "border-[#3E342D] bg-[#2C2520] text-[#FAF7F2] hover:border-[#B47B2B]"
              }`}
            >
              <Ban className="h-4 w-4" />
              {t.kitchen.mark86} ({state.menuItems.filter((m) => !m.available).length})
            </button>
          </div>
        </div>

        {/* Held Courses Strip */}
        {heldOrders.length > 0 && (
          <section className="mt-4 rounded-lg border border-[#B47B2B]/50 bg-[#1E1916] p-3">
            <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#B47B2B]">
              <span>{t.kitchen.heldCoursesTitle}</span>
              <span>{heldOrders.length}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {heldOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="flex items-center gap-3 rounded border border-[#3E342D] bg-[#2C2520] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono-tabular font-bold text-[#FAF7F2]">
                      Table {String(ord.tableNumber).padStart(2, "0")} · Course {ord.courseNumber}
                    </span>
                    <div className="text-[11px] text-[#C9BFB5]">
                      {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fireCourse(ord.id, "Pass")}
                    className="min-h-[40px] rounded bg-[#B47B2B] px-3 py-1.5 text-xs font-bold text-[#1E1916] hover:bg-[#9E6A22]"
                  >
                    {t.kitchen.fireCourseBtn}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Undo Ready Accessible Region */}
        {undoToast && (
          <div
            role="region"
            aria-label="KDS Undo Ready Notification"
            className="mt-4 flex items-center justify-between rounded-md border border-[#B47B2B] bg-[#2C2520] px-4 py-3 text-sm"
          >
            <span>
              {locale === "bn" ? "সম্পন্ন হয়েছে:" : "Marked Ready:"}{" "}
              <strong>{undoToast.label}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                undoBumpItem(undoToast.orderId, undoToast.itemId);
                setUndoToast(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded bg-[#B47B2B] px-3.5 py-1.5 text-xs font-bold text-[#1E1916]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t.kitchen.undoBump}
            </button>
          </div>
        )}

        {/* Out of Stock Panel */}
        {show86Panel && (
          <section className="mt-4 rounded-lg border border-[#3E342D] bg-[#1E1916] p-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#B47B2B]">
                  {locale === "bn"
                    ? "মেনু আইটেম (স্টক শেষ হলে বন্ধ করুন)"
                    : "Menu Items (1-Tap Out of Stock Sync)"}
                </h2>
                <div className="grid gap-2 sm:grid-cols-2">
                  {state.menuItems.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleItem86(m.id, "Kitchen")}
                      className={`flex min-h-[44px] items-center justify-between rounded border px-3 py-2 text-left text-xs font-semibold ${
                        m.available
                          ? "border-[#3E342D] bg-[#2C2520] text-[#FAF7F2]"
                          : "border-[#B91C1C] bg-[#7F1D1D]/40 text-[#FCA5A5]"
                      }`}
                    >
                      <span className="truncate">{m.name}</span>
                      <span className="ml-2 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase">
                        {m.available
                          ? locale === "bn"
                            ? "আছে"
                            : "IN STOCK"
                          : locale === "bn"
                            ? "স্টক শেষ"
                            : "SOLD OUT"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#B47B2B]">
                  {locale === "bn"
                    ? "মূল উপকরণ (স্বয়ংক্রিয় স্টক বন্ধ)"
                    : "Base Ingredients (Auto Out-of-Stock)"}
                </h2>
                <div className="space-y-2">
                  {state.ingredients.map((ing) => (
                    <button
                      key={ing.id}
                      type="button"
                      onClick={() => toggleIngredient86(ing.id, "Kitchen")}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded border px-3 py-2 text-xs font-semibold ${
                        !ing.is86d
                          ? "border-[#3E342D] bg-[#2C2520] text-[#FAF7F2]"
                          : "border-[#B91C1C] bg-[#7F1D1D]/40 text-[#FCA5A5]"
                      }`}
                    >
                      <span>
                        {ing.name} ({ing.stockQty} {ing.unit})
                      </span>
                      <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase">
                        {ing.is86d
                          ? locale === "bn"
                            ? "শেষ"
                            : "OUT"
                          : locale === "bn"
                            ? "ঠিক আছে"
                            : "OK"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Station Filter Bar */}
        <div className="mt-4 flex flex-wrap gap-2">
          {stationsList.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStationFilter(st.id)}
              className={`min-h-[42px] rounded-md border px-4 py-1.5 text-xs font-bold transition-colors ${
                stationFilter === st.id
                  ? "border-[#B47B2B] bg-[#B47B2B] text-[#1E1916]"
                  : "border-[#3E342D] bg-[#1E1916] text-[#E5D7C4] hover:border-[#B47B2B]"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {/* Total to Cook Now (Batch Summary Strip) */}
        {allDayCounts.length > 0 && (
          <section className="mt-4 rounded-lg border border-[#3E342D] bg-[#1E1916] p-3.5">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#B47B2B]">
              {t.kitchen.allDayBatchTitle}
            </div>
            <div className="flex flex-wrap gap-2">
              {allDayCounts.map((entry, idx) => (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold ${
                    entry.hasAllergy
                      ? "border-[#B91C1C] bg-[#7F1D1D]/40 text-[#FECACA]"
                      : "border-[#3E342D] bg-[#2C2520] text-[#FAF7F2]"
                  }`}
                >
                  <span className="font-mono-tabular font-bold text-[#FBBF24]">
                    {entry.count}×
                  </span>
                  <span>{entry.name}</span>
                  {entry.hasAllergy && <AlertTriangle className="h-3.5 w-3.5 text-[#F87171]" />}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Active Station Tickets Grid */}
        <section className="mt-5">
          {!hydrated ? (
            <div className="rounded-lg border border-[#3E342D] bg-[#1E1916] p-8 text-center text-sm text-[#C9BFB5]">
              Syncing live kitchen queue...
            </div>
          ) : activeOrders.length === 0 ? (
            <div className="rounded-lg border border-[#3E342D] bg-[#1E1916] p-10 text-center">
              <Utensils className="mx-auto h-8 w-8 text-[#B47B2B]" />
              <p className="mt-2 text-base font-semibold">All tickets clear for this station</p>
              <p className="mt-1 text-xs text-[#C9BFB5]">
                New customer QR orders will appear here in real time.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {activeOrders.map((order) => {
                const elapsedSec = Math.max(
                  0,
                  Math.floor((nowMs - new Date(order.firedAt || order.createdAt).getTime()) / 1000)
                );
                const mins = Math.floor(elapsedSec / 60);
                const secs = elapsedSec % 60;
                const slaColor =
                  mins >= 15
                    ? "border-[#B91C1C] bg-[#7F1D1D]/30 text-[#FECACA]"
                    : mins >= 8
                    ? "border-[#D97706] bg-[#78350F]/30 text-[#FDE68A]"
                    : "border-[#2D6A4F] bg-[#14532D]/30 text-[#BBF7D0]";

                const stationItems = order.items.filter(
                  (it) =>
                    it.itemStatus === "active" &&
                    (stationFilter === "all" || it.station === stationFilter)
                );

                return (
                  <article
                    key={order.id}
                    className="flex flex-col justify-between rounded-lg border border-[#3E342D] bg-[#1E1916] p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 border-b border-[#2C2520] pb-3">
                        <div>
                          <span className="font-mono-tabular text-2xl font-bold text-[#FAF7F2]">
                            {locale === "bn"
                              ? `টেবিল ${String(order.tableNumber).padStart(2, "0")}`
                              : `Table ${String(order.tableNumber).padStart(2, "0")}`}
                          </span>
                          <span className="ml-2 font-mono-tabular text-xs text-[#C9BFB5]">
                            #{order.id.slice(-4)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setKotOrder(order)}
                            title="Print 80mm KOT"
                            aria-label="Print 80mm KOT"
                            className="rounded border border-[#3E342D] bg-[#2C2520] p-1 text-[#E5D7C4] hover:border-[#B47B2B] hover:text-white"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tabular text-xs font-bold ${slaColor}`}
                          >
                            <Clock className="h-3 w-3" />
                            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                          </span>
                        </div>
                      </div>

                      <ul className="mt-3 space-y-2.5">
                        {stationItems.map((it) => (
                          <li
                            key={it.id}
                            className={`rounded border p-2.5 ${
                              it.allergySeverity === "severe_allergy"
                                ? "border-[#EF4444] bg-[#7F1D1D]/30"
                                : "border-[#3E342D] bg-[#2C2520]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono-tabular text-lg font-bold text-[#FBBF24]">
                                    {it.quantity}×
                                  </span>
                                  <span className="text-lg font-bold leading-[1.45]">{it.name}</span>
                                  {it.ticketType === "refire" && (
                                    <span className="rounded bg-[#DC2626] px-2 py-0.5 text-[11px] font-bold uppercase text-white">
                                      {t.kitchen.refire}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#C9BFB5]">
                                  Seat {it.seatNumber}
                                  {it.guestName ? ` (${it.guestName})` : ""} · Station:{" "}
                                  {it.station.toUpperCase()}
                                </div>
                                {it.modifiers.length > 0 && (
                                  <div className="mt-1 text-xs font-medium text-[#FDE68A]">
                                    {it.modifiers.map((m) => m.optionLabel).join(" · ")}
                                  </div>
                                )}
                                {it.allergySeverity !== "none" && (
                                  <div className="mt-1.5 flex items-center gap-1 rounded bg-[#991B1B] px-2 py-1 text-xs font-bold text-white">
                                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                    <span>
                                      ALLERGY:{" "}
                                      {it.allergenTags.length > 0
                                        ? it.allergenTags.join(", ")
                                        : "Check Note"}
                                      {it.allergyNote ? ` — ${it.allergyNote}` : ""}
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-col gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleBump(order.id, it.id, it.name)}
                                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#2D6A4F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#24553F]"
                                >
                                  <Check className="h-4 w-4" />
                                  {t.kitchen.bumpItem}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    triggerRefire(order.id, it.id, "KITCHEN_REMAKE", "Pass")
                                  }
                                  className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded border border-[#3E342D] bg-[#1E1916] px-2.5 py-1 text-[11px] font-semibold text-[#C9BFB5] hover:text-white"
                                >
                                  <Flame className="h-3 w-3" />
                                  {t.kitchen.refire}
                                </button>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 border-t border-[#2C2520] pt-3">
                      <button
                        type="button"
                        onClick={() => advanceOrderStatus(order.id, "ready")}
                        className="min-h-[54px] w-full rounded-xl bg-[#B47B2B] px-4 py-3 text-sm font-bold text-[#1E1916] hover:bg-[#9E6A22]"
                      >
                        {locale === "bn"
                          ? "সব খাবার রেডি — পাসে পাঠান"
                          : "Done / Ready — Send to Pass"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Ready at Pass (Expo) */}
        {readyOrders.length > 0 && (
          <section className="mt-6 rounded-lg border border-[#2D6A4F] bg-[#1E1916] p-4">
            <h2 className="text-sm font-bold text-[#86EFAC]">
              Ready at Pass ({readyOrders.length} Tickets waiting for Runner / Waiter)
            </h2>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {readyOrders.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center gap-3 rounded border border-[#3E342D] bg-[#2C2520] px-3 py-2 text-xs"
                >
                  <span className="font-mono-tabular font-bold">
                    Table {String(o.tableNumber).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    onClick={() => advanceOrderStatus(o.id, "served")}
                    className="rounded bg-[#2D6A4F] px-2.5 py-1 font-bold text-white"
                  >
                    Mark Served
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* KDS Recall History Drawer (Native <dialog>) */}
      <dialog
        ref={recallDialogRef}
        closedby="any"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          ) {
            recallDialogRef.current?.close();
          }
        }}
        className="m-auto w-full max-w-lg rounded-xl border border-[#3E342D] bg-[#1E1916] p-5 text-[#FAF7F2] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#2C2520] pb-3">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <History className="h-4 w-4 text-[#B47B2B]" />
            {t.kitchen.recallDialogTitle}
          </h2>
          <button
            type="button"
            onClick={() => recallDialogRef.current?.close()}
            aria-label="Close recall drawer"
            className="rounded p-1 text-[#C9BFB5] hover:bg-[#2C2520] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
          {bumpedHistoryOrders.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#C9BFB5]">
              No bumped or served tickets yet this shift.
            </p>
          ) : (
            bumpedHistoryOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex items-center justify-between gap-3 rounded border border-[#3E342D] bg-[#2C2520] p-3 text-xs"
              >
                <div>
                  <div className="font-mono-tabular font-bold">
                    Table {String(ord.tableNumber).padStart(2, "0")} · #{ord.id.slice(-4)}
                  </div>
                  <div className="mt-0.5 text-[#C9BFB5]">
                    {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    recallOrder(ord.id, "Pass");
                    recallDialogRef.current?.close();
                  }}
                  className="shrink-0 rounded bg-[#B47B2B] px-3 py-1.5 font-bold text-[#1E1916] hover:bg-[#9E6A22]"
                >
                  {t.kitchen.recallOrderBtn}
                </button>
              </div>
            ))
          )}
        </div>
      </dialog>

      <ThermalReceiptDialog
        open={Boolean(kotOrder)}
        onClose={() => setKotOrder(null)}
        mode="kot"
        kotOrder={kotOrder}
        tableLabel={
          kotOrder
            ? `Table ${String(kotOrder.tableNumber).padStart(2, "0")}`
            : "Table"
        }
        settings={state.settings}
        orders={kotOrder ? [kotOrder] : []}
      />
    </div>
  );
}
