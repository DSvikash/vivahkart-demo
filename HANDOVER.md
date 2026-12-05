# VivahKart — Complete Technical Handover

**Date:** 05 December 2026  
**Live Deployment URL:** https://dsvikash.github.io/vivahkart-demo/ (cache tag `?v=68`)  
**Git Repository:** https://github.com/DSvikash/vivahkart-demo (`main` branch)  
**Project Status:** Browser-only interactive concept demo (`v=68`), verified across Desktop (`1280×800`) and Mobile (`375×812` / `393×852`), zero external backend connected.

---

## 1. Tech Stack & Dependencies

- **Frontend Runtime:** Static HTML5 + CSS3 + ES6+ Vanilla JavaScript (zero framework, zero build step, zero runtime npm dependencies).
- **Routing:** Client-side hash routing (`#/...` implemented in `route()` inside `04_Website/vivahkart-demo/js/app.js`).
- **Styling:** Single design-system stylesheet (`04_Website/vivahkart-demo/css/styles.css`) using CSS custom properties, Flexbox, Grid, and responsive iOS Safari viewports (`375px` to desktop `1280px+`, safe-area insets, `100dvh`).
- **Fonts (External CDN):** Google Fonts (`Playfair Display`, `Great Vibes`, `Poppins`, `Dancing Script`) loaded from `fonts.googleapis.com` in `04_Website/vivahkart-demo/index.html`. Falls back cleanly to `Georgia` / `system-ui` offline.
- **Test & Verification Runtimes Verified in Handover Environment:**
  - **Node.js:** `v26.8.1` (runs all 12 automated Node regression test scripts `test-*.js`; no `npm install` needed).
  - **Python:** `3.12.10` (`python3 -m http.server` for local static serving).
  - **Git:** `2.52.0`
- **Build / Env Configs:**
  - `04_Website/vivahkart-demo/vercel.json` — static asset caching headers and SPA fallback rewrite for Vercel deployment.
  - `.claude/launch.json` — local server launch config (`python3 -m http.server 5173 --directory 04_Website/vivahkart-demo`).
  - **Note on `package.json`, bundler configs, `.env`:** None exist because the application is 100% static browser code with zero build tooling and zero API secrets. When adding a future backend (OTP SMS, payment gateway, database), create `.env` from these recommended placeholder variables:
    ```env
    PORT=5173
    DATABASE_URL=postgresql://user:password@localhost:5432/vivahkart
    SMS_OTP_API_KEY=your_sms_provider_key_here
    PAYMENT_GATEWAY_KEY_ID=your_razorpay_or_cashfree_key_here
    PAYMENT_GATEWAY_SECRET=your_razorpay_or_cashfree_secret_here
    WHATSAPP_CLOUD_API_TOKEN=your_whatsapp_business_token_here
    ```

---

## 2. Workspace Inventory

- **Workspace Root (`ShaadiKart_Project/`):** Contains canonical plans (`02_Plans/`), research (`03_Research/`), visual references (`01_References/`), AI workspace rules (`AGENTS.md`, `CLAUDE.md`, `PROJECT_INDEX.md`), `HANDOVER.md`, and the production web repository `04_Website/vivahkart-demo/`.
- **Note on `04_Website/frappe-builder/`:** An untouched clone of `https://github.com/frappe/builder.git` stored alongside `vivahkart-demo`. It is **not** imported or referenced by `vivahkart-demo` and is excluded from the web deployment.
- **Core App Files (`04_Website/vivahkart-demo/`):**
  - `index.html` — Entry shell, fonts, cache-busted asset tags (`?v=68`), `#site-header`, `#app`, `#site-footer`, `#tabbar`, `#modal-root`, `#toast-root`, `#demo-dock`.
  - `css/styles.css` — Full design system (royal purple `#2D1B69` / `#170b3b`, warm gold `#F5A623` / `#F7C548`, Business Portal SaaS styling, frosted hero-modal glassmorphism, responsive breakpoints).
  - `js/data.js` — All 16 categories, 57 partners across Delhi NCR (`PARTNERS`), per-plate menus, `VENUE_ANCHORS` 3-stage photo sets, `DECOR_PROFILES`, `LIB` photo tag map, `BRAND` config, `MANDIRS` public data, `SEED_ROYAL_PHOTOS` (50 Business Portal photos).
  - `js/app.js` — State/seed engine, hash router (`route()`), all 17 customer routes, 10 Business Portal views, 3-Step Event Planner modal (`openPlan`), Partner Quick-View (`openLayer`), Lightbox, Demo Dock (`WhatsApp` + `Concierge` + `CLOCK`), rule-based Chat Assistant, and action/form/change delegation (`ACT`, `FORMS`, `CHANGE`).
  - `img/hero-mandap.jpg` — Homepage Hero chandelier mandap backdrop (also reused across hero-themed modals and category/subcategory views).
  - `img/business-bg.jpg` — Business Portal hero backdrop.
  - `img/brand/logo-mark.svg` — VivahKart brand mark icon + `img/brand/README.md` swap guide.
  - `img/photo-*.jpg` — 74 local bundled photographs (zero external runtime image fetches). `test-assets.js` fails if any referenced photo id has no file here.
  - `test-*.js` — 13 standalone Node regression scripts (static source and data checks run in Node with a mocked DOM; they do not drive a real browser).

