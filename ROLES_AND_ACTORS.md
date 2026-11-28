# PlateBeam v2 — System Roles & Actors Report

This document defines all operational actors, staffing modes (**Lean Crew** vs. **Full Brigade**), web surfaces, bilingual capabilities (`বাংলা` / `EN`), and real-world FOH–Cashier handoffs modeled in **PlateBeam v2**.

---

## 1. Operational Staffing Modes (Small-Mid vs. Large Restaurants)

PlateBeam v2 adapts to real-world restaurant staffing without duplicating UIs by offering two capability presets on `/staff`:

1. **Lean Crew Mode (Default for Small-to-Mid Restaurants):**
   - **Floor Waiters / Captains** stay on the floor and own the full physical loop: greeting/seating walk-ins, taking/approving orders, claiming `READY` food at the kitchen pass (**"Running"**), bussing/cleaning `DIRTY` tables (**"Team Swarming"**), and delivering printed bills or portable POS card machines.
   - **Desk Cashier / Accountant** sits at the front desk, receives payments, prints thermal **Mushak 6.3** bills, verifies **MFS (`bKash` / `Nagad` / `Rocket`) Transaction IDs (`TrxID`)**, manages the cash drawer, and checks portable **POS Card Machines** in/out to waiters.
2. **Full Brigade Mode (High-Volume / Multi-Section Venues):**
   - Separates `/staff` into dedicated single-purpose lenses for **Host**, **Waiter**, **Food Runner**, **Busser**, and **Cashier**, with **Manager / Owner** able to switch across any lens (`All FOH`).

---

## 2. Summary Table (4 Surfaces, Role-Scoped RBAC)

| Role / Actor | Primary Surface | Authentication / RBAC | Core Responsibilities |
| :--- | :--- | :--- | :--- |
| **Customer / Diner** | Customer QR Portal (`/t/[tableId]`) | Table-bound QR + Session Token | Table check-in, guest count, group cart ordering, structured waiter calls, Cash / POS Machine / MFS-Digital checkout |
| **Floor Waiter / Captain** | FOH Console (`/staff` — Waiter / Lean View) | Staff PIN (`1111` etc.) | Table service, course firing, claiming `READY` pass tickets (in Lean Mode), cleaning `DIRTY` tables (in Lean Mode), requesting bills & carrying POS machine/receipts |
| **Host / Greeter** | FOH Console (`/staff` — Host View) | Staff PIN (`2222`) | Floor map, waitlist/reservations, table merge/transfer, guest-count edits, blocking `DIRTY` seating |
| **Food Runner** *(Optional Brigade)* | FOH Console (`/staff` — Runner View) | Staff PIN (`3333`) | Expo-verified pass queue, seat-number delivery, severe allergy acknowledgment |
| **Busser** *(Optional Brigade)* | FOH Console (`/staff` — Busser View) | Staff PIN | `DIRTY` → `BUSSING` → `CLEANING` → `READY` table turnover & turn-time tracking |
| **Desk Cashier / Accountant** | FOH Console (`/staff` — Cashier View) | Staff PIN (`6666`) | Thermal bill printing (Mushak 6.3), Cash Drawer, **Portable POS Machine checkout/return**, MFS `TrxID` verification, split/mixed-tender settlement, X-Report & Blind Closeout |
| **Line Cook & Bartender** | Kitchen & Bar KDS (`/kitchen`) | Staff PIN (`4444`) | Station-filtered tickets, SLA color timers, 10s Undo Bump, 1-tap **86 (Out-of-Stock)** |
| **Expediter (Expo)** | Kitchen KDS (`/kitchen`) | Staff PIN (`5555`) | Cross-station roll-up, Hold/Fire course pacing, allergen verification, Refire/Remake release |
| **Shift Supervisor / Manager** | All Surfaces (`/staff`, `/kitchen`, `/admin`) | Manager PIN (`9999`) | Post-fire voids, comps, discounts, check reopen, walkout write-offs, drawer force-close |
| **GM / Owner & Auditor** | Admin & Audit Portal (`/admin`) | Owner PIN (`9999`) / Read-Only Auditor (`8888`) | Menu/BOM/Daypart config, VAT & Service Charge rules, Z-Reports, immutable `audit_log` inspection (Auditor is strictly read-only) |

---

## 3. Detailed Role & Handoff Workflows

### A. Floor Waiter / Captain ↔ Kitchen ↔ Front Desk
- **Floor Mobility:** Waiters carry a phone/tablet (or use a floor terminal) in **Bangla (`বাংলা`) or English (`EN`)** with large (`>= 48dp`) touch targets and a single clear **Primary Action** per table card.
- **Pass Pickup ("See Food, Run Food"):** When `/kitchen` bumps a dish to `ready`, `/staff` alerts the floor; in Lean Mode, any free waiter taps **Claim & Serve** so two waiters never walk to the pass for the same ticket.
- **Table Turnover ("Team Swarming"):** Paid tables with elapsed `DIRTY` timers surface to all floor waiters in Lean Mode (or dedicated Bussers in Brigade Mode) for 1-tap reset (`Clear Table`).
- **Financial Guardrails:** Waiters cannot void fired items, apply arbitrary discounts, or close cash drawers without a Cashier/Manager PIN override.

### B. Desk Cashier / Accountant (Stationary Front Desk)
- **Bill-Print & Pre-Staging Queue:** When a waiter or diner taps **Request Bill** (`Cash`, `POS Machine`, `bKash/Nagad`, or `Split`), it queues immediately on the Cashier's desk view so the cashier prints the thermal **Mushak 6.3** bill and stages a portable POS machine before the waiter reaches the counter.
- **Portable POS Machine Custody ("Who Has POS #2?"):** Cashier tracks every physical bank EDC terminal (`City Bank`, `BRAC Bank`, `EBL`, `DBBL`) — assigning it to a specific waiter & table (`POS-1 → Karim · Table 4`) with an elapsed timer and overdue alert (`> 5m`) until returned to the desk.
- **MFS (`bKash` / `Nagad` / `Rocket`) Verification:** For static QR payments, the cashier **never relies on the customer's phone screenshot alone** — they verify exact BDT arrival on the Merchant App/SMS and log the **Transaction ID (`TrxID`)** before confirming settlement.
- **Drawer-Strict Routing & Blind Closeout:** Cash tendered at the desk posts to `Cashier Drawer`; cash collected tableside posts to `Waiter Cash-in-Hand` and reconciles at shift end via a **Blind Closeout** denomination count before revealing expected totals.

### C. Bilingual Support (`বাংলা` / `EN`)
- Platform-wide `বাংলা / EN` toggle in `TopRail` and `CustomerTablePortal` (`Noto Sans Bengali` + `Plus Jakarta Sans`).
- Supports Bangla floor UI & Bangla KOT modifiers (e.g., *কম ঝাল*, *অতিরিক্ত রসুন*) while letting managers/accountants view English financial ledgers.
