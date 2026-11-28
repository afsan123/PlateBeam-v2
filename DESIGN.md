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

<!-- impeccable:design-map -->
Name: PlateBeam v2
Colors: primary: brass #B47B2B; secondary: sage #2D6A4F; tertiary: crimson #B91C1C; neutral: walnut #1E1916; primary: brass-deep #8C5C1A; tertiary: amber #B45309; neutral: walnut-soft #2C2520 (+5 more in the sidecar)
Fonts: Inter (display, headline, title, body); JetBrains Mono (label)
Spacing: xs 4px, sm 8px, md 16px, lg 24px, xl 32px
Radius: sm 4px, md 8px, lg 12px, full 9999px
North Star: "Maître d' Ledger"
Rules:
- The Semantic Color Discipline Rule. Reserve brass, sage, and crimson strictly for live operational state and primary actions; never use status colors as decorative backgrounds.
- The Tabular Ledger Rule. All numeric values—prices, quantities, table numbers, timers, and variance totals—must use `.font-mono-tabular` (`font-variant-numeric: tabular-nums`) so columns never jitter on live updates.
- The Flat-By-Default Rule. Surfaces are flat at rest; depth is conveyed through tonal layering (`parchment` → `stone` → `paper`) and crisp `1px solid #DED4C6` hairline borders rather than drop shadows.
Don't:
- Don't place one-sided accent bars on rounded boxes or cards.
- Don't place kickers or eyebrows above headings.
- Don't use emoji or unicode symbol substitutes in place of Lucide React icons.
Do:
- Do use full `1px solid #DED4C6` hairline borders around ledger cards and inputs.
- Do use Lucide React icons only with consistent `strokeWidth`.
- Do apply `.font-mono-tabular` to all prices, counts, timers, and table identifiers.
Full: .impeccable/design-full.md (read a section when you need its detail)
