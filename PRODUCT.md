# Product

<!-- impeccable:product-schema 1 -->

## Platform

web (mobile-first Customer QR & Waiter handheld view + tablet/desktop Cashier, KDS & Admin consoles)

## Stack

Next.js 16 (App Router, full-stack TypeScript) + Supabase (Postgres database & Realtime sync)

## Users

- **Restaurant Diners (Customer QR Portal — `/t/[tableId]`)**: Solo guests or groups who scan the table's QR code, confirm guest count, browse the bilingual (`বাংলা` / `EN`) menu, place orders with modifiers/allergies, summon a waiter with structured reasons, and request settlement via **Cash**, **Portable POS Machine**, or **MFS / Digital**.
- **Floor Waiters & Captains (`/staff` — Lean Crew or Brigade View)**: Stay on the dining floor moving between customer tables, the kitchen pass, and the front desk—handling table service, claiming ready dishes, bussing/clearing tables when no dedicated runner/busser is staffed, and delivering printed bills or portable bank POS machines.
- **Desk Cashier / Accountant (`/staff` — Cashier Desk & `/admin`)**: Sits at the front desk to compile/split bills, print thermal **Mushak 6.3** receipts, manage the cash drawer, assign/track portable **POS Card Machines** handed to waiters, and verify **MFS (`bKash` / `Nagad` / `Rocket`) `TrxID`** settlements.
- **Back-of-House Kitchen & Bar (`/kitchen`)**: Line cooks, bartenders, and expediters managing station tickets, course Hold/Fire pacing, SLA timers, and live **86 (Out-of-Stock)** sync.
- **Managers, Owners & Auditors (`/admin`)**: Configure restaurant settings, VAT/service charge rules, menu/BOM/dayparts, PIN RBAC, Z-reports, and read-only audit logs.

## Product Purpose

PlateBeam v2 turns every restaurant into a real-time synchronized dining and FOH/BOH operating system built for **real-world small-to-mid-size restaurants (launching first in Bangladesh)**. It eliminates waiter–kitchen–cashier friction—specifically pass-pickup confusion, dirty-table delays, portable POS card terminal contention, and fake MFS screenshot fraud—while supporting full **Bangla (`বাংলা`) and English (`EN`)** switching across every surface.

## Positioning

A bilingual (`বাংলা` / `EN`), session-locked restaurant OS bridging **Lean Crew FOH** (waiters who double as runners/bussers alongside a stationary desk cashier) and **Full Brigade** operations, with first-class support for physical Cash, shared Portable Bank POS terminal handoffs, and TrxID-verified MFS / QR payments.

## Operating Context

1. **Arrival & QR Scan**: Diner sits at a table and scans its QR code (`/t/[tableId]`), entering guest count (or Host/Waiter seats them on `/staff`).
2. **Ordering & Coursing**: Diner or Waiter places orders with structured modifiers/allergies; Kitchen (`/kitchen`) prepares and bumps items (`ordered` → `preparing` → `ready`).
3. **Lean-Crew Floor Loop**: Waiter sees a clear, single primary action per table card—claiming `ready` food at the pass, responding to structured Waiter Calls, or clearing `dirty` tables—without digging through cluttered menus.
4. **Waiter–Cashier Checkout Handoff**: Diner or Waiter requests the bill (`Cash`, `Portable POS Machine`, or `bKash/Nagad MFS`). The request queues on the **Desk Cashier's** console to pre-print the **Mushak 6.3** thermal bill and assign a tracked portable POS terminal (`POS-1`, `POS-2`) to the waiter.
5. **Verified Settlement & Turnover**: Cashier verifies Cash, EDC card slip, or MFS `TrxID` on the merchant app, confirms settlement, and the floor crew resets `DIRTY` → `READY`.

## Capabilities and Constraints

- **Four connected web surfaces**: `/t/[tableId]` (Customer QR), `/staff` (Role-scoped FOH Console with Lean/Brigade support), `/kitchen` (KDS & Expo), and `/admin` (Operator & Audit Portal).
- **Platform-wide `বাংলা` / `EN` localization**: Instant language toggle in the header persisted per device, with `Noto Sans Bengali` typography.
- **Configurable Bangladesh & Global Tax/Currency**: Supports `BDT (৳)` and `USD ($)`, configurable NBR VAT (e.g., `5%` standalone / `15%` 3-star+), Service Charge (`0–10%`), and Mushak 6.3 receipt metadata.
- **Explicit Physical + MFS Payment Handoffs**: Cash (drawer vs. waiter cash-in-hand), Portable POS machine custody tracking, and TrxID-verified MFS / simulated Digital checkout.

## Product Principles

1. **One clear primary action per table**: Floor staff under rush pressure never guess what to tap next.
2. **Respect Lean Crew & Desk Cashier reality**: Waiters stay mobile on the floor; the Cashier sits at the desk controlling cash, prints, MFS verification, and POS machines.
3. **Bilingual by default**: Every operational screen works seamlessly in both **বাংলা** and **English**.
4. **Live status & custody clarity**: Everyone knows what state each table, order, and portable POS machine is in at every second.
