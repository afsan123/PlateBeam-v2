"use client";

import { useEffect, useState } from "react";
import { CreditCard, CheckCircle2, Clock } from "lucide-react";
import type { PosTerminal } from "@/lib/types";
import { useLocale } from "@/lib/i18n/locale-context";

interface PosTerminalBarProps {
  terminals: PosTerminal[];
  waiters: string[];
  activeTables: number[];
  canManage: boolean;
  onCheckout: (terminalId: string, waiterName: string, tableNumber: number | null) => void;
  onReturn: (terminalId: string) => void;
}

export function PosTerminalBar({
  terminals,
  waiters,
  activeTables,
  canManage,
  onCheckout,
  onReturn,
}: PosTerminalBarProps) {
  const { t, locale } = useLocale();
  const [selectedWaiter, setSelectedWaiter] = useState<Record<string, string>>({});
  const [selectedTable, setSelectedTable] = useState<Record<string, string>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  if (!terminals || terminals.length === 0) return null;

  return (
    <section className="mt-5 rounded-xl border border-[#DFD5C5] bg-[#FAF6F0] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E1916]">
          <CreditCard className="h-4 w-4 text-[#B47B2B]" />
          {t.staff.posPoolTitle}
        </h2>
        <span className="text-xs text-[#6B6158]">
          {locale === "bn"
            ? `${terminals.filter((x) => x.status === "at_desk").length}/${terminals.length} ডেস্কে প্রস্তুত`
            : `${terminals.filter((x) => x.status === "at_desk").length}/${terminals.length} at desk`}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {terminals.map((term) => {
          const minsOut =
            term.status === "with_waiter" && term.checkedOutAt
              ? Math.max(0, Math.floor((nowMs - new Date(term.checkedOutAt).getTime()) / 60000))
              : 0;
          const isOverdue = term.status === "with_waiter" && minsOut >= 5;
          const waiterVal = selectedWaiter[term.id] || waiters[0] || "Karim";
          const tableVal = selectedTable[term.id] || (activeTables[0] ? String(activeTables[0]) : "");

          return (
            <div
              key={term.id}
              className={`rounded-lg border p-3 transition-colors ${
                term.status === "at_desk"
                  ? "border-[#1B7F4E]/30 bg-white"
                  : isOverdue
                    ? "border-[#B91C1C]/50 bg-[#FEF2F2]"
                    : "border-[#B47B2B]/40 bg-[#FFFDF8]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-sm font-bold text-[#1E1916]">
                      {term.label}
                    </span>
                    <span className="text-xs text-[#6B6158]">{term.provider}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs">
                    {term.status === "at_desk" ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1B7F4E]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t.staff.posAtDesk}
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isOverdue ? "text-[#B91C1C]" : "text-[#B47B2B]"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        {t.staff.posWithWaiter} {term.assignedWaiter}
                        {term.tableNumber ? ` · T${String(term.tableNumber).padStart(2, "0")}` : ""}
                        {` · ${minsOut}m`}
                      </span>
                    )}
                  </div>
                </div>

                {canManage && term.status === "with_waiter" && (
                  <button
                    type="button"
                    onClick={() => onReturn(term.id)}
                    className="min-h-[38px] rounded-md bg-[#1B7F4E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#16653E]"
                  >
                    {t.staff.returnPos}
                  </button>
                )}
              </div>

              {canManage && term.status === "at_desk" && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[#EAE2D3] pt-2.5">
                  <select
                    aria-label="Waiter"
                    value={waiterVal}
                    onChange={(e) =>
                      setSelectedWaiter((p) => ({ ...p, [term.id]: e.target.value }))
                    }
                    className="min-h-[36px] flex-1 rounded border border-[#DFD5C5] bg-white px-2 py-1 text-xs font-medium text-[#1E1916]"
                  >
                    {waiters.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Table"
                    value={tableVal}
                    onChange={(e) =>
                      setSelectedTable((p) => ({ ...p, [term.id]: e.target.value }))
                    }
                    className="min-h-[36px] rounded border border-[#DFD5C5] bg-white px-2 py-1 text-xs font-medium text-[#1E1916]"
                  >
                    <option value="">
                      {locale === "bn" ? "যেকোনো টেবিল" : "Any Table"}
                    </option>
                    {activeTables.map((n) => (
                      <option key={n} value={String(n)}>
                        T{String(n).padStart(2, "0")}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onCheckout(term.id, waiterVal, tableVal ? Number(tableVal) : null)
                    }
                    className="min-h-[36px] rounded-md bg-[#1E1916] px-3 py-1.5 text-xs font-bold text-[#FAF6F0] hover:bg-[#3A302A]"
                  >
                    {t.staff.assignPos}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
