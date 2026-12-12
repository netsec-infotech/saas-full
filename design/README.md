# Evegah Ops — Employee Operations App: design work

This folder contains the complete UI/UX design for **Evegah Ops**, the mobile app that lets Evegah hub employees run every daily operation — rider registration and KYC, rides (new, retain, extend, exchange, return), battery swaps, vehicles, maintenance, payments and invoices — without opening the Admin Dashboard.

This document explains what was designed, how, the decisions taken along the way, and what is still open.

---

## 1. At a glance

| | |
|---|---|
| Platform | Android, mobile-first, 390 × 844 reference frame |
| Theme | Light only |
| Brand | Aligned with the live product at evegah.cloud — official logo, indigo `#1E1548` + green `#16A34A`, Plus Jakarta Sans |
| Screens | **132 app screens** in 13 modules, plus Overview, User Flows and Developer Handoff boards |
| Prototype | Every module is clickable end to end; quick actions link the modules together |
| Data | All people, riders and ride records are invented sample data |

**Where to look**

| What | Where |
|---|---|
| Design sources, build scripts, local preview, Figma plugin | [`evegah-ops-app/`](evegah-ops-app/README.md) |
| On the live site | https://evegah.cloud/employee-app-preview (design preview, sample data) |
| Local preview (no install needed) | `cd evegah-ops-app && node serve.js` → http://localhost:5178 |
| Figma import (screens + prototype links) | [`evegah-ops-app/figma-plugin/`](evegah-ops-app/figma-plugin/README.md) |
| Figma file (tokens + component library) | "Evegah Employee Operations App" in the owner’s Figma drafts |
| Interactive design canvas (all screens) | private link held by the owner |

---

## 2. The brief

The client asked for a premium, production-ready, light-theme employee app covering:

- **Module 1 – Authentication & Onboarding:** splash, welcome, login, forgot / reset password, account status, permissions.
- **Employee Dashboard:** home, today’s tasks, recent activity, notifications, profile, assigned zone, global search.
- **Rider & Rental Operations:** New Ride (20 screens from landing to invoice), Retain, Extend and Exchange.
- Battery, vehicle and maintenance operations, transactions and invoices, profile and settings.
- A design system (typography, colour, 8-pt spacing, 36 components with all states), form validation, interaction states, connected prototypes and developer handoff — organised for Figma.

The brief proposed a forest-green palette and Inter. After reviewing the live product (section 5), the design was re-aligned to Evegah’s real brand.

---

## 3. How the work was done

### Phase 1 — Figma: foundations and component library
Built directly in Figma through the Figma connector:

- **Variables:** 21 colour tokens (light mode), 8-pt spacing scale, radius scale — each with web/Android code syntax.
- **Styles:** 12 text styles (Display → Overline, Button, Numeric) and 2 elevation styles.
- **Component library (36 required + extras):** buttons (4 styles × default/pressed/disabled/loading), icon button, text/password/search inputs (default, focused, filled, error, success, disabled), dropdown, date & time pickers, checkbox, radio, switch, OTP input, progress stepper/bar/spinner, top app bar, bottom navigation, bottom sheet, modal, confirmation/discard/success/error dialogs, status badge, banners, snackbar, rider/vehicle/battery/rental/transaction/activity/notification cards, document & image upload, camera capture, signature pad, payment summary, plan option, stat and quick-action tiles, list and key–value rows, empty and loading states, and a 49-icon outlined set.
- **First screens:** Authentication (11) and Dashboard (9).

**Constraints hit:** the Figma Starter plan allows only **3 pages** (so the 16 required pages became named sections) and **20 connector calls per month**, which ran out mid-build.

### Phase 2 — Interactive design canvas: all modules
To keep going at no cost, the remaining screens were built as an interactive design canvas from small HTML sources (`evegah-ops-app/src/`) and a shared stylesheet that mirrors the Figma tokens. A build script turns each module into one clickable flow plus one artboard per screen, and generates Overview, Flows and Handoff boards.

### Phase 3 — Local preview
A static preview (`evegah-ops-app/preview/`) shows every module’s screens side by side, with working navigation. It was used to check every screen for overflow, clipped footers and missing images (all 132 pass).

### Phase 4 — Alignment with the live product
The design was compared with the deployed system at evegah.cloud (dashboard, New Ride, Return, Battery Swap and Retain pages) and re-aligned — see section 5.

### Phase 5 — Requirement check
Every screen in the client’s requirement list was mapped to a design. Authentication and the dashboard screens were rebuilt in the live brand, and the assigned-zone screen became a real zone selector.

