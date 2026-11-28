"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Delete, KeyRound, ShieldAlert } from "lucide-react";
import { TopRail } from "@/components/TopRail";
import { useLocale } from "@/lib/i18n/locale-context";

function PinPadForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useLocale();
  const nextPath = searchParams.get("next") || "/staff";
  const initialError =
    searchParams.get("error") === "forbidden"
      ? t.login.forbiddenError
      : null;

  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [submitting, setSubmitting] = useState(false);

  const appendDigit = (digit: string) => {
    setError(null);
    setPin((prev) => (prev.length < 8 ? prev + digit : prev));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pin.length < 4 || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, next: nextPath }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error || t.login.authFailed);
        setPin("");
        setSubmitting(false);
        return;
      }
      window.location.assign(data.redirectTo || nextPath);
    } catch {
      setError(t.login.networkError);
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-stone-900 text-white">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-stone-900">{t.login.title}</h1>
            <p className="text-xs text-stone-500">
              {t.login.destination}:{" "}
              <span className="font-mono font-semibold text-stone-700">{nextPath}</span>
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-center">
            <div className="font-mono text-2xl font-bold tracking-[0.45em] text-stone-900">
              {pin ? "•".repeat(pin.length) : "••••"}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => appendDigit(d)}
                className="min-h-12 rounded-2xl border border-stone-200 bg-white text-lg font-semibold text-stone-900 transition hover:bg-stone-50 active:scale-[0.98]"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin("");
                setError(null);
              }}
              className="min-h-12 rounded-2xl border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-600 hover:bg-stone-100"
            >
              {t.login.clear}
            </button>
            <button
              type="button"
              onClick={() => appendDigit("0")}
              className="min-h-12 rounded-2xl border border-stone-200 bg-white text-lg font-semibold text-stone-900 transition hover:bg-stone-50 active:scale-[0.98]"
            >
              0
            </button>
            <button
              type="button"
              aria-label="Backspace"
              onClick={() => setPin((p) => p.slice(0, -1))}
              className="flex min-h-12 items-center justify-center rounded-2xl border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={pin.length < 4 || submitting}
            className="min-h-12 w-full rounded-2xl bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-40"
          >
            {submitting ? t.login.verifying : t.login.unlockSurface}
          </button>
        </form>

        <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600">
          <div className="font-semibold text-stone-800">{t.login.demoPinsTitle}</div>
          <div className="mt-1 grid grid-cols-2 gap-1 font-mono text-[11px]">
            <span>{t.common.roles.waiter}: 1111</span>
            <span>{t.common.roles.host}: 2222</span>
            <span>{t.common.roles.runner}: 3333</span>
            <span>{t.common.roles.cook}: 4444</span>
            <span>{t.common.roles.expo}: 5555</span>
            <span>{t.common.roles.cashier}: 6666</span>
            <span>{t.common.roles.owner}: 9999</span>
            <span>{t.common.roles.auditor}: 8888</span>
          </div>
        </div>

        <div className="mt-4 text-center">
          <Link href="/" className="text-xs font-semibold text-stone-500 hover:text-stone-900">
            {t.login.returnDirectory}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#faf8f4]">
      <TopRail restaurantName="PlateBeam Auth" currency="BDT" isSupabaseConfigured={false} />
      <Suspense fallback={<div className="p-10 text-center text-sm text-stone-500">Loading PIN pad...</div>}>
        <PinPadForm />
      </Suspense>
    </div>
  );
}
