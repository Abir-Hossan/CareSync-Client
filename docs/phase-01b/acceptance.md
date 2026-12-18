# CareSync Phase 01B • 18 December 2026

**PASS for the Phase 01B local recovery milestone.** Desktop geometry and technical checks passed. Pixel differences and reference gaps remain. Phase 02 has not started.

## Provenance

The requested /mnt/data path was unavailable on this Windows host. The accessible Downloads/CareSync.fig is 1,991,314 bytes, the same size as the attachment. Its metadata names CareSync. SHA-256 of the inspected copy is 15e7887369c580d50543eb13e376425b6c78cfbaec8bd26f468702205b076c7c. The attachment was not independently hashed.

- [Member hashes](archive.json) include canvas.fig, [thumbnail.png](thumbnail.png), [meta.json](meta.json), images/ and 15 image members. All 19 sizes and CRC-32 values checked. The 400 × 85 thumbnail decoded. It provides overview evidence only.
- Local binary decoding succeeded. fig-kiwi v110 has a 31,219-byte raw-deflate schema and a 642,204-byte Zstandard message. The reader consumed 78,110 schema bytes (677 definitions) and 2,570,525 message bytes. It recovered 4,098 nodes and 1,400 blobs. [Index](nodes.jsonl) is a selective projection, not a lossless editable import.
- [15 desktop frames](frames.md) rendered from source geometry, glyph outlines, paint and image transforms. Local path rasterization, masks, clipping, font handling and compositing may differ from Figma. No native Figma export comparison or editable reimport was verified.
- [Assets](../images.md) all decoded and matched SHA-1 member names. Eight JPEGs converted with identical decoded pixels, seven original PNGs preserved. All 25 source placements have image references. The [token mapping](tokens.md) and [component audit](components.md) distinguish observed values from implementation choices.
- No Phase 00 audit, handoff or separate original brief was available. Earlier Phase 01 instructions govern the functional boundary.

## Homepage comparison

The [prior implementation](before/light-1280-shell.png) was 1280 × 1062. It skipped the five sections between search and the footer. The [current Client](light-1280-shell.png) and [reconstructed source](frame-01.png) are both 1280 × 4168. All eight regions now begin at the source Y positions. The page remains a static preview. The verification labels, fee text, syncing states and feedback placeholder come directly from the design. No clinical data, appointments or payments are connected.

[Side by side](overview.png) · [Source, Chromium and absolute RGB difference](comparison.png) · [Raw measurements](comparison.json) · [Earlier counts](before/comparison.json)

| Region | Top (px) | Height (px) | Earlier differing pixels | Current differing pixels | Any channel difference >16 |
|---|---:|---:|---:|---:|---:|
| Header | 0 | 77 | 8426 | 5901 | 4939 |
| Hero and search | 77 | 655 | 195235 | 189873 | 25828 |
| Featured | 732 | 830 | Absent | 254053 | 43838 |
| Departments | 1562 | 539 | Absent | 39581 | 33855 |
| How it works | 2101 | 487 | Absent | 41456 | 37342 |
| Trust | 2588 | 864 | Absent | 81319 | 72162 |
| About and contact | 3452 | 386 | Absent | 38315 | 34221 |
| Footer | 3838 | 330 | 32292 | 30638 | 27861 |

The comparison uses unscaled RGB data with the source at left and browser at center. Each unequal pixel counts once, even for a one-level difference. The third panel shows absolute channel differences. The earlier footer was aligned at Y 732 for the baseline. There is no prior full-page score. On the three comparable regions the differing pixel count fell from 235,953 to 226,412. On the full page 681,136 of 5,335,040 pixels (12.77%) differ, including 280,046 (5.25%) with any channel more than 16 levels apart. Mean absolute error is 4.6161 per channel on a 0–255 scale. The 16-level figure describes magnitude only and is not an acceptance threshold.

### Interpretation

