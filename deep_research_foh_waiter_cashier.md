# Deep Research Report: Real-Life FOH & BOH User Flows, Plain-Language Terminology & UI/UX Design

> **Top-Line Summary:** Current labels on `/staff` and `/kitchen` (such as *"FOH Role Console"*, *"86'd"*, *"Course Firing"*, *"Handover"*, *"Walkout"*, *"Join Code"*, *"Bump"*, *"Recall"*, and *"All-Day Batch Counts"*) rely on US hospitality slang and database jargon while exposing rare edge-case tools (`Walkout`, `Move`, `Merge`) on a freshly seated table card. Replacing these with **plain-language English + Bangla (`বাংলা`) labels**, **one state-driven primary action per card**, **3-layer progressive disclosure**, and **role-tailored FOH/BOH flows** makes both surfaces immediately intuitive for real-world small-to-mid restaurant teams.

---

## 1. Audit of Current Screenshot & Jargon (`/staff` & `/kitchen`)

### What Is Wrong in the Current `/staff` Screenshot
1. **Confusing Jargon in Header & Subtitle:** *"FOH Role Console"* and *"course firing, active orders, 86'd alerts & handovers"* use insider acronyms/slang instead of telling a waiter what they actually do here.
2. **Wrong Actions Exposed on a `Seated` Table Card:** A freshly seated table (`Table 01 · Seated · 2/2`) has **no obvious `"Take Order"` button**, yet `Floor & Override Tools` is open showing **`Handover`**, **`Walkout`**, **`Move`**, and **`Merge`**. A waiter on the floor should never see `Walkout` (an extreme edge case) before `Take Order`.
3. **Unclear Terms:**
   - **`Join Code: GG876J`**: Sounds like a video call or game lobby instead of a **Table Order Code** for guests sharing a table.
   - **`Open QR Portal`**: Sounds like an admin link rather than **"Preview Guest Menu"** (and shouldn't clutter the waiter's primary card).
   - **`Handover` / `Walkout`**: Ambiguous without context (*Transfer Table to Another Waiter* vs. *Left Without Paying*).

### Plain-Language Replacement Table (English + Bangla `বাংলা`)

#### Front-of-House (`/staff`)
| Legacy / Confusing Term | Why It Confuses Staff | Recommended Plain-Language (EN) | Recommended Plain-Language (BN / বাংলা) |
| :--- | :--- | :--- | :--- |
| **FOH Role Console** | "FOH" is industry acronym | **Floor & Counter** (or **Waiter View** / **Cashier Desk**) | **ফ্লোর ও কাউন্টার** (**ওয়েটার ভিউ** / **ক্যাশিয়ার ডেস্ক**) |
| **86'd / 86 Item** | US diner slang (`৮৬ (শেষ)` is meaningless in BD) | **Sold Out / Out of Stock** | **স্টক শেষ / পাওয়া যাচ্ছে না** |
| **Course Firing / Fire Course** | Sounds aggressive/literal | **Send Next Course** / **Cook Mains Now** | **পরবর্তী কোর্স পাঠান** / **মেইন ডিশ রান্না শুরু করুন** |
| **Join Code** | Sounds like Zoom/gaming | **Table Code** *(for guests)* | **টেবিল কোড** |
| **Handover** | Could mean food, cash, or table | **Transfer Table** *(change waiter)* | **ওয়েটার পরিবর্তন / টেবিল হস্তান্তর** |
| **Walkout** | Confused with staff leaving or takeout | **Left Without Paying** | **বিল না দিয়ে চলে গেছে** |
| **Floor & Override Tools** | Vague technical catch-all | **Table Actions** *(Move / Combine / Transfer)* + **Manager Only** *(Void / Walkout)* | **টেবিল অ্যাকশন** + **ম্যানেজার অনুমোদন** |