---

## 3. Architecture, Routes & State Schema

### A. Customer Routes (`route()` in `js/app.js`)
| Hash Route | View Function | Theme Surface |
|---|---|---|
| `#/` | `pageHome()` | Clean Hero (`hero-mandap.jpg`) + white `.sheet`, 4-col `.pop-grid` (Desktop) / 2-col (Mobile), Featured Partners, Why Choose VivahKart |
| `#/categories` | `pageCategories()` | Hero-themed (`body.immersive-theme` on `hero-mandap.jpg`) + frosted glass 16-category grid |
| `#/category/:id` | `pageCategory(id, q)` | Hero-themed backdrop + frosted `.vcard` partner grid (supports `?loc=` & `?sort=`) |
| `#/partners` | `pagePartners(q)` | Hero-themed backdrop + filterable all-partner directory |
| `#/mandir` | `pageMandir()` | Hero-themed backdrop + public Arya Samaj Mandir listings (labeled *Public info*) |
| `#/partner/:id` | `pagePartner(id)` | Clean light view — gallery lightbox, Silver/Gold/Platinum cards (`.pkg-tier-grid`), menus/rooms/photo sets, Add to Cart |
| `#/compare` | `pageCompare()` | Side-by-side comparison table (up to 3 partners) |
| `#/search?q=...` | `pageSearch(q)` | Partner search results |
| `#/cart` | `pageCart()` | Event details, multi-partner cart groups, smart budget meter, GST (18%), VivahKart platform fee (0.5% + 18% GST) |
| `#/my-event/:id` | `pageMyEvent(id)` | 7-stage hub (`Requests sent` -> `Partners confirm` -> `See My Event` -> `Conversation` -> `Blueprint` -> `Payment` -> `Booked`) |
| `#/blueprint/:id` | `pageBlueprint(id)` | Pre-payment Blueprint review & customer approval |
| `#/checkout/:id` | `pageCheckout(id)` | Confirmation list, Query Gate, 4-condition Payment Unlock Gate, UPI / Card / Net Banking / NEFT / EMI / Cash |
| `#/confirmed/:id` | `pageConfirmed(id)` | Booking Confirmed confetti screen + receipt launcher |
| `#/bookings/:evId/:tab` | `pageBookings()` | 8 tabs: `services`, `payments`, `receipts`, `orders`, `cancellations`, `refunds`, `reschedule`, `support` |
| `#/about` | `pageAbout()` | About VivahKart story & Delhi NCR rollout |
| `#/offers` | `pageOffers()` | Discounted partners listing |
| `#/wishlist` | `pageWishlist()` | Saved partners |
| `#/concierge/:evId` | `pageConcierge()` | Staff Concierge workflow view |

### B. Business Portal Routes (`pageBusinessPortal(subpage, q)`)
- Strict terminology rule: uses **"Business"** everywhere inside the Portal (`0` `"Partner"` strings). Public website uses **"Partner"**.
- `#/business-dashboard` — Overview KPIs, recent bookings (`VKB#...`), payout summary (`#VKP8841`)
- `#/business/listings` — Subtabs: `overview`, `media` (live 50-photo curator syncing directly to customer `setsHtml`), `preview` (3-stage event preview)
- `#/business/bookings` — Booking management & detail modal
- `#/business/calendar` — Date blocking & schedule
- `#/business/earnings` — Payouts & invoices
- `#/business/reviews` — Verified reviews view
- `#/business/promotions` — Featured placement & promo tools
- `#/business/analytics` — Funnel metrics
- `#/business/support` — RM & Helpline (`5432112345`)
- `#/business/settings` — Business profile & availability

### C. Customer Modals (`hero-modal`) & Docks
- `#modal-root .modal.hero-modal` — Applied to every customer dialog outside Business Portal:
  - 3-Step Start Planning modal (`openPlan(1..3)`) — Step 3 routes directly to `Send Booking Requests` (`plan-book`, no `"Add to Cart"`)
  - Customer / Business Login modal (`openLoginModal()`) — **Staff Login intentionally removed**
  - Photo Lightbox (`openLightbox()`), See My Event Fullscreen, Blueprint/Cancel/Reschedule/Meeting modals
