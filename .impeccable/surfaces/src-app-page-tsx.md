---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/t/[tableId]/page.tsx","src/app/staff/page.tsx"]
---

# Surface Brief: PlateBeam v2

- **Scope**: Customer QR Portal (`/t/[tableId]`), Staff Live Dashboard (`/staff`), and Hub/QR Launcher (`/`)
- **Visitor Mode**: Operate
- **Audience & Job**: Diners (solo/group) scanning a tabletop QR to check in with guest count, order food, call a waiter, and settle via Cash/POS/Digital; Restaurant Staff & Kitchen managing live arrivals, orders, waiter calls, and bill confirmations.
- **Constraints**: Next.js 16 App Router, Supabase Realtime + Postgres (with seamless local-sync fallback when unconfigured), configurable restaurant & currency (BDT ৳ / USD $), simulated digital payment, no kickers/eyebrows above headings, no one-sided borders on rounded boxes, Lucide icons only.

## Direction contract

- **THESIS**: A unified hospitality ledger where every physical table's QR scan, guest arrival, kitchen course, waiter call, and Cash/POS/Digital settlement updates in real time without generic delivery-app chrome.
- **OWN-WORLD**: Maître d' Ledger — Deep walnut navigation rail (`#1E1916`), warm parchment work surface (`#FAF7F2`), crisp white ledger cards with full hairline borders (`#DED4C6`), burnished brass (`#B47B2B`) active states, forest sage (`#2D6A4F`) served/paid confirmations, and crimson (`#B91C1C`) urgent waiter calls; Inter + JetBrains Mono tabular numerals.
- **STORY**: A diner scans Table 2's QR, enters 4 guests, and immediately sees their table locked; staff receives the arrival alert, tracks the order through Preparing → Ready → Served, responds to waiter calls, and confirms Cash, POS machine, or Digital payment.
- **FIRST VIEWPORT**: On `/staff`, the walnut top rail with currency/shift controls sits above a live Table & Course Timeline Strip and a two-column ledger of urgent dispatches and active table rows; on `/t/[tableId]`, the walnut table-locked header sits above guest-count onboarding (or active menu/order/bill view) with a thumb-reachable bottom action bar.
- **FORM**: Candidate 4 (Maître d' Ledger), seed:15479932b53ccecc
- **FINISH**: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
