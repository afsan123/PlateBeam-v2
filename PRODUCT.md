# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 16 (App Router, full-stack TypeScript) + Supabase (Postgres database & Realtime sync)

## Users

- **Restaurant Diners (Customer QR Portal — mobile web)**: Solo guests or groups who sit at a table matching their party size, scan the table's printed QR code with their phone camera, confirm guest count, browse the menu, place orders, summon a waiter, and settle the bill via Cash, POS card machine, or Digital payment.
- **Restaurant Staff & Kitchen (Staff Live Dashboard — tablet/desktop web)**: Waiters, hosts, and kitchen/counter staff who receive real-time alerts for table check-ins, incoming orders, waiter calls, and bill/payment confirmations, and advance order and table statuses through service.

## Product Purpose

PlateBeam v2 turns every restaurant table into a self-service, real-time connected dining station without requiring app downloads or waiter bottlenecks at arrival and checkout. Success means a diner can go from sitting down to ordering, calling a waiter, and completing their chosen payment method seamlessly while staff stays synchronized in real time.

## Positioning

Table-bound QR onboarding that automatically locks the physical table, notifies staff of party size on arrival, unifies ordering with one-tap waiter calls, and supports three explicit physical/digital settlement paths (Cash with receipt request, POS machine brought to table, or in-portal Digital payment) with live staff confirmation.

## Operating Context

1. **Arrival & QR Scan**: Diner sits at a table (e.g., Table 2) and scans its unique QR code, opening `/t/[tableId]` with the table pre-selected. Diner enters guest count (e.g., 2 or 4).
2. **Staff Arrival Alert**: Staff dashboard immediately receives a notification (`Table 2 — 4 Guests arrived`).
3. **Ordering & Waiter Call**: Diner browses the menu, submits an order, and can trigger a waiter call at any time.
4. **Staff Dispatch & Prep**: Staff sees the order and waiter call; waiter attends the table; kitchen/staff moves the order through preparation to ready.
5. **Serving**: Waiter serves the prepared food to the table.
6. **Checkout**: Diner chooses **Cash** (requests receipt), **POS Machine** (requests waiter to bring card terminal), or **Digital** (completes simulated online payment directly in the portal).
7. **Bill Confirmation**: Staff receives real-time bill/payment confirmation and settles/closes the table session.

## Capabilities and Constraints

- **Two connected web surfaces**: Mobile-first Customer QR Portal and tablet/desktop Staff Live Dashboard synced via Supabase Realtime.
- **Configurable restaurant & currency**: Supports configurable restaurant identity and currency display (e.g., BDT ৳ or USD $).
- **Simulated digital payment**: In-portal digital checkout is simulated for end-to-end flow verification without live payment gateway credentials.
- **QR Table Entry**: Each table has a deterministic route (e.g., `/t/[tableNumber]`) and printable/previewable QR code so staff or testers can jump directly into any table's flow.

## Evidence on Hand

- Greenfield Next.js 16 + Supabase project; no existing brand assets, menu data, or photography on disk yet.

## Product Principles

1. **Table-first zero-friction entry**: Scanning the QR never asks which table you're at—only how many guests are seated.
2. **Explicit real-time handoffs**: Every diner action (check-in, order, waiter call, payment request) produces a clear, actionable state on the staff dashboard.
3. **Respect physical dining rituals**: Digital ordering complements table service; Cash and POS terminal requests are first-class checkout paths alongside in-portal digital payment.
4. **Live status clarity**: Both diner and staff always know what state the table and order are in (Seated, Ordered, Preparing, Ready, Served, Payment Requested, Paid).
