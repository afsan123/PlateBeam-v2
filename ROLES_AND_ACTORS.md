# PlateBeam v2 — System Roles & Actors Report

This document outlines all user roles and operational actors currently modeled in **PlateBeam v2**, their corresponding web surfaces, state transitions, and responsibilities.

---

## Summary Table

| Role / Actor | Primary Surface | Authentication / RBAC | Core Responsibilities |
| :--- | :--- | :--- | :--- |
| **Customer / Diner** | Customer QR Portal (`/t/[tableId]`) | None (table-bound via QR URL) | Table check-in, guest count entry, ordering, waiter calls, 3-way bill settlement |
| **Waiter** | Staff Live Dashboard (`/staff`) | Shared `/staff` surface | Respond to waiter calls, attend tables, serve ready food, bring cash receipts or POS machine |
| **Kitchen Staff** | Staff Live Dashboard (`/staff`) | Shared `/staff` surface | Receive incoming orders, advance preparation (`ordered` → `preparing` → `ready`) |
| **Host / Floor Staff** | Staff Live Dashboard (`/staff`) | Shared `/staff` surface | Monitor guest arrivals, track table occupancy, clear/reset paid tables |
| **Cashier / Counter Staff** | Staff Live Dashboard (`/staff`) | Shared `/staff` surface | Monitor payment requests, confirm Cash/POS/Digital settlements |
| **Restaurant Operator / Admin** | QR Directory (`/`) & Staff Dashboard (`/staff`) | Shared surface | Configure restaurant name & currency (`BDT`/`USD`), manage/print table QR links |

---

## Detailed Role Breakdown

### 1. Customer / Restaurant Diner (Solo or Group)
- **Surface:** Customer QR Portal ([src/app/t/[tableId]/page.tsx](file:///home/syed/Workspace/PlateBeam-v2/src/app/t/%5BtableId%5D/page.tsx), [src/components/CustomerTablePortal.tsx](file:///home/syed/Workspace/PlateBeam-v2/src/components/CustomerTablePortal.tsx))
- **Entry Point:** Scans the physical tabletop QR code, which opens `/t/<tableNumber>` with the table pre-selected.
- **Capabilities & Actions (`usePlateBeamStore`):**
  - **Table Onboarding (`checkInTable`):** Selects or enters the number of guests at the table (e.g., 2 or 4 guests), triggering a real-time `arrival` notification for staff.
  - **Menu Browsing & Ordering (`placeOrder`):** Browses categories (`Starters`, `Mains`, `Grills`, `Beverages`, `Desserts`) and submits orders, triggering an `order` notification.
  - **Waiter Assistance (`callWaiter`):** Requests table service at any time, creating a `WaiterCall` and triggering a `waiter_call` notification.
  - **Live Tracking:** Views live table and order progression (`seated` → `ordered` → `preparing` → `ready` → `served` → `payment_requested` → `paid`).
  - **Checkout (`requestPayment`):** Settles the bill using one of three supported methods:
    - **Cash:** Requests a printed receipt at the table.
    - **POS Machine:** Requests a waiter to bring the card terminal to the table.
    - **Digital:** Completes a simulated in-portal payment.

---

### 2. Restaurant Staff & Kitchen (Unified Staff Surface)
All staff workflows are currently unified under the **Staff Live Dashboard** ([src/app/staff/page.tsx](file:///home/syed/Workspace/PlateBeam-v2/src/app/staff/page.tsx)), which supports four distinct operational roles:

#### A. Waiter (Assigned per Table via `assignedWaiter`)
- **Triggers Received:** `arrival`, `order`, `waiter_call`, and `payment_request` notifications.
- **Capabilities & Actions:**
  - Acknowledges and resolves **Call Waiter** alerts (`updateWaiterCall`: `pending` → `acknowledged` → `resolved`).
  - Attends tables after guest check-in or order placement.
  - Marks `ready` orders as `served` (`advanceOrderStatus`) when delivering food to the table.
  - Handles physical checkout handoffs by delivering receipts for **Cash** or bringing the card terminal for **POS Machine** requests.

#### B. Kitchen Staff
- **Triggers Received:** Incoming `order` notifications and active orders in `ordered` status.
- **Capabilities & Actions:**
  - Advances order preparation lifecycle (`advanceOrderStatus`): `ordered` → `preparing` → `ready`.

#### C. Host / Floor Staff
- **Triggers Received:** Real-time `arrival` notifications (e.g., `Table 2 — 4 Guests arrived`).
- **Capabilities & Actions:**
  - Monitors table occupancy across `All Tables`, `Active`, and `Billing` filter tabs.
  - Resets settled tables back to `available` (`resetTable`) after payment confirmation.

#### D. Cashier / Counter Staff
- **Triggers Received:** `payment_request` and `payment_confirmed` notifications.
- **Capabilities & Actions:**
  - Reviews payment method (`cash`, `pos`, `digital`), amount, and receipt/reference details (`PaymentRequest`).
  - Confirms bill settlement (`confirmPayment`), transitioning payment status from `requested` to `confirmed` and table status to `paid`.

---

### 3. Restaurant Operator / Admin
- **Surface:** QR Table Directory ([src/app/page.tsx](file:///home/syed/Workspace/PlateBeam-v2/src/app/page.tsx)) & Staff Dashboard settings ([src/app/staff/page.tsx](file:///home/syed/Workspace/PlateBeam-v2/src/app/staff/page.tsx))
- **Capabilities & Actions:**
  - Configures restaurant display name (`setRestaurantName`) and active currency (`setCurrency`: `BDT` or `USD`).
  - Views and accesses QR codes and direct table links (`/t/1` through `/t/8`) for tabletop deployment and testing.

---

## Current Access & Architecture Notes
- **Unified Staff View:** There is currently no separate login or role-based access control (RBAC) separating Waiter, Kitchen, Host, Cashier, and Operator—all staff actions live in `/staff` and `/`.
- **Real-Time Sync:** Actions across Customer and Staff actors synchronize via Supabase Realtime (when configured) or automatically fall back to `BroadcastChannel` + `localStorage` ([src/lib/store.ts](file:///home/syed/Workspace/PlateBeam-v2/src/lib/store.ts)).
