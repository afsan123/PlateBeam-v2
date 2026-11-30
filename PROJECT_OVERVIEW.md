# PlateBeam v2 — Project Concept, Features & UI/UX Overview

**PlateBeam v2** is an all-in-one, real-time **Restaurant Operating System** that connects everyone in a dining room—**guests at the table, floor waiters, the front-desk cashier, the kitchen and bar team, and restaurant managers**—on one synchronized web platform.

Instead of relying on disconnected paper order pads, shouted kitchen calls, and guesswork at the register, PlateBeam v2 keeps every table, dish, payment, and portable card machine in sync second-by-second. It is built for real-world small-to-mid-sized restaurants (with first-class support for **Bangladesh** operations alongside global currency and bilingual support), and it works smoothly on phones, tablets, and desktop screens.

---

## 1. The Core Concept: Why PlateBeam v2 Exists

Running a busy restaurant involves constant handoffs between four groups of people:
1. **Diners** who want to browse a clear menu, customize dishes safely (allergies, spice levels), track their food, and split or pay their bill without waiting 15 minutes for a check.
2. **Floor Staff (Waiters, Hosts, Runners, Bussers)** who need to know *at a glance* which table needs help, which dish is ready at the kitchen pass, and which table needs clearing—without digging through complicated menus.
3. **The Desk Cashier** who sits at the front counter printing tax receipts, verifying mobile payments, managing the cash drawer, and keeping track of shared portable card machines.
4. **The Kitchen & Bar Team** who need clean, prioritized tickets separated by cooking station, with clear allergy warnings and instant control over sold-out items.

PlateBeam v2 solves the most common everyday bottlenecks in restaurants:
- **No "Two Waiters, One Dish" Confusion:** When the kitchen marks an order ready, a waiter taps **Claim & Serve** so everyone knows who is carrying it to the table.
- **No Dirty-Table Bottlenecks:** Paid tables automatically switch to **Dirty** with a live timer, letting any available floor staff member clear and reset them in one tap.
- **No Lost Card Machines:** Physical portable bank POS terminals (`POS-1`, `POS-2`) are checked out to specific waiters and tables with an elapsed timer and a 5-minute overdue alert.
- **No Fake Mobile-Payment Screenshots:** For mobile wallets (`bKash`, `Nagad`, `Rocket`), the cashier verifies the actual **Transaction ID (`TrxID`)** before marking a bill paid.
- **Adapts to Team Size:** Managers can switch between **Lean Crew Mode** (where waiters double as food runners and bussers alongside a desk cashier) and **Full Brigade Mode** (separate dedicated views for Host, Waiter, Runner, Busser, and Cashier).

---

## 2. The Connected Surfaces (How Everything Fits Together)

PlateBeam v2 is organized into **five main screens** (plus a PIN lock screen):

| Screen | URL | Who Uses It | Main Purpose |
| :--- | :--- | :--- | :--- |
| **Table QR Directory** | `/` | Staff & Demo Preview | Shows all dining tables, seating capacities, live status, and scannable QR codes for each table. |
| **Customer Table Portal** | `/t/[tableId]` | Restaurant Diners | Mobile-first menu, shared group cart, live order tracker, waiter call button, bill splitting, checkout, and feedback. |
| **FOH Staff & Cashier Console** | `/staff` | Waiters, Hosts, Runners, Bussers, Cashiers | Live floor management, pass pickup, table turnover, portable POS tracking, and cash/MFS settlement. |
| **Kitchen & Bar Display (KDS)** | `/kitchen` | Line Cooks, Bartenders, Expediters | High-contrast dark-mode ticket board, station filtering, batch counts, course firing, and 1-tap "86" (out-of-stock). |
| **Admin & Audit Portal** | `/admin` | Managers, Owners, Auditors | Tax/policy settings, menu & ingredient recipes, daypart schedules, staff PINs, Z-reports, and audit logs. |
| **Staff PIN Unlock** | `/login` | All Staff | Fast 4–8 digit PIN pad that unlocks role-appropriate screens for a 12-hour shift. |

---

## 3. Complete Features & Functionalities