### Phase 6 — Figma handoff plugin
Because the connector limit blocks further Figma edits, a private Figma plugin (`evegah-ops-app/figma-plugin/`) was written. Run from the Figma desktop app, it:
1. re-themes the existing Figma variables and text styles to the live brand, and
2. rebuilds all 132 screens and the documentation boards as Figma layers with prototype links and two prototype flows.

The conversion step was tested in a browser (136 boards, ~7,000 layers, 618 links, all resolving); it has not yet been run inside Figma.

### Phase 7 — Repository
Sources committed under `design/` with a `.gitignore` exception. Real names and ride IDs seen on the live dashboard were replaced with invented samples before publishing.

---

## Visual direction v2 — “EV instrument cluster in daylight”

The first version read as generic, so every screen was redesigned around one concept: the dashboard of an electric scooter, in a light theme.

| Lever | Decision |
|---|---|
| Type | Plus Jakarta Sans 800 display (brand), Plus Jakarta Sans text, **Geist Mono** for IDs, %, ₹ and km |
| Palette | lilac-white paper `#F4F3FA`, borderless white cards, **indigo cluster panels** `#1E1548`, **lime `#D4F542` only for energy** (ring arc, charge cells, active nav, clock-in) |
| Surface | soft indigo-tinted shadows, radius 22; indigo panels carry a faint contour-map texture and a lime glow |
| Graphics | real Evegah **Mink** and **Pro** product cut-outs, drawn route maps, segmented charge cells — no stock illustration |
| Signature | the **energy ring** (fleet availability, charge, shift hours) that draws in and counts up |
| Motion | GSAP on hero pieces only (ring, counters, cells, routes with a moving dot, floating product, first cards); **Lenis** smooth scroll on pages and inside each phone; all static under reduced motion or with `?static` |

29 hero screens were rebuilt by hand (dashboards, vehicle and battery details, zone map, success screens, sign-in…); every other screen picks up the system through `theme-v2.css`, and all vehicle rows now show the real product photo.

GSAP 3.15 and Lenis 1.3 are vendored in `evegah-ops-app/vendor/` (with their licences) so the preview needs no external scripts.

---

## 4. Screen inventory (132)

| Code | Module | Screens |
|---|---|---|
| 03 | Authentication & Onboarding — splash, welcome, login (+error), forgot password, OTP, reset (+updated), account disabled, session expired, permissions | 11 |
| 04 | Dashboard — home off-duty, clock-in & evaluation, shift started, home on-duty, today’s tasks, recent activity, notifications, profile sheet, **zone selection**, global search (+no results), offline/loading | 12 |
| 05 | New Ride — landing, rider details (+validation errors, duplicate rider), mobile OTP (+verified), KYC choice, DigiLocker, document upload, vehicle selection & details, rental plan, agreement, signature, rider photo, vehicle photos, payment details, processing, success, failure, review, registration success, invoice preview / sharing / shared, cancel dialog | 26 |
| 06 | Retain Ride — landing, search, rider details (+not eligible), rental history, retention details, payment (+confirm dialog), confirmation | 9 |
| 07 | Extend Ride — landing, search, rental details, extension period, charges, payment, processing, failure, success | 9 |
| 08 | Exchange Ride — landing, search, current vehicle, inspection, damage photos, replacement selection, new vehicle, charges, confirmation | 9 |
| 08R | Return Ride & Settlement — landing, ride summary, 26-point checklist, return photos, admin settlement (+rider owes), awaiting approval, return confirmed | 8 |
| 09 | Battery — dashboard, inventory, search, details, swap landing, select vehicle, current battery, replacement, inspection, confirmation, success, history | 12 |
| 10 | Vehicles — dashboard, inventory, search, details, registration, status, inspection, condition photos, assignment, history | 10 |
| 11 | Maintenance — dashboard, request landing, search, vehicle, issue selection, description, photos, priority, review, request details, status, history | 12 |
| 12 | Transactions & Invoices — dashboard, history, details, payment status, invoice list, preview, sharing | 7 |
| 13 | Profile & Settings — profile, employee information, assigned zone, notification preferences, app settings, help & support, logout confirmation | 7 |

---

## 5. Alignment with the live system (evegah.cloud)

