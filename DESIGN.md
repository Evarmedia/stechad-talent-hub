---
version: alpha
name: STECHAD suite
description: Employment operations with burgundy actions, quiet white surfaces, and role-specific navigation.
colors:
  primary: "#8B0000"
  background: "#FFFFFF"
  foreground: "#1a1a1a"
  muted: "#F3F4F6"
  border: "#E5E7EB"
  danger: "#E53E3E"
typography:
  sans:
    fontFamily: "Inter, Roboto, sans-serif"
  display:
    fontFamily: "Montserrat, Inter, Roboto, sans-serif"
rounded:
  sm: "0.25rem"
  md: "0.5rem"
  lg: "0.75rem"
spacing:
  selection-panel: "1.5rem"
  selection-gap: "1.25rem"
components:
  button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.background}"
    rounded: "{rounded.md}"
  organization-switcher:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
---

# STECHAD design and interaction contract

## Authority and scope

This is the sole design document for the frontend monorepo: marketing site, customer workspace, HR and internal administration. Read it before proposing designs, changing layout/components/tokens, or altering user interactions. Maintain current rules here instead of creating competing DESIGN, UX-CONTRACT or design-qa documents. Keep screenshots and machine-readable evidence under `docs/`; record future design verification in this document with a dated/phase-labelled result. Historical evidence is not permission to enable future products.

Runtime tokens remain executable truth. Update this contract alongside intentional visual or interaction changes. Preserve the selected Phase 5 horizontal direction; Phase 6 reorganizes ownership without redesigning the interface.

## Overview

The product is an employment operations workspace for staff, talent, project managers and HR administrators. The existing visual reference is an office directory: white work surfaces, legible labels, burgundy navigation and restrained borders. Organization names are the identifying content in the switch flow. Do not rebrand individual tenant dashboards.

The existing application uses English. The repository provides no separate locale or Japan-market contract. Desktop administration and narrow-screen employee access share the same controls and copy. Organization selection should remain quiet, recognizable and keyboard operable.

