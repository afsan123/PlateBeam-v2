---
name: PlateBeam v2
description: Brass-and-walnut restaurant podium ledger for QR table ordering, FOH dispatch, BOH KDS, and operator audit.
colors:
  brass: "#B47B2B"
  brass-deep: "#8C5C1A"
  sage: "#2D6A4F"
  crimson: "#B91C1C"
  amber: "#B45309"
  walnut: "#1E1916"
  walnut-soft: "#2C2520"
  parchment: "#FAF7F2"
  stone: "#F1EAE0"
  paper: "#FFFFFF"
  border: "#DED4C6"
  ink-muted: "#5C5046"
typography:
  display:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.paper}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.brass-deep}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.walnut}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 14px"
  button-secondary-hover:
    backgroundColor: "{colors.stone}"
  button-danger:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.crimson}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  card-ledger:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.walnut}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.walnut}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  chip-status:
    backgroundColor: "{colors.stone}"
    textColor: "{colors.walnut}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  nav-rail:
    backgroundColor: "{colors.walnut}"
    textColor: "{colors.parchment}"
    height: "56px"
    padding: "0 16px"
---

# Design System: PlateBeam v2

## Overview

**Creative North Star: "Maître d' Ledger"**

PlateBeam v2 (`seed:15479932b53ccecc`) is inspired by brass-and-walnut restaurant podium ledgers. Warm parchment work surfaces are framed by a deep walnut navigation rail, crisp white ledger cards with hairline borders, and semantic burnished brass, forest sage, and crimson service states.

Every surface—guest QR ordering, FOH staff floor console, BOH kitchen display, and operator audit—is built for high-tempo hospitality operations. Clarity, scannability, and tabular numeric alignment take precedence over ornament.

**Key Characteristics:**
- Warm parchment work ground (`#FAF7F2`) anchored by a deep walnut top rail (`#1E1916`)
- Crisp paper ledger cards (`#FFFFFF`) bounded by full hairline borders (`1px solid #DED4C6`)
- Semantic service states: burnished brass for active/preparing, forest sage for served/settled, crimson for urgent calls/walkouts
- Tabular monospace (`JetBrains Mono`) for all table numbers, timestamps, order codes, and dual-currency totals (`৳` BDT / `$` USD)

## Colors

The palette pairs warm paper neutrals with three high-contrast operational accents so staff can read floor and ticket states at a glance.

### Primary
- **Burnished Brass** (`#B47B2B`): Primary brand accent, active rail tab, Preparing state, and primary Order/Fire CTAs.
- **Deep Brass** (`#8C5C1A`): Hover state for primary actions, text links, and input caret accents.

### Secondary
- **Forest Sage** (`#2D6A4F`): Served, Paid & Settled, Bill Confirmed, and live Postgres sync confirmation states.

### Tertiary
- **Service Crimson** (`#B91C1C`): Urgent Waiter Call, Payment Requested alerts, 86'd unavailability, and void/write-off actions.
- **Kitchen Amber** (`#B45309`): Held courses, dirty table turnover, and offline store-and-forward queue warnings.

### Neutral
- **Deep Walnut** (`#1E1916`): Primary navigation rail, table-locked mobile header, and primary dark ink.
- **Soft Walnut** (`#2C2520`): Subtle dark surface controls inside the walnut rail.
- **Warm Parchment** (`#FAF7F2`): Main work-area ground across all four surfaces.
- **Podium Stone** (`#F1EAE0`): Secondary surface, timeline strips, and neutral available-table badges.
- **Ledger Paper** (`#FFFFFF`): Elevated cards, menu item rows, and modal dialogs.
- **Hairline Border** (`#DED4C6`): Full `1px` structural borders on cards, tables, and inputs.
- **Muted Ink** (`#5C5046`): Secondary descriptions and metadata (≥4.5:1 contrast on parchment and paper).

### Named Rules
**The Semantic Color Discipline Rule.** Reserve brass, sage, and crimson strictly for live operational state and primary actions; never use status colors as decorative backgrounds.

## Typography

**Display Font:** `Inter` (`--font-inter`, system-ui fallback)
**Body Font:** `Inter` (`--font-inter`, system-ui fallback)
**Label/Mono Font:** `JetBrains Mono` (`--font-jetbrains-mono`, ui-monospace fallback)

**Character:** Clean geometric sans-serif headings with tight tracking paired with `tabular-nums` monospace for every price, table badge, countdown timer, and receipt figure.