| Area | First version (from the brief) | Aligned version |
|---|---|---|
| Brand | Forest green, Inter, placeholder logo | Official logo, indigo + green + lime accent, Plus Jakarta Sans |
| Return | Not in the brief | **New module:** select ride → 26-point checklist + 6 photos → admin settlement (Super Admin approval, urgent priority) → confirmed |
| Shift | Static “on shift” banner | **Clock-in & evaluation** flow; off-duty and on-duty home states |
| Home | Generic KPIs | Live KPIs (active rides, ride due ₹, battery swaps, returns), fleet status, overdue rides with Return/Extend, drafts & pending KYC |
| New Ride | 8 steps | Live 5 stages: KYC verification → rental details → documents → payment & charges → review |
| Rider form | Name, mobile, DOB, address | Live fields: reference name + mobile, father/guardian, structured present/permanent address, ID type + number |
| Rules | Age 18, battery ≥ 90% | Age 16, battery SOC ≥ 80%, drafts kept 24 h |
| Payments | UPI, cash, card, payment link | ICICI UPI QR, PayU QR, Cash, Pay later |
| Battery swap | Free swap | Swap fee (free / manual), technician, time in/out |
| Data | Bengaluru, invented IDs | Gotri Zone, `EVR-YYYY-MM-DD-NR-###` ride IDs, `EVM/EVK/EVC` vehicle IDs, Daily/Weekly/Monthly/Offer packages |

**Live features intentionally left out** (admin scope, not employee operations): franchise, users & roles, zone management, IoT devices, reports, CO₂ savings, announcements authoring, reservations management.

---

## 6. Design system summary

- **Colour:** indigo primary `#1E1548` (hover `#2E2272`, tint `#EEECF8`), lime `#D4F542` (logo, on-duty, clock-in), slate neutrals (`#0F172A`, `#475569`, `#64748B`, `#E2E8F0`, `#F8FAFC`), status green `#16A34A`, amber `#D97706`, red `#DC2626`, blue `#0284C7` — each with an AA-contrast text shade for badges and banners.
- **Type:** Plus Jakarta Sans — Display 32/40 and H1 24/32 Extra Bold, H2 20/28 and H3 17/24 Semi Bold, Body 14/20, Label 13/16, Caption 12/16, Button 15/20.
- **Spacing & shape:** 8-pt scale; 24 px screen padding; radii 8 / 12 / 16 / 24 / full; borders preferred over shadows.
- **Layout:** status-bar inset 28 · app bar 56 · stepper · scrolling content · sticky footer CTA · bottom nav 64 · gesture area 20.

---

## 7. Key UX decisions

- **One task per screen** with a stepper and a full-width primary button fixed at the bottom; bottom navigation only on top-level screens.
- **Inline validation** (icon + message under the field), a summary banner when several fields fail, and the primary button disabled until the step is valid.
- **Confirmation dialogs only where it matters:** money collection and irreversible or destructive actions; “×” in a flow opens discard / save-as-draft.
- **External systems as labelled prototype states** (DigiLocker, UPI gateway, Super Admin approval) with “simulate success / failure” controls — nothing is wired to a backend.
- **Every state designed:** loading (skeletons, button spinners), empty, error with retry, success, offline, session expired, account disabled.
- **Accessibility:** 44 dp touch targets, AA contrast, status shown with icon + text (never colour alone), labelled icon buttons.

Full validation rules, interaction details, responsive behaviour, asset export and implementation notes are on the **Developer Handoff** boards (preview: `Handoff.html`, `Handoff2.html`).

---

## 8. Assumptions to confirm with the business

These were invented to make the screens realistic and must be confirmed or replaced:

- Plan prices (₹299 daily / ₹1,850 weekly / ₹6,499 monthly) and the ₹2,000 security deposit.
- Late fee (₹300/day in the agreement) and damage penalty amounts.
- 10% returning-rider discount and the `EVG100` coupon.
- Face match for KYC and the attendance selfie.
- Contents of the clock-in evaluation (fleet count, cash float, handover notes).
- Swap fee being included in the plan by default.
- Vehicle model names behind the ID prefixes (assumed EVM = Mink, EVK = King, EVC = Pro).

---

## 9. Known limitations and open items

1. **Figma is not yet re-themed.** The Figma tokens, components and the early Auth/Dashboard drafts still use the original palette until the plugin is run (`figma-plugin/README.md`).
2. **The plugin has not been run inside Figma yet.** Imported screens are absolutely positioned layers (no auto layout) and are not linked to library component instances.
3. **Figma Starter limits:** 3 pages per file and 20 connector calls per month. A Professional plan with a Full/Dev seat removes both.
4. **Admin-side features** (reservations, reports, IoT) are out of scope for the employee app.

---

## 10. Rebuild

From `design/evegah-ops-app` (Node 18+, no dependencies):

```
node build.js && node gen-pages.js && node index.js && node preview.js && node export-preview.js && node figma-plugin/build-plugin.js
```

See [`evegah-ops-app/README.md`](evegah-ops-app/README.md) for the file layout and the screen-source format.