### A. Guest Dining Experience (`/t/[tableId]`)
When a guest scans the QR code on their table, they open a mobile-first dining companion tailored to that exact table:

- **Table Check-In & Security Gate:**
  - Guests confirm their party size to start a table session.
  - A **Session Token Gate** prevents people outside the restaurant (or at another table) from placing prank orders on an occupied table.
  - A **Turnover / Reservation Guard** blocks ordering if the table is currently dirty, being cleaned, or locked for an upcoming reservation.
- **Bilingual Menu & Smart Filtering:**
  - Instant switching between **English (`EN`)** and **Bangla (`বাংলা`)**.
  - Search bar, category tabs (*Starters*, *Grills*, *Mains*, *Beverages*, *Desserts*), and dietary toggles (**Veg Only**, **Nut-Free**).
  - **Daypart Menus:** Automatically filters dishes by active meal period (*Breakfast*, *Lunch*, *Dinner*, *Late Night*) with configurable grace windows.
  - **Chef's Deal Upsell Strip:** Highlights promotional or featured items right at the top of the menu.
  - **Live Sold-Out ("86") Sync:** Out-of-stock items are immediately disabled so guests never order something the kitchen ran out of.
- **Customization, Seats & Allergy Safety:**
  - Tap any dish to open the **Modifier Dialog**: choose required or optional add-ons (e.g., glaze heat, ice preference, nut-free prep), set quantity, and tag **Seat Number** and **Guest Name**.
  - **3-Tier Allergy Flagging:** Guests can mark an item as *None*, *Preference*, or *Severe Allergy*, pick allergen chips (*Nuts*, *Dairy*, *Gluten*, *Shellfish*, *Eggs*, *Fish*), and add a custom kitchen note.
- **Shared Group Cart:**
  - Multiple guests at the same table can add items into one shared cart, see who ordered what by seat/name, adjust quantities, and send the order to the kitchen together.
- **Live Kitchen Progress & 45-Second Self-Cancel:**
  - Guests see a live progress tracker for their orders (*Ordered* → *Preparing* → *Ready* → *Served*).
  - **45-Second Grace Window:** If a guest taps the wrong dish, they have 45 seconds to cancel that item themselves before the kitchen locks it in.
- **Guest Convenience & Waiter Calls:**
  - **1-Tap Guest Wi-Fi Copy:** Displays the restaurant's Wi-Fi network name and lets guests copy the password with one tap.
  - **Structured Waiter Calls:** Instead of waving across the room, guests can summon a waiter with clear reasons (e.g., water, cutlery, napkins, assistance).
- **Flexible Bill Splitting, Tipping & 3-Way Checkout:**
  - **Split Modes:** Pay the **Full Bill**, **Split Equally** (2, 3, 4, or party size), or **Pay by Item** (check off individual dishes/seats).
  - **Optional Waiter Tip:** Quick buttons for *No Tip*, *5%*, *10%*, or *15%*.
  - **3 Payment Methods:** Request **Cash + Receipt**, request a **Portable POS Card Machine** brought to the table, or pay via **Digital / MFS** (*bKash*, *Nagad*, *Card*).
  - **Tax Receipt Preview:** View and print an 80mm **Mushak 6.3 / Tax Invoice** showing itemized charges, VAT, service charge, and payment status.
- **Smart Post-Meal Feedback & Service Recovery:**
  - After payment, guests can leave a **1–5 Star Rating** and optional comment.
  - **4–5 Star Reviews** are thanked and routed toward public Google Reviews.
  - **1–3 Star Reviews** immediately trigger an **Urgent Service Recovery** alert to staff so a manager can resolve the issue before the guest leaves.

---

### B. Front-of-House Staff & Desk Cashier Console (`/staff`)
The `/staff` console adapts to who is logged in and what staffing mode the restaurant is using:

- **Role Lenses & Staffing Modes:**
  - Managers/Owners can toggle between **Lean Crew** and **Full Brigade** modes and switch across role lenses (*All FOH*, *Host*, *Waiter*, *Runner*, *Busser*, *Cashier*).
  - Individual staff members automatically land on the view tailored to their role.