### Hierarchy
- **Display** (`700`, `1.5rem`, `1.2`, `-0.02em`): Surface titles and modal headers.
- **Headline** (`700`, `1.125rem`, `1.3`, `-0.02em`): Section headers, table numbers, and active bill totals.
- **Title** (`600`, `0.9375rem`, `1.4`, `-0.01em`): Card titles, dish names, and primary button labels.
- **Body** (`400`, `0.875rem`, `1.5`): Descriptions, modifier notes, and ledger rows.
- **Label** (`600`, `0.75rem`, `1.2`, `0.04em`): Tabular badges, timestamps, order IDs, and currency amounts.

### Named Rules
**The Tabular Ledger Rule.** All numeric values—prices, quantities, table numbers, timers, and variance totals—must use `.font-mono-tabular` (`font-variant-numeric: tabular-nums`) so columns never jitter on live updates.

## Layout

Sticky walnut top rail (`56px` height) houses restaurant identity, live Postgres/SnF sync badge, surface switcher with unread alert badge, `BDT`/`USD` toggle, and staff `Lock` action.

Workspaces use responsive CSS grids (`1` column on mobile QR `/t/[tableId]`, `2`–`3` columns on `/staff` and `/kitchen`, and structured ledger tables on `/admin`). Mobile guest views reserve a fixed thumb-reachable bottom action bar pairing `Call Waiter` with `Place Order` / `View Orders & Bill`.

## Elevation & Depth

**The Flat-By-Default Rule.** Surfaces are flat at rest; depth is conveyed through tonal layering (`parchment` → `stone` → `paper`) and crisp `1px solid #DED4C6` hairline borders rather than drop shadows.

Modals use native `<dialog>` elements with `overscroll-behavior: contain` and a blurred walnut backdrop (`rgba(30, 25, 22, 0.55)` with `backdrop-filter: blur(2px)`).

## Shapes

Controlled, functional radii keep the ledger crisp: `4px` (`sm`) for small badges and scrollbars, `8px` (`md`) for buttons and inputs, `12px` (`lg`) for ledger cards and dialogs, and `9999px` (`full`) for status pills.

## Components

### Buttons
- **Shape:** Gently rounded ledger corners (`8px`).
- **Primary:** Burnished brass fill (`#B47B2B`) with white text (`10px 16px` padding), darkening to `#8C5C1A` on hover.
- **Secondary:** Ledger paper fill (`#FFFFFF`) with `1px solid #DED4C6` border and walnut ink, shifting to `#F1EAE0` on hover.
- **Danger / Call Waiter:** Ledger paper fill with `1px solid #B91C1C` outline and crimson text (`#B91C1C`).

### Chips
- **Style:** Full pill (`9999px`), `4px 10px` padding, `JetBrains Mono` `12px` uppercase/tabular label.
- **State:** Neutral `#F1EAE0` for available/idle; semantic tint + border for Preparing, Served, Held, and Urgent states.

### Cards / Containers
- **Corner Style:** `12px` radius (`lg`).
- **Background:** Crisp `#FFFFFF` over `#FAF7F2` parchment ground.
- **Border:** Full `1px solid #DED4C6` hairline border on all four sides.
- **Internal Padding:** `16px` (`md`) standard.

### Inputs / Fields
- **Style:** `#FFFFFF` fill, `1px solid #DED4C6` border, `8px` radius, `8px 12px` padding, deep brass caret (`#8C5C1A`).
- **Focus:** `2px solid #B47B2B` focus-visible ring with `2px` offset.

### Navigation
- **Walnut Top Rail:** Sticky `56px` bar in `#1E1916` with `#FAF7F2` text, active `#B47B2B` route pill, and live sync/alert indicators.

### Service Timeline Strip
- Five-stage horizontal course & settlement ribbon (`1. Seated → 2. Ordered → 3. Preparing → 4. Served → 5. Settled`) rendered on `#F1EAE0` stone inside the Customer QR Portal.

## Do's and Don'ts

### Do:
- **Do** use full `1px solid #DED4C6` hairline borders around ledger cards and inputs.
- **Do** use Lucide React icons only with consistent `strokeWidth`.
- **Do** apply `.font-mono-tabular` to all prices, counts, timers, and table identifiers.

### Don't:
- **Don't** place one-sided accent bars on rounded boxes or cards.
- **Don't** place kickers or eyebrows above headings.
- **Don't** use emoji or unicode symbol substitutes in place of Lucide React icons.