- Chromium matched the 14 measured desktop boxes after rounding, including navigation, action group, 600 × 422 photo enclosure, both hero buttons, 1232 × 72 search panel and footer. See [light measurements](light-geometry.json) and [dark layout measurements](dark-geometry.json). The automation allows 1 px rounding variance. Color comparison only applies to the light layout.
- The 598 × 420 hero crop already matched the source dimensions. Its 161,214 differing pixels were unchanged. Only 2,827 had a channel difference above 16. The source and browser resize the same photograph through different rasterizers. Specialist portraits retain the source top crop.
- The desktop display headings use original Cormorant glyph outlines alongside accessible text. Live body copy prefers PT Sans and metadata prefers PT Mono. The archive supplied no standalone font files. Local Arial fallback scaling (94.7% regular and 90% bold) is an engineering adjustment for text wrapping. The padding and line heights still follow source measurements. Font availability and rasterization affect residual differences.
- The decoded strokes specify 1 px inside borders on the cards. Some reference raster edges span two pixels across an outline. The implementation retains the recorded weights. Native disabled inputs, hint text, antialiasing, rounded borders and line wrapping produce visible differences. No pixel-perfect match is claimed.
- Screens 02–15 are indexed references only. No source-authenticated dark palette, small-screen composition, complete variants or variable collections exist in this export. Narrow layouts use the existing shell thresholds as provisional behavior. Dark mode uses browser system colors. No inferred dark brand palette was added.

## Verification

On Windows with Node 26.13.1, run npm run typecheck, npm run lint and npm run build. Install the matching Playwright Chromium, set CAPTURE=1 and run npm test, then node scripts/compare.mjs. The last command validates every indexed frame and refreshes the comparisons. Ports 3341 and 3342 must be free.

| Check | Result |
|---|---|
| Strict TypeScript, ESLint with zero warnings and Next.js production build | PASS |
| Three automated test groups including PNG rejection and explicit theme persistence | PASS |
| 15 PNG files served by production Next.js, status 200, image/png and byte equality | PASS |
| 15 unique reference PNGs decoded and checked against index dimensions | PASS |
| 24 Chromium captures across six widths, both modes and two views | PASS, no horizontal overflow |
| [axe-core checks](accessibility.json), field help and error links, keyboard navigation and focus | PASS, zero reported automated violations |
| System preference, explicit reload, sampled first-frame background and hydration checks | PASS |

Desktop layout checks use document coordinates so scrolling to a keyboard test fixture cannot move the measured origin. The first fallback measurement produced a 332 px footer. Adjusting the regular font metrics kept the disclaimer to four lines and restored the 330 px footer. Manual checks included the complete desktop pair and samples from narrow light and tablet dark captures. This does not certify accessibility across all devices or manual assistive technologies.

| Width | Light | Dark | Controls light | Controls dark |
|---|---|---|---|---|
| 360 | [light shell](light-360-shell.png) | [dark shell](dark-360-shell.png) | [light controls](light-360-controls.png) | [dark controls](dark-360-controls.png) |
| 390 | [light shell](light-390-shell.png) | [dark shell](dark-390-shell.png) | [light controls](light-390-controls.png) | [dark controls](dark-390-controls.png) |
| 768 | [light shell](light-768-shell.png) | [dark shell](dark-768-shell.png) | [light controls](light-768-controls.png) | [dark controls](dark-768-controls.png) |
| 1024 | [light shell](light-1024-shell.png) | [dark shell](dark-1024-shell.png) | [light controls](light-1024-controls.png) | [dark controls](dark-1024-controls.png) |
| 1280 | [light shell](light-1280-shell.png) | [dark shell](dark-1280-shell.png) | [light controls](light-1280-controls.png) | [dark controls](dark-1280-controls.png) |
| 1440 | [light shell](light-1440-shell.png) | [dark shell](dark-1440-shell.png) | [light controls](light-1440-controls.png) | [dark controls](dark-1440-controls.png) |

## Handoff

C03 records this local milestone in the [commit ledger](../engineering/commit-ledger.md). No Server changes or remote publication are claimed. The missing original brief, Phase 00 audit, handoff and prior dependency review remain separate project follow-ups. Phase 02 awaits acceptance.
