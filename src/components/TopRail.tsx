"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CurrencyCode } from "@/lib/types";
import type { SyncStatus } from "@/lib/sync/types";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  isSoundEnabled,
  setSoundEnabled,
  unlockAndEnableSound,
} from "@/lib/audio/chimes";
import {
  Bell,
  ChefHat,
  Languages,
  LayoutGrid,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from "lucide-react";

interface TopRailProps {
  restaurantName: string;
  currency: CurrencyCode;
  onCurrencyChange?: (c: CurrencyCode) => void;
  unreadCount?: number;
  kitchenQueueCount?: number;
  isSupabaseConfigured: boolean;
  syncStatus?: SyncStatus;
  pendingSyncCount?: number;
  onRetrySync?: () => void;
}

export function TopRail({
  restaurantName,
  currency,
  onCurrencyChange,
  unreadCount = 0,
  kitchenQueueCount = 0,
  isSupabaseConfigured,
  syncStatus = "synced",
  pendingSyncCount = 0,
  onRetrySync,
}: TopRailProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, toggleLocale, t } = useLocale();
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    setSoundOn(isSoundEnabled());
  }, []);

  const handleToggleSound = async () => {
    if (soundOn) {
      setSoundEnabled(false);
      setSoundOn(false);
    } else {
      const ok = await unlockAndEnableSound();
      setSoundOn(ok);
    }
  };
  const isProtectedSurface =
    pathname?.startsWith("/staff") ||
    pathname?.startsWith("/kitchen") ||
    pathname?.startsWith("/admin");

  const handleLock = async () => {
    await fetch("/api/auth/pin", { method: "DELETE" });
    router.push(`/login?next=${encodeURIComponent(pathname || "/staff")}`);
    router.refresh();
  };

  const syncLabel = !isSupabaseConfigured
    ? t.common.localSync
    : syncStatus === "conflict"
      ? t.common.syncConflict
      : syncStatus === "offline_queued"
        ? `${t.common.offlineQueued} · ${pendingSyncCount}`
        : syncStatus === "syncing"
          ? t.common.syncing
          : t.common.postgresLive;

  const syncStyle =
    syncStatus === "conflict"
      ? "border-rose-500/60 bg-rose-950/60 text-rose-200"
      : syncStatus === "offline_queued"
        ? "border-amber-500/60 bg-amber-950/60 text-amber-200"
        : "border-[#3E342D] bg-[#2C2520] text-[#E5D7C4]";

  return (
    <header className="sticky top-0 z-30 border-b-2 border-[#B47B2B] bg-[#1E1916] text-[#FAF7F2]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded bg-[#B47B2B] text-[#1E1916]">
              <UtensilsCrossed className="h-4 w-4 stroke-[2.25]" />
            </span>
            <span className="text-base font-bold tracking-tight text-[#FAF7F2]">
              {restaurantName}
            </span>
          </Link>
          <button
            type="button"
            onClick={onRetrySync}
            title={onRetrySync ? "Click to flush pending sync queue" : undefined}
            className={`hidden items-center gap-1.5 rounded border px-2 py-0.5 font-mono-tabular text-[11px] lg:inline-flex ${syncStyle}`}
          >
            {syncStatus === "syncing" && <RefreshCw className="h-3 w-3 animate-spin" />}
            <span>{syncLabel}</span>
          </button>
        </div>

        <nav className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm font-medium transition-colors ${
              pathname === "/"
                ? "bg-[#B47B2B] text-[#1E1916] font-semibold"
                : "text-[#E5D7C4] hover:bg-[#2C2520]"
            }`}
          >
            <QrCode className="h-4 w-4" />
            <span>{t.common.qrTables}</span>
          </Link>

          <Link
            href="/staff"
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm font-medium transition-colors ${
              pathname?.startsWith("/staff")
                ? "bg-[#B47B2B] text-[#1E1916] font-semibold"
                : "text-[#E5D7C4] hover:bg-[#2C2520]"
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            <span>{t.common.fohStaff}</span>
            {unreadCount > 0 && (
              <span className="ml-0.5 inline-flex items-center gap-1 rounded-full bg-[#B91C1C] px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold text-white">
                <Bell className="h-3 w-3" />
                {unreadCount}
              </span>
            )}
          </Link>

          <Link
            href="/kitchen"
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm font-medium transition-colors ${
              pathname?.startsWith("/kitchen")
                ? "bg-[#B47B2B] text-[#1E1916] font-semibold"
                : "text-[#E5D7C4] hover:bg-[#2C2520]"
            }`}
          >
            <ChefHat className="h-4 w-4" />
            <span>{t.common.kitchenKds}</span>
            {kitchenQueueCount > 0 && (
              <span className="ml-0.5 inline-flex items-center rounded-full bg-[#D97706] px-1.5 py-0.5 font-mono-tabular text-[11px] font-bold text-white">
                {kitchenQueueCount}
              </span>
            )}
          </Link>

          <Link
            href="/admin"
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-sm font-medium transition-colors ${
              pathname?.startsWith("/admin")
                ? "bg-[#B47B2B] text-[#1E1916] font-semibold"
                : "text-[#E5D7C4] hover:bg-[#2C2520]"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{t.common.admin}</span>
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          {isProtectedSurface && (
            <button
              type="button"
              onClick={() => void handleToggleSound()}
              aria-label={soundOn ? "Mute sound alerts" : "Enable sound alerts"}
              title={soundOn ? "Sound alerts enabled" : "Click to enable sound alerts"}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                soundOn
                  ? "border-[#B47B2B] bg-[#B47B2B] text-[#1E1916]"
                  : "border-[#3E342D] bg-[#2C2520] text-[#E5D7C4] hover:border-[#B47B2B]"
              }`}
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{soundOn ? "Sound ON" : "Sound"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleLocale}
            aria-label="Toggle language between Bangla and English"
            className="inline-flex items-center gap-1.5 rounded border border-[#3E342D] bg-[#2C2520] px-2.5 py-1 text-xs font-semibold text-[#FAF7F2] transition-colors hover:border-[#B47B2B]"
          >
            <Languages className="h-3.5 w-3.5 text-[#B47B2B]" />
            <span>{locale === "en" ? "বাংলা" : "EN"}</span>
          </button>

          {onCurrencyChange && (
            <>
              <span className="hidden text-xs text-[#C9BFB5] sm:inline">{t.common.currency}</span>
              <div className="inline-flex rounded border border-[#3E342D] bg-[#2C2520] p-0.5">
                {(["BDT", "USD"] as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onCurrencyChange(c)}
                    className={`rounded px-2.5 py-1 font-mono-tabular text-xs font-semibold transition-colors ${
                      currency === c
                        ? "bg-[#B47B2B] text-[#1E1916]"
                        : "text-[#E5D7C4] hover:text-white"
                    }`}
                  >
                    {c === "BDT" ? "৳ BDT" : "$ USD"}
                  </button>
                ))}
              </div>
            </>
          )}
          {isProtectedSurface && (
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex items-center gap-1 rounded border border-[#3E342D] bg-[#2C2520] px-2.5 py-1.5 text-xs font-semibold text-[#E5D7C4] transition-colors hover:bg-[#3E342D] hover:text-white"
              title="Lock surface & switch PIN"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.common.lock}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