- **Live Action Queues (Top Priority Alerts):**
  - **Waiter Calls:** Pending guest requests with acknowledge and resolve buttons.
  - **Kitchen Pass (`Ready` Orders):** Waiters/Runners tap **Claim & Serve** to claim ready dishes so no two staff members walk to the kitchen for the same ticket.
  - **Dirty Table Swarming:** Paid/dirty tables surface with elapsed turnover timers (`Dirty` → `Bussing` → `Cleaning` → `Ready / Available`).
- **Tableside Ordering & Course Pacing:**
  - Staff can place orders on behalf of any table using the **Staff Order Modal**, including an option to **Hold Secondary Courses** (e.g., hold mains while starters are served).
- **Floor & Table Operations:**
  - Seat walk-in guests with party count.
  - **Merge / Unmerge** adjacent tables for large groups.
  - **Transfer** a party from one table to another.
  - **Handover** table ownership to another waiter during shift changes.
- **Portable POS Machine Custody (`PosTerminalBar`):**
  - Shows every physical bank card terminal (e.g., `POS-1` DBBL Nexus/Visa, `POS-2` City Bank Amex/Card).
  - Cashier assigns a terminal to a specific waiter and table; a live clock tracks how long it has been away from the desk and flags it in red if overdue (`≥ 5 minutes`).
- **Desk Cashier & Financial Guardrails:**
  - **Payment Queue:** Review incoming Cash, POS, and Digital payment requests.
  - **MFS `TrxID` Verification:** Cashier enters and logs the verified Transaction ID from the merchant app before confirming digital payments.
  - **Partial / Mixed-Tender Payments:** Accept partial cash payments alongside card or MFS splits.
  - **Cash Drawer Management:** Open a shift drawer with an opening float, record **Paid-In / Paid-Out / Safe Drop** movements, and perform a **Blind Closeout** (counting physical cash before seeing the expected total, automatically calculating variance).
  - **Thermal Bill & KOT Printing:** Preview and print **Mushak 6.3** customer invoices.
  - **Manager PIN Override:** Sensitive actions like voiding already-fired items or writing off a walkout require a Manager/Owner PIN and a reason code.

---

### C. Kitchen & Bar Display System (`/kitchen`)
Built for high-pressure kitchen environments with a dark, glare-resistant interface:

- **Station Routing:** Filter tickets by *All Stations (Expo)*, *Grill*, *Fry*, *Mains / Tandoor*, *Bar Well*, or *Dessert*.
- **All-Day Batch Production Counts:** Automatically totals how many of each dish are currently needed across all active tickets (while keeping **Severe Allergy** items separated so cooks never batch-cook an allergen dish by mistake).
- **SLA Timers & Course Pacing:**
  - Live per-second ticket timers help cooks spot aging orders.
  - **Held Courses Strip:** Shows secondary courses waiting on hold and lets Expo/pass staff **Fire** them to the line when the table is ready.
- **Item & Ticket Bumping with Safety Nets:**
  - Bump individual items or entire tickets to `Ready`.
  - **10-Second Undo Bump:** An accessible undo banner appears for 10 seconds after bumping an item in case of an accidental tap.
  - **Recall History Drawer:** View the last 20 bumped/served orders and recall a ticket back to the active screen if needed.
  - **Refire / Remake & KOT Print:** Trigger a refire/remake ticket or print an **80mm Kitchen Order Ticket (KOT)**.
- **1-Tap "86" (Out-of-Stock) & Ingredient Control:**
  - Toggle any menu item or raw ingredient as out of stock; availability updates immediately across `/kitchen`, `/staff`, and `/t/[tableId]`.

---

### D. Admin, Menu, Inventory, Reports & Audit (`/admin`)
The back-office control center for Managers, Owners, and Auditors:

- **Tax & Restaurant Policy:** Configure restaurant name, **VAT %** (e.g., 5% or 15%), **Service Charge %**, **Business Day Cutoff Hour** (e.g., 4:00 AM for late-night venues), and **Offline Store-and-Forward (SnF) Floor Limit**.
- **Menu & Recipe BOM (Bill of Materials):**
  - Create, update, or remove menu items with price, food cost, category, station, and availability.
  - Manage **Raw Ingredients** (stock quantity, units, low-stock thresholds, restocking) and link them to dishes via **Recipe BOM** entries.
