# PlateBeam v2 — Complete Production System Blueprint

> **Top-Line Summary:** PlateBeam v2 evolves from a single-table QR ordering & unified staff dashboard MVP into a **4-surface, 12-actor, session-locked restaurant operating system** covering Guest QR Dining, Front-of-House Floor Service, Multi-Station Back-of-House KDS/Bar, and Operator/Financial Governance. Every real-world failure mode—table hijacking, multi-phone group tabs, staggered coursing, allergen isolation, 86 cascades, mid-meal shift handovers, split/mixed-tender billing, blind cash closes, void/comp fraud, and Wi-Fi/ISP outages—is handled with explicit state machines, immutable audit logs, and human-in-the-loop overrides.

---

## 1. Audit of the Current MVP System

Based on [ROLES_AND_ACTORS.md](file:///home/syed/Workspace/PlateBeam-v2/ROLES_AND_ACTORS.md), [PRODUCT.md](file:///home/syed/Workspace/PlateBeam-v2/PRODUCT.md), and [types.ts](file:///home/syed/Workspace/PlateBeam-v2/src/lib/types.ts):

### What Works Well Today
- **Zero-friction QR entry:** `/t/[tableId]` locks the physical table immediately and only asks for guest count (`checkInTable`).
- **Explicit 3-way billing:** First-class support for **Cash** (with receipt request), **POS Machine** (waiter brings terminal), and **Digital** (simulated in-portal payment).
- **Live event loop:** Customer actions emit typed notifications (`arrival`, `order`, `waiter_call`, `payment_request`, `payment_confirmed`) to `/staff` via Supabase Realtime or `BroadcastChannel` + `localStorage` fallback.

### Critical Gaps Between Current MVP & Production Restaurant Reality
1. **No RBAC or Surface Separation:** Waiter, Kitchen, Host, Cashier, and Operator share one `/staff` screen ([src/app/staff/page.tsx](file:///home/syed/Workspace/PlateBeam-v2/src/app/staff/page.tsx)) with no PIN auth, no KDS station view, and no Admin/Audit separation.
2. **Static Table URLs (`/t/1`–`/t/8`) Without Session Tokens:** Anyone outside the restaurant who bookmarks `/t/2` can view or inject orders remotely (**table hijacking** / stale session risk).
3. **Single-Device Cart:** No multi-phone group ordering, seat-level tagging, or shared-item splitting.
4. **Missing Kitchen & Menu Depth:** `MenuItem.available` exists in [types.ts](file:///home/syed/Workspace/PlateBeam-v2/src/lib/types.ts), but lacks live BOH "86" toggles, recipe cascades, modifiers, course tags, and structured allergen isolation.
5. **Happy-Path Only:** Lacks reservation/waitlist locks, `dirty`/`bussing` turnover states, table transfer/merge, order undo/override windows, split & mixed-tender billing, VAT/service charge/tips, blind cash drawer closes, and offline/printer failover.

---

## 2. Complete Role & Actor Architecture (4 Surfaces, 12 Actors)

### Surface A: Customer QR Portal (`/t/[tableId]`)
1. **Customer / Diner (Solo or Group Leader & Tablemates)**
   - Joins active `TableSession` via QR + session token/PIN.
   - Collaborates on a shared table cart with `seat_number` / guest nickname tags.
   - Selects required/optional modifiers, course preferences, and severe allergen alerts.
   - Sends structured **Call Waiter** requests (*Water*, *Cutlery*, *Napkins*, *Assistance*, *Bring POS*).
   - Uses 45-second self-cancel window (pre-prep) or requests staff modification post-fire.
   - Settles full, equal-split, or item-split bills via **Cash**, **POS Machine**, or **Digital** (with tip, VAT, service charge, and digital receipt).

### Surface B: Front-of-House Staff Console (`/staff`)
2. **Host / Greeter**
   - Manages floor map, waitlist SMS/WhatsApp queue, and reservations (`RESERVED_LOCKED`, `no_show_grace_minutes`).
   - Activates `TableSession` on seating, edits `guest_count`, merges/transfers tables, and prevents seating at `DIRTY`/`BUSSING`/`CLEANING` tables.
3. **Waiter / Server**
   - Assigned to sections/tables (`assigned_server_id`).
   - Receives real-time `arrival`, `waiter_call` (with reason badge), and `READY_AT_PASS` alerts.
   - Fires held courses (`Course 2: Mains`), serves `ready` dishes, handles Cash receipts and POS terminal handoffs, and executes **Mid-Meal Shift Handovers** (`HandoverLog`).
4. **Food Runner**
   - Works from Expo-verified pass tickets.
   - Confirms `seat_number` and `runner_allergy_ack_at` for allergen-isolated plates before delivery.
5. **Busser**
   - Receives `DIRTY` alerts upon physical guest departure (separate from `PAID` status).
   - Drives reset workflow: `DIRTY` → `BUSSING` → `CLEANING` → `READY`, logging exact `turn_time_seconds`.
6. **Cashier / FOH Lead**
   - Manages `cash_drawer_session` (opening float, Paid-In/Paid-Out petty cash, mid-shift safe drops, blind close).
   - Processes multi-tender & split-bill settlements, confirms Cash/POS/Digital payments, and runs X-Reports.

### Surface C: Back-of-House KDS & Bar (`/kitchen` & `/bar`)
7. **Line Cook / Station Chef (Grill, Fry, Salad/Cold, Dessert)**
   - Views station-filtered tickets only, with condensed modifiers, high-contrast allergy banners, and **"All-Day" production batch counts** (excluding `HELD` courses).
   - Tracks SLA color timers (Green → Amber → Red) and bumps items with a 10–15s wet-hand Undo buffer.
   - Triggers 1-tap **86 (Out-of-Stock)** on depleted items/ingredients.
8. **Bartender / Beverage Station (Bar KDS)**
   - Operates on fast sub-minute–3m SLAs with identical-item grouping (`3x Mango Lassi`), separating immediate welcome drinks (`Course 0/1`) from main-course paired drinks.
9. **Expediter (Expo)**
   - Monitors consolidated table roll-up across all stations (Bar + Grill + Fry + Cold).
   - Controls Hold/Fire course pacing, verifies allergen isolation, triggers `PRIORITY / REFIRE` or `REMAKE` tickets (with waste reason codes), and releases complete orders to Food Runners.

### Surface D: Restaurant Operator & Admin (`/admin`)
10. **Shift Supervisor / Floor Manager**
    - Holds individual **Manager PIN / NFC Badge** for overrides: post-fire voids, comps, open-price items, service charge removal, check reopening, walkout write-offs, and EOD drawer force-closes.
11. **Menu & Inventory Manager**
    - Manages menu items, combos, modifiers, **Daypart schedules** (Breakfast/Lunch/Dinner/Happy Hour), and **Recipe BOMs** (Bill of Materials with yield/trim loss % and auto-86 thresholds).
12. **General Manager / Owner & Accountant / Auditor**
    - **GM / Owner:** Multi-branch oversight, Menu Engineering Matrix (*Stars / Plow-horses / Puzzles / Dogs*), Speed-of-Service (SOS) analytics, tip-pooling policy compliance, and Business Day Cutoff config (e.g., 04:00 AM).
    - **Accountant / Auditor:** Strictly **read-only** global access to immutable `audit_log`, `z_report`, GL/tax/COGS exports, and tip-dispute resolution records (**Segregation of Duties**—no FOH cash/POS mutation rights).

---

## 3. Comprehensive Real-Life Restaurant Scenarios & Edge Cases

### Domain A: Arrival, Seating & Table Security
| Scenario / Edge Case | What Goes Wrong in Naive Systems | PlateBeam v2 Production Solution |
| :--- | :--- | :--- |
| **1. Table Hijacking / Prank Scans** | Static `/t/2` URL is bookmarked or shared; outsiders place fake orders remotely. | Static QR resolves to a dynamic `TableSession` with a rotating `session_token` / short-lived activation PIN unlocked when Host/Waiter seats the table (plus optional venue Wi-Fi/geofence check). |
| **2. Walk-in Scans a Reserved Table** | Walk-in sits at an empty table reserved in 25 minutes and orders a 3-course meal. | QR checks `upcoming_reservation_at`; either blocks ordering (*"Reserved at 7:00 PM — please see Host"*) or enforces a host-approved time-boxed `turn_deadline_at`. |
| **3. Reservation No-Show** | Table stays locked while walk-in guests wait at the door. | Configurable `no_show_grace_minutes` (e.g., 15m) alerts Host to tap **"Release Table to Walk-In"**, clearing the lock and opening a fresh `TableSession`. |
| **4. Walk-in Scans Dirty / Unbussed Table** | Previous party left; new guests sit before sanitation and immediately order. | `table_status` in `DIRTY`/`BUSSING`/`CLEANING` locks QR ordering with *"Table is being prepared — a host will be right with you"* and pings Busser/Host. |
| **5. VIP & Allergy Inheritance** | Reservation has *"Severe Peanut Allergy"* or *"Anniversary VIP"*, but guest orders via QR without telling a server. | Binding `reservation_id` to `TableSession` inherits `vip_flags` and `crm_allergen_flags`, firing an immediate FOH VIP/allergy alert and pre-applying KDS red flags. |
| **6. Party Grows or Moves Tables** | 2 guests become 5, or guests move from indoor Table 2 to patio Table 7 mid-meal. | **Edit Guest Count**, **Table Transfer** (moves open `Check` + `KOT` history to Table 7 without re-firing kitchen), and **Table Merge** (`T3 + T4` unified `MasterTableSession`). |

### Domain B: Ordering, Group Collaboration & Menu Edge Cases
| Scenario / Edge Case | What Goes Wrong in Naive Systems | PlateBeam v2 Production Solution |
| :--- | :--- | :--- |
| **7. One-Phone Bottleneck** | 4 friends pass one phone around the table to order. | Multiple devices scanning the same table QR join the same live `TableSession` **"Group Cart"**, tagging items by `seat_number` or guest name. |
| **8. Staggered Waves / Course Pacing** | Drinks, starters, and mains arrive in chaotic order or print 3 disconnected tickets. | All sub-orders attach to one `TableSession` with course tags (`Course 0/1/2/3`). Course 1 auto-fires; Mains stay `HELD` until Expo/Waiter fires them. |
| **9. Modifiers & Severe Allergies** | Buried modifiers cause incomplete orders; free-text *"no nuts"* is missed in a rush. | Flat modifier sheets with explicit `Required` badges, structured allergen chips (`GF`, `VG`, `NUTS`), and high-contrast `SEVERE_ALLERGY` flags requiring Expo/Runner acknowledgment. |
| **10. In-Flight 86 Race Condition** | Diner taps Checkout milliseconds after kitchen runs out of Salmon. | Server-side atomic availability check rejects/flags 86'd items before ticket creation; any already-fired ticket alerts Expo/Waiter for guest substitution. |
| **11. Ingredient-Cascade 86** | Kitchen runs out of Brioche Buns, but 4 burger SKUs remain orderable on QR. | Recipe BOM links ingredients to menu items; 86'ing Brioche Buns automatically 86's all dependent burgers (and prevents unsafe ingredient swaps without allergen review). |
| **12. Mid-Cart Daypart Crossing** | Guest opens Breakfast QR menu at 10:58 AM and checks out at 11:03 AM (Lunch active). | `daypart_schedule` enforces explicit grace-window policy (`grace_window_minutes`) or prompts cart revalidation before firing unavailable items to KDS. |
| **13. Ordering After Bill Requested** | Guest A requests the bill while Guest B adds a dessert on their phone. | Entering `PAYMENT_PENDING` locks self-service cart additions (*"Bill requested — ask your server or tap to reopen tab"*). |

### Domain C: Kitchen (KDS), Bar & Expediter Edge Cases
| Scenario / Edge Case | What Goes Wrong in Naive Systems | PlateBeam v2 Production Solution |
| :--- | :--- | :--- |
| **14. Station Finish-Time Mismatch** | 4-min Fries sit cold for 14 minutes waiting on an 18-min Steak. | **Reverse-Timing / Pacing:** KDS computes `target_ready_at` from slowest course item and holds fast stations in `SCHEDULED` until `target_ready_at - item_prep_time` (recalculating dynamically if Grill lags). |
| **15. Bar vs. Kitchen Split-Timing** | Welcome cocktails are held with mains, or dinner wine is poured 20 minutes early. | Pre-dinner drinks route immediately (`Course 0/1`), while paired dinner drinks sync with main-course pacing. |
| **16. Held Courses Polluting Batch Counts** | Cooks drop 10 steaks early because `HELD` Course 2 items appear in "All-Day" totals. | **"All-Day" Production Panel** aggregates only `FIRED`/`IN_PREP` items, respects modifier variants (`Spicy` vs `Plain`), and isolates allergen-marked items from shared batches. |
| **17. Mid-Ticket Edits / Voids** | Customer/server modifies an item after firing; KDS silently drops or duplicates ticket. | Immutable `order_item_id` (UUID) + `version` diffing flashes `[MODIFIED: Table 4]` with inline strikethrough and audible chime. |
| **18. Accidental Wet-Hand Bump** | Bartender or cook with wet hands bumps a 6-item ticket by mistake. | 10–15s **Undo Bump** toast + **Recall History** drawer + optional confirmation on multi-item bumps; Expo retains master visibility until Expo bumps. |
| **19. Wi-Fi Drop / ISP Outage** | Kitchen goes blind during Friday dinner rush when ISP or AP drops. | Hardwired Ethernet/PoE for KDS + local-LAN hub/WebSocket relay; heartbeat monitor auto-fails over to **Backup Thermal Printer** after N seconds, stamping `[PRINTED ON BACKUP]` & idempotency keys to prevent double-cooking on reconnect. |

### Domain D: Front-of-House Coordination & Shift Handovers
| Scenario / Edge Case | What Goes Wrong in Naive Systems | PlateBeam v2 Production Solution |
| :--- | :--- | :--- |
| **20. Mid-Meal Shift Handover** | Outgoing server clocks out while Table 4 is mid-meal; incoming server closes check and steals 100% of tips, or open pre-auth breaks. | Structured `HandoverLog` with outgoing **Open Check Summary**, explicit tip-split rule (full transfer vs. pre-transfer ledger), incoming acknowledgment, and block on merging `PRE_AUTHORIZED` / `PARTIAL_PAID` checks. |
| **21. Overlapping Clock-Ins in Tip Pool** | AM server stays clocked in for non-tipped side-work and accidentally pulls from PM tip pool. | Separate `job_code` (`SERVER` vs `NON_TIPPED_SIDEWORK`) and explicit shift-window binding for tip-pool eligibility. |
| **22. QR Paid ≠ Guests Departed ("Campers")** | Guests pay via QR early and stay 40 minutes; system marks table `AVAILABLE` prematurely. | Separate `check_status = PAID` (`PAID_STILL_SEATED`) from `table_status = DIRTY` (triggered on physical departure), tracking dwell time vs. reset turn time independently. |
| **23. Tip Pooling & Auto-Grat Compliance** | 6 guests open 6 separate 1-person QR tabs to dodge 18% party auto-grat; or managers dip into tip pool. | Evaluate auto-grat on `MasterTableSession.guest_count`; enforce hard `manager_exclusion_enforced` & `tip_credit_claimed` (FOH-only vs BOH-eligible) rules; separate mandatory service charges from voluntary tips for payroll/overtime. |

### Domain E: Billing, Cash Drawer, Fraud & Financial Compliance
| Scenario / Edge Case | What Goes Wrong in Naive Systems | PlateBeam v2 Production Solution |
| :--- | :--- | :--- |
| **24. Shared Dishes & Penny Rounding** | 4 guests split 1 shared platter + individual mains; math leaves ৳1 / $0.01 unassigned or two phones pay for the same item concurrently. | Item-level checkout locking + **"Split the Dish (÷ N)"** allocation; deterministic remainder-penny rule assigns residual cent/taka to final payer or house rounding adjustment. |
| **25. Cross-Register Cash Tendering** | Order opened on QR/Terminal A is paid in Cash at Terminal B, making Terminal A short and Terminal B over. | Bind cash movements strictly to the **tendering `drawer_id`**, never `origin_terminal_id`. |
| **26. Blind Cash Close & Ghost Tabs** | Cashier sees expected cash ($500), counts $520, and pockets $20; or open tabs miss batch capture at midnight. | `blind_close = true` hides `expected_cash` until denomination count is submitted; configurable **Business Day Cutoff** (e.g., 04:00 AM) + pre-EOD gate blocking close on uncaptured tips/paused drawers. |
| **27. Sweethearting, Threshold Splitting & Pin Sharing** | Staff rings a $2 "Open Item" for a $22 meal, splits a $30 void into four $7.50 voids under PIN cap, or uses a shared Manager PIN. | Per-manager PIN/NFC (flagged if manager is clocked out/off-site), cumulative per-check/shift void caps, Open Item restricted with mandatory kitchen ticket + text, and append-only `audit_log` + exception alerts. |
| **28. Walkouts & Post-Close Edits** | Cashier deletes an unpaid walkout check or edits yesterday's closed check, corrupting Z-reports. | Walkouts require **Manager PIN + `WALKOUT` write-off code**; closed business days are immutable—post-close corrections create offsetting adjustment entries in the current open day. |
| **29. Offline Store-and-Forward Card Risk** | Offline-accepted magstripe/manual card declines 2 days later after guest left. | Branch `snf_policy`: EMV Chip/NFC only (`allow_manual_key_in = false`), `max_single_txn_cents` floor limit, and idempotency keys (`T1-104`) to prevent duplicate captures on reconnect. |

### Domain F: Lean-Crew FOH, Portable POS Handoffs & Bangladesh Market Reality (Deep Research Additions)
| Scenario / Edge Case | What Goes Wrong in Naive Systems | PlateBeam v2 Production Solution |
| :--- | :--- | :--- |
| **30. Lean Crew (No Dedicated Runner/Busser)** | Waiter roles assume dedicated runners and bussers exist; waiters miss ready pass tickets or dirty tables pile up. | **Lean Crew Mode** preset on `/staff`: Waiter view surfaces **Ready at Pass (Claim & Serve)** + **Dirty Tables (Team Swarming)** alongside assigned tables, while keeping financial overrides locked to Cashier/Manager. |
| **31. Portable POS Machine Contention ("Who Has POS #2?")** | 8 waiters share 3 bank EDC machines at the desk; servers waste minutes hunting colleagues or queuing at the counter. | **Portable Terminal Pool Tracker (`pos_terminals`)**: Cashier assigns `POS-1..N` (City/BRAC/EBL/DBBL) to `Waiter + Table` on checkout; live custody bar shows elapsed time & overdue alerts (`> 5m`). |
| **32. Bill-Print-to-Payment Lag** | Waiter walks to desk, waits for cashier to pull up check and print, walks back, then repeats for card/cash (5–15m lag). | **Waiter-to-Cashier Bill Queue**: Waiter/diner `Request Bill` (`Cash` / `POS Machine` / `MFS`) alerts Cashier immediately to pre-print the **Mushak 6.3** thermal bill and stage the POS terminal before the waiter arrives. |
| **33. Fake MFS (`bKash`/`Nagad`) Screenshot Fraud** | Diner flashes a forged or pre-captured MFS confirmation screenshot and walks out before cashier checks the merchant phone. | **Cashier TrxID Verification Gate**: Static MFS QR settlements require Cashier to verify exact BDT arrival on the Merchant App/SMS and enter `trx_id` (or auto-settle via Dynamic QR webhook such as SSLCommerz/PortPos). |
| **34. Waiter Cash-in-Hand vs. Central Drawer Mismatch** | Cash collected tableside is rung on a drawerless handheld, causing end-of-shift register over/short confusion. | **Drawer-Strict Tender Routing**: Desk payments post to `Cashier Drawer`; tableside cash posts to `Waiter Cash-in-Hand` and reconciles via a **Blind Closeout** denomination count + single Settlement Slip. |
| **35. Bangladesh NBR VAT & Mushak 6.3 Compliance** | Hardcoded 15% tax fails for 5% standalone restaurants, or thermal bills miss 13-digit BIN / EFD-SDC QR fields. | Configurable **VAT %** (`5%` general / `15%` 3-star+), disclosed **Service Charge**, **13-digit Supplier/Purchaser BIN**, and **Mushak 6.3 (`মূসক-৬.৩`)** + EFD/SDC fiscal QR layout. |
| **36. Bilingual Staff Usability (`বাংলা` / `EN`)** | Floor waiters and cooks struggle with English-only UI and English-only KOT modifiers during rush hours. | Platform-wide **`বাংলা / EN`** toggle (`Noto Sans Bengali`), dual-language KOT modifiers (*কম ঝাল* / *Less Spicy*), `>= 48dp` thumb-zone targets, and color + icon + timer table badges. |

---

## 4. Target System Architecture & Data Model Upgrades

### A. Expanded Table & Order State Machines

```text
Table Lifecycle:
AVAILABLE ──(Host seats / QR check-in)──▶ SEATED ──▶ ORDERED ──▶ PREPARING ──▶ READY ──▶ SERVED
    ▲                                                                                      │
    │                                                                                      ▼
  READY ◀── CLEANING ◀── BUSSING ◀── DIRTY ◀──(Physical departure)── PAID_STILL_SEATED ◀── PAYMENT_PENDING
  (Host/Busser)                       ▲
  RESERVED_LOCKED ──(Grace expired)───┘
```

### B. Core Schema Additions (Extending [001_initial_schema.sql](file:///home/syed/Workspace/PlateBeam-v2/supabase/migrations/001_initial_schema.sql))

1. **Session & Floor Security:**
   - `table_sessions`: `id`, `table_ids[]`, `session_token`, `activation_pin`, `source_type` (`WALK_IN | WAITLIST | RESERVATION`), `reservation_id`, `guest_count`, `turn_deadline_at`, `assigned_server_id`, `status` (`PENDING_ACTIVATION | ACTIVE | PAYMENT_PENDING | PAID_STILL_SEATED | CLOSED`).
   - `table_turn_timestamps`: `seated_at`, `first_order_at`, `check_paid_at`, `departed_dirty_at`, `bussing_started_at`, `cleaning_started_at`, `ready_at`.
2. **KDS, Coursing & Production:**
   - `stations`: `id`, `name` (`grill | fry | cold | dessert | bar_well | expo`), `sla_amber_sec`, `sla_red_sec`, `fallback_printer_id`, `heartbeat_last_seen_at`, `connection_status`.
   - `tickets` & `ticket_items`: `id` (UUID), `idempotency_key`, `course_number`, `course_status` (`held | scheduled | fired | ready_at_pass | bumped | recalled`), `target_ready_at`, `seat_number`, `modifiers_json`, `allergy_severity` (`NONE | PREFERENCE | SEVERE_ALLERGY`), `allergen_tags[]`, `ticket_type` (`standard | refire | remake`), `reason_code`, `expo_verified_by`, `runner_allergy_ack_at`, `version`.
   - `production_components` & `inventory_availability`: BOM mapping + `availability_state` (`AVAILABLE | LOW_STOCK_WARN | MANUAL_86 | AUTO_86 | DAYPART_INACTIVE`).
3. **Financials, Cash Drawer, POS Custody & Tip Compliance:**
   - `checks` & `payment_allocations`: `subtotal_cents`, `vat_cents`, `service_charge_cents`, `discount_cents`, `tip_cents`, `remaining_balance_cents`, `split_mode` (`FULL | EQUAL | BY_ITEM`), `item_lock_map`, `mfs_trx_id`, `supplier_bin`, `purchaser_bin`, `efd_fiscal_qr`.
   - `pos_terminals`: `id`, `label` (`POS-1 DBBL`, `POS-2 City`), `status` (`AT_DESK | WITH_WAITER`), `checked_out_by_staff_id`, `table_id`, `checked_out_at`.
   - `cash_drawer_sessions` & `cash_movements`: `opening_float_cents`, `expected_cash_cents`, `counted_cash_cents` (blind-hidden), `variance_cents`, `waiter_cash_in_hand_cents`, `PAID_IN | PAID_OUT | SAFE_DROP`.
   - `z_reports`: immutable sequential EOD report + `business_date` cutoff + `batch_settlement_id`.
   - `tip_policies` & `handover_logs`: `tip_credit_claimed`, `manager_exclusion_enforced`, `from_server_id`, `to_server_id`, `tip_split_agreement`.
4. **Governance, Audit & Offline Sync:**
   - `user_role_assignments`: `org_id`, `branch_scope[]`, `role_id`, `pin_hash`, `nfc_badge_uid`, `approval_limits_json`.
   - `audit_logs` (append-only): `actor_user_id`, `authorizer_user_id`, `authorizer_clocked_in`, `action_type`, `before_state_json`, `after_state_json`, `delta_amount_cents`, `reason_code`, `occurred_at`.
   - `offline_sync_packets`: `idempotency_key`, `terminal_id`, `local_sequence_id` (`T2-0041`), `sync_status` (`QUEUED | SYNCED | CONFLICT_NEEDS_REVIEW | PAYMENT_DECLINED_POST_HOC`).

---

## 5. Phased Implementation Roadmap (MVP → Production Platform)

| Phase | Target Capabilities | Key Surfaces Impacted |
| :--- | :--- | :--- |
| **Phase 1: Kitchen & Floor Safety** | • Dedicated `/kitchen` KDS with station filters, SLA color timers & 10s Undo Bump<br>• Structured item modifiers, allergy severity tags & Runner allergy ack<br>• Live 1-tap **86 (Out-of-Stock)** sync from KDS/Staff to QR menu<br>• Structured Waiter Call reasons + `DIRTY` → `BUSSING` → `READY` table turnover | `/kitchen` (new), `/staff`, `/t/[tableId]` |
| **Phase 2: Multi-Guest & Floor Resilience** | • Rotating `TableSession` token (anti-hijack) & reservation/waitlist lock<br>• Multi-phone **Group Cart** with `seat_number` tagging<br>• Course Hold/Fire & Reverse-Timing pacing + All-Day batch counts<br>• **Table Transfer / Merge**, 45s self-cancel window & Mid-Meal Server Handover | `/t/[tableId]`, `/staff`, `/kitchen` |
| **Phase 3: Financial Controls & RBAC** | • Split Billing (Equal / By Item / Shared Dish) + Mixed-Tender partial payments<br>• VAT, Service Charge, Tips, Discounts & printable/digital receipts<br>• Blind Cash Drawer Close, Paid-In/Out, X/Z-Reports & Business Day Cutoff<br>• Per-staff **PIN/NFC RBAC**, Manager Override caps & immutable `audit_log` | `/staff`, `/admin` (new), `/t/[tableId]` |
| **Phase 4: Enterprise Operator & Offline-First** | • Recipe BOM costing, yield loss & ingredient-cascade **Auto-86**<br>• Dayparting schedules & Menu Engineering Matrix (*Stars/Dogs*)<br>• Local-LAN KDS hub + Backup Thermal Printer failover + SnF payment policy<br>• Multi-branch franchise RBAC & Read-only Accountant/Auditor portal | `/admin`, `/kitchen`, `/staff` |

---

## 6. Research & Reference Sources
- **FOH, Reservations, Handovers, Table Turn & Tip Compliance:** [DOL FLSA Tip Regulations](https://www.dol.gov/agencies/whd/flsa/tips), Toast POS Check Transfer & Shift Review Docs, 7shifts Tip Pooling & Labor Guides, SundayApp / Forkto Table Turn & Allergy Handoff Patterns.
- **BOH, Multi-Station KDS, Coursing, All-Day & Offline Failover:** Toast KDS Coursing & All-Day Display Docs, Square KDS Station Routing & 86 Sync, Fresh Technology / Oracle Simphony KDS SLA & Printer Failover Architecture.
- **Operator, Cash Drawer, Fraud Prevention, Dayparting & Offline SnF:** Square / Lightspeed / Toast Blind Close & Z-Report Workflows, Restaurant Void/Comp Exception Auditing, Store-and-Forward EMV Liability Policies.