Runtime tokens remain canonical: `tailwind.config.ts` owns the palette, families, radii and smooth shadow; `packages/ui/src/styles.css` owns the document font faces and scrollbar baseline; licensed Inter/Montserrat WOFF2 assets are served from `public/fonts/` (the talent page's extra fonts sit there too, and load only on that page). This file mirrors those values and does not generate CSS. Match each `colors` key to the equivalent Tailwind token (`danger` maps to `destructive`); match `typography.sans` to the document stack and `typography.display` to `font-montserrat`. Spacing entries describe the selection panel's `p-6` and `space-y-5` utilities.

## Colors

White backgrounds and dark foreground text carry information. Burgundy identifies actions and keyboard focus; muted gray supplies the selection-page surround. Borders separate surfaces without introducing another accent. Danger labels supplement failure text. Scrollbar thumb, hover and active tokens derive from existing muted text and burgundy; forced colors use system colors.

## Typography

Use the existing Inter/Roboto/sans-serif document stack for body copy, labels and controls. Montserrat remains available for existing brand display. Selection headings use `text-xl font-semibold`; guidance uses `text-sm`. Names wrap in selection buttons and remain fully available in the operating system's select popup.

## Layout

HR retains its contextual sidebar and 56px toolbar beneath the shared customer header. The organization selector occupies a bounded 128px column on narrow screens, 180px on small screens and 240px on desktop; its label remains visible. The selection panel uses a 28rem maximum width with 1rem outer padding and 1.5rem inner padding. Do not constrain existing feature panels or change their scroll owner.

## Elevation & Depth

Reuse `shadow-smooth` and a single border for the selection panel. The navbar retains its existing shadow. Selection needs no overlay or decorative media.

## Shapes

Reuse the shared small/medium/large radius family. Buttons and selects use the medium control radius; the selection panel uses the large radius.

## Components

`packages/ui/src/components/button.tsx` owns actions; `apps/customer/src/components/OrganizationSwitcher.tsx` owns organization choices. Use shared Button variants for organization choices, refresh and sign out. Choices are outline buttons; recovery actions are ghost buttons. Native select intentionally delegates the popup appearance, placement and keyboard interaction to the operating system. Its trigger has a visible label, hover border, focus ring and disabled loading state.

During selection, remove the previous tenant subtree and show an app-owned status region. Successful selection mounts fresh data/chat providers with empty caches. Failure keeps organization choices and a text alert available. Empty membership state explains how to regain access. Organization management authority never implies an HR role or grants.

Keep existing Lucide iconography and shared toast owners. The switch flow uses persistent inline guidance rather than a toast. Full-page waits (organization load, Open HR, lazy routes, sign-up session check) use `@stechad/ui/LoadingScreen`: brand mark, a burgundy indeterminate bar and the task in words inside one `role="status"` region. It fades in after 150ms so fast loads do not flash; under reduced motion the bar is static and nothing fades.

## Do's and Don'ts

- Do reuse the runtime tokens and role navigation helpers.
- Do show actual organization names and retain global sign out and invitation access.
- Don't retain a previous organization's data while loading another.
- Don't use a marketing hero, decorative tenant initials or new palette for this operational choice.

The separate internal administration entry reuses this office-directory vocabulary: burgundy identity/navigation, white bordered cards, native tables, wrapping labels, and a muted page surround. Its signature is an explicit “Internal administration” label and a permission-limited navigation strip; it adds no marketing illustration, alternate palette, customer sidebar or HR providers. Native status/role selects deliberately retain operating-system popup geometry and keyboard behavior. Lists own horizontal overflow; forms keep natural document scrolling. `ReasonDialog` composes the existing Radix alert-dialog and Button owners for audited security changes. `SecretField` owns masked platform setup keys/codes and reveal controls; provisioning material is held only in mounted component state.

Organization products uses the same quiet operational shell and bounded white cards as internal administration, with the existing organization switcher in its header. Catalog entries state actual activation/access status; coming-soon products have no action. Assignment tables own horizontal overflow, while local role and template forms retain document/dialog scrolling. Shared Button supplies pointer, active, focus and disabled behavior. No new palette, fonts, decorative media or tenant branding is introduced.


## Unified customer workspace (Phase 5)

The selected horizontal design is `docs/phase5/selected-layout.png`; `future-products.png` is an illustrative future suite only. `WorkspaceHeader` owns common customer navigation and the existing native organization selector. (The adjacent product menu was later removed; products are reached from the organization console and HR's icon rail.) The Workspace home and Products tabs were later replaced by the organization console (see "Organization console" below). No fictional counts, cross-product charts or active future products appear in the application.

`apps/customer/src/workspace/workspace.css` maps the existing palette and spacing to the approved composition. Desktop uses a full-width white surface, a compact selector/account row and horizontal navigation. Narrow screens wrap selectors into two columns, keep navigation in its own horizontal scroll area and stack the product/subscription areas. Page overflow must never hide organization or account controls. HR's fixed sidebar uses the measured shared-header height so it cannot cover global navigation. Existing feature panels retain their scroll owners.

Organization settings uses existing controls and confirmation dialogs, with a single member table owning horizontal overflow. Product and billing workflows reuse their existing components without duplicate page headers. Account security is global; HR notification/location preferences require HR authority. Standard status text carries meaning independently of color. No decorative motion is added.


## Interaction and access contracts

These contracts govern the current suite. Phase labels identify their provenance; later rules supersede earlier phase limitations. Existing HR feature workflows retain their owners. Business source: backend `docs/organization-memberships.md`, the Phase 1 organization-switching issue, and the authenticated `/api/auth/me` response (`user`, `organizations`, `active_organization_id`).

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
|---|---|---|---|---|
| Select/Listbox | OrganizationSwitcher | DESIGN.md and session response | native organization selector; operating-system popup accepted | OrganizationBoundary.test.tsx and browser evidence |
| Scrollbar | packages/ui/src/styles.css | Runtime scrollbar variables | global document and owned overflow surfaces | browser computed style |
| Toast | packages/ui/src/components/toaster.tsx and sonner.tsx | Existing application feedback; `notify.success/info/error` for console and platform results | Done / Error / Note, bottom-right, close button; dialog and state errors inline | ChatAlerts, billing, sessions and platform billing tests |
| Form | Platform login, MfaPanel, GrantDialog and ReasonDialog | Phase 2 API contract | app-owned validation and masked secrets | PlatformApp.test.tsx |
| CRUD | PlatformWorkspace and ReasonDialog | Phase 2 permission and status contract | paginated metadata and reason-required security actions | PlatformApp.test.tsx and browser check |

The backend alone supplies membership-specific HR roles/grants. The session response can infer a single active organization. With multiple memberships and no selection, show a selection state before mounting protected HR features. Selection persists per tab in sessionStorage and travels in `X-Organization-Id` and Socket.IO `auth.organization_id`.

Switching first disconnects sockets, unmounts tenant providers and clears query caches, then loads the selected session projection. The request client rejects responses from an earlier organization revision. Existing route guards use the new role/grants; an incompatible old route redirects to the selected role's home. A membership without HR access receives an explanatory state rather than role escalation.

Membership-specific 403/409 errors request fresh membership selection and preserve global credentials. Permission-only 403 errors remain feature errors. Invalid global authentication uses the existing 401 refresh/sign-in flow. A server socket disconnect revalidates the selected membership through HTTP and reconnects with the current access credential; access-token expiry preserves this tab's explicit organization. Only confirmed membership loss requests a new selection. Payload organization identifiers must match the active transport's organization; global `account_updated` is a signal to refetch the current session, never tenant data.

| Operation | Pending | Success | Recovery | Business source |
|---|---|---|---|---|
| Choose or switch organization | Loading organization status; old HR subtree removed | Fresh selected role dashboard or compatible feature | Inline error and organization choices | session response and switching acceptance criteria |
| Membership removed/suspended | Drop current HR access and refresh memberships | Authorized remaining organization or selection | Empty state explains administrator invitation | organization memberships contract |
| Sign out | Existing logout request | Signed-out state; credentials cleared | Clear credentials even if network fails | existing auth lifecycle |

Public invitation acceptance, password recovery and sign-in remain reachable without HR selection. Tab selection is deliberately absent from URL/localStorage so separate tabs can use different organizations. Organization creation remains governed by backend configuration; member-management and ownership controls live in organization settings.

Existing-account invitations render an acceptance action with no password fields. Signed-out users can sign in and return to the complete invitation URL, including its single-use bearer. New users create their account through the same invitation; after consumption, sign-in continues to their workspace without replaying the invitation. The backend verifies email identity and leaves existing credentials unchanged.

## Phase 2 session and internal administration extension

Business sources: [API_ENDPOINTS.md](API_ENDPOINTS.md#managed-sessions-and-internal-administration-phase-2), backend `docs/platform-administration.md` and the approved Phase 2 session/platform contract. Global identity sessions and explicit platform grants are independent of customer HR roles and organization membership.

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
|---|---|---|---|---|
| Form | Platform login, MfaPanel, GrantDialog with ReasonDialog | Phase 2 API contract | app-owned noValidate forms, explicit submit, inline error, first-invalid focus in displayed order (Identity ID, Platform role, Reason for grants); secrets masked | PlatformApp.test.tsx |
| Select/Listbox | PlatformWorkspace and GrantDialog native select | DESIGN.md and platform catalog | operating-system status/role popup accepted | rendered and browser checks |
| CRUD | PlatformWorkspace and ReasonDialog | platform permission/status API | server pagination; reason-required pessimistic security actions | PlatformApp.test.tsx and browser check |
| Scrollbar | packages/ui/src/styles.css | runtime scrollbar tokens | horizontal native table overflow and bounded modal overflow | browser check |
| Secret reveal | packages/ui/src/SecretField.tsx | security API response contract | masked setup key, authenticator/recovery code, one-time recovery-code list | PlatformApp.test.tsx |
| Session controls | apps/customer/src/components/SessionControls.tsx | own-session API | confirmed device revoke, confirmed logout-all; legacy upgrade guidance | SessionControls.test.tsx |

The session card lists this device first ("This device" badge), then other active devices by last activity, five at a time. Rows show a plain "Browser on OS" name with a device icon, sign-in method, relative last activity and sign-in date; the raw user agent is the row tooltip. Signed-out and expired sessions are collapsed behind a disclosure button.

Customer preferences, role dashboards and per-tab organization switching keep their existing behavior. Account settings adds a device session card. Revoking another device reloads the list and leaves the current identity active; revoking the current device or logout-all clears shared identity. Current logout clears local identity before awaiting server revocation so old in-flight responses cannot restore it. Managed logout submits a revocation-only refresh proof, including during the bounded concurrent-rotation window, without waiting for winning credentials to enter shared storage. Cross-tab storage events remove stale identity projections; rotation alone does not clear HR authority.

Internal administration is a second HTML entry, outside every tenant/HR provider and organization boundary. It can sign in with the existing password/Google identity without HR membership. Its navigation and action controls follow current explicit platform permissions; no automatic customer-admin link is added. Platform data never travels with a tenant header. Both global and tenant HTTP responses retain identity revision guards; tenant responses additionally retain organization revision guards.

MFA setup reveals a manual authenticator key only on request. Pending setup expires after the backend deadline; verification/confirmation failures retain input and explain correction or throttling. Recovery codes remain only in mounted state, are masked until revealed, and must be acknowledged before continuing. Replacement requires fresh assurance and an audit reason; the old factor remains active until confirmation. Session assurance expiry unmounts internal metadata and requests verification again without signing out HR. Grant loss removes the internal views on the next rejected request. Secrets are never added to localStorage, URLs, logs or notification history.

Lists use explicit Search submission and a clear action, server pagination (20/page), stale-response sequence guards, loading/empty/no-results/error/retry states and visible horizontal overflow. View/page persist in URL state. Search text, identity IDs, status and audit filters intentionally remain memory-only because internal identity metadata should not be copied into browser history. No live search request is dispatched while typing. Modal security actions preserve reason and fields after failure, prevent duplicate submits, and wait for server confirmation before closing. Escape/Cancel, focus containment and restoration come from Radix and ReasonDialog; the initial focus is Cancel.

All security mutations explain the target, scope and consequences in a confirmation. Organization suspension affects its workspace only; identity suspension signs out all devices across organizations. Grant operations are explicit and server-protected against self-lockout and removing the last active super admin. Internal administration offers no hard deletion or impersonation. Private HR records are reachable only through customer-approved support access: read-only, at most 60 minutes, audited on both sides, and revocable by the organization. Product and billing metadata use their separate live platform permissions and audited controls.

Static verification scope for `premium-ui.json` is the Phase 2 internal app; customer session controls and the callback also have rendered/transport checks. The whole-repository strict audit has pre-existing date/select ownership and legacy form/native-dialog findings; this addition does not expand a general HR UI migration.

## Phase 3 products and local access

Business sources: Phase 3 product-access API contract and backend product access services. Product activation, organization membership, explicit assignment and HR permissions are independent. `/organization/products` requires a signed-in identity and selected active membership; it is outside the HR profile guard, DataProvider, ChatProvider and tenant sockets. An unavailable HR assignment keeps sign-in and selected organization, removes the HR subtree, clears cached HR data and offers Organization products.

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
|---|---|---|---|---|
| Form | ProductAccess RoleEditor, PlatformProducts editors, ReasonDialog | product role/catalog/template API | noValidate forms; first invalid focus; known permission checkboxes; preserved draft after failure | ProductPage.test.tsx and PlatformApp.test.tsx |
| Select/Listbox | OrganizationSwitcher, ProductAccess member role and PlatformProducts status | DESIGN.md and API metadata | native operating-system popup accepted | phase3-browser-check.mjs |
| CRUD | ProductPage, ProductAccess and PlatformProducts | activation/assignment/template API | pessimistic confirmed permission changes; inline status/error and explicit Retry/Refresh | rendered/transport and Chrome journeys |
| Scrollbar | packages/ui/src/styles.css | existing runtime tokens | owned member-table horizontal overflow; natural page/form scrolling | Chrome 390px screenshot |
| Confirmation | ReasonDialog with shared Radix alert-dialog and Button | API mutation semantics | platform mutations require audit reason; organization activation/assignment/role/adoption use explicit confirmation without a reason field | rendered/transport and Chrome |

Activation initializes local roles and assigns nobody. Coming-soon products expose no activation. Ordinary members only request summary data. Managers deliberately assign active members, edit local role copies, create Staff-persona custom roles and preview templates. Role permissions are selected from the backend registry. Preview displays current/proposed names and permission sets, initially selects nothing, and adoption sends only selected role IDs and their preview revisions. A stale preview clears that selection and requests another review; custom and unselected roles retain their settings.

Member lists page locally at 20 because the access API returns one bounded organization management projection; no member identity/filter data is copied into URLs. Native table semantics and an owned horizontal scroll region keep narrow layouts usable. Opening access management focuses its heading; closing restores the trigger. Other product forms use canonical dialog focus containment, Escape, Cancel and restoration. Empty catalogs/members/templates explain the state; denied access and failures stay inline with recovery actions. Older organization/identity responses cannot replace current results.

Managed HR permission keys are authoritative. Role names keep the existing Staff/Talent/Project Manager/admin workspace persona and do not confer capabilities. Custom Staff roles with explicit admin capabilities receive reachable administration navigation while their personal home stays Staff. Legacy roles retain the existing compatibility behavior until cutover. Eager HR providers check effective capabilities before requesting management datasets. The legacy Workforce matrix shows actual managed role-copy grants, including removable Super Admin grants. Managed matrix changes require explicit confirmation; protected Super Admin/custom role edits require the Super Admin capability, while Admin/Project Manager/Staff matrix edits require the admin surface. Unmanaged matrix compatibility remains intact. Product loss disconnects sockets; revalidation retains global credentials.

Internal Products navigation requires `platform.products.read`; provisioning and catalog/template publication require their distinct live permissions, fresh MFA and an audit reason. Platform requests carry no organization header and mount no tenant providers. Provisioning targets the organization chosen in the organization picker and never assigns members. Publishing immutable template versions, including optional custom defaults, changes no organization copies until selected adoption. Only HR has executable product controls. Billing, subscriptions and explicitly started trials use the existing Phase 4 flows; activation, assignments and commercial eligibility remain separate.


## Phase 5 unified customer workspace

`/workspace`, `/organization/products[/:key[/access|/subscription]]`, `/organization/members`, `/organization/settings`, `/organization/billing` and `/settings` share customer navigation outside HR providers. Workspace is the authenticated default; `/dashboard` remains a compatibility HR entry. Explicit sign-in destinations are preserved, including one-use same-origin Google destination state. Internal administration remains a separate entry without customer navigation or tenant headers.

Product choice now lives in the organization console (see below); the header product menu is gone. Opening HR, including browser-history transitions, refreshes the session projection before private providers mount. Organization switches unmount old workspace/HR state and clear caches/sockets before the new context renders. Manager-only subscription metadata appears only when supplied by the authenticated API; workspace never fetches private HR records or full billing histories. Ordinary members see their own product access instead.

Organization settings uses pessimistic writes and confirmations for role/membership changes and leaving. Invitations explicitly request membership only. Names, status, seats and ownership are validated again on the backend. Failed saves retain the entered values; missing access never offers privilege escalation. Global account security stays reachable without an HR profile. HR preferences remain tenant-scoped, including response invalidation on organization switch.


## Historical Phase 5 design QA

Phase 5 final result: passed

Source visual truth: [selected horizontal layout](docs/phase5/selected-layout.png), user-selected displayed option 2. [All-products illustration](docs/phase5/future-products.png) is a separate future concept; CRM, Finance and Projects remain coming soon in this release.

Implementation: real React/Vite customer app using real local Express/PostgreSQL sessions and product policy. Native Chrome/CDP was used because the preferred browser tools were unavailable. Historical local preview addresses and credentials are ephemeral; use the current README to launch a new disposable fixture.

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


## Monorepo ownership and Phase 6 verification

- `apps/customer`: public/customer shell, per-tab organization selection, organization settings, products and subscriptions. `apps/customer/src/hr/HRApplication.tsx` owns the lazy HR routes and private data/chat providers. Workspace, account security and public sign-in do not mount HR providers.
- `apps/marketing`: public suite, product and careers pages. It imports `@stechad/ui` only, never `platform-client`, and links into the app for sign-in and sign-up.
- `apps/platform-admin`: internal administration only. It imports shared packages, carries no tenant header and never mounts customer/HR providers.
- `packages/ui`: shared controls, confirmation/secret fields, toast owners, logo, document styles and existing font/token behavior. `tailwind.config.ts` retains the canonical token definitions.
- `packages/platform-client`: identity/session transport, OAuth destination handling, request revisions, error mapping and product/billing contracts. It imports no app or HR implementation.

Root `npm run dev` serves both entries on one origin; independent app builds compose into root `dist`. Current URLs and `/platform-admin.html` remain stable so shared identity, logout/refresh coordination and callback verification retain their existing semantics. Separate-origin deployment requires an explicit session handoff design and is not part of Phase 6.

Phase 6 verification passed against the composed production build and real isolated Express/PostgreSQL sessions. The final matching desktop state uses the same source dimensions, viewport, density and organization/role/plan/seat values as the historical comparison above. Final evidence: [full source/render comparison](docs/phase6/comparison-full.png), [focused comparison](docs/phase6/comparison-launch.png), [desktop](docs/phase6/workspace-desktop.png), [390 × 844 mobile](docs/phase6/workspace-mobile.png), [mobile account](docs/phase6/account-mobile.png), [HR navigation](docs/phase6/hr-navigation.png) and [organization settings](docs/phase6/organization-settings.png). The HR capture records the preserved shell and initial loading state, rather than populated dashboard metrics.

Visual inspection of the combined full/focused captures and mobile/account views found no actionable P0/P1/P2 regression. The existing flat burgundy token, Lucide symbols and minor badge/divider differences remain intentional P3 differences from the generated source. Mobile retains its account menu, stacked content and horizontally scrollable organization navigation without document overflow. The selected Phase 5 direction is preserved.

[Final browser result](docs/phase6/result.json): 80 requests, zero uncaught exceptions and zero console errors; the sole HTTP denial is the expected last-owner 409. Verified global sign-in without private HR requests, refreshed HR authority/navigation, disabled future products, organization rename/header refresh, member pause/restore, invitation validation, last-owner protection, subscriptions and organization switching. Development-mode real-API checks also passed, as did the existing production platform MFA/PKCE/cross-tab session and product-management browser fixtures.

Root workspace tests pass: 154 Vitest tests (customer 121, platform administration 20, platform client 13) plus three Node ownership checks. Both independent app builds and composition/utility-CSS validation pass after a clean lockfile installation. Independent Spec and Standards reviews found no substantive findings. At Phase 6 close, TypeScript and ESLint were at the inherited baseline (20 TypeScript errors, 41 ESLint errors, 14 warnings). The Phase 1–6 remediation below cleared them. Existing bundle-size, React Router future-flag and Browserslist advisories remain.

## Organization console

`OrganizationConsole` replaces the Workspace and Products tabs, which listed the same products twice. One sidebar holds **Products** (every catalog product, "Soon" for coming-soon ones), then **Organization**: Members (owners/admins, with a count of pending join requests), Billing (owners/admins) and Settings. The sidebar uses the same dark colours and icons as HR's `ConsoleRail`: `#111827` background, white text at 75%, and a `#8b0000` tile with a white edge marker for the current page.
- **Open** (240 px, the default on first visit): uppercase headings, labels, "Soon" notes and the pending-joins count.
- **Folded** (64 px): exactly the HR rail. Icon tiles carry tooltips and accessible names, the count becomes a corner badge, and a divider separates products from organization pages.

The dark column runs the full height of the page and only its contents stick while scrolling, so no gap appears under it once the header scrolls away ([before](docs/console/console-scrolled-before.png), [after](docs/console/console-scrolled-after.png)). One button at the top ("Collapse sidebar" / "Expand sidebar") switches between the two, and the choice is remembered in the browser (`stechad.console-sidebar-folded`). HR's own rail stays icons-only. On phones (≤767 px) the sidebar becomes a dark horizontal scroll strip with labels under the header, whatever the folded choice, and the current page's link is scrolled into view. `console.ts` holds the shared catalog context and product icons.

- `/workspace` and `/organization/products` open the first available product; with no products, an empty state explains who to contact.
- `/organization/products/:key` is the product page (`ProductPage`): icon, name, description, status chip and "You are {role}", with one primary action: **Open {product}** when the member has access, or **Set up {product}** for owners/admins when it is not activated (confirmed in a dialog; setting up assigns nobody). Below it, a guidance box names the next step for the current state (not set up, no role yet, subscription paused, suspended, unavailable).
- Owners/admins of an activated product get tabs: **Overview** (your access, plan, seats), **Access** (`ProductAccess` embedded, at `/access`) and **Subscription** (plan, seats, status, link to Billing, at `/subscription`). Members see the Overview only; a tab URL falls back to it and never requests access data.
- `/organization/members` holds the member directory, invitations and join code. `/organization/settings` keeps organization details, support access and leaving. Members see only a note on the members page.
- Settings, members and billing use the product page's column (72 rem, centred beside the sidebar, 40 px padding; 16 px on phones) and the same Montserrat 32 px page title.

Evidence, 2026-12-12 (mocked API, real components): [product desktop](docs/console/product-desktop.png), [access tab](docs/console/access-desktop.png), [members](docs/console/members-desktop.png), [product 390 px](docs/console/product-mobile.png), [members 390 px](docs/console/members-mobile.png). Dark sidebar: [open](docs/console/console-dark-open.png), [folded](docs/console/console-dark-folded.png), [390 px strip](docs/console/console-dark-mobile.png).

### HR inside the console

The header holds only the brand, the organization selector and the account menu. Inside HR, `ConsoleRail` is a 64 px dark (`#111827`) icon rail left of HR's own sidebar. It lists the products, a divider, then Members (with the pending-join count), Billing and Organization settings, with the same visibility rules as the console sidebar. Every item links to its console page; HR is marked as the current page (burgundy tile and a white edge marker). Coming-soon products are dimmed. Each icon has a tooltip and an accessible name such as "CRM (coming soon)" or "Members, 2 waiting to join". HR's sidebar sits to the right of the rail and is headed "HR", the organization name and the person's own role (never read from the URL). A role-only check that fails on another persona's area (`/admin`, `/dashboard/staff|pm|talent`), for example the previous account's page kept as the sign-in destination, redirects to the person's own HR home. "Access denied" stays for missing capabilities inside their own area. Its "Organization products" link is gone.

Below 768 px the rail is hidden. Its links appear as an "Organization" group at the bottom of HR's slide-out menu, which closes when one is chosen. Outside the console sidebar the organization's settings link reads "Organization settings", so it never clashes with HR's own "Settings". The rail, the console sidebar and the phone menu all read from `consoleLinks()` in `console.ts`, so they always agree.

Evidence, 2026-12-12 (mocked API, real components): [HR desktop](docs/console/hr-desktop.png), [HR phone menu, 390 px](docs/console/hr-mobile-menu.png).

### Billing page

`OrganizationBilling` sits in the console column under the title "Billing", with **Refresh billing** in the page header. It has four sections. Each is a card with an icon, a title and an optional note.

- **HR subscription**: plan name, monthly price and a written-out status badge. Three tiles follow:
  - Seats: "1 of 5 used" with a bar and the seats left to assign.
  - Current period: shown as dates only, with "Renews …" on paid plans, "Next period starts …" on free plans (Preserved legacy HR included: nothing is charged), or "Ends …".
  - During a trial, Current period becomes **Trial**: "9 days left", rounded up, with "Ends Dec 26" under it. On the last calendar day it reads "Ends today at 3:40 PM". It turns amber with 3 days or fewer left. The Products card shows the same, as "Trial · 9 days left" (managers only), and so does platform admin Organization billing.
  - Renewal: Automatic or Manual on paid plans. Free plans show "No payment needed" and hide the automatic-renewal toggle.

  The trial notice repeats the countdown and has a **Keep {plan} after my trial** button. That button opens the checkout dialog titled "Keep {plan} after your trial", for the same plan and seats. Its description says the remaining trial days carry over: "this paid month runs until {trial end + 1 month}". Without keeping the plan, the organization moves to HR Free if everyone using HR fits its seats, or loses HR access. Trial reminder emails link to `/organization/billing?organization={id}&keep=1`. That switches to the organization, opens the same dialog once, and removes the query from the address. A trial that ended without fitting gets its own amber notice. The "N-day free trial" line on plan cards is hidden once the organization, or the person viewing, has used a trial.

  Below the tiles come notices (no access, trial, grace period, cancellation, scheduled change) and usage rows with meters. The actions are ordered by risk: renewal toggle, Refresh HR access, and **Cancel at period end** last, set apart on the right in red text.
- **Change plan** (**Choose a plan** when there is no subscription): HR plans as radio cards (`role="radiogroup"`, "HR plan") showing price per month, included seats, extra-seat price, maximum seats and trial. The current plan carries a "Current plan" badge. The **Total seats** box, its pricing note and the features appear only after a plan is picked. The box takes the total number of seats, and the note spells out the sum as you type: "5 included in the base fee (₦10,000) + 5 extra × ₦2,000 = ₦20,000 per month. Up to 10 seats." Plans with no extra-seat price just say how many seats the base fee includes, then **Review plan and price**. Prices shown on the page are the plan's list prices. The amount you confirm is always the server's quote, shown in the dialog with a total row.
- **Checkout dialog** (not a section): choosing, reviewing and paying happen in one place. **Review plan and price** opens a dialog with the server's price lines and total. Payment fields appear only when money is due now, so a free plan, a change scheduled for renewal or a trial shows none. Those fields are a "Payment" group with:
  - the provider, shown as text ("Paying with Paystack (test mode)") when there is one and as a select when there are several;
  - the renewal-consent checkbox;
  - one line saying payment finishes on the provider's page.

  When the organization is on Preserved legacy HR, the dialog shows an amber note above the buttons: "You're on Preserved legacy HR with unlimited seats. Choosing this plan replaces it, and you can't switch back yourself. Only STECHAD support can restore it."

  The primary button names the amount and the provider ("Pay ₦5,000.00 with Paystack"), and the button row stays pinned to the bottom so Pay is reachable on phones. Paying sends the browser straight to the provider's hosted checkout. An open invoice's **Pay** button opens the same dialog, with "Total due".
- **Unfinished payment** (only when one exists): an amber notice under the page title, "Payment not finished: ₦X for {plan} with {provider}", with **Continue payment**, which reopens the same hosted checkout, and **Check payment status**. Status checks never redirect.
- **Unfinished checkout** (a first-term checkout whose payment failed, expired or never started): an amber notice, "Checkout not finished: ₦X for {plan}", saying what happened to the last payment, with **Continue payment** and **Discard checkout**. It holds no seats. A checkout with a payment in progress shows the notice above instead, and can't be discarded until its status is checked. Expired payments read "Expired · no money received".
- **Plan seats**: picking a plan pre-fills the seat count with the number of people using HR, kept within the plan's allowed range. A plan whose maximum is below that number is disabled and reads "Too small: N people use HR". If STECHAD support has scheduled the end of Preserved legacy HR, the scheduled-change notice says so and offers no Remove button.
- **Invoices and payments**: one row per invoice with plan, dates, amount and status badge. Expanding a row shows its lines, payments and a Pay button.
- **Subscription history**: a short timeline showing five entries, with "Show all".

**Test payments.** Test (sandbox) provider keys work only outside production, and a payment they settle still grants the plan. To keep test payments from looking like revenue, the page labels them with a violet **Test payment** badge, which never carries a status meaning:
- next to the status badge on HR subscription, with one line under the price saying no real money moved, when `payment_mode` is `test`;
- next to the plan name on each test-paid invoice row;
- as "· test mode, no money moved" on the payment line inside the invoice.

If a key switch means a saved test card can't be charged, the history reads "Automatic renewal skipped: the saved card was a test card. Pay the renewal invoice to continue."

In platform admin, Payment providers shows "Test keys are not allowed in production" when the server refuses a provider's test keys.

Status colours: green for active or paid, blue for trial, amber for open, pending or past due, and grey for ended or void. The text always names the status.

Evidence, 2026-12-12 (mocked API, real components): [billing desktop](docs/console/billing-desktop.png), [billing 390 px](docs/console/billing-mobile.png).

**Preserved legacy HR in platform admin.** In Organization billing, the HR subscription card lists **Put on Preserved legacy HR**, or **End Preserved legacy HR** when it is already on legacy, in its actions rows (only with `platform.billing.provision`). Each opens a reason dialog that spells out the effect. Putting an organization on legacy is immediate. Ending it schedules the free plan for the end of the period, and the card then reads "Preserved legacy HR ends {date}".

### Toasts

One-off results go in a Sonner toast (`notify` from `@stechad/ui/sonner`) at the bottom right, so they stay in view wherever the page is scrolled. Each starts with a word: **Done** (green), **Error** (red), **Note** (neutral). Done and Note close after 4 seconds and Error after 5. Every toast has a close button. Both apps mount one `Toaster`.

Three kinds of message stay inline:
- errors inside an open dialog;
- notices that describe the current state (no access, grace period, trial, scheduled change, plan move, unfinished checkout or payment). A plan move notice names the date and new monthly price and says another plan or cancelling is still possible; it has no Remove button, unlike a change the organization scheduled itself;
- a page that failed to load, with its Retry button.

### Granting a platform role

The grant dialog's **Person** field is a search box (`role="combobox"`). From two characters it searches accounts by email or name (`GET /platform/users?search=`, 8 results, 250 ms debounce). Matching people appear as a list. Suspended or unverified accounts are greyed out with the reason and can't be picked. Picking a person replaces the field with their name and email and a **Change person** button. A pasted user ID (UUID) is used as is. Help text under the field explains both. Enter picks the only usable match rather than submitting the dialog. The codes `INVALID_IDENTIFIER`, `GRANT_TARGET_UNAVAILABLE`, `PLATFORM_GRANT_EXISTS` and `INVALID_PLATFORM_ROLE` show as plain sentences, never as raw codes. Evidence: [grant dialog](docs/console/grant-dialog.png).

## Phase 1–6 remediation

- **Marketing site** (`apps/marketing`, entry `marketing.html`): superseded by **Marketing sites** below. `/landing` still redirects permanently to `/hr`. Hosts come from `VITE_MARKETING_ORIGIN`, `VITE_APP_ORIGIN` and `VITE_ADMIN_HOST`; when unset, everything works by path on one origin. `admin.` redirects to the app origin's `/platform-admin.html`, so sessions keep one origin.
- **Business sign-up** (`/get-started?product=hr`): account, then email verification, then create or join an organization, then activate HR. A join code creates a pending request. Creating an organization needs a verified email. Talent sign-up stays under `/careers`.
- **Organization settings** (owner/admin): manage join codes (view, rotate, disable, approve or reject requests; approval grants membership only) and support access (approve, reject or revoke a platform request; see who asked, why and until when).
- **Platform administration**: Billing shows payment providers with key status and renewal mode, and enables or disables each one through a reason dialog. The Support access view requests time-boxed, read-only access to one organization, lists your own requests, opens the five read-only resources while access is active, and ends access early.
- **Platform billing plans**: one table row per plan (price, seats, extra seat, trial and grace) showing its newest available version. The Version button opens that plan's history, where each version has Retire or Make available; New version starts from the current one. Only exceptions are badged (Retired, Internal, Current). Plans with no available version stay hidden behind "Show retired plans (n)". Screenshot: [billing plan catalog](docs/platform-admin/billing-plan-catalog.png). Each version also has Edit. A version nothing has used yet (marked "Not used yet") can change every term and has Delete; a version in use opens the same form with only the name editable, and the dialog says to publish a new version for new terms. Edits and deletes ask for a reason. Screenshot: [plan edit and delete](docs/platform-admin/billing-plan-edit-delete.png). The current version of a plan with older versions has Move subscribers: a dialog previews who moves (from which version, seats, price before → after) and who stays and why, then asks for a reason. A plan with a scheduled move shows "n moving at renewal" in its row; the target version shows the count and Cancel move. Screenshot: [plan move](docs/platform-admin/billing-plan-move.png).
- **Customer billing** shows only enabled, configured providers. It explains that FairsurePay renews manually.

Platform MFA setup shows a QR code drawn in the browser (inline SVG via `qrcode-generator`) from the `otpauth://` URI; the secret is never sent to a third party. The setup key stays masked below it, revealed with its Show button, as the manual fallback. The recovery-codes step offers "Download as .txt": the file is built in memory and saved by the browser, and the codes are never stored or sent anywhere.

Interaction contracts: the platform support request is a `noValidate` form with explicit submit and first-invalid focus (organization picker, then minutes). Customer join-code and support-access panels use stale-response sequence guards. Platform-admin views share one list of authorization-change codes (`authorizationChange.ts`). The careers page lists up to six public jobs from `GET /api/jobs`, with loading, empty and failure states. Its failure state still offers sign-in.

Verification, 2026-12-11 (Phase 1–6 remediation): marketing pages were captured from the composed production build at 1440 px wide and 390 px mobile. See [suite](docs/remediation/marketing-suite-desktop.png), [HR](docs/remediation/marketing-hr-desktop.png), [HR mobile](docs/remediation/marketing-hr-mobile.png) and [careers](docs/remediation/marketing-careers-desktop.png). The careers capture shows the jobs failure state, because no API ran during capture. Visual review found no P0–P2 issues. The authenticated screens (`/get-started`, join codes, support access, provider switches) are verified by component tests against the real API contracts, not by browser captures. Browser capture against a live API remains a follow-up.

Gates: `npm test` runs typecheck, lint (0 errors, ceiling of 14 warnings; the remaining effect-dependency warnings were left alone because changing them risks behavior changes), the ownership checks and all workspace tests (marketing 6, platform client 21, platform administration 18, customer 129). After the organization console: customer 137; with HR inside it: customer 140. CI runs the same gate plus the build.

## Marketing sites

One app (`apps/marketing`, react-router) serves two sites. The **suite site** (`/`, `/products`, `/pricing`, `/security`, `/about`, `/contact`, `/careers`, coming-soon `/crm`, `/finance`, `/projects`) uses `SuiteHeader`. The **HR site** (`/hr`, `/hr/features`, `/hr/features/:module` for people, attendance, leave, expenses, appraisals and recruitment, `/hr/ai`, `/hr/pricing`, `/hr/demo`) uses `HRHeader`: a thin suite strip above the STECHAD HR nav (Overview, Features, AI, Pricing, Request a demo). The `hr.` subdomain keeps its path. `/demo` redirects to `/hr/demo`; an unknown module redirects to `/hr/features`. The host's generated `.htaccess` and `scripts/preview.mjs` route by the same rules (`scripts/htaccess.mjs`). One test checks the host serves every path in the marketing site's own list; another checks `isMarketingPath` against the same paths.

- **Copy and data**: `content/site.ts` (suite, pricing labels, FAQ, offices) and `content/hr.ts` (HR home and the six modules). Pages are `pages/suite.tsx` and `pages/hr.tsx`; shared pieces are `components/ui.tsx` (`SmartLink`, `Section`, `BrowserFrame`, `CheckItem`) and `components/styles.ts`.
- **Screenshots** in `public/marketing/hr-*.png` come from an isolated demo organization with fictional people (Kestrel Logistics, `@kestrel.example`), never from real or local records. Every `BrowserFrame` image has alt text describing what it shows, and no caption.
- **Pricing** (`components/PlanCatalog.tsx`) reads `GET /api/public/billing/plans?product=hr`, the only source of prices. A team-size stepper ("How many people will use HR?") prices each plan for that size. Free links to `/get-started?product=hr`; a paid plan links to `/get-started?product=hr&plan=<id>&seats=<n>`. A plan the team does not fit offers Talk to sales. When the API fails, the page says "Prices can’t be shown right now." and still offers Start free and Ask sales. Below the cards: a comparison table and the billing FAQ.
- **Buying from the pricing page**: the customer app's `/get-started` keeps the chosen plan in session storage through account, email check, organization and turning on HR, showing it in a summary panel. The last step reads "Turn on HR and continue to checkout" and opens Billing with the checkout dialog prefilled. Someone already signed in picks an organization under "Buy this plan for". Billing drops the plan if it is no longer offered ("That plan is no longer offered. Choose a plan below."), asks to turn on HR first when there is no subscription, and clamps seats to the plan's limits.
- **Request a demo / Contact** (`components/DemoForm.tsx`): one form posting to `POST /api/public/demo-requests`. Required: full name, work email, company, team size, country; optional: phone, message. Contact adds "What do you need?" (Book a demo / Ask sales a question; `?topic=sales` preselects it). Errors show under each field, and the first invalid field gets focus. A hidden honeypot field is included. The thank-you appears only after the server saves the request; a rate limit or validation message from the server is shown as is. The privacy line "We use these details only to reply to this request." sits under the button. No newsletter, no tracking.
- **Platform administration → Demo requests** (`PlatformSales.tsx`, `platform.sales.read`; changes need `platform.sales.manage`): status filter (New, Contacted, Closed) with counts, search, and a card per request with a staff note and "Mark as …" actions. Requests redacted after 12 months closed show that their details were removed.
- **Terms and Privacy** (`/terms`, `/privacy`; copy in `content/legal.ts`, page in `pages/legal.tsx`): one reading page each. The header shows "Version N · Effective <date>"; an "On this page" contents list sits beside the text on wide screens (sticky) and above it on phones, with a link to the other document. Both are linked from the footer's bottom row. The text is a plain-language draft that needs legal review before launch. `TERMS_VERSION` appears in three places that must agree: `content/legal.ts`, the customer app's `lib/terms.ts` and the backend's `services/terms.js`.
- **AI** (`/hr/ai`, copy in `hrAi` in `content/hr.ts`): the hero fills the first screen below the header and shows the Assistant with a leave answer and its Confirm card. One section per group follows, each with an anchor: `#ask` (Data answers chart), `#assistant` (six points, no picture), `#drafts` (job post draft preview) and `#documents` (receipt preview). Then "How AI handles your records" (four checks and a link to Security) and the closing band. The page gives no request numbers: it says AI comes with plans that include AI features, each with a monthly number of AI requests, and links to pricing, where the live plan catalog already lists "AI features" and "AI requests". It never names an AI provider. The HR home has one AI section after the module explorer: four linked cards to `/hr/ai#…` and "See all AI features". Recruitment and Expenses each mention AI in one point. `usePage` scrolls to the `#hash` target when there is one. The page is live even when AI is turned off on the platform; the owner chose this (2026-12-23).
- **Motion** (`marketing.css`): the hero enters once (`m-enter`); linked cards lift 2px (`m-lift`); buttons press (`m-press`); screenshots zoom slightly inside their frame (`m-zoom`); text links draw an underline (`m-underline`). Nothing fades in on scroll. Under reduced motion, all of it is turned off.
- **Consulting clients** (`components/LogoStrip.tsx`, About page only): one greyscale strip (`public/marketing/consulting-clients.png`) headed "Companies our consulting team has worked with", its alt text naming each company. These are clients of STECHAD's consulting work, not product customers, so the strip never appears on a product page.

Verification, 2026-12-12: captured from the composed build against the local API at 1440 and 390 px. See [suite home](docs/marketing/suite-home-desktop.png), [HR home](docs/marketing/hr-home-desktop.png), [HR home mobile](docs/marketing/hr-home-mobile.png), [HR pricing](docs/marketing/hr-pricing-desktop.png), [HR pricing mobile](docs/marketing/hr-pricing-mobile.png), [leave module](docs/marketing/hr-module-leave-desktop.png) and [request a demo](docs/marketing/hr-demo-desktop.png). No page scrolls sideways at either width. Prices load live from the plans endpoint.

AI page, 2026-12-23: the four screenshots (`public/marketing/hr-ai-*.png`) are the real customer app at 1440x900 over a mocked API filled with Kestrel Logistics data. Captured from the dev server at 1440 and 390 px; no sideways scroll, and the hero is the only thing on the first screen at 1440x900. See [AI page](docs/marketing/hr-ai-1440.png), [AI page mobile](docs/marketing/hr-ai-390.png) and [HR home with the AI section](docs/marketing/hr-home-ai-1440.png).

Attendance module, 2026-12-14: "Daily work summary" replaces the "Automatic clock-out" card while stakeholders decide on that feature (its setting stays commented out in Account settings). See [attendance module](docs/marketing/hr-module-attendance-desktop.png).

## Sign-up agreement and password fields

- **Agreement** (`apps/customer/src/components/TermsAgreement.tsx`): business sign-up (`/get-started`) and talent sign-up show a required checkbox, "I agree to the Terms and Conditions and Privacy Policy", above the submit button, with both documents linked in a new tab so the form is kept. Submitting without it shows "Tick the box to agree to the Terms and Conditions and Privacy Policy." under the box, moves focus to it, and sends nothing. Sign-up sends `accept_terms: true` and `terms_version`; the server refuses anything else. Under "Continue with Google": "By continuing with Google you agree to the Terms and Conditions and Privacy Policy." Invited people (accept invite) are covered by their organization and see no box.
- **Password and secret fields** use `PasswordInput` from `@stechad/ui`: an eye / eye-off button inside the field's right edge (44 px wide), never a text "Show password" button. The button is named after its action and what the field holds ("Show password", "Hide confirmation password", "Show recovery codes"), reports its state with `aria-pressed`, follows the field's disabled state and never submits the form. `SecretField` builds on it. After a password change in Account settings, all three fields return to hidden.

Verification, 2026-12-12: [terms](docs/marketing/terms-desktop.png), [terms mobile](docs/marketing/terms-mobile.png), [privacy](docs/marketing/privacy-desktop.png), [sign-up agreement and eye toggles](docs/marketing/signup-agreement-mobile.png) and [platform sign-in](docs/marketing/platform-signin-eye-mobile.png), from the composed build. No page scrolls sideways.

## Organization picker and organization billing

Billing, Products and Support access in platform admin choose an organization with one shared picker (`apps/platform-admin/src/OrganizationPicker.tsx`), never a typed ID.

- **Picker:** a combobox. Typing searches names and slugs (`GET /platform/organizations?search=`, 250 ms pause, up to 10 rows); a pasted ID also works (`organization_id=`). Before typing it lists the newest ten. Rows show name, slug and a Suspended or Archived badge. Arrow keys move, Enter picks, Esc closes. Once chosen it shows as a row with **Change**, which clears it and puts focus back in the search box.
- **Address:** the choice is kept in `?organization=<id>` beside `?view=`, so a refresh or a shared link reopens it and it carries between the three tabs.
- **Loading:** choosing an organization loads its data at once; there is no Load button.
- **Organization billing panel** (`OrganizationBillingPanel.tsx`), picked from three prototypes (branch `prototype/org-billing-panel`): one card per product subscription with plan, Legacy badge, status badge, seats used with a bar ("6 of 8 used"), period or trial end, renewal and any scheduled change. Each action sits in its own row under the facts with a sentence on what it does; Suspend is red. Viewers see no action rows. Recent invoices are a table (date, purpose, amount, status); purpose hides below `sm`.
- Screenshots: `docs/platform-admin/org-billing-desktop.png`, `org-billing-mobile.png`, `org-picker-search.png` (real components with faked API responses).

## Expense totals

Expense claims can be in different currencies, so totals are shown per currency and never added together: "₦200,750 · £120 · $45", most-used currency first. Each amount stays on one line and the list wraps between amounts, with the dot at the end of a line. Whole amounts have no decimals. The staff dashboard Expenses card uses `summary.expenseTotals` from the server (all claims, not only the five listed); the Expenses page totals its full claim list with the same rule (`apps/customer/src/hr/lib/expenseTotals.ts`). With no claims the cards read "No claims yet"; with nothing approved, Approved reads "Nothing approved yet". Icon: wallet. Screenshot: `docs/hr/expense-totals-per-currency.png`.

## Adding an organization and the free-trial notice

- **Create or join from inside the app:** a "+" button beside the organization switcher (labelled "Create or join an organization") and a "Create or join another organization" link on the Choose an organization screen. Both open `/get-started?product=hr&add=1`, which starts on Create new / Join with a code.
- **Public header when signed in:** "Go to workspace · Sign out" instead of "Talent Signup · Login". The header links show on phones too; below `sm` only the logo mark shows.
- **Free trial already used:** each person gets one free trial. Get started asks `GET /api/billing/account` and, when a chosen plan has a trial, says "You've already used your free trial, so this plan starts paid." On Organization billing the plan card reads "Free trial already used", and the checkout explains why there's no trial button: "This organization has already had its free trial." or "You've already used your free trial in another organization, so this plan starts paid."
- Screenshots in `docs/organizations/` (dev server with a faked signed-in session).

## Creating the organization during sign-up

Business sign-up never leaves a person without an organization.

- **Sign-up form:** Get started asks for **Company name** below Work email (2 to 200 characters). The name waits on the unverified account and reserves nothing.
- **After the code is verified:** the organization is set up with no further questions. A full-page "Setting up <name>" loader runs `POST /organizations/setup`, which creates the organization (web address from the name, numbered if taken), turns on HR and makes the founder its administrator.
- **Where it ends:**
  - If the chosen plan's free trial starts, the person lands in the workspace.
  - If a plan was chosen but no trial started, they go to that plan's checkout.
  - With no plan, they land in the workspace.
- **Plan note:** before setup it says what will happen: "Your 14-day free trial starts as soon as your organization is set up. No payment needed now.", or that the plan starts paid when the trial was used.
- **If setup fails:** "Finish setting up your organization" shows the name in an editable field with **Try again**. It never falls back to the old multi-step form.
- **No organization yet** (Google sign-up, older accounts): one screen, "What's your company called?", with the same setup and a **Join with a code** link to the existing join form. Pending join requests are listed below.
- **Add another organization** (`?add=1`) keeps Create new / Join with a code. Create uses the same setup, so there is no separate "Turn on HR" step.
- **Screenshots:** `docs/organizations/signup-company-name*.png`, `company-step*.png`, `setup-retry.png`.


## Organization talent page (public)

Each organization whose plan includes the talent page has a public page at `/talent/<slug>`, drawn in its own theme outside the STECHAD layout (`apps/customer/src/talentPage/`). The themes come from the prototype (branch `prototype/talent-page`).

- **Themes:** Clean, Editorial, Bold, Warm and Dark. Each sets the ground, surface, ink, line, radius, hero layout and card style. The organization's accent is darkened (light grounds) or lightened (dark grounds) until it reaches 4.5:1 contrast on the theme's ground; in Dark, on its lighter cards and forms too. Warm's hero without a photo is an accent band, and all its text takes the colour that reads there. Button text on the accent is near-black or white, whichever reads better, or black on the few mid tones where neither reaches 4.5:1.
- **Fonts** (`fonts.css`, `FONTS` in `themes.ts`): six self-hosted families, all under the SIL Open Font License, with real italics. Visitors' browsers make no third-party font requests. The content stores the key, which names the role, so a family can change later.

  | Key | Shown as | Family |
  |---|---|---|
  | `inter` | Inter | Inter |
  | `montserrat` | Montserrat | Montserrat |
  | `serif` | Serif | Noto Serif |
  | `friendly` | Friendly | SN Pro |
  | `condensed` | Narrow | Noto Sans, 75% width |
  | `technical` | Technical | Iosevka Charon Mono |

  Editorial's headings use the visitor's own serif until the page picks a font. Each family comes in three files, and a browser fetches only those the page has text for: `latin`; `nigeria` (Yoruba, Igbo and Hausa letters, tone marks, ₦); `latin-ext` (every other Latin letter and currency). Their CSS names start with `TP`, so the rest of STECHAD keeps its own two files. Fallbacks are sized to match, so the page doesn't jump when a font arrives. Browsers and the service worker keep these files for good: a changed font needs a new file name.
- **Page-wide style** (`page_style`, `pageLook` in `themes.ts`): a heading font, a text font, a base text size (small, normal, large) and corners (square, soft, round). The page, the sign-up form and job pages all follow it. Corners set on a picture, button, card or form win. Small print never goes below 12px, and headings keep their size on phones.
- **Brand colours** (`palette`): up to eight, each with a name. Styles and text refer to one by its id (`brand:<id>`), so recolouring it reaches every place that uses it.
- **Sections:** fifteen types, in the organization's order: hero, about, why, open roles, how it works, FAQ, text and image, sign-up, the six under **Sections about the organization**, and the **Blank section** people build themselves. Texts are rich text (bold, italic, underline, strikethrough, links, colour, highlight, size, alignment, lists; contract in issue #148), drawn as React elements, never as HTML. Text not edited since keeps the older Markdown subset (paragraphs, `- ` lists, bold, italic, links). Only `https`, `http` and `mailto` links become links.
- **Sections about the organization** (contract in issue #148), each holding up to 12 items:
  - **Stats:** a figure and what it counts, with a line above each. All figures share one size, a step smaller when a long one would not fit.
  - **Testimonials:** a quote and a name, with an optional role and photo, marked up as `figure`, `blockquote` and `figcaption`. They follow the theme's card style; without boxes the quote takes the heading font.
  - **Logos:** grey until pointed at, and sized to cover the same area, so a wide logo and a tall one weigh the same. They flow side by side until someone chooses columns. White around a logo disappears on a light background; on a dark one each logo gets a light tile. The company name is the alt text, and an optional web address opens in a new tab.
  - **Gallery:** pictures cropped to 4:3 (16:9 for one alone), with their description as alt text. On phones they stand two across, and an odd last one takes the whole row. Clicking one opens it whole in the browser's own dialog, which closes with Escape and gives focus back.
  - **Video:** one YouTube or Vimeo video behind a cover picture, or a plain cover when there is none.
  - **Call to action:** a heading, a text and the hero's two buttons, on the accent colour. It follows the hero's rule: "See open roles" shows only where a list of roles does.
  - Cards choose their columns by how many there are, so the last row is rarely left with one. A section with nothing in it draws nothing at all: no heading, no gap. Never invent figures, quotes, people or companies as sample content.
- **Blank section** (`BlankSection.tsx`, `blank.ts`, contract in issue #148): up to six rows, each with one of six fixed column layouts (one, two equal, wide and narrow, narrow and wide, three, four), and up to 40 elements stacked in the columns: heading, text, picture, button, video, icon, divider and spacer. There is no free positioning.
  - A column can be a **box** with the options cards have. Any background, border or shadow makes one. Colours inside adapt to the box, as in a card.
  - Text is larger and pictures are wider where a column has room. A row of four shows two by two on small tablets.
  - **Phones** put columns under each other, left to right. A row can put its last column first, or keep two to a line. What phones hide leaves no gap.
  - **What visitors never get** (`shownSections`): an element that isn't finished, a button that leads nowhere, and every column, box or row this leaves empty; the columns that remain share the row. A section with nothing to show draws nothing, so nothing links to it either. A button to a section that phones hide is left out on phones only.
  - **Buttons** lead to a section of the page, a web address (new tab) or an email address. Every section has an anchor for this, `section-<id>`.
  - **Headings:** a large heading is an `h2` and names the section; small ones after it are `h3`. A small heading with no large one before it is an `h2`, so no level is skipped.
  - **Icons** (`icons.tsx`): 62 from lucide, decoration only, so the words beside them carry the meaning. Their file loads only on a page that shows one. A name the page doesn't know draws nothing, so the set can change.
- **Video and privacy** (`video.ts`): nothing is asked of YouTube or Vimeo, not even a thumbnail, until a visitor presses play. The player's address is built from the video's id (with an unlisted Vimeo video's code), never from the pasted link: `youtube-nocookie.com`, and Vimeo with do-not-track. The frame has the section's heading as its title, may only autoplay, go fullscreen, show picture in picture and play protected media, and tells the site the page's origin and no more; YouTube refuses to play without that. Focus moves into the player.
- **Section and element styles** (`sectionStyles.ts`, contract in issue #148): anything left out is drawn as the theme draws it, and a page without styles is drawn exactly as before they existed. Sections take a background (colour, gradient, or picture with an overlay and a crop point), a text colour, spacing, content width and a bottom edge (line, slant or curve, cut into the section below). Pictures, a video's cover included, take a shape, corners, a crop point and alt text; buttons wording, filled, outline or text, a colour and a shape, and the second one can be hidden; cards a background, text colour, border, shadow, corners and columns; the sign-up form a background, text and border colour, corners, and its button's colour and shape. The form keeps its look in every step and on job pages.
- **Colours adapt to what is behind them:** text, quiet text, links, focus outlines and buttons that nobody coloured change until they reach 4.5:1 on the background someone chose, and lines and cards take a tint of it. Brand colours count like any other. A picture counts as its overlay, and a gradient as its two ends and its middle. The logo follows: it turns white or black when the background is dark on a light theme, or light on a dark one. Two sets of variables carry this: `--tp-theme-*` are the theme's own and the brand's, and draw the colours people chose; `--tp-*` are set again by each section, card and form.
- **On phones** columns stack, a slant or curve keeps its height, and a shaped picture keeps its shape. A word too long for the screen breaks; no other word does.
- **Phone options** (`style.phone`, narrower than 640px only): a section can have its own text size, alignment and space above and below, or not show at all. The size (S 0.85, M 1, L 1.1, XL 1.25, 2XL 1.4) multiplies the page's text size and each text's own; headings take only the section's. The alignment wins over the ones texts have, and moves the logo, buttons, step numbers and lists along; roles and the form keep their own layout. Words and colours are the same everywhere.
  - Nothing links to a section phones don't show: "See open roles" goes with the last list of roles that shows, or goes too. The edge of the section above a hidden one is cut into whatever follows. Sign-up always shows.
- **Animations** (`reveal.ts`): none, subtle fade or slide up (24px), 600ms, once, for the page (`page_style.animation`) or one section (`style.animation`, which may be none). A section's content waits invisible until its first line would show; its background doesn't wait.
  - What is on screen when the page opens never waits. Scrolling, a link, Tab and find in page all bring content into view, and what was jumped over counts as reached.
  - Nothing waits or moves on paper, for people who ask for less motion, or in a browser without `IntersectionObserver`. Only opacity and transform change, so nothing around it moves.
- **Open roles:** only open public jobs. Each links to `/talent/<slug>/jobs/<id>`, where the role sits beside "Join the talent pool to apply". A closed role says "This role is no longer open" with a link to join.
- **Joining** (the sign-up section): Continue with Google, or name, email, password and the Terms box; then the email code; then main skill, city, country, an optional PDF CV (up to 5 MB) and "I agree to share my profile and CV with <Org>". People already on STECHAD sign in and come back to the page. After joining, the section shows the status: "Waiting for <Org> to approve you", "You're in <Org>'s talent pool" with **Open your portal**, or that they weren't added.
- **Waiting talent in the app:** anywhere outside the public pages and account settings, a person whose selected organization hasn't approved them sees "Waiting for <Org> to approve you", with a link back to the page, their other organizations and Sign out, not the organization picker.
- **The role they came for:** approved talent see "The role you came for" with **Apply now** at the top of Jobs until they apply.
- **Unavailable:** a page that isn't published, or whose plan lacks it, shows "This page isn't available".
- **Search and previews:** title "Join <Org>'s talent pool". The description comes from the hero text. `noindex` is set when the organization hides the page from search. Open Graph tags are set in the browser, and link-preview bots get theirs from the backend (README, Link previews). Both read only the hero, whatever other sections the page has.
- **`/talent-signup`** goes to `/talent/stechad` once STECHAD publishes its page. The form has no referral code field (HR referrals were removed; a platform-wide program comes later).
- **Public jobs:** people allowed to publish (owners, admins, HR administrators, roles given "Publish jobs publicly") see "Show on your public talent page and job board" when posting or editing a job. It is on by default. Everyone else is told only approved talent see their jobs. Jobs that aren't public carry a **Not public** badge in Manage jobs.
- **Screenshots:** `docs/talent-page/theme-*.png`, `job-page.png`, `join-details.png`, `waiting-for-approval.png`, `unavailable.png`. With styles: `styled-sections.png`, `styled-sections-mobile.png`; with a font, brand colours, corners and looks: `styled-page-wide.png`, `styled-page-wide-mobile.png`; with phone options: `styled-phone-options-mobile.png`; the six sections about the organization: `new-sections.png`, `new-sections-dark.png`, `new-sections-mobile.png`; a blank section: `blank-section.png`, `blank-section-dark.png`, `blank-section-mobile.png`; the four looks in every theme: `looks.png`.

### Talent page editor

Owners, admins and HR roles with "Manage the public talent page and its sign-ups" edit the page at `/organization/talent-page` (`apps/customer/src/talentPage/editor/`). The **Talent page** link in the console sidebar, icon rail and HR phone menu appears only when the plan includes the talent page and the person may edit it. Anyone else who opens the address goes to the workspace.

- **Header:** the status (Not published, Live, or Live · changes not published) with the page address, the **Desktop** and **Phone** preview switch (icons only; the names are tooltips and what screen readers hear), **Undo** and **Redo**, **View live page** (new tab), **Take offline** (asks first), **Save draft**, and **Publish** or **Publish changes**. Publishing saves unsaved changes first.
- **One layout:** Design, Settings, Versions and the section list on the left; the live page in the middle; the options of what's picked on the right. Both sides collapse to a narrow strip; the left strip keeps Design, Settings and Versions as icons. Below 1100px the list starts collapsed and below 1024px the options do too, so the page gets the room. The editor fills the window below the top bar and each part scrolls on its own.
- **The page in the middle** is the real public page (`PublicTalentPage` with `edit`), drawn at 1280px and scaled to fit; there is no second renderer. Its links don't navigate, a video doesn't play, gallery pictures don't open, every answer under Questions is open, and the sign-up form is a still picture. Picking a section in the list scrolls to it; clicking one in the page outlines and labels it and opens its options without moving the page. A picture, button, group of cards or the form is picked the same way: dashed outline on hover, solid when picked. The label makes room for the text toolbar while a text is edited.
- **Phone preview** (`editor/PhoneFrame.tsx`): the same page in an iframe 390px wide, at most 844px high and smaller where there is less room. An iframe is a window of its own, so the page's rules for phones apply as they do on one; React draws into it with a portal, so there is still one page, one draft and one undo history. Clicking, typing, the text toolbar, colour popovers and shortcuts work as in the desktop preview. The toolbar and popovers are drawn over the window, not inside the phone. Switching keeps the picked section in view.
- **Editing text on the page:** clicking a heading, text, or item title or text puts the caret where the click was, in the theme's own type. Words selected by dragging stay selected. A text shows a dashed outline on hover and a blue outline with a white edge while it's edited, so it shows on any ground. Escape, or clicking elsewhere, ends it. Clicking alone never changes the draft.
- **Text toolbar:** bold, italic, underline, strikethrough, link, colour, highlight, size − and + (S, M, L, XL, 2XL; M is the theme's size), alignment, bulleted and numbered list. Titles have no link or lists, and Enter does nothing in them. It floats above the text at normal size, never over the words being styled, and its popovers open below them. With nothing selected, a character style goes on the whole paragraph. Links accept `example.com` and `me@example.com` and complete them.
- **Colours** (`editor/ColorPicker.tsx`, the only picker): theme colours by name, then the page's brand colours, then Custom as a hex. Theme and brand colours are stored as references and follow the theme, the accent and the palette. A custom colour in use has **Add to brand colours** under it. Swatches show the name and hex on hover, and screen readers hear a brand colour's name and hex. Below 4.5:1 against what is behind the text, the picker warns and offers **Fix contrast**, which darkens or lightens the colour until it reads. It never blocks saving.
- **Looks** (top of a section's options): Plain, Tinted, Accent and Dark, each a small picture of that section in the page's own colours. One click sets ordinary style options in theme colours, as one undo step, and everything stays editable. A look sets the background and lets text, cards, buttons and the form follow it; it clears the section's text colour and the colours of those elements. Words, pictures, spacing, corners and colours given to words stay, and a background picture stays with a new overlay. On an accent background, cards become panels in the page colour; on accent and dark the form does. Every look reads at 4.5:1 or better on every theme (`styling.test.ts`). The look a section has now shows as picked, including one the theme draws itself.
- **Options of a section** (`editor/SectionPanel.tsx`): collapsed groups, one open at a time: **Content**, one for each element the section has (Picture or Cover picture, Main button, Second button, the cards under their own name, such as Stat cards or Logo tiles, Form), **Background and text**, **Spacing and edges**, **Animation**, **On phones**. Clicking on the page opens the matching group; with the keyboard, the same groups follow the section list. A dot marks a group that differs from the theme. Options are small pictures or colour swatches, not dropdowns, and show the theme's own choice as picked.
- **Items** (reasons, steps, questions, stats, testimonials, logos, pictures): add, move and remove, at most 12. Reasons, steps and questions keep at least one; the others start empty. Quotes, names, figures and labels are texts like any other; roles, company names, descriptions and links are plain fields.
  - **Add logo** and **Add picture** go straight to the media library, and closing it adds nothing. Clicking one on the page opens its fields.
  - A web address or video link is completed when the person leaves the field: `example.com` becomes `https://example.com`.
- **Blank section** (`editor/BlankTools.tsx`, `BlankPanel.tsx`, `useBlank.ts`, `blank.ts`):
  - **Start:** choosing it in **Add section** shows the six layouts and six starters as small pictures: Picture and text, Three icons with text, Two boxes side by side, Heading with a button, Picture row, Video with text. Starters hold places to fill in, never sample words. The keyboard starts at the first "+", or in the options of a starter.
  - **Picking** works from the inside out: a click picks the element, a column's empty space picks the column, and the space between columns picks the row. A text is edited at once. The options open with the way back up (**Learning with us › Row 1 › Column 2**), the name of what is picked, and its actions: move up, down, left and right, duplicate, delete, and ⋯ for copying, pasting and resetting its style. Below are the usual collapsed groups.
  - **Adding:** an empty column is one large "+". Around an element, a small "+" sits above and below at its right corners when it is picked or pointed at, so words stay in sight. **Add row** hangs under a picked section. Every "+" opens the same list of elements, or of layouts for a row. A new text is ready to type in, a picture opens the library, and the others open at their first field.
  - **Unfilled** pictures, videos and icons are dashed places that say what to choose; texts ask in their own type. The outline and the options mark what visitors don't see, with the reason. A button they don't get says so under it on the page: "Visitors don't see this button: “Our story” is hidden".
  - **Moving:** drag an element by the handle at its left, within and between columns; a line shows where it lands, the page scrolls along, and Escape cancels. The arrows do the same a step at a time, and go on to the next row at the top or bottom of a column. Fewer columns put the extra elements at the bottom of the last one, and one undo takes that back.
  - **Outline:** the section's **Content** holds its private name and a list of its rows, columns and elements, each with a "+". It does everything the page does without a pointer. The name shows in the section list and wherever sections are named; without one it is "Blank section".
  - **Limits** are said before they're reached: the count from 35 elements on, and at 40 elements or six rows the reason in place of the action.
  - **Button addresses:** a section is chosen by name from a list that says which are hidden or empty. Half an address stays in its field, is left out of what is saved, and both the field and the "Draft saved" message say so.
  - A **look** sets the section, and leaves colours chosen for a box or an element. The contrast note covers boxes, texts, buttons and icons.
  - **Focus and speech:** each action ends with the focus on what comes next (the new text, the first field, the neighbour of what was deleted), and one polite live line says what happened: "Picture moved. Row 1, column 2, 1 of 3." A double-click in a list of things to add, or on delete, counts once (`once` in `editor/frame.ts`).
- **Empty sections** show a dashed box on the page with what to add and that visitors don't see the section yet; their row in the list says **Empty, not shown**. They can be saved and published like that.
- **On phones** (phone icon): show or hide the section, text size, alignment, and space above and below, for phones only. **Same as larger screens** clears them. The group comes first while the preview is a phone and last otherwise. A hidden section leaves a dashed strip in the phone preview, "<title> is hidden on phones", that opens this group, and its row in the list says **Hidden on phones**. Sign-up has no show or hide.
- **Animation:** As the page, None, Subtle fade or Slide up. Choosing one plays it once in the preview; nothing else in the editor moves or waits. People who ask for less motion see no preview of it.
- **Nothing is stored until it differs:** opening a group stores nothing, and choosing what the theme already does removes the option again.
- **Contrast:** when a colour someone chose no longer reads, whether they changed it, the background, the theme or the accent, a note pinned to the bottom of the options names what is hard to read and offers **Fix contrast** for all of it. Design says the same across sections. It never blocks saving or publishing.
- **Reset styles to theme** is in each element's group, in the section's actions (⋯), in the text toolbar for one text, and in Design for the whole page, which asks first. It removes styles, background pictures and text colour, highlight, size and alignment; a section's also removes its animation and phone options, and the page-wide one the fonts, text size, corners and animation. Words, links, bold, italic, pictures, alt text, button wording, a hidden second button and the brand colours stay.
- **Section actions** (⋯): **Duplicate section** (not hero or sign-up; at most 30 sections), **Copy style** and **Paste style**. Pasting applies what the other section has too, with its animation and phone options, and leaves its words, alt text and crop. Sign-up never takes "hidden on phones".
- **Crop position:** drag the point on the picture, or move it with the arrow keys. A new picture starts from its middle.
- **Text in the options panel:** every text is also a field there, reachable with Tab and named by its label; Alt+F10 moves to its toolbar, arrow keys move along it and Escape returns. Panel fields show bold, italic, underline, strikethrough, links and lists; size, colour and alignment show on the page.
- **Undo and redo** (buttons, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y) are one history for every draft change: text, sections and design. Letters typed together undo together; a style, a paste or a move is its own step, and so is one drag of a slider, a crop point or the browser's colour picker, however long it takes. Saving and publishing keep it; restoring a version, reloading after a conflict or leaving the editor clears it. When an undo, or a button's own press, takes away the option the keyboard is on, the focus goes to its group or the title of the options. Address, link and hex fields keep the browser's own undo; button wording, alt text and an item's plain fields use the shared one.
- **Pasting** keeps paragraphs, lists, bold, italic, underline, strikethrough and safe links; fonts, sizes, colours, images and tables' structure go. In a title everything becomes one line. When a paste is too long, the part that fits goes in and the toolbar says so.
- **Older text** (Markdown bodies, literal item text) keeps its look and is stored as rich text only once it's edited.
- **Sections:** drag a row to a new place (a line shows where it lands) or move it up or down, hide (struck through, left out of the page), and delete. Hero and sign-up are always there. Controls show on the picked row and on hover or keyboard focus. **Add section** opens thirteen types beside the list, two across, each with an icon, its name and a few words; all but hero and sign-up. The new section goes before sign-up and is picked.
- **Design:** the five themes as swatches, the accent colour (picker or hex; a note when it was adjusted for contrast), the logo, four collapsed groups, and the page-wide reset.
  - **Fonts:** heading and text pairs, each written in its own typefaces, then a separate choice for headings and for text. **Theme** is first everywhere and stores nothing.
  - **Text size and corners** for the whole page.
  - **Animation** for every section without its own. Each section plays once a visit, so the sign-up steps don't fade in again.
  - **Brand colours:** add, rename, recolour and remove. One drag of a colour is one undo step. A colour in use asks before it goes, saying which sections and parts use it; those places keep it as a hex, in the same undo step.
- **Images** come from the organization's media library: PNG, JPEG or WebP up to 5 MB. The library shows each one whole. An image the draft uses can't be deleted, and the message says where it is used: "This image is used in Logos (section 3). Remove it there first." The server refuses one that is only on the live page. A draft picture that is no longer in the library shows **Missing** with what to do, and "Picture missing" in its place among logos and pictures; the page leaves it out.
- **Settings** save at once: approval before joining, hiding from search engines, and the page address (with a warning that old links stop working).
- **Versions:** the last 10 published versions. **Restore as draft** asks first and doesn't change the live page.
- **Saving:** what the server would refuse is said beside its field in plain words: a missing heading, name, quote or description, a web address that isn't one, a video link to anything but one YouTube or Vimeo video. An empty field says it quietly until someone tries to save, and nothing is called wrong while it is being typed. Trying to save names the section, "Logos (section 3) needs a company name for logo 1", and opens that field. The same happens when the server no longer has a picture. If someone else saved first, the editor says so and offers **Reload**. Leaving with unsaved changes asks first.
- **Phones:** the editor says it works on a tablet or computer and links to the page.
- **Screenshots** (those before 2026-12-25's `editor-preview-icons.png` show the preview switch with words): `docs/talent-page/editor-preview-icons.png`, `editor-on-page.png`, `editor-colour.png`, `editor-narrow.png`, `editor-design.png`, `editor-take-offline.png`, `editor-section.png`, `editor-cards.png`, `editor-contrast.png`, `editor-looks.png`, `editor-fonts.png`, `editor-brand-colours.png`, `editor-brand-picker.png`, `editor-remove-colour.png`, `editor-phone.png`, `editor-phone-options.png`, `editor-phone-hidden.png`, `editor-animation.png`, `editor-add-section.png`, `editor-empty.png`, `editor-items.png`, `editor-problem.png`, `editor-video.png`, `editor-blank-start.png`, `editor-blank-starter.png`, `editor-blank-add.png`, `editor-blank-drag.png`, `editor-blank-button.png`, `editor-blank-phone.png`; the published result is `theme-styled-text.png` and `styled-sections.png`.
- **Checked 2026-12-24** (talent page styling 1) in Chrome at 1440px and 800px with the network mocked: caret, dragged and double-click selection, toolbar and popover positions on the scaled page, undo across a save, pasting, publishing. Pages without rich text are pixel-identical to before in all five themes at 1440px and 390px. The text library (Tiptap) is only in the editor's own chunk.
- **Checked 2026-12-24** (talent page styling 2) in Chrome with the network mocked and the server's own validator checking every save: every option in every group, picking by click and by keyboard, drags as one undo step, drag to reorder, copy and paste, and the three resets, at 1440px and 900px; styled pages in all five themes at 1440px and 390px, with every uncoloured text measured at 4.5:1 or better; the styled sign-up form in each step and on a job page. Pages and job pages without styles are pixel-identical to before in all five themes at 1440px and 390px.
- **Checked 2026-12-25** (talent page styling 3) in Chrome with the network mocked and the server's own validator checking every save: looks, font pairs, size, corners, and adding, using, recolouring and removing brand colours at 1440px and 900px; every look on every theme with three accents, with and without pictures, with every text measured at 4.5:1 or better; which font files each page downloads, and how far it moves when they arrive late. Pages and job pages without the new options and without italics are pixel-identical to before in all five themes at 1440px and 390px; italic words now use a real italic.
- **Checked 2026-12-25** (talent page styling 4) in Chrome with the network mocked and the server's own validator checking every save: editing, selection, toolbar, colour popover, undo and keyboard in the phone preview, every phone option, hiding and showing, animations, pasting and reset at 1440px and 900px, in development and in the built app. The public page at 1440px and 390px: both animations while scrolling, by link, Tab and find in page, on paper, with less motion and without `IntersectionObserver`, with no layout shift; phone options and 29-letter words in all five themes. Pages, job pages and the desktop preview without the new options are pixel-identical to before in all five themes, at 1440px and 390px, and pages also at 360px, 640px, 700px and 768px.
- **Checked 2026-12-25** (talent page styling 5) in Chrome with the network mocked and the server's own validator checking every save: adding, filling, styling, pasting, resetting, moving and duplicating each new section at 1440px and 900px or 1024px and in the phone preview; every message beside a field; images in use and gone. The public page in all five themes at 1440px and 390px with 1, 3 and 12 items, long and short words, and with and without pictures; every look on every theme with three accents, with every text at 4.5:1 or better. For YouTube, Vimeo and unlisted Vimeo links: no request to either site before play and one after, to the built address, with the keyboard inside the player. The page reads 38,000 random video links as the server does. Pages, job pages and the desktop preview without the new sections are pixel-identical to before in all five themes at 1440px and 390px.
- **Checked 2026-12-25** (talent page styling 6) in Chrome with the network mocked and the server's own validator checking every save: a blank section built from an empty layout and from each starter at 1440px, 900px and in the phone preview, once with the mouse and once with the keyboard alone, then viewed as a visitor at 1440px and 390px; button targets, half addresses, limits, copy, paste and reset, duplicating, brand colours, lost pictures, unknown icons, double-clicks, and touch. 1,500 random builds of up to 40 elements all pass the server's rules with nothing lost. Every look on every theme with three accents, eight kinds of box, and plain and picture backgrounds, with every text and icon at 4.5:1 or better. Pages with every other section type, job pages and both previews are pixel-identical to before in all five themes, at 1440px and 390px.
- **Checked 2026-12-25** (preview icons, Warm and Dark contrast) in Chrome with the network mocked: every text on unstyled Warm and Dark pages with four accents, with and without pictures and with a sign-up error showing, is at 4.5:1 or better (3:1 for large text). Clean, Editorial and Bold pages are pixel-identical to before at 1440px and 390px. The switch works by mouse and keyboard. Still below 4.5:1 with some accents: links on Editorial's tinted sections (4.3:1) and the text in Bold's hero (4.1:1).

### Talent pool sign-ups and leaving

- **Sign-ups** (`/organization/talent-page/sign-ups`) sit beside **Page** in the talent page header, for the same people who edit the page.
  - The Sign-ups tab and the console's Talent page link show how many people are waiting; screen readers hear "waiting for approval".
  - Count tiles: waiting for approval, in your pool, declined, and joined in the last 30 days. Page views aren't tracked.
  - Three lists, Waiting, In your pool and Declined, with their counts. Waiting shows the oldest first.
  - Each person: name, email, main skill, place, the role they came for, the join date and how they joined, plus who decided and when.
  - **View CV** opens a short-lived link in a new tab.
- **Approve** adds the person to the pool and tells them in the app and by email. **Decline** asks first, sends a fixed polite email (no reason is written), and deletes their CV.
  - Declined people can't sign up again, but can still be approved from Declined.
  - People who manage the page get an in-app notification for each new sign-up that waits for approval.
  - Turning approval off doesn't approve anyone already waiting; the setting says so.
- **Leaving:** people whose only role in an organization is talent see **Leave <Org>'s talent pool**: on the waiting screen, and under **Talent pools** in account settings.
  - It asks first. The organization no longer sees them, their CV is deleted, and the applications they sent stay.
  - They can join again from the page, starting over.
- **Possible duplicates** (waiting people only; rules, no AI): an amber "Possible duplicate" box under the person lists each other talent in the organization with the same phone number (last 10 digits) or the same first and last name and birthday, whether waiting, in the pool or declined (people who left are never shown): "Same phone number as Bayo Ade (also waiting)."
  - **Show <name>** opens that person's list, loading more pages if needed, and moves focus to their row.
  - **Not the same person** stops flagging that pair, on both people, for good. Nothing is declined or merged automatically.
  - The details column wraps under the buttons on phones.
- **Screenshots:** `docs/talent-page/signups.png`, `signups-decline.png`, `waiting-leave.png`, `leave-confirm.png`, `signups-duplicates.png`, `signups-duplicates-mobile.png`.

### Sharing the talent page

- **Share** (`/organization/talent-page/share`) is the third tab in the talent page header, for the same people who edit the page. While the page is offline it only says to publish first.
- **Link and QR code:** the page link with **Copy link**, and a QR code with **Download PNG** and **Download SVG**. The QR code library loads only on this tab.
- **Invite by email:** type or paste up to 20 addresses at a time, separated by commas or new lines. The help line counts them and shows how many of the 100 daily invites are left; resends count too.
  - Each person gets a personal link that works for 14 days. Joining with the invited address skips approval.
  - After sending, a notice lists every address that was skipped and why: listed twice, not an email address, already invited, already in the pool or waiting, already a member, or declined earlier. Bad addresses stay in the box to fix.
- **Invites list:** newest first, with Invited, Joined, Expired or Cancelled. **Resend** (live or expired) sends a new link and the old one stops working. **Cancel** (live only) asks first; that person can still join but waits for approval.
- **On the public page,** an invite link shows "<Org> invited you" with a hint of the invited address. An expired or cancelled link says so and still lets the person join.
- **Link previews:** chat apps and social sites get the page's title, description and image (the hero image, else the logo) from the backend: the host's `.htaccess` redirects only those bots to the backend's `/talent/*` preview pages. People and search engines get the app as usual. Pages hidden from search stay `noindex`. The invite code is never part of the preview's address.
- **Screenshots:** `docs/talent-page/share.png`, `share-sent.png`, `invited.png`.

## Describe who you need (talent search)

`TalentAiSearch.tsx` on the admin and project manager Talents page, a card above the name/country/email search, shown only when the organization's plan includes AI and AI is on. A label "Describe who you need", one input (300 characters) and **Search with AI** (sparkles icon; "Searching…" while it works, input and button disabled), with the hint "Each search uses one AI request. The AI gets the filter options, never talent profiles. AI can get things wrong, so check the filters it chose." The server sends the AI only the list of talent fields and the values in this organization's pool, and returns checked filters, each with its kind (list, level, choice, number, yes/no); the page applies them to the talents it already loaded, together with the existing search and selects. Unknown experience and unanswered yes/no questions never match. Switching organization clears the search and its filters.

- **Found:** "2 of 5 talents match" (counting the AI filters only) and the description in quotes, then one rounded chip per filter ("Specialisation: Electrician", "At least 5 years of experience", "Has a car") with an × button named "Remove filter: …". Removing the last chip says "All filters removed. Showing all talents."
- **Notes:** under the chips in small muted text, for parts the pool can't match ("No talent in your pool has specialisation Plumber.", 'Couldn\'t use "ninety" for years of experience.').
- **Can't use it:** the server's short reason ("None of that matches what talent profiles record.") and outline buttons with example searches; a click runs that search.
- **Clear** (under the result or error) empties the box, the chips and the AI filters, back to the full list. Errors show in red under the hint; the list is left as it was.

**Evidence, 2026-12-21** (mocked API, real component, headless Chrome): [empty](docs/ai/talent-search.png), [working](docs/ai/talent-search-pending.png), [filters](docs/ai/talent-search-filters.png), [notes](docs/ai/talent-search-notes.png), [can't use it](docs/ai/talent-search-unsupported.png), [390 px](docs/ai/talent-search-mobile.png); the hint's last sentence was added after these were taken. `TalentAiSearch.test.tsx` covers every filter kind (list, country fallback, level or above, years with unknown experience, yes/no), chips and removing one, Clear, notes, the can't-use answer with a suggestion search, an error, staying hidden without AI, and clearing on an organization switch.

## Prepare vetting notes (talent vetting)

`VettingNotes.tsx`, at the top of the Vet dialog ("Add Remark") on Talent vetting, shown only when the organization has AI. A bordered panel: "The AI reads the professional profile and CV. One AI request; nothing is saved." and an outline **Prepare vetting notes** button (sparkles; "Preparing…" while it works, then **Prepare again**). The server sends the AI the professional part of the profile and the stored CV PDF, never the person's name, contacts, date of birth, referees, preferences or nationality. A CV missing from storage, or not a PDF, gives notes from the profile alone.

- **Notes:** the summary, then "CV and profile disagree" in an amber box with a warning icon (only when there are disagreements), then Strengths, Missing and Questions to check as short lists. No score and no vet or reject advice. Without a CV: "No CV to read: notes are from the profile only."
- **Copy to remark** (with "AI can get things wrong. Check with the talent before you rely on it.") adds the notes as plain text under whatever the remark already says. Nothing is stored unless the admin vets with that remark. Errors show in red in the panel.
- The dialog scrolls within 90% of the screen height, so the remark and **Vet Talent** stay reachable with long notes.

**Evidence, 2026-12-21** (mocked API, real component, headless Chrome): [button](docs/ai/vetting-notes.png), [working](docs/ai/vetting-notes-pending.png), [notes with disagreements](docs/ai/vetting-notes-ready.png), [copied to remark](docs/ai/vetting-notes-copied.png), [no CV](docs/ai/vetting-notes-no-cv.png) (taken before the line became "No CV to read"), [390 px](docs/ai/vetting-notes-mobile.png). `VettingNotes.test.tsx` covers the request, the sections and disagreement warning, copying under an existing remark only when asked, no CV, an inline error, and staying hidden without AI.

## Data export

`apps/customer/src/components/DataExport.tsx` owns requesting, following and downloading an export. It appears in two places:
- **Organization settings → Export organization data:** owners only. Admins and members don't see the section.
- **My settings → Download my data:** everyone.

How it behaves:
- **Copy:** says what's included (and, for organizations, that chats aren't), that the file is prepared in the background, that an email follows, and that the download is available for 7 days.
- **While preparing:** a status line, checked every 10 seconds. The person can leave the page.
- **When ready:** a bordered row with the size, who asked and the last day. **Download ZIP** fetches a 5-minute signed link and starts the download, so no lasting link sits in the page.
- **One a day:** the request button is disabled until the server's `next_request_at`, with that time beside it. A failed export doesn't count, and the panel says to request again.
- **Results and errors:** request results and download errors go in toasts. A list that fails to load shows an inline error with Retry.
- **Busy states:** requesting shows "Requesting…" and downloading shows "Starting download…"; both buttons wait while either runs.
- **Requests:** `account/` requests are identity-level and never carry the selected organization.
- **Evidence, 2026-12-19** (mocked API, real component): [organization, ready](docs/data-export/org-ready.png), [organization, preparing](docs/data-export/org-preparing.png), [my settings](docs/data-export/account-ready.png), [390 px](docs/data-export/org-mobile.png). `DataExport.test.tsx` covers single submit, the download link, identity-level personal requests and error toasts.

## Danger zone

The last section of Organization settings, for owners only. It has a red border and a red heading (`destructive`, #E53E3E), with one row per action: what the action does, then an outline button in the danger colour. Rows: **Deactivate organization**, then **Delete organization**, whose button is disabled with a note to deactivate first, since deleting is only offered from the deactivated page.

**Typed confirmation** (`@stechad/ui/TypedConfirmDialog`), for actions that are hard to undo:
- **Content:** the title names the target. The description gives its name and code. A bullet list gives the consequences in plain words.
- **Phrase:** the dialog asks the owner to type a phrase such as `deactivate kora-studio`. Case and extra spaces are forgiven.
- **Action button:** the danger button stays disabled until the phrase matches.
- **Focus and errors:** Cancel has the initial focus. The dialog waits for the server and can't be closed meanwhile. Errors stay inside it.

**Deactivated organization:** while an owner's selected organization is deactivated, `OrganizationBoundary` shows `DeactivatedOrganization` instead of the workspace.
- **Page:** the deactivation date, what deactivation means, **Reactivate**, the data export, the owner's other organizations, My settings, and Sign out.
- **Who sees it:** members don't see the organization at all. The organization chooser marks it "· Deactivated".
- **Reactivate:** an ordinary confirmation, since it's easy to undo, that explains what happens to billing.
  - After it, a toast says whether the plan continued or moved to HR Free, or that payment is needed. When payment is needed, the owner goes to Billing; otherwise to Organization settings.

**Code confirmation** (`@stechad/ui/CodeConfirmDialog`), the second step of an irreversible action, after the typed phrase. Approving a payroll uses it too, with `variant="default"` because paying people is not destructive:
- **Content:** the description names the email address the six-digit code went to. A hint gives the rules: the time the code expires (the server's `expires_at`) and five tries.
- **Input:** a single numeric field (`inputMode="numeric"`, `autocomplete="one-time-code"`) in monospace with wide letter spacing. It keeps only digits, and the action button stays disabled until there are six.
- **Focus and errors:** the code field has the initial focus, because the phrase step already asked for deliberate intent. A wrong code shows the server's message inline, clears the field and returns focus to it. On close, focus returns to the button that started the action (`returnFocus`).
- **After success:** a failure in what follows the action (switching organization, signing out) is a toast saying to reload, never an error in the dialog, because the action already happened.
- **Resend:** a link button, disabled with a countdown ("Send a new code in 42s") for 60 seconds after each send, matching the server's limit. When the server refuses with `retry_at`, the countdown follows that time. A code that couldn't be emailed (`EMAIL_UNAVAILABLE`) starts the 60 seconds again, because the server counts it as sent. After a resend, a status line says earlier codes no longer work.
- **Code still fresh:** if "Email me a code" comes back with `CONFIRMATION_CODE_RECENT`, the code sent less than a minute ago still works, so the owner goes straight to the code step, with the countdown set from `retry_at`.

**Deleting an organization** (from the deactivated page only):
- **Section:** a red-bordered "Delete organization" block below the export, so owners pass the export before reaching it. In the danger zone of an active organization, the row's button keeps its danger colours while disabled, with the note saying to deactivate first.
- **Step 1:** a typed confirmation, `delete <slug>`, with the consequences: gone at once for everyone, data erased in 30 days, billing records kept, restorable only by STECHAD support, address never reused. The action reads "Email me a code".
- **Step 2:** the code confirmation, with the action "Delete organization".
- **After:** a toast gives the erase date, and the owner returns to choosing an organization.

**Platform console:**
- **Deactivated organizations:** these can still be suspended.
- **Deleted organizations:** status reads "Deleted by owners". A "Deletes on" column gives the purge date, or "Erased <date>" once purged. Until then the action is **Restore**: a reason dialog that says nothing has been erased and that the organization comes back deactivated. After the purge there is no action.
- **Lift suspension:** for a suspended organization its owners had deactivated, the action reads "Lift suspension" and explains that it stays deactivated.
- **Filter:** the status filter has "Deactivated by owners" and "Deleted by owners".

**Deleting an account** (My settings → Danger zone, for everyone): a red-bordered section after "Download my data" with one row, **Delete account**.
- **Blocked:** while the person is the only owner of an organization, the row names those organizations and says to make someone else owner or delete the organization; the button is disabled. The same applies to platform staff, who must have their role revoked. The page checks this on load, so nobody discovers it mid-dialog.
- **Step 1:** a typed confirmation, `delete my account`. Its consequences name the organizations they will leave, say that employers keep their records as "Deleted user", and point to the data download. The action reads "Email me a code".
- **Step 2:** the code confirmation, with the action "Delete account".
- **After:** a toast gives the erase date, and the browser signs out.
- **Platform console → Users:** a "Deletes on" column, and a filter for accounts deleted by their owner. **Restore** is available until the purge. Its toast says how many organizations the account couldn't rejoin.

**Evidence, 2026-12-19** (mocked API, real components):
- **Screenshots:** [danger zone](docs/danger-zone/settings-danger-zone.png), [deactivate confirmation](docs/danger-zone/deactivate-confirm.png), [deactivated page](docs/danger-zone/deactivated-page.png), [reactivate confirmation](docs/danger-zone/reactivate-confirm.png), [390 px](docs/danger-zone/deactivated-mobile.png).
- **Tests:**
  - `TypedConfirmDialog.test.tsx`: focus, phrase matching, single submit, inline error.
  - `DangerZone.test.tsx`: the full deactivate, deactivated page and reactivate flow; no danger zone for administrators.
- **Delete account, 2026-12-19:** screenshots of the [danger zone](docs/danger-zone/account-danger-zone.png), [the blocked row](docs/danger-zone/account-blocked.png), [phrase step](docs/danger-zone/account-phrase.png) and the [platform console](docs/danger-zone/platform-user-restore.png). Tests: `AccountDangerZone.test.tsx` (blocked row, then phrase, code, toast); `PlatformApp.test.tsx` (user Restore and the not-rejoined count).
- **Delete organization, 2026-12-19:** screenshots of the [delete section](docs/danger-zone/delete-section.png), [phrase step](docs/danger-zone/delete-phrase.png), [code step](docs/danger-zone/delete-code.png), [code step at 390 px](docs/danger-zone/delete-code-mobile.png) and the [platform console](docs/danger-zone/platform-restore.png). Tests: `CodeConfirmDialog.test.tsx` (digits only, single submit, inline error clears the code, resend countdown); `DangerZone.test.tsx` (disabled row, then phrase, code and toast); `PlatformApp.test.tsx` (Restore before the purge, no action after).

## Installing the app

The customer app can be installed to the home screen on Android (Chrome, Edge, Samsung Internet) and iOS (Safari, and Chrome or Edge on iOS 16.4+). The marketing site and the platform console are not installable.

- **Manifest:** `public/manifest.webmanifest`, linked only from `apps/customer/index.html`. Name and short name **STECHAD**, opens at `/workspace` (the host serves `/` from the marketing site), scope `/`, standalone, burgundy `#8B0000` status bar, white splash screen.
- **Icons:** `public/icons/`, made from `public/stechad-logo.png`: the mark centred on white (iOS fills transparency with black) at 192, 512 and 180 (apple-touch-icon), plus a 512 maskable icon with extra padding so Android's round crop never clips it.
- **Service worker:** `public/sw.js`, registered in production builds only. Pages are fetched from the network first, falling back to the last copy when offline. Hashed assets, icons and fonts come from the cache. API calls and other origins are never cached. The host serves `sw.js`, the manifest and HTML with `Cache-Control: no-cache`, so a release takes effect at the next visit.

**The install offer** (`apps/customer/src/pwa/InstallPrompt.tsx`) is a quiet card at the bottom of the screen, never a modal and never focused on its own:
- **Who:** signed-in people on a touch device, from their second browser session on, 5 seconds after the page settles. Not on organization talent pages.
- **Android:** "Install STECHAD", with **Install** (opens the browser's own install dialog) and **Not now**. It only appears when the browser says the app can be installed.
- **iOS:** the same card with instructions instead of an Install button: "Tap Share, then **Add to Home Screen**", with the Share icon. In-app browsers (Facebook, Instagram, LinkedIn, the Google app) get nothing, because they can't add to the home screen.
- **Not now** or the close button hides it for 30 days. Declining the browser's dialog counts as Not now.
- **Never again** once the app is installed: Chrome stops offering, the `appinstalled` event and an accepted install are remembered, and opening the installed app marks this device as installed.
- State lives in this browser's `localStorage` (`stechad.install.*`); nothing goes to the server.

## AI settings

**Platform console → AI** (`apps/platform-admin/src/PlatformAI.tsx`, `?view=ai`): shown with `platform.ai.read`. Only `platform.ai.manage` (super admins) can change it; for everyone else every control is disabled, with a note saying so.
- **Header:** "AI" with a badge, "On for every organization" (filled) or "Off everywhere" (red outline), and the master switch on the right ("AI features on/off"). When off, a red line under the header says AI is hidden in every organization. A reached spend cap does not turn it off.
- **This month:** four tiles: spend against the cap with a bar, requests, failed (count and share; the tile turns red at 20% or more) and answered by a fallback. Under them, two tables of requests and cost by provider and by feature, sorted by requests, each row with a small bar. Once the cap is reached, a red line says AI requests are paused until next month.
- **Routing:** the primary provider (a select in a burgundy box), then the fallbacks as a chain of boxes ("Fallback 1", "Fallback 2") with **Move earlier / Move later** arrow buttons. A fallback with no key, or switched off, shows a dashed box and a red "Skipped" badge, and an amber line names it ("No fallback can answer right now: …" when none can). A primary that can't answer gets a red line. The fallback switch sits under the chain.
- **Providers:** one table: provider (with a "Primary" badge), key status ("Key set" in green, "Key not set in the server environment" in red), an "In use" switch, the fast and smart models, and **Edit**, which opens a row underneath with both models and their input and output prices in $ per 1M tokens. One row is open at a time. Viewers see every row open, read-only. Prices only feed the spend estimate.
- **Model fields:** dropdowns of the models the provider lists for its key, with a note that a listed model can still be refused. A saved model the provider doesn't list stays selected, marked "(not offered for this key)". Without a key, or when the list can't load, the field is a text box (with a note when a key is set). `PlatformAI.test.tsx` covers both.
- **Caps:** the monthly spend cap (USD, with a $ prefix), the request cap for plans without their own limit, the request cap for Preserved legacy HR, and "Assistant messages per person a day" (default 100), each with a one-line hint.
- **Saving:** a bar at the bottom with **Discard changes** and **Save AI settings**, both disabled until something changes. Then it sticks to the bottom of the screen and says "You have unsaved changes". Invalid fields are caught before the reason dialog, with one inline message and focus on the first bad field, opening its provider row if it was closed. **Save AI settings** opens a reason dialog and sends the whole record.

**Evidence, 2026-12-22** (mocked API, real component, headless Chrome): [manager](docs/ai/platform-ai-settings.png), [off](docs/ai/platform-ai-settings-off.png), [viewer](docs/ai/platform-ai-settings-viewer.png), [390 px](docs/ai/platform-ai-settings-mobile.png). Chosen from three prototypes (branch `prototype/platform-ai-variants`): layout A with the header from B.

**Plan editor:** the `hr.ai` feature has one field, "AI requests per organization a month". Leaving it blank applies the platform default cap. AI requests never take an overage price, and the server refuses one. Every HR feature is listed by name (`featureNames` in `packages/platform-client/src/contracts/billing.ts`, also used on the billing page) and all of them are sent, because the server saves a missing one as off. Talent page, AI features and Payroll are newer than some plans: a plan that doesn't mention one starts with it on, except the free plan. On the free plan AI features and Payroll can't be ticked ("paid plans only"). Payroll has no price field yet.

**Organization settings → AI features** (`apps/customer/src/workspace/OrganizationAI.tsx`), visible to every member, after Organization details:
- **Content:** a short explanation that a person reviews every result and that providers are listed in the Privacy Policy. Then the state in one line: on, off, paused by STECHAD, or not in your plan.
- **Usage:** requests used against the allowance, with the reset date, when billing is enforced.
- **Switch:** owners and admins get **Turn off / Turn on AI features**, which opens a confirmation without a reason. Members and plans without AI get no button.
- **Billing page:** AI requests are left out of the billing page's "Usage this period" list, since they are capped, not billed, and shown here instead.

**Privacy Policy:** a new "AI features" section names Google (Gemini), Groq and Anthropic (Claude), and covers fallback between them, no training on your data, the 12-month request log without content, and human review. `TERMS_VERSION` is 2 in the customer app, the marketing site and the backend.

**Evidence, 2026-12-20** (mocked API, real components, headless Chrome):
- **Screenshots:** [platform AI](docs/ai/platform-ai.png), [read-only](docs/ai/platform-ai-viewer.png), [spend cap reached](docs/ai/platform-ai-capped.png), [390 px](docs/ai/platform-ai-mobile.png), [organization switch](docs/ai/org-ai.png), [member, AI off](docs/ai/org-ai-member.png), [plan without AI](docs/ai/org-ai-free.png).
- **Tests:**
  - `PlatformAI.test.tsx`: read-only view; saving the whole record with the fallback order and a reason; a blank cap is refused before the dialog.
  - `OrganizationAI.test.tsx`: an owner turns AI off; members have no switch; plans without AI.
  - `PlatformBilling.test.tsx`: a new plan sends its AI request cap.

## HR policy (Organization settings)

A section under the AI card in Organization settings, shown whether AI is on or off: h2 "HR policy" and one line on what it is ("Everyone in the organization can read it, and the Assistant answers questions from it").

- **Members** see the policy rendered in a white bordered box (max 3xl wide), in page flow with no inner scroll, so the whole policy reads on a phone. With no policy: "Your organization has not added an HR policy yet. Ask an organization owner or administrator."
- **Owners and admins** get **Write** and **Preview** tabs. Write is a labelled monospace text box (16 rows) with a hint under it: the markdown they can use and "N of 20,000 characters"; over the limit the hint turns red, the box is marked invalid and **Save policy** is disabled. Preview shows exactly what members see. Save policy (44 px) is disabled until the text changes; a refused save shows the server's message in red and keeps the text. Saving an empty box removes the policy.
- **Markdown** (`workspace/markdown.tsx`): # headings (rendered one level under the section, h3 to h5), paragraphs, bullet and numbered lists, **bold**, *italic*, and http(s)/mailto links opening in a new tab. It builds elements, never HTML, so pasted HTML shows as text. No tables, images or code blocks.

**Evidence, 2026-12-22** (mocked, headless Chrome): [member](docs/ai/hr-policy-member.png), [admin, Write tab](docs/ai/hr-policy-admin.png), [390 px](docs/ai/hr-policy-mobile.png). `HRPolicy.test.tsx` covers the member view, no policy, Write and Preview, a refused save, saving, and the length limit; `markdown.test.tsx` covers the subset, unsafe links and HTML as text.

## Draft with AI (job posts)

`apps/customer/src/hr/components/JobDraftAssist.tsx`, on the Post Job form and in the Manage Jobs edit dialog, just above Description.
- **Edit dialog:** it has no skills field, so a draft there fills the description, responsibilities and requirements only.
- **When it shows:** only when the organization's plan includes AI and the organization hasn't turned AI off (`GET organizations/:id/ai`). If that check fails, the form works as before without it.
- **Layout:** a dashed box with an optional "Anything to include?" line and an outline **Draft with AI** button. Below it, a hint says what gets drafted, or "Enter a job title first" (the button stays disabled until there's a title).
- **Input:** the title plus whatever is filled in: company, location, job type, experience level, chosen skills (Post Job only), the notes line, and the Post Job skill list as the allowed skills.
- **Preview:** a dialog titled "AI draft: <title>". The description gives the reminder: "AI can get things wrong or miss details. Check the draft and edit it before you post." "Drafting…" shows while it works. Below that come the description, the responsibilities and requirements as bullets, and the skills.
- **Actions:** **Cancel**, **Try again** (a new draft, counted as another AI request) and **Use this draft**. A draft cancelled while it's being made still counts if the server finished it.
  - Using the draft replaces the description, responsibilities and requirements, one item per line.
  - On Post Job it also replaces the skills, if the draft suggested any.
  - Nothing is saved or posted until the recruiter submits the form as usual.
- **Errors:** the server's message shows inside the dialog. That covers the allowance being used up (paid plans also see "Upgrade your plan for more"), AI paused, and AI unavailable. **Use this draft** stays disabled.
- **Evidence, 2026-12-20** (mocked API, real component, headless Chrome): [button](docs/ai/job-draft-button.png), [no title yet](docs/ai/job-draft-no-title.png), [preview](docs/ai/job-draft-preview.png), [allowance used up](docs/ai/job-draft-quota.png), [390 px](docs/ai/job-draft-mobile.png). `JobDraftAssist.test.tsx` covers drafting from the filled fields, Try again, using the draft only when asked, the title requirement, the quota message, and staying hidden without AI.

## Fill from a document (CVs and receipts)

AI reads one uploaded file and suggests form values. Both actions share `AiPreviewDialog` (title, the reminder "AI can get things wrong or miss details. Check what it found before you use it.", a busy line, the server's error, then **Cancel**, **Try again** and **Use these**), `useAiAvailable` (shown only when the plan includes AI and the organization hasn't turned it off; if the check fails, the form works as before) and `useAiRequest`. One click is one AI request, Try again included; choosing a file spends nothing. The AI endpoints store nothing: the file is still uploaded by the form's own submit. On an error, **Use these** stays disabled.

**Fill from CV** (`apps/customer/src/hr/pages/Onboarding/CvFillAssist.tsx`, talent onboarding):
- **Where:** a dashed box at the top of step 2 (Language & Eligibility), because the fields it fills are on steps 2 and 3, while the CV upload is on step 4. The talent chooses their CV there (PDF, up to 2 MB). The hint then says "<file>: this is also your CV upload in the last step", and step 4 doesn't ask for the file again.
- **Sends:** the CV plus the form's specialisation, certification ("None" excluded), language and project type lists.
- **Preview:** "Found in your CV", listing the languages, specialisation, certifications, project types, skill level and years of experience it found. It never suggests personal fields (name, birth date, city, licence, work authorisation). When nothing matching is found, it says so and **Use these** is disabled.
- **Using it:** fills empty fields only. When some found fields are already filled, a checkbox "Replace what I've already filled (…)" names them; ticked, those are replaced too. **Use these** stays disabled while it would change nothing.

**Fill from receipt** (`apps/customer/src/hr/components/ReceiptFillAssist.tsx`, staff expense form, under the receipt field):
- An outline **Fill from receipt** button, disabled with "Choose a receipt first." until a receipt is chosen.
- **Preview:** "Found on the receipt", showing the amount with its currency, the date, the category (only from the form's list) and the description (merchant and what was bought).
- **Possible duplicate:** an amber note, "This may be a duplicate", listing the person's own claims (not rejected) with the same amount, currency and date, such as "You already claimed NGN 15,000.00 on 12 Dec 2026 (Travel, pending)", then "You can still submit it if it's a different expense." It never blocks.
- **Using it:** fills what was found. An amount in a currency the form doesn't offer isn't filled, so it can't be filed under the wrong currency; the preview says so. With no currency found, the amount isn't filled either; the preview says so. Submitting the claim is still a separate click.

**Evidence, 2026-12-21** (mocked API, real components, headless Chrome): [CV box](docs/ai/cv-fill.png), [CV preview with replace option](docs/ai/cv-fill-preview.png), [receipt button](docs/ai/receipt-fill.png), [receipt preview with duplicate](docs/ai/receipt-fill-duplicate.png), [allowance used up](docs/ai/receipt-fill-quota.png), [390 px](docs/ai/receipt-fill-mobile.png). `CvFillAssist.test.tsx` and `ReceiptFillAssist.test.tsx` cover sending the file and options, filling only when asked, keeping filled fields unless replacing, the currency rule, the duplicate note, server errors and staying hidden without AI. Live check (backend, Gemini `gemini-3.5-flash-lite`, synthetic files only): a made-up CV and Uber receipt were read correctly, and an instruction planted in the CV was ignored.

## Data answers (was Ask your data)

`apps/customer/src/hr/pages/dashboard/admin/AskData.tsx`, at `/admin/ask` ("Data answers", the last item in the admin sidebar). It needs `hr.admin` + `hr.analytics`, like the Overview. The server also needs `hr.analytics` and AI on the plan. Without them, the page shows the server's message ("Ask your data needs a plan that includes analytics and AI.").

Since 2026-12-22 (Q71-Q75) questions are asked only in the **Stechad Assistant**; this page holds the saved answers. It has no question box: with no answer open, a card "Ask in the Stechad Assistant" explains where to ask and names the covered areas and any "Not in your plan" areas, with **Ask in the Assistant** (also at the top right), which opens the panel (`openAssistant`, shown only when AI is available and the page loaded). Threads saved before the change, with follow-ups, open with all their questions.

- **Each saved answer is a card,** oldest first:
  - the question as its heading
  - the summary under "Summary when asked, 14 Dec 2026"
  - the chart (none when the answer is a single number or the server picks a table)
  - the table: values right-aligned in tabular figures; a value from fewer than 3 people shows "Fewer than 3 people" in muted text (the chart leaves a gap), with "To protect privacy, values from fewer than 3 people are hidden." under the table; counts whole, averages to 1 decimal, money always to 2 decimals (the currency is the column heading); "Showing the top 50." when cut
  - the footer, "How this was worked out: …" (area, measure, period, filters), then "AI can get things wrong. Check figures that matter before you act on them."
- **Charts** use `@stechad/ui/chart` (Recharts):
  - Months and quarters are a line, or columns when the server picks bar.
  - Named groups (departments, statuses) are horizontal bars, so long names fit.
  - Pie (a ring) is used only for ≤6 parts of a whole.
  - Series colours are burgundy, slate, amber, teal, then grey. There is a legend only with more than one series.
  - Charts draw without an entrance animation.
- **Can't answer:** a saved question it couldn't answer shows the server's reason.
- **Your history** (private to the person): a column to the right of the answers from `lg` up, and a **History** button opening a side sheet below that. The privacy line, in the sheet's description and under the column's list, reads "Only you see your history here. Organization data exports include the question text, without names or dates." Threads are listed newest first: the first question (two lines at most), then the date and the number of questions. The open thread is shaded. Each row has a trash button ("Delete thread: …"). Under the list: a delete error if one fails (shown there, so it is visible in the sheet), "Keeps your last 100 threads." and **Delete all history**, which asks first ("Delete all your history?", **Keep history** / **Delete all history**). With nothing saved yet: "Data questions you ask the Assistant are saved here." The column is hidden when the page can't load history.
- **Opening an answer** shows "Opening the answer…", then each question again; **Close answer** (top right) returns to the start card. Answered questions get today's chart and table, run with no AI and nothing counted. The summary sits under "Summary when asked, 14 Dec 2026". A question the plan or your access no longer covers says "No longer available. Your organization's plan or your access no longer covers this question." and shows its saved summary, with no chart. Questions it couldn't answer keep their reason.
- **Downloads and pinning** (under each answered question here and in the Assistant): **Download CSV** and **Download Excel** (none when the table is empty), then **Pin to dashboard**. The files are built in the browser: named after the title and today's date (`leave-days-by-department-2026-12-21.xlsx`), with a top row holding the question and "How this was worked out", then the table. A value hidden from fewer than 3 people is a blank cell. Notes follow the table: "Showing the top 50." when it was cut, and "Some values are hidden because they come from fewer than 3 people." In the CSV, text a spreadsheet would read as a formula starts with `'`. An answer already pinned shows a disabled **Pinned** (check icon). With 8 pins the pin button is disabled, with "You can pin up to 8. Remove one from your dashboard first." A pin error shows under the buttons.
- **`/admin/ask?thread=…`** opens that saved answer (the link a table pin and the Assistant's **Open full size** use), then drops the parameter.

### Pinned answers (admin dashboard)

`components/PinnedAnswers.tsx`, at the top of the admin dashboard under the page heading. A "Pinned answers" heading with a **Data answers** link on the right, then the pins as cards: 2 columns from `lg`, 1 below. The section is hidden while it loads, when the person has no pins, and when the server refuses (no analytics or AI on the plan, no permission), so there is never a box of "No longer available" cards. Pins re-run on today's data with no AI and nothing counted; a period that ended in the month the question was asked rolls forward.

- **Each card:** the title, the months covered ("Jan 2026 to Dec 2026", or "As of today" for counts with no period), then the chart, with the privacy note when values are hidden. With no matching data: "Nothing matched in this period." A table-only answer shows its first 6 rows and **Open in Data answers** (the saved thread, or the empty page once the thread is deleted). No summary and no downloads on the dashboard.
- **Menu** (an options button, "Options for …", top right): **Move earlier**, **Move later** (disabled at the ends), then **Remove** in red. Changes show at once, one at a time (the menu is disabled until the server has saved the last one); if the server refuses, the error shows under the heading and the pins load again.
- **No longer available:** "No longer available. Your organization's plan or your access no longer covers this question." with a **Remove** button.

**Evidence, 2026-12-21** (mocked API, real component, headless Chrome): [empty](docs/ai/ask-data.png), [bar then line follow-up](docs/ai/ask-data-thread.png), [pie](docs/ai/ask-data-pie.png), [can't answer](docs/ai/ask-data-unsupported.png), [working](docs/ai/ask-data-pending.png), [390 px](docs/ai/ask-data-mobile.png). History, 2026-12-21: [column](docs/ai/ask-data-history.png), [reopened thread](docs/ai/ask-data-history-open.png), [empty](docs/ai/ask-data-history-empty.png), [delete all](docs/ai/ask-data-history-confirm.png), [phone sheet](docs/ai/ask-data-history-sheet.png), [phone, reopened](docs/ai/ask-data-history-mobile.png). Downloads and pins, 2026-12-21: [answer actions](docs/ai/ask-data-actions.png), [pinned](docs/ai/ask-data-pinned.png), [8 pins](docs/ai/ask-data-pins-full.png), [dashboard](docs/ai/ask-data-pins.png), [pin menu](docs/ai/ask-data-pins-menu.png), [phone dashboard](docs/ai/ask-data-pins-mobile.png). Screenshots before 2026-12-22 show the old question box. Data answers, 2026-12-22: [start](docs/ai/data-answers.png), [opened](docs/ai/data-answers-open.png). `AskData.test.tsx` covers the start card and its Assistant button (no asking on the page), the plan message, reopening (dated summary, today's table, no longer available, nothing to type), and deleting one thread or all. `PinnedAnswers.test.tsx` covers the months line, a table pin's 6 rows and link, no longer available, reordering, removing, and staying hidden without pins or access; `AskData.test.tsx` also covers pinning, the 8-pin limit, a reopened answer already pinned, the `?thread=` link, and the download rows, file name and CSV escaping.

## Stechad Assistant

`apps/customer/src/components/AssistantPanel.tsx`, in the shared header left of the account menu, on HR pages only: `DashboardLayout` renders `WorkspaceHeader assistant`, so the organization console still makes no HR requests. It shows only when AI is available (`useAiAvailable`) and `GET assistant` lists at least one action for the person; otherwise the header is unchanged.
- **Button:** the shared ghost Button with a Sparkles icon in burgundy and "Assistant" (the word is screen-reader-only on phones), 44 px tall.
- **Panel:** the shared Sheet from the right, 28 rem wide, full width on phones. The heading "Stechad Assistant" and a line built from the person's actions: "Looks up your attendance, your leave, … and helps with clocking in, … with your own access. Nothing changes until you press Confirm." (only the first part when the person has no changing actions). The message box gets focus on opening.
- **Before the first message:** "Try one of these" with up to 4 starter questions from the server; one sends at once.
- **Conversation:** the person's messages on the right in light burgundy; answers on the left in bordered white, with "Looked at your leave." under each answer that used something, and outline link buttons (such as **Open approvals** or **Open the chart**) that open the page and close the panel. The list scrolls to the newest message. "Working it out…" (`role="status"`) shows while it answers; the box and starters are disabled.
- **Data answers (Q72):** an answer to a data question shows under the reply, full width: a bordered card titled with the answer's title, the chart (none for a table answer), the table's first 8 rows (with "First 8 of N rows. Open full size or download to see them all." when longer), "How this was worked out: …", **Download CSV**, **Download Excel**, **Pin to dashboard** (then a disabled **Pinned**; the server's message if the 8-pin limit is reached) and **Open full size** (the saved answer on Data answers, closing the panel). Pin and Open full size show only for people who can open Data answers and the admin dashboard. Data answers, if open behind the panel, adds the new answer to its history (and refreshes its pins) without a reload. The AI's reply states the main finding; each data question is saved on its own in Data answers.
- **Confirm cards (8c):** when the person asks for a change (clock in, clock out with their work summary, request leave, approve or reject leave with a note), the answer is "Check the details and press Confirm, or Cancel." and a card under it, full width, bordered in light burgundy while open: a bold title ("Request leave", "Approve leave"), a two-column list of what will happen built by the server from real records (never the AI's words), then the primary button named for the change (**Clock in**, **Send request**, **Approve**) and **Cancel**, both 44 px. The card can't be edited: to change something, the person tells the assistant and gets a new card. Confirm sends the page's own request (with the browser location for clocking, only when sharing is on, as the button), shows "Confirming…", then a green tick line with the result ("Leave approved. Tunde Bakare has been told.") and the buttons go. A refused request shows the server's message in red on the card and keeps the buttons, so the person can try again. Cancel leaves "Cancelled. Nothing was changed." Each card confirms once. The AI is told whether each card was confirmed or cancelled, so it never claims a change it didn't see. After a confirmed change the dashboard, attendance, leave and approvals pages behind the panel reload (`announceWorkforceChange`). Expenses and invoices are not decided here: the assistant points to the approvals page.
- **Work report card (8e):** "Email your work report" lists To, CC, Subject, the report text (Overview, Main work, Delivered, In progress, bulleted) and "Sent this month: N of 5", with **Send report**, **Preview PDF** (outline, file icon) and **Cancel**. Preview PDF opens the exact PDF in a new tab (the tab opens on the click, so popup blockers allow it), shows "Opening…" meanwhile and sends nothing; a failed preview shows the server's reason in red (for example no work summaries that month) and keeps the buttons. The shared API client reads a file request's JSON error body, so file downloads get the server's message and code like any other request. To change the wording the person asks the assistant and gets a new card.
- **Form:** "Your message" (Enter sends, Shift+Enter adds a line, 2000 characters) and **Send**, with "AI can get things wrong. Nothing here is saved."
- **Errors:** the server's message in a red box with **Try again**, which resends the same conversation. That covers the daily limit ("You've sent 100 messages to the assistant today. It's available again tomorrow."), the organization's AI allowance, and AI being off or paused.
- **Nothing is stored:** the conversation lives in the open page. **New conversation** clears it; reloading or switching organization starts over.

**Evidence, 2026-12-22** (mocked API, real header, toolbar and panel, headless Chrome): [button](docs/ai/assistant-button.png), [button at 390 px](docs/ai/assistant-button-mobile.png), [starters](docs/ai/assistant-open.png), [answers with a link](docs/ai/assistant-answer.png), [daily limit](docs/ai/assistant-limit.png), [390 px starters](docs/ai/assistant-open-mobile.png), [390 px answers](docs/ai/assistant-mobile.png), [Confirm card](docs/ai/assistant-confirm.png), [confirmed](docs/ai/assistant-confirmed.png), [390 px clock-out card](docs/ai/assistant-confirm-mobile.png), [data answer](docs/ai/assistant-data.png), [390 px data answer](docs/ai/assistant-data-mobile.png). `AssistantPanel.test.tsx` covers starters, sending the whole conversation, "Looked at", following a link, the server's error with Try again, New conversation, staying hidden when AI is off or there are no actions, and Confirm cards (Cancel changes nothing and is reported to the AI; a refused Confirm shows the server's message and can be retried; success sends the page's request once and tells the pages to reload). `PlatformAI.test.tsx` saves the daily message limit.

## Import staff (Workforce)

`apps/customer/src/hr/pages/dashboard/admin/WorkforceImport.tsx` at `/admin/workforce/import`, opened by **Import staff** (outline, upload icon) next to **Invite member** on the Workforce People card. It follows the same rule: it's disabled without the Manage staff permission, and the page itself explains the permission instead of the import. It works with AI on or off.
- **Header:** a back link "Workforce" (44 px), the h1 "Import staff", one line on the limits ("up to 100 people … an invitation email that lasts 7 days. Your file stays on this device"), and three numbered steps. Done steps get a burgundy tick and the current step a burgundy ring.
- **Upload:** a dashed drop area ("Choose a file or drop it here", CSV or Excel .xlsx, up to 2 MB and 100 people, first row = column names). Under a divider it lists the columns (email required, first name, last name, HR role with Staff as the default, department, job title; employee IDs are created for you) next to **Download template**. The file is read in the browser (`workforceImport/readFile.ts`: its own CSV parser handles quotes, BOM and semicolons; Excel is loaded only when an .xlsx file is chosen). File problems (empty, too big, over 100 rows, wrong type) show in a red box before anything is sent.
- **Match columns:** one row per column with its header, up to 3 sample values and a select (Email address, First name, Last name, Full name, HR role, Department, Job title, Don't import). Each field can be picked once: picking it again clears the other column. The AI suggests the choices from the headers and 3 masked samples. Without AI the headers are matched by name, and the server's reason shows in amber. **Check N rows** stays disabled until a column is Email address.
- **Review and send:** three tiles (Ready to invite, Will skip, Need fixing), then a **Fix N rows** card. Each row to fix is a red-bordered group headed "Row 8: <reason>" with six inputs; **Check again** re-checks every row. "All rows" lists the row number, a status badge (green Ready, grey Will skip, red Fix), email, name, HR role, department ("(new)" for one that doesn't exist yet) and the reason. A **Create N new departments** switch (on by default) names them; turned off, those people are invited without a department. **Send N invitations** sends Ready rows 25 at a time with a progress bar ("Sent 25 of 30. Keep this page open."). A batch that fails as a whole goes to the not-sent list.
- **Finished:** three tiles (Invitations sent, Skipped, Not sent), any new departments, **Download rows not sent** (the template's columns plus Reason, ready to fix and import again: people already invited are skipped), **Import another file** and **Back to Workforce**. One audit entry, `workforce.import`, records the counts only.

**Evidence, 2026-12-22** (mocked API, real page, headless Chrome): [upload](docs/ai/import-upload.png), [match columns](docs/ai/import-match.png), [headers only, AI off](docs/ai/import-headers.png), [review](docs/ai/import-review.png), [finished](docs/ai/import-done.png), [390 px review](docs/ai/import-mobile.png). `WorkforceImport.test.tsx` covers sending only headers and 3 samples, leaving out unmapped columns, batches of 25 with the department switch, the totals sent to finish, fixing a row inline, needing an email column, file errors before any request, the server's refusal and the permission message. `readFile.test.ts` covers the CSV parser and the limits.

## Draft tasks with AI (projects)

`apps/customer/src/hr/components/ProjectTaskDraftAssist.tsx`, in the project form (`pm/components/ProjectForm.tsx`) at the top of the Tasks section. There is no separate page.
- **When it shows:** only when AI is available for the organization (`useAiAvailable`), for anyone who can open the project form. Without AI the form is unchanged.
- **Button:** an outline **Draft tasks with AI** (small). The hint under it reads "Suggests tasks from the title, description, dates and team. You check them before they're added", or "Enter a project title first." with the button disabled.
- **Sends:** the title, description, start date, deadline, team names and existing task titles. It returns up to 12 tasks in working order; phases go into the title ("Design: …").
- **Preview:** the shared `AiPreviewDialog`, titled "Suggested tasks: <title>", with "Drafting tasks…" while it works. It shows a numbered list, with "· <assignee>" when a task fits one of the project's team names (never anyone else), and the note "They're added to the end of the task list as pending. Save the project to keep them." With nothing new to suggest it says so, and **Use these** stays disabled. The server's message (allowance used up, AI paused) shows in red.
- **Using it:** **Use these** adds the tasks after the existing ones with status Pending, and nothing is saved until **Create/Update Project**. Each draft, Try again included, is one AI request. The task status menus now include **Pending**, the status new tasks start with.

**Evidence, 2026-12-22** (mocked API, real form, headless Chrome): [button](docs/ai/project-tasks-button.png), [preview](docs/ai/project-tasks-preview.png), [390 px preview](docs/ai/project-tasks-mobile.png). `ProjectTaskDraftAssist.test.tsx` covers what is sent, Try again, adding only when asked, the title requirement, the server's message and staying hidden without AI.

## Triage with AI (demo requests)

`apps/platform-admin/src/DemoTriage.tsx`, on each card of **Platform administration → Demo requests** (`PlatformSales.tsx`), next to the "Mark as …" actions. Only staff with `platform.sales.manage` see it, and not on requests whose details were removed.
- **Button:** an outline **Triage with AI** (small, sparkles). Each click, Try again included, is one AI request. It runs only when staff ask; nothing is saved.
- **Sends:** the topic, company, team size, country, message and the product's name and status (available or coming soon). Never the name, email or phone. A platform AI task: it obeys the platform master switch and the spend cap, and charges no organization.
- **Preview:** a dialog titled "Triage: <company>", with "Reading the request…" while it works. It shows a fit badge (**Strong fit** emerald, **Possible fit** amber, **Weak fit** grey) with its one-line reason, then **Summary** (up to 2 sentences) and **Suggested reply** in a muted box. The server's message (AI off, paused at the cap) shows in red.
- **Actions:** Close, Try again, and **Copy reply** (copies the reply text, toast "Reply copied."; disabled until there is a reply). Staff send the reply from their own email.

**Evidence, 2026-12-22** (mocked API, real page, headless Chrome): [button](docs/ai/demo-triage-button.png), [working](docs/ai/demo-triage-busy.png), [preview](docs/ai/demo-triage-preview.png), [390 px](docs/ai/demo-triage-mobile.png). `PlatformSales.test.tsx` covers the request, the server's message, Try again, copying, and no button for read-only staff.

## Accounts to watch (platform Organizations page)

`apps/platform-admin/src/AccountsToWatch.tsx`, at the top of **Platform administration → Organizations** (`platform.organizations.read`), above the search and the table. Fixed rules on the server (`GET /api/platform/accounts-to-watch`), no AI, checked each time the page opens. Read-only.
- **Layout:** an h2 "Accounts to watch" with "From fixed rules, checked when you open this page. Choose an organization to show it below.", then two bordered panels side by side (stacked below `md`): **Churn risk** (amber warning icon) and **Upsell** (emerald trend icon), each with its count.
- **Rows:** the organization's name as a text button in the primary colour, its reasons under it in muted text, joined with " · ". Churn reasons: "Trial ends in N days", "Payment is past due", "Subscription is suspended", "No one has signed in for N days" (or "since it was created N days ago"). Upsell reasons: "Seats: 48 of 50 in use", "Projects/Job posts: 9 of 10 this period" (80% or more of the plan limit), "AI requests used up: 200 of 200 this period".
- **Choosing an organization** puts its slug in the search, clears the status filter and shows its row in the table below, with its usual actions (Suspend and so on).
- **Empty and errors:** "No accounts at risk." and "No accounts near their plan limits."; "Checking accounts…" while it loads; the server's message in red if the check fails (the table still works).

**Evidence, 2026-12-22** (mocked API, real workspace, headless Chrome): [page](docs/ai/accounts-to-watch.png), [organization chosen](docs/ai/accounts-to-watch-shown.png), [390 px](docs/ai/accounts-to-watch-mobile.png). `AccountsToWatch.test.tsx` covers the reasons, the empty panel, choosing an organization and an inline error.

## Draft with AI (HR broadcast notifications)

`apps/customer/src/hr/components/BroadcastDraftAssist.tsx`, at the top of the **Custom notification** form on the HR **Send notification** page (`hr/pages/dashboard/admin/Notifications.tsx`, `/admin/notifications`, HR admins). There is no separate page.
- **When it shows:** only when AI is available for the organization (`useAiAvailable`). Without AI the form is unchanged.
- **Panel:** a dashed box like the job post draft: "What is it about?" with a one-line brief (up to 500 characters) and an outline **Draft with AI** button, disabled until the brief has text. Hint: "Writes a title and message in the tone of the type below. You check them before they go in the form; nothing is sent."
- **Sends:** the brief, the chosen type (Information, Success, Warning sets the tone) and the organization's name. One AI request per draft, Try again included, from the organization's allowance.
- **Preview:** the shared `AiPreviewDialog`, titled "AI draft: notification", "Drafting…" while it works, the title and message in a bordered box like the send confirmation, and "Replaces the title and message in the form. Edit them, then preview and send as usual." The server's message (allowance used up, AI paused) shows in red.
- **Using it:** **Use these** fills Title and Message and keeps the chosen type. Nothing goes out until **Preview notification** and **Send to all users**, as before.

**Evidence, 2026-12-22** (mocked API, real page, headless Chrome): [form](docs/ai/broadcast-draft-form.png), [working](docs/ai/broadcast-draft-busy.png), [preview](docs/ai/broadcast-draft-preview.png), [draft used](docs/ai/broadcast-draft-used.png), [390 px](docs/ai/broadcast-draft-mobile.png). `BroadcastDraftAssist.test.tsx` and `Notifications.test.tsx` cover what is sent, the server's message, Try again, filling the form only when asked, keeping the type, and staying hidden without AI.

## Payroll

The contract, amounts and error codes are in the backend's `docs/payroll.md`. Payroll is off until the platform's master switch is turned on. This section covers who is paid what and into which account, each month's payroll from draft to paid, people's own payslips, and the wallet from applying for it to money arriving. A later part adds withdrawing.

**Who sees it.** `payroll/status` decides, asked once per organization by `PayrollProvider` and shared by the menu, the pages and the profile card. People with no HR role, and talent, never ask. **Payroll** appears in the HR menu (under Workforce for admins, at the end for everyone else) only when payroll is on, in the plan, and the person may prepare or approve it. The Wallet tab alone reaches further (`canOpenWallet` in `usePayroll.ts`): an open wallet stays with payroll off or out of the plan, because the money is still the organization's, and people who prepare can fill in the application on Free or a trial. The menu then leads straight to the wallet, without the tab bar. Being an HR admin is not enough: it takes `hr.payroll.prepare` or `hr.payroll.approve`, and HR super admins always have both. Both role editors (HR **Roles** and the console's **Access**) say what each one opens, and show them ticked and locked once "Manage HR roles and protected settings" is ticked.

**Payroll pages** (`apps/customer/src/hr/pages/dashboard/admin/payroll/`, `/admin/payroll`): one heading and a tab bar of links, so each tab has its own address. To add a tab, add a line to `tabs` in `Payroll.tsx` and a route. Someone who follows a link without access sees why: "Payroll is off", "Your plan does not include payroll" (with a link to Billing) or "Access denied". The first two also link to the wallet when it can be opened. Nothing about pay is requested then.
- **People and pay:** a strip of five figures for the whole organization (people, ready to pay, missing pay, missing bank details, gross pay a month; the two "missing" ones turn amber above 0; "Ready to pay" and the gross count only people this month's payroll can pay, those paid outside included: nobody whose last day was before this month, or who left without one), then a search and a table of 25 a page, which becomes cards below 768 px. Each person has one status, the first thing in the way: "Left out", "Pay missing", "Paid outside", "Bank details missing" or "Ready". Account numbers show only the last four digits; a waiting change is noted under the bank. While a search or another page is loading the rows are dimmed and can't be opened, so a sheet never closes or refills under someone's typing. A page that empties goes back to the last page with people.
- **Pay sheet** (`PayEditor.tsx`): opens from **Set pay** or **Edit pay**. Sections: monthly pay with the split shown live, "Include in payroll", "Paid outside Stechad", part months, allowances and deductions, tax, pension and housing fund. Amounts are typed in naira, tidied to "350,000" on leaving the field, and sent as whole kobo. The state is a select of the 36 states and FCT Abuja. **Save pay** checks everything first, marks each problem under its field and focuses the first one. An impossible date (31 February) is a problem too: the browser reports it as empty, which would clear the saved date. The list shows the saved pay at once, even if it can't be read again. A click beside the sheet doesn't close it, so typed pay isn't lost; Escape, the close button and Cancel do. People who only approve get **View pay**: the same sheet, readable, with nothing to change.
- **Someone else saved first** (`PAYROLL_CHANGED`, in the pay sheet and Settings): an amber box says nothing was saved. What was typed stays until **Load the latest**, and saving is off until then.
- **Bank changes:** one card per waiting change, oldest first, with the current and the new account side by side (stacked on phones) and full account numbers, because this is where salary fraud starts. The page asks HR to call the person first. **Approve** repeats the new account in its confirmation. **Reject** needs a reason of up to 500 characters, and says it is emailed to the person. A decided card goes at once. Your own change has no buttons.
- **Settings:** the four split percentages with a running total ("Total 90%, 10% still to share out"), the pension switch and the payday. Saving is refused until the total is 100%. Read-only for people who only approve.

**Payrolls** (`Runs.tsx`, `/admin/payroll/runs`, the first tab and where `/admin/payroll` lands): one row a month with who started it, its status, people and take-home total, latest first, 100 a page; cards below 768 px. Statuses are words, never codes: Draft, Waiting for approval, Being paid, On hold (being paid, but sending nothing for now), Paid, Partly paid, Cancelled. On screen it is always "payroll", never "run". **New payroll** asks for the month and offers the one after the latest payroll, or this month when there is none lately; months that have a payroll can't be chosen and say "(already started)". Lagos time decides which month it is (`hr/lib/payMonths.ts`).

**One payroll** (`Run.tsx`, `/admin/payroll/runs/:id`), from top to bottom:
- **Header:** month, status, who started, submitted, returned and approved it, and the actions this person has now. Prepare: **Cancel payroll** and, in a draft, **Submit for approval**. When submit can't work it is off and says why beside it. The person who submitted sees **Pull back**; an approver who didn't sees **Return to preparer**, which needs a reason. On a partly paid payroll, preparers see **Pay again**.
- **What needs attention**, in amber: this payroll changed while you had it open (nothing was done, the latest is shown), why it was returned, out of date with **Refresh payroll**, how many people could not be paid, and the things to fix.
- **Things to fix** (`RunProblems.tsx`), grouped by kind, each with how to fix it and a button for each person: missing pay and a missing last day open the pay sheet, the others open the payslip. A missing bank account says what to ask the person for. Five people a group, then "Show all". People who only approve see the list without buttons. A kind this page doesn't know shows the server's own words.
- **Waiting for approval** (`Approval.tsx`), for a submitted payroll and for a Pay again. Everyone who can open the payroll sees it; the button is only for someone who may approve now (`may_approve`), and otherwise the server's reason is at the top (`why_not`). It shows take-home, expected fees and the total that leaves the wallet, then the balance and what is left or short. A balance that couldn't be read says so and is never 0. What is in the way comes next in the server's words, with the wallet or the payslips to open. A Pay again also lists each person, the account they have now and why it failed last time.
- **Approving:** **Email me a code to approve**, then the code dialog, whose button says how much goes to how many people. The button works only while the figures on screen are the latest: they are read again when the tab comes back, and `key={run.revision}` starts the panel anew for every version, so an old figure or code never meets a new payroll. If it changed meanwhile, the dialog closes and an amber box says nothing was approved. New blockers show at once, before the wallet has been read again. When no clear answer comes back, the payroll is read again quietly, and the dialog goes away by itself if it was approved.
- **Being paid** (`RunProgress.tsx`): paid, failed and left out of everyone the wallet pays. The page reads itself again every 5 seconds, or 30 on hold (`useKeepFresh`), without a loading state, so search, page and focus stay. It stops when the payroll is finished, the tab is hidden or the person signs out. Screen readers hear approved, on hold and finished once each, never the counts. On hold gives the server's reason in amber. `unconfirmed` (a day after approval some payments have no answer) stops nothing, so it is titled "Some payments are not confirmed yet" instead of "Paying is on hold". Payments can also wait without a hold, so nothing says that money is moving.
- **Payments** (`PaymentStatus.tsx`), in the list and the payslip sheet, failed first: "Not sent yet", "Not confirmed yet" (tried, no clear answer), "Being paid" (Fairsure has it), "Paid" with the fee charged, "Failed" with the reason. Paid outside says "Not from the wallet". The list drops gross and deductions then, to make room.
- **Pay again** (`PayAgain.tsx`): everyone whose payment failed, ticked, with the reason and the account on this payroll. The server takes the account they have now only when it is sent for approval, so the panel after it shows the new one. It says to settle the bank change first. Someone without an account is named, marked and stays ticked. It pays nobody: it asks for approval, and everyone sees who asked and when. Asking again replaces the choice.
- **Totals** (`RunTotals.tsx`): take-home pay, what the wallet sends, what Fairsure charged once that is known, and how much you pay yourself (only take-home for a cancelled payroll), then lines that add up from gross to take-home. Loans and other deductions have no total of their own from the server, so that line is what is left. Employer pension sits apart, because it is a cost on top. The submit dialog shows the same lines again.
- **People:** search, 25 a page, people with something to fix first. Someone who left says "Left".

**Payslip sheet** (`PayslipSheet.tsx`): take-home, days and account at the top with **Download PDF**, then every line, "Only for December 2026" (paid outside, days to pay, one-off pay and deductions), how the tax was worked out in four steps with the real figures (`TaxWorking.tsx`), and the details printed on it. **Save payslip** works the figures out again on the server and shows them in place. If someone else saved first, the page behind is read again and what was typed stays until **Load the latest**, also when the person moves to another page of the list. Once the payroll is no longer a draft, the sheet shows only the real pay and says why nothing was saved. Read-only for approvers and after submission. Once approved it also shows the payment. Amounts that add up use `Ledger`: names on the left, amounts in one column that never wraps, less than zero in red.

**Payslips** (`Payslips.tsx`): everyone payroll can pay sees their own, once paid: month, take-home, how it was paid and the PDF. `/dashboard/staff/payslips`, `/dashboard/pm/payslips` and `/admin/payslips`, like the profile pages. Notices link everyone to the staff address, and `ProtectedRoute` sends admins and project managers on to their own. It is in the menu whenever payroll is on and in the plan; otherwise only for people who already have a payslip, so nobody loses theirs when a plan ends. Never for talent.

**Wallet tab** (`Wallet.tsx`, `/admin/payroll/wallet`) shows one of three things: the application, "No wallet yet" for people who only approve, or the wallet. "No wallet yet" asks the server again each time it opens, because the wallet may be open by then.

**Wallet application** (`WalletApplicationPage.tsx`): what a wallet is in three sentences, then one card with five steps: Company, Director, Documents, Bank account, Review and submit. Each step says "Done", how many things are missing, "Not saved" or "Uploading"; below 768 px only the numbers show, with the rest in words under them. It opens at the first step with something missing.
- **Company and Director** are saved a step at a time with **Save and continue**; a half-filled step can be saved. Every step stays on the page, hidden, so what is typed or uploading survives a look at another one, and closing the tab warns first while anything is typed but not saved, a new bank account included, or still uploading. If someone else changed the same step, the amber box from the pay sheet appears. If they changed another one, it is saved again on top of theirs without a question.
- **BVN and NIN** are typed once. After saving only "Saved, ends in 4410" shows, with **Replace** and **Remove**. Both untick the director's agreement, because another number may mean another director; **Keep the saved BVN** brings the number back, not the tick. Remove erases it on the server once the step is saved. The step says why they are needed, that nobody can read them again, and that they are erased once the wallet is open. They are never in an address, browser storage, a toast or a log.
- **Documents:** three boxes to choose or drop a file in (PDF, JPG or PNG, up to 5 MB), saved at once, with progress, **Try again** after a failure, **Replace** and **Remove**. An upload that fails while another step is open says so in a toast. They can't be opened again here.
- **Bank account** uses the same form as the bank details card (`BankAccountForm.tsx`): the bank's name for the account comes before saving. It says money can only ever be sent back to this account.
- **Review:** what is missing, as buttons that go to the field, then everything entered, the payroll terms in full (`payrollTerms.ts`; a new version needs a new number there and on the server) and the box to accept them. When it can't be submitted the button is off and the reason is beside it: newer terms than this page has, no paid plan (with a link to Billing), a step with something unsaved (it names the step), a document still uploading, or missing details. Otherwise the old document or account would go to STECHAD. People who aren't an organization owner or admin see who can submit instead of a button.
- **After submitting:** what happens next, what was sent, and **Pull back to edit** until STECHAD starts opening the wallet. If STECHAD turned it down first, that is what it says, not that it is a draft. A rejected application is the same form with STECHAD's reason above it.

**Wallet** (`WalletDetails.tsx`): the balance, the account to send money to with **Copy** for its number and bank, what a deposit costs with two worked examples from the server's rate, and money in and out, 25 a page (cards below 768 px). The limit message is the server's own sentence, amber when payments are stopped. Frozen, closed, payroll off and plan ended each say what still works. When FairsurePay can't be reached the balance says "Not available right now", never 0, and the account stays. There is no withdraw button until withdrawing works.

**People who left** stay on People and pay with a "Left" mark until the end of the month after their last day. Their status is "Last day missing" until a last day is set, and the pay sheet opens on that field. Someone who works here whose last day is before this month shows "Last day has passed", because new payrolls leave them out without saying so. Someone who left before this month shows the same words in grey: nothing to fix.

**Confirmations** use `ReasonDialog`. Red is only for what can't be undone or sends work back (cancel, return); submitting, pulling back and paying again pass `variant="default"`. `dismiss` renames Cancel where "Cancel" would be unclear ("Keep payroll").

**Bank details card** (`BankDetailsCard.tsx`), on the staff, project manager and admin profile pages, outside the profile form because it saves on its own. Only for people payroll pays. They choose a bank and type ten digits; the bank's name for the account appears after a short pause, and **Save bank details** works only once it has. The first account is used at once. After that the button reads **Send for approval**, and the card shows "Paid now" above an amber "Waiting for HR to approve" box. While payroll is off, a saved account and a waiting change stay visible with "Payroll is off, so you can't change this now." When payroll isn't in the plan, a saved account can still be changed. In both cases someone who never saved one sees no card.

**Focus.** Closing the pay sheet returns focus to the row's button. After a bank change is decided, focus goes to the page heading, because the button is gone. **Change bank details** focuses the bank select, and Cancel or sending the change returns focus to the button. On one payroll, focus goes back to the button that opened a sheet or dialog, or to the month when that button is gone, as it is after approving. When approving is refused, it goes to the panel's heading. In the wallet application, moving to a step focuses its heading, or the missing field that was chosen; submitting focuses the page's title. In the platform console, opening an application focuses its name, a decision returns there, and **Back to Payroll** goes to the "Wallet applications" heading. The console's **Payroll** tab leads back to the lists too.

**Platform console → Payroll** (`apps/platform-admin/src/PlatformPayroll.tsx`, `?view=payroll`), beside AI and laid out like it. Shown with `platform.payroll.read`; only `platform.payroll.manage` can change it. It has the master switch, whether the Fairsure key is set, Live or Sandbox, who changed it last, and what stops while payroll is off. Every change needs a reason. Where Fairsure is live, turning it on is titled "Turn on payroll with real money", lists what must be done first, and needs "All of this is done" ticked as well.

Below the switch are two lists that share `PayrollList.tsx` (filter buttons, 25 a page, back to the last page that has something):
- **Wallet applications** (`PayrollApplications.tsx`): Waiting first, oldest at the top, then Approved and Rejected, with counts. "Approval not finished" marks one to approve again.
- **Wallets** (`PayrollWallets.tsx`): status, account ending, Fairsure's reference and, when frozen, why. **Freeze** and **Unfreeze** need a reason and say that owners are told, but not why. "Bank side still to do" means Fairsure hasn't confirmed a freeze; **Ask Fairsure again** opens the same dialog and needs a reason, because a colleague may have unfrozen the wallet since. An open wallet Fairsure still holds has **Unfreeze at Fairsure**. What Fairsure hasn't confirmed is said beside the wallet and in a toast, because a filter can take the wallet off the list.

**One application** (`PayrollApplication.tsx`, `&application=<id>`, which the email to reviewers links to) puts each document beside the details to compare it with. Amber boxes come first: an approval to finish, Fairsure's last refusal in its own words, a bank account in another name (both names shown), and why it can't be approved now. Documents open in a new tab from a link that lasts a minute and never appears on the page. Viewers read everything here but can't open documents or decide. **Approve** says that a real wallet is opened (a test one in sandbox). **Reject** says that the reason is emailed to the organization and that any number of 10 digits or more in it is hidden. A decision counts only for the details on screen: if they changed meanwhile, the dialog closes, the new details load, and a box says nothing was decided and keeps the unsent reason, also when the organization took the application back. A document that was replaced meanwhile loads the application again. Whether payroll is on is read again each time an application opens or closes.

**Money** is whole kobo everywhere. `hr/lib/money.ts` reads typed text digit by digit (up to ₦1,000,000,000) and splits gross like the server: each part is rounded down to a kobo and basic takes the rest. `money()` shows it.

**Evidence, 2026-12-25** (mocked API, real apps, headless Chrome):
- People and pay: [desktop](docs/payroll/people.png), [390 px](docs/payroll/people-mobile.png), [nobody matches](docs/payroll/people-search-empty.png), [can't load](docs/payroll/people-error.png), [not in the plan](docs/payroll/not-in-plan.png).
- Pay sheet: [top](docs/payroll/editor.png), [end](docs/payroll/editor-end.png), [390 px](docs/payroll/editor-mobile-items.png), [problems](docs/payroll/editor-errors.png), [someone else saved first](docs/payroll/editor-changed.png), [approver](docs/payroll/editor-read-only.png).
- Bank changes: [desktop](docs/payroll/bank-changes.png), [390 px](docs/payroll/bank-changes-mobile.png), [approve](docs/payroll/bank-change-approve.png), [reject](docs/payroll/bank-change-reject.png).
- Settings: [desktop](docs/payroll/settings.png), [wrong total at 390 px](docs/payroll/settings-total.png), [approver](docs/payroll/settings-read-only.png). [Roles](docs/payroll/roles.png).
- Bank details card: [first account](docs/payroll/bank-card-first.png), [change waiting](docs/payroll/bank-card-pending.png), [changing it at 390 px](docs/payroll/bank-card-change-mobile.png), [admin profile](docs/payroll/bank-card-admin.png), [payroll off](docs/payroll/bank-card-off.png).
- Payrolls: [desktop](docs/payroll/payrolls.png), [390 px](docs/payroll/payrolls-mobile.png), [none yet](docs/payroll/payrolls-empty.png), [month already started, 390 px](docs/payroll/new-payroll-taken.png).
- One payroll: [draft](docs/payroll/payroll-draft.png), [390 px](docs/payroll/payroll-draft-mobile.png), [things to fix](docs/payroll/payroll-problems.png), [the same at 390 px](docs/payroll/payroll-problems-mobile.png), [approver's view of a draft](docs/payroll/payroll-approver-problems.png), [500 people at 390 px](docs/payroll/payroll-500-mobile.png), [submitting](docs/payroll/payroll-submit.png), [submitting at 390 px](docs/payroll/payroll-submit-mobile.png), [waiting, submitted by you](docs/payroll/payroll-submitted-own.png), [waiting, submitted by someone else, 390 px](docs/payroll/payroll-submitted-approver.png), [returning](docs/payroll/payroll-return.png), [returned](docs/payroll/payroll-returned.png), [changed meanwhile](docs/payroll/payroll-moved-on.png), [cancelling](docs/payroll/payroll-cancel.png).
- Approving (2026-12-26): [ready](docs/payroll/payroll-approve.png), [390 px](docs/payroll/payroll-approve-mobile.png), [reading the wallet](docs/payroll/payroll-approve-checking.png), [things in the way](docs/payroll/payroll-approve-short.png), [the same at 390 px](docs/payroll/payroll-approve-short-mobile.png), [balance can't be read](docs/payroll/payroll-approve-unread.png), [code](docs/payroll/payroll-approve-code.png), [code at 390 px](docs/payroll/payroll-approve-code-mobile.png), [wrong code](docs/payroll/payroll-approve-wrong-code.png), [changed meanwhile, nothing approved](docs/payroll/payroll-approve-changed.png).
- Paying: [being paid](docs/payroll/payroll-paying.png), [390 px](docs/payroll/payroll-paying-mobile.png), [on hold](docs/payroll/payroll-held.png), [on hold in the list](docs/payroll/payrolls-held.png), [not confirmed after a day](docs/payroll/payroll-unconfirmed.png), [paid](docs/payroll/payroll-paid.png), [paid at 390 px](docs/payroll/payroll-paid-mobile.png), [one payment, 390 px](docs/payroll/payslip-paid-mobile.png).
- Failed payments: [partly paid](docs/payroll/payroll-part-paid.png), [390 px](docs/payroll/payroll-part-paid-mobile.png), [one failed payment](docs/payroll/payslip-failed.png), [paying again](docs/payroll/payroll-pay-again.png), [390 px](docs/payroll/payroll-pay-again-mobile.png), [no bank account](docs/payroll/payroll-pay-again-problem.png), [approving it](docs/payroll/payroll-pay-again-approve.png), [390 px](docs/payroll/payroll-pay-again-approve-mobile.png), [asked by you](docs/payroll/payroll-pay-again-own.png).
- Payslip sheet: [top](docs/payroll/payslip.png), [changes for one month](docs/payroll/payslip-edit.png), [tax](docs/payroll/payslip-tax.png), [390 px](docs/payroll/payslip-mobile.png), [problems at 390 px](docs/payroll/payslip-errors.png), [someone else saved first](docs/payroll/payslip-changed.png), [below zero](docs/payroll/payslip-negative.png).
- Own payslips: [desktop](docs/payroll/payslips-own.png), [390 px](docs/payroll/payslips-own-mobile.png).
- People who left: [list](docs/payroll/people-left.png), [setting the last day](docs/payroll/fix-last-day.png), [last day has passed, 390 px](docs/payroll/fix-last-day-passed.png).
- Wallet application (2026-12-26): [company](docs/payroll/wallet-company.png), [390 px](docs/payroll/wallet-company-mobile.png), [problems](docs/payroll/wallet-company-errors.png), [director](docs/payroll/wallet-director.png), [390 px](docs/payroll/wallet-director-mobile.png), [documents](docs/payroll/wallet-documents.png), [390 px](docs/payroll/wallet-documents-mobile.png), [bank account](docs/payroll/wallet-account.png), [something missing](docs/payroll/wallet-review-missing.png), [review at 390 px](docs/payroll/wallet-review-mobile.png), [no paid plan](docs/payroll/wallet-review-free.png), [someone who can't submit](docs/payroll/wallet-review-preparer.png), [submitted](docs/payroll/wallet-submitted.png), [being opened](docs/payroll/wallet-opening.png), [rejected](docs/payroll/wallet-rejected.png).
- Wallet: [open](docs/payroll/wallet-open.png), [390 px](docs/payroll/wallet-open-mobile.png), [frozen](docs/payroll/wallet-frozen.png), [over the limit at 390 px](docs/payroll/wallet-over-limit-mobile.png), [FairsurePay can't be reached](docs/payroll/wallet-unreachable.png), [plan ended](docs/payroll/wallet-lapsed.png).
- Platform review: [lists](docs/payroll/platform-applications.png), [390 px](docs/payroll/platform-applications-mobile.png), [one application](docs/payroll/platform-application.png), [warnings](docs/payroll/platform-application-warnings.png), [can't be approved, 390 px](docs/payroll/platform-application-blocked-mobile.png), [viewer](docs/payroll/platform-application-viewer.png), [approving](docs/payroll/platform-application-approve.png), [rejecting at 390 px](docs/payroll/platform-application-reject-mobile.png), [changed meanwhile](docs/payroll/platform-application-changed.png), [freezing](docs/payroll/platform-wallet-freeze.png).
- Platform: [off](docs/payroll/platform-off.png), [turning it on live](docs/payroll/platform-turn-on-live.png), [the same at 390 px](docs/payroll/platform-turn-on-mobile.png), [viewer](docs/payroll/platform-viewer.png), [no key at 390 px](docs/payroll/platform-no-key-mobile.png).

Tests: `Payroll.test.tsx`, `Runs.test.tsx` (the list, one payroll and the payslip sheet), `Paying.test.tsx` (approving, following and paying again), `Payslips.test.tsx`, `payMonths.test.ts`, `BankDetailsCard.test.tsx`, `PayrollProvider.test.tsx`, `PlatformPayroll.test.tsx`, `Wallet.test.tsx` (the application and the wallet), `PayrollReview.test.tsx` (the platform's applications and wallets) and `money.test.ts`, with the menu, route, permission and role editor cases in their own files.
