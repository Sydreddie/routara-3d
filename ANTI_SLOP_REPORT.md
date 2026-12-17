# ROUTARA design audit

Review against miqdadbadjuber/anti-slop at 823aa67. Results cover the 12 routed pages in Chrome. See TEST_REPORT.md for test scope.

## 1. Hard gates

- PASS R02, R17, R18, R23, R36, R38. Direct operator language, existing product identity and simulation data. No endorsements or invented performance claims.
- PASS R03, R24, R34. No outer layout spill in the seven tested sizes in both themes. All 12 navigation names remain visible beside icons at tablet width.
- PASS R25, R32, R39 for sampled controls. Selected axe rules passed, with keyboard checks for routes, dialog focus and map locations. Axe does not inspect WebGL text.
- PASS R26, R27, R28. Exercised delivery, cancellation, failure, recovery, offline and renderer recovery flows. No FAQ.
- PASS R33, R37, R40. Direct component edits, documented direction, local typography and lazy scene loading.
- FAIL R35 under the exhaustive standard. Build and workflow tests passed. There is no individual click record for every control in every state.

## 2. Purpose

PASS R01, R04, R06–10, R12–14, R19, R22. Chart fills indicate series, icons identify actions, borders separate instruments and movement tracks simulated vehicles. The grid corresponds to physical cells.

## 3. Liveliness

PASS. DESIGN.md sets energy 2, rhythm 2 and motion 1. The warehouse, register or chart occupies the primary area. Group spacing, amber selections and consistent equipment labels carry the identity.

## 4. Craft

PASS for reviewed states C1–C5, R05, R11, R15, R16, R20, R21, R29–31. Controls name operations, compact registers support comparison and both palettes distinguish selections from alarm status.

## Mobile supplement

FAIL for universal 44 px targets. Dense map markers can be smaller. The warehouse form offers equivalent location selectors. Physical touch devices and assistive technology remain unverified.
