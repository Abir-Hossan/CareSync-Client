# Recovered visual specification

Source: CareSync.fig exported 2026-12-18T12:15:54.931Z. [Observed values with node IDs](observations.json) • [Layout and type records](nodes.jsonl). The source contains flattened frames. The role names below are implementation mappings based on where paints occur. They are not named Figma variables. Coordinates and type metrics are in px unless the recorded unit says otherwise.

## Light palette

| Primitive | Role observed | Example node |
|---|---|---|
| #173D35 | Brand mark, primary button, display text | 7:3664, 7:3690, 7:3702 |
| #214B40 | Eyebrow and confirmed text | 7:3700, 7:5166 |
| #C4A66A | Brand center and active navigation accent | 7:3666, 7:3670 |
| #F8F6F0 | Header, hero and footer | 7:3660, 7:3694, 7:4078 |
| #F3F1EA | Alternate section and photo backing | 7:3752, 7:3712 |
| #FFFFFF | Card, input and inverse label | 7:3764, 7:7586, 7:3692 |
| #242824 / #414846 | Text / secondary copy | 7:3781, 7:3704 |
| #C8CFC8 / #777D78 | Divider / input border | 7:3660, 7:7586 |
| #DCE6DC / #173D35 | Verified badge background / foreground | 7:3770, 7:3774 |
| #FFEFD5 / #261A00 | Pending background / foreground | 7:5676–5677 |
| #FFDAD6 / #93000A | Cancelled background / foreground | 7:5742–5743 |
| #BA1A1A | Destructive action | 7:5701 |

The Client separates [primitives](../../src/styles/primitives.css) and [semantic aliases](../../src/styles/theme.css). Dark mode uses system colors because there is no separate dark theme in the supplied frames. The dark green authentication panel and canvas background are not dark-mode palettes.

## Typography

| Node | Face and style | Size / leading | Tracking |
|---|---|---|---|
| 7:3702 | Cormorant SemiBold | 52 / 58 | −0.75 |
| 7:3757 | Cormorant SemiBold | 40 / 46 | −0.5 |
| 7:3668 | Cormorant SemiBold | 24 / 30 | −0.6 |
| 7:3704 | PT Sans Regular | 16 / 26 | 0 |
| 7:3671 | PT Sans Bold | 14 / 20 | 0.2 |
| 7:3700 | PT Sans Bold | 12 / 16 | 1.2 |
| 7:3776 | PT Mono Regular | 13 / 20 | 0.2 |

The archive carries positioned glyphs rather than reusable font files. Original vector outlines reproduce the desktop display headings and wordmarks. Other text uses locally installed faces or browser fallbacks. Font family and style are explicit. Numeric font weight mappings are CSS conventions.

## Geometry

All 15 frames are 1280 wide. Homepage content spans 1232 with 24 side insets (7:3661). Hero columns are 600 each with a 32 gap (7:3697, 7:3712). The image enclosure measures 600 × 422 with a 16 radius. The inner crop is 598 × 420. Source transforms for all 25 placements appear in the node records. Search is 1232 × 72 with a 12 radius (7:3714). Section padding of 64 appears at 7:3753. The observations file lists individual stack spacings instead of asserting a universal spacing scale. No effect entries or evidenced shadow scale were found. CSS wrap thresholds are implementation choices, not recovered breakpoints.