- `#layer-root .modal.layer.hero-modal` — Partner Quick-View & tier switcher (`openLayer(cat, vid)`)
- `#demo-dock` — WhatsApp simulated live catalog thread, Concierge payment unlock panel, Demo Clock (`CLOCK.offset`)
- `#chat-root` — Rule-based VivahKart Assistant

### D. `localStorage` Schema (`KEY = 'vivahkart-demo-v3'`, `S.v = 1`)
```json
{
  "v": 1,
  "user": { "name": "string", "phone": "10 digits", "city": "Delhi" },
  "locality": "Delhi",
  "cart": {
    "event": { "type": "Wedding", "name": "", "date": "YYYY-MM-DD", "guests": 300, "locality": "Delhi", "budget": 500000 },
    "items": [{ "partnerId": "mehendi-mela", "pkg": "platinum", "diet": "veg", "date": "YYYY-MM-DD" }],
    "saved": [{ "partnerId": "haldi-rang", "pkg": "platinum", "diet": "veg" }]
  },
  "selectedPkgs": {
    "mehendi-mela": { "packageId": "platinum", "tierName": "Platinum", "diet": "veg" }
  },
  "compare": ["royal-banquet", "grand-lawns"],
  "events": [
    {
      "id": "VK-EV-24871",
      "name": "Priya & Arjun Wedding",
      "type": "Wedding",
      "date": "2027-02-14",
      "guests": 300,
      "locality": "Delhi",
      "createdAt": 1790000000000,
      "feePaid": true,
      "services": [{ "id": "SV-101", "partnerId": "royal-banquet", "pkg": "silver", "price": 330000, "rate": 1100, "guests": 300, "diet": "veg", "requestedAt": 0, "respondAt": 0, "response": "confirmed", "confirmId": "CNF-5521", "paid": 97350, "query": "", "reply": "", "qConfirmed": true }],
      "payments": [],
      "refunds": [],
      "cancellations": [],
      "reschedules": [],
      "tickets": [],
      "gate": { "meeting": null, "held": null, "deadline": null, "calls": [], "inbound": null, "unlocked": null, "notes": "", "waRequested": null, "waSent": null },
      "journey": { "host": { "name": "Priya Kapoor", "role": "Customer Success", "years": 4, "languages": "Hindi, English" }, "visitRequested": null, "blueprintApproved": null, "waThread": [], "signals": [] }
    }
  ],
  "business": {
    "auth": { "id": "royal-banquet", "name": "Royal Banquet & Lawns", "email": "owner@royalbanquet.com", "phone": "9810011221" },
    "photos": { "royal-banquet": [] }
  },
  "crm": { "staff": null, "leads": [], "staffUsers": [], "journey": {}, "coordination": [] }
}
```
- **4-Condition Payment Unlock Gate (`gateStage`):** Partners confirm + replies confirmed (`!needQ`) -> Welcome conversation meeting held (`ev.gate.held`) -> Customer phone verification (`answered` or inbound call to `5432112345`) -> Customer approves Blueprint (`ev.journey.blueprintApproved`) -> Concierge clicks `Unlock payment for customer` (`ev.gate.unlocked`).
- **Session-only globals (not persisted):** `PL` (Planner draft), `LV` (Quick-view popup state), `SME` (See My Event act/scene state), `DOCK` (WhatsApp/Concierge dock open state), `CLOCK` (`{ offset, speed }`), `BIZ` (Business filter/tab state), `CHAT`, `LB` (Lightbox index).

### E. Demo Credentials
- **Customer Login:** Any 10-digit mobile number -> Demo OTP: **`1234`**
- **Business Portal Login:** `Business Login` (footer) or Login Modal `Business` tab -> Any 10-digit mobile number -> Demo OTP: **`1234`**
- **Concierge Unlock:** `Demo Mode` pill in header (or WhatsApp FAB dock) -> `Concierge` tab. The `#/concierge` route still has a Staff login (any listed staff member, passcode **`1234`**, prefilled).
- **Business Portal session:** the demo seed starts logged in as Royal Banquet. After `Log out business`, the portal routes show a Business login gate.
- **Demo Helpline:** `5432112345` | **Demo Support Email:** `help@vivahkart.com`

---

## 4. Local Setup & Deployment Instructions

### Run Locally (macOS / Linux)
```bash
git clone https://github.com/DSvikash/vivahkart-demo.git
cd vivahkart-demo
python3 -m http.server 5173
# Open http://localhost:5173
```
*(Or from extracted zip: `python3 -m http.server 5173 --directory 04_Website/vivahkart-demo`)*

### Run Locally (Windows PowerShell / CMD)
```powershell
git clone https://github.com/DSvikash/vivahkart-demo.git
cd vivahkart-demo
py -m http.server 5173
# Open http://localhost:5173
```
*(No `npm install` or production build command is required; `index.html`, `css/styles.css`, and `js/*.js` are production-ready static files.)*

