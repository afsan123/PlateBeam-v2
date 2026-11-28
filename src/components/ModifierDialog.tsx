"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/seed-data";
import {
  AllergySeverity,
  CurrencyCode,
  MenuItem,
  SelectedModifier,
} from "@/lib/types";
import { AlertTriangle, Check, X } from "lucide-react";

interface ModifierDialogProps {
  item: MenuItem | null;
  currency: CurrencyCode;
  guestCount: number;
  onClose: () => void;
  onConfirm: (payload: {
    item: MenuItem;
    quantity: number;
    seatNumber: number;
    guestName: string;
    modifiers: SelectedModifier[];
    modifierUpchargeBdt: number;
    allergySeverity: AllergySeverity;
    allergenTags: string[];
    allergyNote: string;
  }) => void;
}

const ALLERGY_CHIPS = ["Nuts", "Dairy", "Gluten", "Shellfish", "Eggs", "Fish"];

export function ModifierDialog({
  item,
  currency,
  guestCount,
  onClose,
  onConfirm,
}: ModifierDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [quantity, setQuantity] = useState(1);
  const [seatNumber, setSeatNumber] = useState(1);
  const [guestName, setGuestName] = useState("");
  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, string[]>>({});
  const [allergySeverity, setAllergySeverity] = useState<AllergySeverity>("none");
  const [allergenTags, setAllergenTags] = useState<string[]>([]);
  const [allergyNote, setAllergyNote] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (item) {
      setQuantity(1);
      setSeatNumber(1);
      setGuestName("");
      const defaults: Record<string, string[]> = {};
      for (const grp of item.modifierGroups) {
        if (grp.required && grp.options.length > 0) {
          defaults[grp.id] = [grp.options[0].id];
        }
      }
      setSelectedByGroup(defaults);
      setAllergySeverity("none");
      setAllergenTags([]);
      setAllergyNote("");
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [item]);

  // Safari fallback for closedby="any" (modern-web-guidance)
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

  const handleCancelOrClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = "";
    onClose();
  };

  if (!item) {
    return <dialog ref={dialogRef} className="hidden" />;
  }

  const toggleOption = (groupId: string, optionId: string, multiSelect?: boolean) => {
    setSelectedByGroup((prev) => {
      const current = prev[groupId] ?? [];
      if (multiSelect) {
        return {
          ...prev,
          [groupId]: current.includes(optionId)
            ? current.filter((x) => x !== optionId)
            : [...current, optionId],
        };
      }
      return {
        ...prev,
        [groupId]: current.includes(optionId) ? [] : [optionId],
      };
    });
  };

  const selectedModifiers: SelectedModifier[] = [];
  let upcharge = 0;
  for (const grp of item.modifierGroups) {
    const chosenIds = selectedByGroup[grp.id] ?? [];
    for (const opt of grp.options) {
      if (chosenIds.includes(opt.id)) {
        selectedModifiers.push({
          groupName: grp.name,
          optionLabel: opt.label,
          upchargeBdt: opt.upchargeBdt,
        });
        upcharge += opt.upchargeBdt;
      }
    }
  }

  const missingRequired = item.modifierGroups.some(
    (g) => g.required && (selectedByGroup[g.id]?.length ?? 0) === 0
  );

  const unitTotal = item.priceBdt + upcharge;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (missingRequired) return;
    onConfirm({
      item,
      quantity,
      seatNumber,
      guestName: guestName.trim(),
      modifiers: selectedModifiers,
      modifierUpchargeBdt: upcharge,
      allergySeverity,
      allergenTags,
      allergyNote: allergyNote.trim(),
    });
    handleCancelOrClose();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={handleCancelOrClose}
      aria-labelledby="modifier-dialog-title"
      className="m-auto w-[min(94vw,520px)] rounded-xl border border-[#DED4C6] bg-[#FAF7F2] p-0 text-[#1E1916] shadow-2xl"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[88vh] flex-col">
        <div className="flex items-start justify-between border-b border-[#DED4C6] bg-[#1E1916] px-5 py-4 text-[#FAF7F2]">
          <div>
            <h1 id="modifier-dialog-title" className="text-lg font-bold">
              {item.name}
            </h1>
            <p className="mt-0.5 text-xs text-[#C9BFB5]">{item.description}</p>
          </div>
          <button
            type="button"
            onClick={handleCancelOrClose}
            aria-label="Close customization"
            className="rounded border border-[#3E342D] bg-[#2C2520] p-1.5 text-[#E5D7C4] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5">
          {/* Seat & Guest Tag for Group Cart */}
          <div className="rounded-lg border border-[#DED4C6] bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#5C5046]">
                Seat / Guest Tag (Group Tab)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: Math.max(2, guestCount) }, (_, idx) => idx + 1).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSeatNumber(s)}
                    className={`rounded border px-2.5 py-1 font-mono-tabular text-xs font-semibold ${
                      seatNumber === s
                        ? "border-[#1E1916] bg-[#1E1916] text-white"
                        : "border-[#DED4C6] bg-[#FAF7F2] text-[#1E1916]"
                    }`}
                  >
                    S{s}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Optional name (e.g. Ayesha)"
              className="mt-2.5 w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 text-sm"
            />
          </div>

          {/* Modifiers */}
          {item.modifierGroups.map((grp) => (
            <div key={grp.id} className="rounded-lg border border-[#DED4C6] bg-white p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-sm font-bold text-[#1E1916]">{grp.name}</span>
                {grp.required ? (
                  <span className="rounded bg-[#FEE2E2] px-2 py-0.5 text-[11px] font-bold text-[#991B1B]">
                    Required
                  </span>
                ) : (
                  <span className="text-xs text-[#5C5046]">Optional</span>
                )}
              </div>
              <div className="space-y-2">
                {grp.options.map((opt) => {
                  const active = (selectedByGroup[grp.id] ?? []).includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleOption(grp.id, opt.id, grp.multiSelect)}
                      className={`flex w-full items-center justify-between rounded border px-3 py-2 text-left text-sm transition-colors ${
                        active
                          ? "border-[#1E1916] bg-[#1E1916] text-white"
                          : "border-[#DED4C6] bg-[#FAF7F2] text-[#1E1916] hover:border-[#B47B2B]"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Check className={`h-4 w-4 ${active ? "opacity-100" : "opacity-20"}`} />
                        {opt.label}
                      </span>
                      {opt.upchargeBdt > 0 && (
                        <span className="font-mono-tabular text-xs">
                          +{formatMoney(opt.upchargeBdt, currency)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Allergen & Dietary Isolation */}
          <div className="rounded-lg border border-[#DED4C6] bg-white p-3.5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#1E1916]">
              <AlertTriangle className="h-4 w-4 text-[#B45309]" />
              <span>Allergy & Dietary Alert</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "none", label: "None" },
                  { id: "preference", label: "Preference" },
                  { id: "severe_allergy", label: "Severe Allergy" },
                ] as const
              ).map((sev) => (
                <button
                  key={sev.id}
                  type="button"
                  onClick={() => setAllergySeverity(sev.id)}
                  className={`rounded border px-2 py-1.5 text-xs font-semibold ${
                    allergySeverity === sev.id
                      ? sev.id === "severe_allergy"
                        ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                        : "border-[#1E1916] bg-[#1E1916] text-white"
                      : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                  }`}
                >
                  {sev.label}
                </button>
              ))}
            </div>

            {allergySeverity !== "none" && (
              <div className="mt-3 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {ALLERGY_CHIPS.map((tag) => {
                    const active = allergenTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setAllergenTags((prev) =>
                            active ? prev.filter((x) => x !== tag) : [...prev, tag]
                          )
                        }
                        className={`rounded border px-2.5 py-1 text-xs font-semibold ${
                          active
                            ? "border-[#B91C1C] bg-[#FEE2E2] text-[#991B1B]"
                            : "border-[#DED4C6] bg-[#FAF7F2] text-[#5C5046]"
                        }`}
                      >
                        No {tag}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={allergyNote}
                  onChange={(e) => setAllergyNote(e.target.value)}
                  placeholder="Kitchen note (e.g. separate pan / no peanut oil)"
                  className="w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 text-sm"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#DED4C6] bg-white px-5 py-3.5">
          <div className="inline-flex items-center gap-2 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="px-2 py-0.5 font-mono-tabular text-base font-bold"
            >
              -
            </button>
            <span className="w-6 text-center font-mono-tabular text-sm font-bold">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="px-2 py-0.5 font-mono-tabular text-base font-bold"
            >
              +
            </button>
          </div>
          <button
            type="submit"
            disabled={missingRequired}
            className="flex-1 rounded-md bg-[#1E1916] px-4 py-2.5 text-sm font-bold text-[#FAF7F2] hover:bg-[#2C2520] disabled:opacity-50"
          >
            Add to Table Tab · {formatMoney(unitTotal * quantity, currency)}
          </button>
        </div>
      </form>
    </dialog>
  );
}