#### Back-of-House Kitchen & Bar (`/kitchen`)
| Legacy / Confusing Term | Why It Confuses Staff | Recommended Plain-Language (EN) | Recommended Plain-Language (BN / বাংলা) |
| :--- | :--- | :--- | :--- |
| **All Stations (Expo)** | "Expo" is unfamiliar slang | **All Stations (Pass / Master)** | **সব স্টেশন (মাস্টার স্ক্রিন)** |
| **Bump** | Unclear what "bumping" does | **Done / Ready** | **রেডি / সম্পন্ন** |
| **Undo (Bump)** | Unclear if it deletes the order | **Undo Ready** *(5s banner)* | **আগের অবস্থায় ফিরান** |
| **Recall History** | Sounds like product recall | **Completed Orders** → **Bring Back** | **সম্পন্ন অর্ডার** → **স্ক্রিনে ফিরিয়ে আনুন** |
| **All-Day Batch Counts** | "All-Day" sounds like daily sales | **Total to Cook Now** *(Batch Summary)* | **মোট রান্নার তালিকা** |
| **Held Courses (Do Not Fire Yet)** | "Fire" is confusing | **Waiting (Hold for Waiter)** → **Cook Now** | **অপেক্ষায় আছে (ওয়েটারের সিগন্যালের জন্য)** → **এখনই রান্না করুন** |
| **Refire** | Unclear vs. new order | **Remake (Priority)** | **পুনরায় তৈরি করুন (জরুরি)** |

---

## 2. Complete Real-Life FOH User Flows (`/staff`)

Small-to-mid-size restaurants typically run in **Lean Crew Mode** (Waiters handle tables + food running + table cleaning; Cashier sits at the desk), while larger venues use **Full Brigade Mode** (dedicated Host, Runner, Busser).

### Flow 1: Guest Arrival → Seating → Ordering (Waiter or QR)
1. **Guest Arrives:** Host (or Waiter in Lean Mode) taps an **Available** table → enters **Guest Count** (`2`, `4`, etc.) → optionally picks a Waiter → taps **Seat Guests**. Table becomes **Seated**.
2. **Waiter-Led Order:** Waiter taps **`Take Order`** on the table card → picks items + required modifiers (e.g., *Less Spicy / কম ঝাল*) + allergy notes → optionally marks Mains as **Hold for Later** → taps **`Send to Kitchen`**.
3. **Guest QR Order (Alternative):** Guest scans the tabletop QR (entering the 6-char **Table Code** if joining an active table). In restaurants that verify QR orders first, it appears as **`Review Guest Order`** for the waiter/cashier to approve with 1 tap.

