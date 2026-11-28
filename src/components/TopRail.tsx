"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CurrencyCode } from "@/lib/types";
import {
  Bell,
  ChefHat,
  LayoutGrid,
  QrCode,
  ShieldCheck,
  UtensilsCrossed,
} from "lucide-react";

interface TopRailProps {
  restaurantName: string;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  unreadCount?: number;
  kitchenQueueCount?: number;
  isSupabaseConfigured: boolean;
}

export function TopRail({
  restaurantName,
  currency,
  onCurrencyChange,
  unreadCount = 0,
  kitchenQueueCount = 0,
  isSupabaseConfigured,
}: TopRailProps) {
  const pathname = usePathname();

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
          <span className="hidden rounded border border-[#3E342D] bg-[#2C2520] px-2 py-0.5 font-mono-tabular text-[11px] text-[#E5D7C4] lg:inline-block">
            {isSupabaseConfigured ? "SUPABASE LIVE" : "LOCAL SYNC"}
          </span>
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
            <span>QR Tables</span>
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
            <span>FOH Staff</span>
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
            <span>Kitchen KDS</span>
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
            <span>Admin</span>
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-[#C9BFB5] sm:inline">Currency</span>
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
        </div>
      </div>
    </header>
  );
}
