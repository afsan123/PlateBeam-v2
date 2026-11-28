"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { TopRail } from "@/components/TopRail";
import { StatusBadge } from "@/components/StatusBadge";
import { usePlateBeamStore } from "@/lib/store";
import { ArrowUpRight, LayoutGrid, Users, Armchair } from "lucide-react";

export default function HomePage() {
  const { state, hydrated, isSupabaseConfigured, setCurrency, setRestaurantName } =
    usePlateBeamStore();
  const [origin, setOrigin] = useState("http://localhost:3000");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const unreadCount = state.notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1E1916]">
      <TopRail
        restaurantName={state.settings.name}
        currency={state.settings.currency}
        onCurrencyChange={setCurrency}
        unreadCount={unreadCount}
        isSupabaseConfigured={isSupabaseConfigured}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#DED4C6] pb-6 md:flex-row md:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E1916] sm:text-3xl">
              Table QR Directory &amp; Floor Entry
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#5C5046]">
              Each physical table carries a unique QR code that locks the table automatically on
              scan. Open any table portal on mobile or launch the Staff Live Dashboard in a second
              tab to watch real-time sync.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded border border-[#DED4C6] bg-white px-3 py-1.5 text-xs font-medium text-[#5C5046]">
              <span>Restaurant</span>
              <input
                type="text"
                value={state.settings.name}
                onChange={(e) => setRestaurantName(e.target.value)}
                aria-label="Restaurant Name"
                className="w-36 border-b border-transparent bg-transparent font-semibold text-[#1E1916] focus:border-[#B47B2B] focus:outline-none"
              />
            </label>
            <Link
              href="/staff"
              className="inline-flex items-center gap-2 rounded bg-[#1E1916] px-4 py-2 text-sm font-semibold text-[#FAF7F2] transition-colors hover:bg-[#2C2520]"
            >
              <LayoutGrid className="h-4 w-4 text-[#B47B2B]" />
              <span>Open Staff Dashboard</span>
            </Link>
          </div>
        </div>

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {state.tables.map((table) => {
            const tableUrl = `${origin}/t/${table.tableNumber}`;
            return (
              <div
                key={table.tableNumber}
                className="flex flex-col justify-between rounded-lg border border-[#DED4C6] bg-white p-5 transition-colors hover:border-[#B47B2B]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-mono-tabular text-lg font-bold text-[#1E1916]">
                        {table.label}
                      </h2>
                      <div className="mt-1 flex items-center gap-3 text-xs text-[#5C5046]">
                        <span className="inline-flex items-center gap-1">
                          <Armchair className="h-3.5 w-3.5" />
                          {table.capacity} chairs
                        </span>
                        {hydrated && table.guestCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#8C5C1A]">
                            <Users className="h-3.5 w-3.5" />
                            {table.guestCount} seated
                          </span>
                        )}
                      </div>
                    </div>
                    <StatusBadge status={hydrated ? table.status : "available"} />
                  </div>

                  <div className="my-5 flex items-center justify-center rounded-md border border-[#EDE5D9] bg-[#FAF7F2] p-4">
                    <QRCodeSVG
                      value={tableUrl}
                      size={124}
                      bgColor="#FAF7F2"
                      fgColor="#1E1916"
                      level="M"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[#EDE5D9] pt-3">
                  <span className="font-mono-tabular text-xs text-[#5C5046]">
                    /t/{table.tableNumber}
                  </span>
                  <Link
                    href={`/t/${table.tableNumber}`}
                    className="inline-flex items-center gap-1.5 rounded bg-[#B47B2B] px-3 py-1.5 text-xs font-semibold text-[#1E1916] transition-colors hover:bg-[#9E6A22] hover:text-white"
                  >
                    <span>Scan / Open</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
