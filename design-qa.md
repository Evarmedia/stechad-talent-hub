# Phase 5 design QA

final result: passed

Source visual truth: [selected horizontal layout](docs/phase5/selected-layout.png), user-selected displayed option 2. [All-products illustration](docs/phase5/future-products.png) is a separate future concept; CRM, Finance and Projects remain coming soon in this release.

Implementation: real React/Vite customer app using real local Express/PostgreSQL sessions and product policy. Native Chrome/CDP was used because the preferred browser tools were unavailable. Local review URL: http://127.0.0.1:8085/workspace (disposable fixture; login details in `/tmp/stechad-phase5-preview-login.txt`).

## Comparison state and evidence

Source pixels: 1487 × 1058, normalized to 1440 × 1024. Implementation pixels and CSS viewport: 1440 × 1024, deviceScaleFactor 1, light theme, no browser frame. Matching state: Kora Studio, Samira, HR active, HR administrator, HR Free, three of five seats assigned, future products unavailable.

- Source and rendered implementation were inspected together in `docs/phase5/comparison-full.png` (source left, implementation right).
- Focused product/plan region was inspected together in `docs/phase5/comparison-launch.png` (source above, implementation below).
- Browser captures: `docs/phase5/workspace-desktop.png`, `workspace-mobile.png` (390 × 844 CSS/pixels, density 1), `hr-navigation.png`, `organization-settings.png`, `account-mobile.png`.

## Fidelity findings

No actionable P0/P1/P2 mismatch in the combined desktop comparison.

- **Fonts/typography:** canonical Montserrat headings and Inter body/control text are self-hosted variable fonts. Heading hierarchy, body weight, line wrapping and clear action emphasis match the target. Small badge sizes and native control metrics differ slightly (P3).
- **Spacing/layout:** horizontal header/navigation, large workspace title, wide burgundy HR region, adjacent plan summary and joined future-product strip preserve the source composition and density. Minor panel baseline/divider-length differences are P3. Mobile intentionally stacks the panel/summary and future products; organization navigation scrolls within its own region.
- **Colors/tokens:** canonical burgundy `#8B0000`, white, ink and muted rule/text colors are retained. The generated mock's subtle burgundy shading is replaced by the existing flat brand token; this is an intentional project constraint. Active status remains explicit text.
- **Image/asset fidelity:** the actual Stechad logo is used at its natural aspect ratio. Product symbols use existing sharp Lucide icons; small icon-shape differences from generated symbols are intentional. No placeholder artwork or custom raster approximations were introduced. Source images are documentation only.
- **Copy/content:** visible organization, role, plan and seat copy match the comparison state and come from the server. Future labels and clear Open HR/Manage subscription actions match the selected direction. No invented activity, prices or charts appear.

## Comparison history

The first combined desktop comparison found no actionable P0/P1/P2 drift. Additional mobile inspection found a P2 responsive issue: the generic button display utility overrode the intended hidden desktop sign-out control, causing an extra header row at 390px. The responsive selector now has sufficient specificity; the final browser pass asserts that the control is hidden while account-menu sign-out remains available. Revised mobile screenshots show the account control alongside the brand, the organization/product selectors below, and no duplicate sign-out button. The fresh combined desktop full/focused comparisons preserve the selected composition. The final pass has no actionable P0/P1/P2 findings. Browser-harness locator/scroll corrections and authorization-lifecycle fixes are functional verification work, not visual iterations.

## Interaction verification

Final real-browser run passed (`docs/phase5/result.json`): global sign-in and organization selection without private HR requests; activation/role assignment through existing APIs; Open HR with refreshed authority and correctly offset sidebar; disabled future-product menu entries; organization rename and header refresh; member pause/restoration; invalid invitation focus; last-owner leave rejected with the expected 409; subscription management; organization switch removes previous plan/manager navigation; 390px account menu and settings navigation without document overflow. Earlier success notifications were dismissed and exit animations completed before resting mobile captures.

Chrome recorded **zero uncaught exceptions and zero console errors**. The only HTTP denial was the deliberately exercised last-owner protection. Complete automated regressions: backend 185/185 and frontend 154/154. Google redirect handling and membership-only password changes also have automated coverage. No live Google-provider redirect, external invitation delivery or payment-provider checkout was required or exercised in this phase.

## Follow-up polish

P3 only: generated badge/divider proportions and tiny icon differences could be refined if desired. The canonical fonts, logo and colors take precedence over generated artifacts.

## Implementation checklist

- [x] Compare full view and focused region in combined inputs.
- [x] Verify canonical fonts, layout, colors, assets and content.
- [x] Complete real browser mobile/account journey and console checks.
- [x] Record final rendered evidence and passing browser result.