### Flow 2: Kitchen Cooking → Serving Ready Food
1. When Kitchen taps **`Done / Ready`**, the table card highlights in green/amber with a chime and badge: **`Food Ready at Pass`**.
2. In **Lean Crew Mode**, any free waiter taps **`Claim & Serve`** (so two waiters don't walk to the pass for the same dish) and delivers it to the table, marking it **Served**.

### Flow 3: Modifying / Cancelling Items & Allergies
1. **Before Kitchen Starts:** Waiter can edit or **`Remove Item`** freely.
2. **After Kitchen Fired:** Waiter chooses **`Cancel Item (Not Made)`** or **`Remove from Bill (Already Made)`**, picks a reason (*Guest changed mind*, *Wrong entry*), and enters **Manager PIN** if required. Kitchen gets an immediate update alert.
3. **Allergies:** Severe allergies show a high-contrast red/yellow banner on both Waiter and Kitchen cards and require explicit acknowledgment before serving.

### Flow 4: Bill Request → Cashier Desk → Payment & Portable POS Machine
1. **Bill Request:** Guest or Waiter taps **`Request Bill`** and chooses payment type: **Cash**, **Card (Portable POS Machine)**, **Mobile Wallet (bKash / Nagad / Rocket)**, or **Split Bill**.
2. **Cashier Desk Queue:** The Desk Cashier immediately sees the request, prints the thermal **Mushak 6.3 (`মূসক-৬.৩`)** bill, and stages a **Portable POS Machine** (`POS-1 DBBL`, `POS-2 City Bank`) if Card was chosen.
3. **Portable POS Custody ("Who Has POS #2?"):** Cashier taps **`Assign POS-1 → Karim (Table 4)`**. Live custody bar tracks how long the terminal has been away (`3m`, overdue alert at `> 5m`) until returned to the desk.
4. **Payment Confirmation:**
   - **Cash:** Desk cash logs to **Cashier Drawer**; tableside cash logs to **Waiter Cash-in-Hand** for end-of-shift **Blind Closeout** (counting cash before seeing expected totals).
   - **Card:** Waiter returns the portable POS machine + merchant slip; Cashier marks **Card Paid**.
   - **MFS (`bKash` / `Nagad` / `Rocket`):** Cashier verifies exact BDT arrival on the Merchant App/SMS (never trusting a customer's screenshot alone) and enters the **`TrxID`** to settle.

### Flow 5: Table Turnover & Edge Cases
- **Table Reset:** Once paid, table enters **`Needs Cleaning`**. Any waiter (Lean Mode) or Busser (Brigade Mode) clears plates and taps **`Mark Table Clean`** → **`Available`**.
- **Shift Change:** Waiter taps `••• Table Actions` → **`Transfer Table`** to move open tables to the incoming waiter without re-firing kitchen tickets.
- **Move / Combine Tables:** Under `••• Table Actions` → **`Move Table`** or **`Combine Tables`** (updates KDS table numbers automatically).
- **Guest Left Without Paying:** Under `••• Table Actions` → **`Manager Only`** → **`Left Without Paying`** (requires Manager PIN + note, logs to loss ledger).

---

## 3. Complete Real-Life BOH User Flows (`/kitchen`)

Supports **Lean Kitchen (1–2 cooks on 1 Master screen)** and **Station Kitchen (Hot Kitchen / Grill / Fry + Bar / Tea-Coffee Counter + Pass / Master)**.

### Flow 1: New Order Arrives → Prep & Timer Urgency
1. Waiter or QR submits order → items route automatically to **Hot Kitchen** or **Bar / Beverage**.
2. KDS plays an **audible chime** and shows a card with Table #, Elapsed Timer (**Green** on-time → **Amber** warning → **Red + `LATE` badge**), grouped items (`2x Chicken Tikka`), and high-contrast allergy boxes.
3. Top strip **`Total to Cook Now`** summarizes identical items across all active orders (e.g., `4x Burger`, `6x Fries`) so cooks batch-prepare efficiently.

### Flow 2: Cooking → Ready at Pass → Alerting Waiter
1. Cook taps individual items as finished or taps the large bottom **`Done / Ready`** button (`>= 80px` tall for wet/gloved hands).
2. In multi-station kitchens, the **All Stations (Pass)** view shows checkmarks per station so the Head Chef knows when the whole table is ready to serve.
3. Waiter immediately receives a silent floor alert (`Table 4 Ready`).

### Flow 3: Staggered Courses (Starters First, Mains Later)
1. Starters appear in the active queue immediately.
2. Mains marked "Hold" sit in a muted/collapsed **`Waiting (Hold)`** section so cooks don't drop them early.
3. When the waiter taps **`Cook Mains Now`** on `/staff` (or Head Chef taps **`Cook Now`** on `/kitchen`), the card moves to the active queue with a fresh `00:00` timer and chime.

### Flow 4: Out-of-Stock Mid-Service, Undo & Remakes
- **Out of Stock:** Cook taps **`Out of Stock`** on an item → immediately disables it on `/staff` and `/t/[tableId]` QR menus and alerts waiters.
- **Accidental Tap:** A 5-second **`Undo Ready`** banner appears immediately; for older tickets, open **`Completed Orders`** → **`Bring Back`**.
- **Dropped / Wrong Dish:** Waiter or Head Chef triggers **`Remake (Priority)`**, pinning an urgent `REMAKE` badge to the top of the station queue.

---

## 4. Frontend UI/UX Design Specification

### A. `/staff` FOH Console Redesign (State-Driven, Zero-Clutter)
1. **Role & Mode Header:**
   - Replace *"FOH Role Console"* with clear role-aware title: e.g., **Waiter Floor View** (`ওয়েটার ফ্লোর ভিউ`) or **Cashier Desk** (`ক্যাশিয়ার ডেস্ক`), plus a **Lean Crew / Full Brigade** switch for managers.
2. **Table Card Anatomy (3-Layer Progressive Disclosure):**
   - **Top Row:** Large `Table 01` + Zone chip (`Window`) + **Status Pill** (Color + Icon + Plain Text).
   - **Meta Row:** `2 Guests · Karim · 12m · ৳1,450` (and `Table Code: GG876J` tucked subtly or inside `•••` menu).
   - **Single Primary Action Button (State-Driven):** Never show multiple competing buttons on the card face:
     - `Available` → **`Seat Guests`**
     - `Seated (No Order)` → **`Take Order`** *(or **`Review QR Order`** if pending)*
     - `Ordered / Preparing` → **`Add Items`** *(shows live kitchen progress)*
     - `Food Ready` → **`Claim & Serve`** *(highlighted green/amber)*
     - `Served / Dining` → **`Request Bill`**
     - `Bill Requested` → Waiter sees **`Waiting for Cashier / Collect Payment`**; Cashier sees **`Print Bill & Settle`**
     - `Needs Cleaning` → **`Mark Table Clean`**
   - **Collapsed `••• Table Actions` Menu (Closed by Default!):**
     - *Secondary Actions:* `View Guest QR / Code`, `Split Bill`, `Move Table`, `Combine Tables`, `Transfer to Another Waiter`.
     - *Manager Only (Bottom, Muted Danger):* `Cancel Sent Item`, `Discount / Comp`, `Left Without Paying`.
3. **Cashier Desk Additions:**
   - **Bill-Print & Settlement Queue** at top (`Table 4 · Card POS Requested · Print Mushak 6.3`).
   - **Portable POS Machine Bar** (`POS-1 DBBL: With Karim · T4 · 3m` | `POS-2 City: At Desk`).
   - **MFS `TrxID` Input** inside the settlement modal for `bKash / Nagad / Rocket`.

### B. `/kitchen` KDS Redesign (High-Contrast, Wet-Hand Ergonomic)
1. **Dark-First High-Contrast Mode (7:1+ Contrast):** Deep charcoal surface (`#141210`) with crisp `#FAF6F0` text so glare from stainless steel / kitchen lights never washes out tickets.
2. **Oversized Distance Typography (`Noto Sans Bengali` + `Plus Jakarta Sans`):**
   - Table # & Timer: `28px–36px` bold
   - Dish Name & Quantity (`2x`): `22px–26px` semi-bold (with `1.45` line-height for Bangla script)
   - Modifiers & Allergies: `16px–18px` bold, severe allergies in inverted red/yellow box
3. **Zero-Jargon Controls:**
   - Top Station Filter: **`All Stations (Pass)`** | **`Hot Kitchen`** | **`Grill & Fry`** | **`Bar & Drinks`**
   - Pinned **`Total to Cook Now`** strip (batch counts)
   - Collapsed **`Waiting (Hold)`** drawer with **`Cook Now`**
   - Full-width `>= 64px` **`Done / Ready`** button on every card + **`Completed Orders`** (`Bring Back`) + **`Out of Stock`** drawer.

---

## 5. Sources & Remaining Gaps
- **Sources:** [Toast POS Docs](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHwsp7D-gE1Z7mbo5Rgpwm7WRrDYQ52MaK4q68dbEVl0CWr8mkUXRV629dOcmP6HLjdjFWXH5DXpXlCtdZ_4tDjpG7SqDv547f2F-Wm-VLlHPHCZ1ypc4ochBKrF8MnxAaFKOVlyHe0t01vPjyMeA==), [Square KDS & Restaurants](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGl6mv2e451qfpYHIqYEDfvQdp6U_aQZo7JCOZpHuonsZ9SruQtf82zdN8zQZlIzCkZUbg6ShFWmGG0CkIJL7miQVSqHTeRAIwOAaAorRGyYqrF296XKT5pphDdH97yVA4sge7Yv29H3nBJJqMFCNRMG5JebWzyQGljkkiWf6d4MEH6), [Lightspeed Restaurant](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGYOYQIdl4Bbklk4sSXAAh5Qer0UMok77t9_Qt2s1MFqFLri1PLvyhNnuB3fmXgv_XTpLckgEpfHty32dqJtmOz-IJc0schOm-sj0QBuN3wXkos2IFYBgl6hZRECC8GJDz4StgKx8Ykd-cwfvgc6V3tUfD305l_aLNCvG99H2kt109bPjwccs_5nImnbfKXe2As8zGfOElYOHlcVhAjti4aKZ5OEXH3jDgIS6tYzA==), [Petpooja](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEPX8IFhi_9TzSwWfp-IJFwif-uaKaF-WtZOPgEYtb0UNg7FPIOCSNf70WJp2ZwWvJfc-HicMMq-mYPufmMYqlcZZdcZ6AcLtwny4jfVGuGinN22E0CY9-v-w_5LXnNVwNsvDc0Ruqfcw8LMMkRH4KmSJEi1-CTSafTCep7-k8NL-GUeo9uu1UzifaHzWfM_wy9), [Fresh KDS](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQH3zJtatyhki15nMYBB8uqSD1bQw_G885JIf5dymrxTdkSkEz7iPjnKF6pbcidY1NJc3D-dOtMotVdFlU4PFHHafqoZZTL-vfTmDFiYVebFJnzaTxWeX8cqkfk640IId2pvHVZC3l4=), [Rosuii](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEqJmeEV6QNoTENvsNYOZIsa87wDStnyhWeHZ_nzwctWhl3aNH4d0zm78EScBRjOcCMIkS2wkQFaWglTQ733CZemuTZEHIjtvcKc-BLb0sSpQAFy8gaX2JBPFui80slewo=), [ZAB POS](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFj0DiAoVXJX-F9ki0QkRf68aW87wmpPkUEbIyHWvxaetJcBxvTY27ERPc5FlzsyZVqXxFWI2wTqqcTc6FjtVg2k7-Ay8q_xp5RguRk6zBI7g_ft4OEq9AcNjHtHjNmTuzhVnQFbe7hQwbTbXKb3gfZ), [SSLCommerz](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGUn6-la7Bi56GEC6V9O0sCjUG1gWgf9rBfvPh3jHOnsibHVpKT-GR3zqxtzgC8_9qY8x7PYBNUGTJ-08ARwGUcDqbIZhDrR6mCsXZPdVFPgieIdx7u0cY=), [The Daily Star (VAT)](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHMDxqUlrpvVwE6I2lGDqrEUaauh6kYnphs5Po5DHnhak9LSI8vZfDdznjlra4-xg7QAf3JRk2ERirEPTMDgih3BknI9vqDEJVSSXe4NOhGkyik4fBbXrgokUruKTPHdiItPKh8i1QgpcOiNrp7zoxfip-6CmfUbVM_Gu8678KZUMB0hYMNKgAGacMnAvxuGfBKNMvfz9OH), [KDS UX Case Study](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGGEXb5ASgb3eAFy28FhgY8Yq11JfM9Ab4JrZIIaGPH2TFCLiV1M3rXkz5btR6NaKtM9qYzzbKpRiyV59t8I1NIgUrbpMjEgfRxeQUANi5M_Sg_aT7nkmIDdPpthiFjMO1zJaGYMhqAjRUkFFJPNK22sbiVFOSif5DCfoqYfk3j1O7z1XzZ1OxPm7tbCDvCMMGMLZEn2tXYWyU1YNpuhBbkW7_cCG9U).
- **Remaining Gaps:** Exact FY2025–26 NBR SRO gazette text for any 10% AC restaurant sub-tier; local USB/serial specs for NBR EFD/SDC devices; empirical 2:1 vs 3:1 shared portable POS terminal lag benchmarks.
