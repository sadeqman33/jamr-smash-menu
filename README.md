# JAMR Smash — White-Label Multi-Theme Restaurant Storefront & Live POS

A modern Arabic RTL white-label food ordering storefront and live kitchen/POS dashboard built for Baghdad fast-casual restaurants, featuring **3 instant-switch visual themes** and a built-in **Admin Branding Studio**.

- **Live Demo:** [https://jamr-smash.vercel.app](https://jamr-smash.vercel.app)
- **Admin Dashboard:** [https://jamr-smash.vercel.app/admin](https://jamr-smash.vercel.app/admin)

---

## Features

### 3 Selectable Storefront Themes (Instant Switch)
Switch the customer storefront layout live from the Admin Branding Studio (`الهوية والتصميم`):
1. **`clean` (العصري النظيف)** — Crisp daylight Deliveroo/Toters-style layout with overlapping restaurant sheet, delivery/pickup segmented control, sticky underline category tabs, and divided horizontal rows.
2. **`joeburger` (ستايل جو برجر)** — Warm cream (`#FEFBF8`) mobile-first app shell with flame accent (`#FF562A`), warm peach promo strip, horizontal `الأكثر طلباً` popular carousel, red-strikethrough promo pricing, and native-style 4-tab bottom navigation.
3. **`twoguys` (ستايل 2Guys)** — Boutique deep botanical forest green (`#193F32`) & coral (`#E6624D`) aesthetic with editorial `rounded-[30px]` hero poster, cream active category pills, 2-column protruding circular cutout dish cards (`01`/`02`), floating frosted-glass pill cart bar, and dark-forest Vaul bottom sheets.

### White-Label Branding & Menu Studio (`/admin`)
- **Brand Identity Editor (`PATCH /api/store-info`)**: Update restaurant Arabic/English name, tagline, address, opening hours, phone/WhatsApp, Google Maps link, primary accent color (curated swatches + custom hex picker), and upload compressed Logo (`320×320`) and Cover (`960×600`) photos directly from the browser via HTML5 Canvas compression.
- **Live POS & Kitchen Orders**: Filter orders by status/type (`delivery` vs `pickup`/`curbside`), advance status (`new` → `preparing` → `ready` → `completed`), print thermal kitchen tickets, trigger audio alerts, and send WhatsApp status updates.
- **Live Menu Manager**: Add/delete dishes, toggle item availability, edit prices inline, and upload/replace dish photography (`512×512` compressed) on the fly.

### Customer Ordering Experience
- Delivery & Branch Pickup (including Curbside car details + pickup time slots).
- Vaul bottom sheets for item add-on customization, combined cart/checkout (`localStorage` cart persistence), and a live 4-step in-app order tracker with one-tap WhatsApp order summary copy.

---

## Tech Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS v4, Radix UI (`@radix-ui/react-tabs`, `@radix-ui/react-switch`), Vaul Bottom Sheets, Phosphor Icons, Sonner Toasts.
- **Backend (Production):** Vercel Serverless Function (`api/index.mjs`) backed by Neon Serverless Postgres (`@neondatabase/serverless`).
- **Backend (Local Dev):** Standalone Node.js HTTP + SSE real-time server (`server/index.mjs`) with JSON persistence.

---

## Getting Started

### Prerequisites
- Node.js 20+
- Optional for production persistence: a Neon Postgres `DATABASE_URL` environment variable (falls back to in-memory seed if unset on Vercel, or `server/data/store.json` locally).

### Local Development
```bash
npm install

# Terminal 1 — Start local API + SSE server on http://localhost:3456
npm start

# Terminal 2 — Start Vite dev server on http://localhost:5173 (proxies /api -> :3456)
npm run dev
```

### Production Build
```bash
npm run build
```

Deploy directly to Vercel (`vercel.json` automatically routes `/api/*` to `api/index.mjs` and SPA paths to `index.html`).
