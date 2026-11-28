"use client";

import { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { formatMoney } from "@/lib/seed-data";
import type {
  CurrencyCode,
  Order,
  PaymentRequest,
  RestaurantSettings,
} from "@/lib/types";

interface ThermalReceiptDialogProps {
  open: boolean;
  onClose: () => void;
  mode?: "receipt" | "kot";
  tableLabel: string;
  settings: RestaurantSettings;
  orders: Order[];
  payments?: PaymentRequest[];
  kotOrder?: Order | null;
  subtotalBdt?: number;
  vatBdt?: number;
  serviceChargeBdt?: number;
  tipBdt?: number;
  totalBdt?: number;
}

export function ThermalReceiptDialog({
  open,
  onClose,
  mode = "receipt",
  tableLabel,
  settings,
  orders,
  payments = [],
  kotOrder = null,
  subtotalBdt = 0,
  vatBdt = 0,
  serviceChargeBdt = 0,
  tipBdt = 0,
  totalBdt = 0,
}: ThermalReceiptDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const handleClick = (e: MouseEvent) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside =
        r.top <= e.clientY &&
        e.clientY <= r.top + r.height &&
        r.left <= e.clientX &&
        e.clientX <= r.left + r.width;
      if (!inside) dialog.close();
    };
    dialog.addEventListener("click", handleClick);
    return () => dialog.removeEventListener("click", handleClick);
  }, []);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = "";
    onClose();
  };

  if (!open) {
    return <dialog ref={dialogRef} className="hidden" />;
  }

  const currency: CurrencyCode = settings.currency;
  const activeItems = orders.flatMap((o) =>
    o.items.filter((i) => i.itemStatus !== "cancelled" && i.itemStatus !== "voided")
  );
  const confirmedPayments = payments.filter((p) => p.status === "confirmed");

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={handleClose}
      aria-labelledby="receipt-dialog-title"
      className="m-auto w-[min(94vw,380px)] rounded-xl border border-[#DED4C6] bg-[#FAF7F2] p-0 text-[#1E1916] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#DED4C6] bg-[#1E1916] px-4 py-3 text-[#FAF7F2]">
        <h2 id="receipt-dialog-title" className="text-sm font-bold">
          {mode === "kot" ? "80mm Kitchen Order Ticket (KOT)" : "Mushak 6.3 / Tax Invoice"}
        </h2>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close print preview"
          className="rounded border border-[#3E342D] bg-[#2C2520] p-1 text-[#E5D7C4] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="max-h-[75vh] overflow-y-auto p-4">
        {mode === "kot" && kotOrder ? (
          <div
            id="pb-thermal-receipt-sheet"
            className="mx-auto rounded border border-[#DED4C6] bg-white p-4 font-mono-tabular text-xs text-[#1E1916]"
          >
            <div className="border-b border-dashed border-[#DED4C6] pb-3 text-center">
              <div className="font-sans text-sm font-bold uppercase tracking-wide">
                KITCHEN ORDER TICKET
              </div>
              <div className="mt-1 text-base font-bold">
                {tableLabel} · Course {kotOrder.courseNumber}
              </div>
              <div className="mt-0.5 text-xs text-[#5C5046]">
                Ticket #{kotOrder.id.slice(-4)} · {new Date(kotOrder.firedAt || kotOrder.createdAt).toLocaleTimeString()}
              </div>
            </div>

            <div className="space-y-2.5 border-b border-dashed border-[#DED4C6] py-3">
              {kotOrder.items
                .filter((i) => i.itemStatus !== "cancelled" && i.itemStatus !== "voided")
                .map((it) => (
                  <div key={it.id} className="space-y-0.5">
                    <div className="flex items-start justify-between gap-2 text-sm font-bold">
                      <span>
                        {it.quantity}x {it.name}
                      </span>
                      <span className="text-xs uppercase text-[#5C5046]">
                        {it.station}
                      </span>
                    </div>
                    <div className="text-xs text-[#5C5046]">
                      Seat {it.seatNumber}
                      {it.guestName ? ` (${it.guestName})` : ""}
                      {it.modifiers.length > 0
                        ? ` · ${it.modifiers.map((m) => m.optionLabel).join(", ")}`
                        : ""}
                    </div>
                    {it.allergySeverity === "severe_allergy" && (
                      <div className="mt-1 rounded bg-[#FEE2E2] px-2 py-1 text-xs font-bold text-[#991B1B]">
                        SEVERE ALLERGY: {it.allergenTags.join(", ") || "CHECK"}
                        {it.allergyNote ? ` — ${it.allergyNote}` : ""}
                      </div>
                    )}
                  </div>
                ))}
            </div>

            <div className="pt-3 text-center text-xs text-[#5C5046]">
              {settings.name} · ESC/POS KOT
            </div>
          </div>
        ) : (
          <div
            id="pb-thermal-receipt-sheet"
            className="mx-auto rounded border border-[#DED4C6] bg-white p-4 font-mono-tabular text-xs text-[#1E1916]"
          >
            <div className="border-b border-dashed border-[#DED4C6] pb-3 text-center">
              <div className="font-sans text-sm font-bold uppercase tracking-wide">
                {settings.name}
              </div>
              <div className="mt-0.5 text-xs text-[#5C5046]">
                Mushak 6.3 · Tax Invoice
              </div>
              {settings.supplierBin && (
                <div className="mt-0.5 text-xs text-[#5C5046]">
                  BIN: {settings.supplierBin}
                </div>
              )}
              <div className="mt-1 text-xs text-[#5C5046]">
                {tableLabel} · {new Date().toLocaleString()}
              </div>
            </div>

            <div className="space-y-1.5 border-b border-dashed border-[#DED4C6] py-3">
              {activeItems.map((it) => {
                const lineTotal = (it.unitPriceBdt + it.modifierUpchargeBdt) * it.quantity;
                return (
                  <div key={it.id} className="flex items-start justify-between gap-2">
                    <span className="min-w-0 flex-1">
                      {it.quantity}x {it.name}
                    </span>
                    <span className="shrink-0 font-semibold">
                      {formatMoney(lineTotal, currency)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1 border-b border-dashed border-[#DED4C6] py-3">
              <div className="flex justify-between text-[#5C5046]">
                <span>Subtotal</span>
                <span>{formatMoney(subtotalBdt, currency)}</span>
              </div>
              <div className="flex justify-between text-[#5C5046]">
                <span>VAT ({settings.vatPct}%)</span>
                <span>{formatMoney(vatBdt, currency)}</span>
              </div>
              <div className="flex justify-between text-[#5C5046]">
                <span>Service Charge ({settings.serviceChargePct}%)</span>
                <span>{formatMoney(serviceChargeBdt, currency)}</span>
              </div>
              {tipBdt > 0 && (
                <div className="flex justify-between text-[#5C5046]">
                  <span>Waiter Tip</span>
                  <span>{formatMoney(tipBdt, currency)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-sm font-bold text-[#1E1916]">
                <span>TOTAL</span>
                <span>{formatMoney(totalBdt, currency)}</span>
              </div>
            </div>

            {confirmedPayments.length > 0 && (
              <div className="space-y-1 border-b border-dashed border-[#DED4C6] py-2.5 text-xs text-[#5C5046]">
                {confirmedPayments.map((p) => (
                  <div key={p.id} className="flex justify-between gap-2">
                    <span>
                      {p.method.toUpperCase()}
                      {p.mfsTrxId ? ` (${p.mfsTrxId})` : p.reference ? ` (${p.reference})` : ""}
                    </span>
                    <span>{formatMoney(p.amountBdt, currency)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 text-center text-xs text-[#5C5046]">
              Thank you for dining with us.
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-[#DED4C6] bg-white px-4 py-3">
        <button
          type="button"
          onClick={handleClose}
          className="rounded-md border border-[#DED4C6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E1916] hover:bg-[#F1EAE0]"
        >
          Close
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#B47B2B] px-4 py-2 text-xs font-bold text-[#1E1916] hover:bg-[#9E6A22]"
        >
          <Printer className="h-3.5 w-3.5" />
          Print / Save PDF
        </button>
      </div>
    </dialog>
  );
}