- **Dayparts & Analytics:**
  - Enable/disable or configure **Daypart Schedules** (*Breakfast*, *Lunch*, *Dinner*, *Late Night*).
  - View live operational metrics: gross sales, item margins, order counts, and payment mix.
- **Staff & PIN RBAC Management:**
  - Add or edit staff profiles, assign roles (*Waiter*, *Host*, *Runner*, *Busser*, *Cashier*, *Cook*, *Bartender*, *Expo*, *Manager*, *Owner*, *Auditor*), assign kitchen stations, and manage 4–8 digit PINs.
- **End-of-Day Z-Reports & Drawer History:**
  - Generate sequential, locked **Z-Reports** summarizing gross sales, discounts, voids, net sales, VAT, service charges, tips, and totals by payment method (Cash, POS, Digital).
- **Immutable Audit Log & Read-Only Auditor Mode:**
  - Inspect a timestamped ledger of staff logins, voids, manager overrides, cash drawer actions, and settings changes.
  - Users signed in with the **Auditor** role (`8888`) have strictly **read-only** access—they can inspect every report and log without being able to alter settings or data.

---

### E. Platform-Wide Reliability & Localization
- **Real-Time Cloud Sync + Offline Store-and-Forward (SnF):**
  - Powered by **Supabase Postgres & Realtime**, changes broadcast instantly across all open devices.
  - If the Wi-Fi drops, actions are saved in a local **Offline Sync Queue** with unique idempotency keys and automatically flushed when connectivity returns. A live status badge in the top bar shows *Postgres Live*, *Local Sync*, *Syncing*, *Offline Queued*, or *Sync Conflict*.
- **Bilingual (`বাংলা` / `EN`) & Dual Currency (`৳ BDT` / `$ USD`):**
  - One-click language and currency toggles in the top navigation bar update every screen immediately, backed by `Noto Sans Bengali` typography.
- **Audio Alert Chimes:**
  - Optional Web Audio synthesized chimes (toggleable via **Sound ON / Sound** in the top bar) play distinct tones for new kitchen orders, urgent waiter/recovery alerts, pass-ready dishes, and payment requests.

---

## 4. Frontend UI/UX Design Philosophy

PlateBeam v2 is designed around a **"Maître d' Ledger"** visual system—warm, structured, and calm under pressure:

- **Color Palette & Semantic Discipline:**
  - **Surfaces:** Warm **Parchment** (`#FAF7F2`), **Stone** (`#F1EAE0`), and crisp **Paper** (`#FFFFFF`) cards with subtle `1px solid #DED4C6` hairline borders (flat-by-default, avoiding heavy drop shadows).
  - **Frame:** Deep **Walnut** (`#1E1916`) navigation rail and dark KDS canvas.
  - **Semantic Action Colors:** **Brass** (`#B47B2B`) for primary actions and active highlights, **Sage** (`#2D6A4F`) for ready/confirmed/clean states, **Amber** (`#B45309`) for pending/warning states, and **Crimson** (`#B91C1C`) for urgent alerts, allergies, and voids.
- **Typography & Tabular Numbers:**
  - Uses **Inter** for clean UI readability, **Noto Sans Bengali** for crisp Bangla script, and **JetBrains Mono** with `tabular-nums` (`.font-mono-tabular`) for all prices, table numbers, timers, and totals so numbers never jitter when live counters tick.
- **Ergonomics & Mobile-First Flows:**
  - **Diners (`/t/[tableId]`):** Sticky **5-Tab Bottom Thumb-Zone Navigation** (*Menu*, *Cart*, *Status*, *Help*, *Bill*) with live badge counts so guests can navigate one-handed on a smartphone.
  - **Floor Staff (`/staff`):** Large touch targets, clear status badges, and one primary action per table card so waiters never hesitate during a rush.
  - **Accessible Modals:** Uses native HTML `<dialog>` elements with smooth top-layer transitions, backdrop blur, keyboard Escape support, and click-outside dismissal.
