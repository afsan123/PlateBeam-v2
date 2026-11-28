"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Minus, Plus, Send, Utensils, X } from "lucide-react";
import type { CurrencyCode, MenuItem, OrderItem } from "@/lib/types";
import { formatMoney } from "@/lib/seed-data";
import { useLocale } from "@/lib/i18n/locale-context";

interface StaffOrderModalProps {
  open: boolean;
  tableNumber: number | null;
  menuItems: MenuItem[];
  currency: CurrencyCode;
  onClose: () => void;
  onSubmitOrder: (
    tableNumber: number,
    items: Array<{
      menuItem: MenuItem;
      quantity: number;
      allergySeverity?: OrderItem["allergySeverity"];
      allergyNote?: string;
    }>,
    options?: { holdSecondaryCourses?: boolean }
  ) => { ok: boolean; error?: string };
}

export function StaffOrderModal({
  open,
  tableNumber,
  menuItems,
  currency,
  onClose,
  onSubmitOrder,
}: StaffOrderModalProps) {
  const { locale } = useLocale();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [category, setCategory] = useState<string>("All");
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [holdMains, setHoldMains] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && tableNumber !== null) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, tableNumber]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setQtyMap({});
      setNote("");
      setHoldMains(false);
      setErrorMsg(null);
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    // Light-dismiss fallback for browsers without closedby="any"
    let cleanupFallback: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) dialog.close();
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      cleanupFallback = () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupFallback?.();
    };
  }, [onClose]);

  const categories = useMemo(
    () => ["All", "Starters", "Mains", "Grills", "Beverages", "Desserts"],
    []
  );

  const visibleItems = useMemo(() => {
    return menuItems.filter((m) => category === "All" || m.category === category);
  }, [menuItems, category]);

  const selectedEntries = useMemo(() => {
    return Object.entries(qtyMap)
      .filter(([, q]) => q > 0)
      .map(([id, quantity]) => {
        const menuItem = menuItems.find((m) => m.id === id);
        return menuItem ? { menuItem, quantity } : null;
      })
      .filter((x): x is { menuItem: MenuItem; quantity: number } => x !== null);
  }, [qtyMap, menuItems]);

  const totalBdt = selectedEntries.reduce(
    (sum, e) => sum + e.menuItem.priceBdt * e.quantity,
    0
  );
  const totalCount = selectedEntries.reduce((sum, e) => sum + e.quantity, 0);

  const adjustQty = (id: string, delta: number) => {
    setQtyMap((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      return { ...prev, [id]: next };
    });
    setErrorMsg(null);
  };

  const handleSubmit = () => {
    if (tableNumber === null || selectedEntries.length === 0) return;
    const res = onSubmitOrder(
      tableNumber,
      selectedEntries.map((entry, idx) => ({
        menuItem: entry.menuItem,
        quantity: entry.quantity,
        ...(idx === 0 && note.trim()
          ? { allergySeverity: "preference" as const, allergyNote: note.trim() }
          : {}),
      })),
      { holdSecondaryCourses: holdMains }
    );
    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not send order.");
      return;
    }
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(94vw,680px)] max-h-[88dvh] rounded-2xl border border-[#DFD5C5] bg-[#FAF6F0] p-0 text-[#1E1916] shadow-2xl backdrop:bg-[#1E1916]/60"
    >
      <div className="flex max-h-[88dvh] flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EAE2D3] bg-white px-5 py-3.5">
          <div>
            <h1 id={titleId} className="flex items-center gap-2 text-lg font-bold text-[#1E1916]">
              <Utensils className="h-4 w-4 text-[#B47B2B]" />
              {locale === "bn"
                ? `টেবিল ${String(tableNumber ?? "").padStart(2, "0")} — অর্ডার নিন`
                : `Table ${String(tableNumber ?? "").padStart(2, "0")} — Take Order`}
            </h1>
            <p className="text-xs text-[#6B6158]">
              {locale === "bn"
                ? "আইটেম নির্বাচন করে সরাসরি কিচেনে পাঠান।"
                : "Tap items to add and send directly to the kitchen."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={locale === "bn" ? "বন্ধ করুন" : "Close"}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#DFD5C5] text-[#6B6158] hover:bg-[#FAF6F0] hover:text-[#1E1916]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-[#EAE2D3] bg-[#F5EFE6] px-5 py-2.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[36px] shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                category === cat
                  ? "bg-[#1E1916] text-[#FAF6F0]"
                  : "bg-white text-[#6B6158] hover:text-[#1E1916]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Menu List */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {errorMsg && (
            <div className="mb-3 rounded-lg border border-[#B91C1C]/40 bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {visibleItems.map((item) => {
              const qty = qtyMap[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                    !item.available
                      ? "border-[#EAE2D3] bg-[#F5EFE6]/60 opacity-60"
                      : qty > 0
                        ? "border-[#B47B2B] bg-white shadow-xs"
                        : "border-[#DFD5C5] bg-white"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-[#1E1916]">{item.name}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#6B6158]">
                      <span className="font-mono-tabular font-semibold text-[#1E1916]">
                        {formatMoney(item.priceBdt, currency)}
                      </span>
                      <span>·</span>
                      <span>{item.course}</span>
                      {!item.available && (
                        <span className="rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                          {locale === "bn" ? "স্টক শেষ" : "Sold Out"}
                        </span>
                      )}
                    </div>
                  </div>

                  {item.available && (
                    <div className="flex items-center gap-1.5">
                      {qty > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => adjustQty(item.id, -1)}
                            aria-label={`Remove ${item.name}`}
                            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#DFD5C5] bg-[#FAF6F0] text-[#1E1916] hover:bg-[#EAE2D3]"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-6 text-center font-mono-tabular text-sm font-bold">
                            {qty}
                          </span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => adjustQty(item.id, 1)}
                        aria-label={`Add ${item.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1E1916] text-[#FAF6F0] hover:bg-[#3A302A]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-[#EAE2D3] bg-white px-5 py-3.5">
          <div className="mb-2.5 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                locale === "bn"
                  ? "নোট / কম ঝাল / অ্যালার্জি লিখুন..."
                  : "Kitchen note (e.g., Less spicy, no onion, allergy)..."
              }
              className="min-h-[40px] flex-1 rounded-lg border border-[#DFD5C5] bg-[#FAF6F0] px-3 py-1.5 text-xs text-[#1E1916] placeholder:text-[#8E8174]"
            />
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1E1916]">
              <input
                type="checkbox"
                checked={holdMains}
                onChange={(e) => setHoldMains(e.target.checked)}
                className="h-4 w-4 accent-[#B47B2B]"
              />
              {locale === "bn" ? "মেইন ডিশ পরে রান্না (হোল্ড)" : "Hold mains for later"}
            </label>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="min-h-[46px] rounded-xl border border-[#DFD5C5] px-4 py-2 text-xs font-semibold text-[#6B6158] hover:text-[#1E1916]"
            >
              {locale === "bn" ? "বাতিল" : "Cancel"}
            </button>
            <button
              type="button"
              disabled={totalCount === 0}
              onClick={handleSubmit}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1E1916] px-5 py-2.5 text-sm font-bold text-[#FAF6F0] transition-colors hover:bg-[#3A302A] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              {locale === "bn"
                ? `কিচেনে পাঠান (${totalCount}টি · ${formatMoney(totalBdt, currency)})`
                : `Send to Kitchen (${totalCount} items · ${formatMoney(totalBdt, currency)})`}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