### Run Full Automated Test Suite (requires Node.js)
```bash
cd vivahkart-demo
for f in test-*.js; do echo "=== $f ==="; node "$f" || exit 1; done
```

### Current Live Hosting & Redeploy / Disconnect
- **Live Hosting:** GitHub Pages from public repository `https://github.com/DSvikash/vivahkart-demo` (`main` branch, root `/`).
- **Live URL:** https://dsvikash.github.io/vivahkart-demo/
- **Redeploy:** Bump `?v=68` -> `?v=69` in `index.html`, push to `origin main` (GitHub Pages auto-publishes within ~30-60 seconds).
- **Alternate Deploy (Vercel):** `vercel.json` is included; run `npx vercel --prod` from `vivahkart-demo/`.
- **Disconnect Live URL:** Go to https://github.com/DSvikash/vivahkart-demo/settings/pages -> Source -> `None`, or set repository visibility to Private / delete repo.

---

## 5. Honest Status & Known Issues Log

### Working & Verified (`v=68`)
- Homepage clean light `.sheet` theme restored with `"Plan your event in 3 easy steps"`, zero `"Add to Cart"` inside Hero/Planner, crisp Featured Partners, and `100%` VivahKart naming (`0` `ShaadiKart` strings).
- Separated **Mehendi** (`Bridal & Guest Henna Artists`, 3 partners) and **Haldi** (`Haldi Decor, Floral Jewelry & Ceremony Setup`, 3 partners) in both Homepage `"What are you planning?"` and Event Planner Step 2, with `0` duplicates in `"Others"`.
- Compact `44×44px` icon badges (`32px` Desktop / `28px` Mobile icons) inside symmetrical 4-col Desktop / 2-col Mobile (`12px` gap) category grids.
- Homepage Hero backdrop (`hero-mandap.jpg`) + frosted glassmorphism applied across all 16 Category/Subcategory views (`#/category/:id`, `#/categories`, `#/partners`, `#/mandir`) and all Customer modals (`hero-modal`).
- Interactive Silver/Gold/Platinum selection persists cleanly via `S.selectedPkgs` -> Cart -> Checkout across all 16 categories.
- Desktop (`1280×800`) and Mobile (`375×812` & `393×852`) verified with `0` console errors and `0px` horizontal overflow.

### Known Issues & Remaining Launch Blockers
1. **Static Demo Only (No Backend / Database / Live Auth / Payments):** All persistence is browser-local (`localStorage` key `vivahkart-demo-v3`). Real OTP verification, database storage, partner notification webhooks, and Razorpay/Cashfree payment processing must be wired before launch.
2. **Hero Background Scaling on Tall Scrolled Modals (`css/styles.css`):** `.modal.hero-modal` sets `background-image` (`url('../img/hero-mandap.jpg')`) directly on the scrollable `.modal` element. In tall expanded dialogs (e.g., Step 2 with expanded partner cards), the background image stretches across the full scrollable box height rather than staying fixed to the modal viewport on mobile Safari. Refactoring `.modal` into an outer visual wrapper + inner scroll container solves this cleanly. (Audit 5 Dec 2026: not reproducible in headless Chromium on an iPhone 13 viewport; still unverified on real iOS Safari.)
3. **Dual Booking Paths (`#/partner/:id` & `#/cart` vs. 3-Step Planner):** Partner Detail pages no longer say "Add package to cart"; the `Select <tier> · ₹…` button adds the package to `S.cart` silently (only a toast confirms). Planner Step 3 then shows and sends those cart items together with the planner picks, and every planner send creates a **new** `VK-EV-xxxxx` event (there is no "add to existing event"). Decide pre-launch whether to keep both paths.
4. **Business Portal Mock Bookings vs Customer Bookings (`js/app.js`):** Business Portal views (`BIZ.bookings`, `VKB#...`, dated Nov 2025 to Jan 2026) display seeded mock rows and only live-sync **Photo Curation (`S.business.photos`)** with customer pages; newly submitted customer `VK-EV-xxxxx` requests do not yet populate the Bookings table.
5. **Seeded Demo Event Visible to Every Customer:** A new customer sees the seeded `Priya & Arjun Wedding` (`VK-EV-24871`) in My Bookings alongside their own events.
6. **Production Compliance / Brand Blockers (`PROJECT_INDEX.md`):** Domain/trademark clearance for VivahKart, selection of the exact Delhi NCR pilot micro-market, replacing illustrative Unsplash photos in `img/` with partner-verified/licensed media (the UI currently labels these stock photos "VivahKart Verified", "Inspected on-site by VivahKart specialists" and "authentic property verified on-site", which must not ship as-is), and onboarding real Arya Samaj Mandir listings (currently marked non-bookable `Public info`).
