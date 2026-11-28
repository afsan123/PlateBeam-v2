# Design System — PlateBeam v2

<!-- impeccable:design-schema 1 -->

## Visual World

**Maître d' Ledger** (`seed:15479932b53ccecc`) — Inspired by brass-and-walnut restaurant podium ledgers. Warm parchment work surfaces framed by a deep walnut navigation rail, crisp white ledger cards with hairline borders, and burnished brass, forest sage, and crimson service states.

## Tokens

| Token | Value | Role |
|---|---|---|
| `--pb-walnut` | `#1E1916` | Primary navigation rail, table-locked mobile header, primary dark ink |
| `--pb-walnut-soft` | `#2C2520` | Subtle dark surface controls inside the walnut rail |
| `--pb-parchment` | `#FAF7F2` | Main work-area ground |
| `--pb-stone` | `#F1EAE0` | Secondary surface, timeline strips, table-available badges |
| `--pb-paper` | `#FFFFFF` | Ledger cards and menu item rows |
| `--pb-border` | `#DED4C6` | Full hairline borders on cards and inputs |
| `--pb-ink` | `#1E1916` | Primary body and heading text |
| `--pb-ink-muted` | `#5C5046` | Secondary descriptions and metadata (≥4.5:1 on parchment/paper) |
| `--pb-brass` | `#B47B2B` | Primary brand accent, active rail tab, Preparing state, Order CTA |
| `--pb-brass-deep` | `#8C5C1A` | Deep brass for text links and focus/caret accents |
| `--pb-sage` | `#2D6A4F` | Served, Paid & Settled, and Bill Confirmed states |
| `--pb-crimson` | `#B91C1C` | Urgent Waiter Call and Payment Requested alerts |

## Typography

- **UI Sans**: `Inter` (`--font-inter`), system fallback. Headings use tight tracking (`-0.02em`) and bold weight (`700`).
- **Tabular & Code Mono**: `JetBrains Mono` (`--font-jetbrains-mono`), `font-variant-numeric: tabular-nums` for table numbers, guest counts, order IDs, timestamps, and prices (`৳` BDT / `$` USD).

## Layout & Signature Move

- **Walnut Top Rail**: Sticky top bar with restaurant identity, sync mode indicator, route switcher (`QR Tables` / `Staff Dashboard` with unread alert badge), and `BDT` / `USD` currency toggle.
- **Service Timeline Strip**: Five-stage horizontal course & settlement ribbon (`1. Seated → 2. Ordered → 3. Preparing → 4. Served → 5. Settled`) inside the Customer QR Portal.
- **Thumb-Reachable Bottom Action Bar**: Fixed mobile footer pairing `Call Waiter` (crimson outline) with `Place Order` / `View Orders & Bill`.

## Component Rules

- Full hairline borders (`1px solid #DED4C6`) on cards; never one-sided accent bars on rounded boxes.
- No kickers/eyebrows above headings.
- Lucide React icons only (`strokeWidth` consistent); no emoji or unicode icon substitutes.
