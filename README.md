# The Ocean Perfumes

A luxury, international-ready perfume e-commerce platform featuring an interactive **3D WebGL ocean & crystal stage**, **multi-currency (`$ USD` / `PKR`) storefront**, **multi-item shopping bag**, **live parcel tracking**, **PostgreSQL persistence**, and a **full admin dashboard** — built with **Next.js 16 + React 19 + TypeScript + Tailwind CSS v4 + Three.js + PostgreSQL**.

> Where Oceanic Freshness Meets Timeless Luxury.

---

## Key Features

- **Interactive 3D Ocean Scene**: Custom `Three.js` WebGL backdrop with rolling oceanic waves, golden caustics, volumetric sky dome, floating iridescent crystals, and hardware-adaptive performance.
- **Luxury Studio & Lifestyle Showcase**: Studio product photography (`public/images/product-ocean-*.jpg`, `studio-crystal-*.jpg`) and editorial lifestyle gallery (`src/components/LifestyleGallery.tsx`).
- **Global Currency Switcher (`$ USD` / `PKR`)**: Defaults to `$ USD` with instant 1-click toggle persisted across all product cards, carousels, modals, shopping bag, checkout, and order tracking.
- **Multi-Item Shopping Bag**: Persistent slide-over Shopping Bag drawer (`+ Add to Bag` / `+ Bag` on product cards, circular crystal carousel, crystal wave, product quick-view modal, detail pages, and the *Order Now* fragrance picker), quantity controls, WhatsApp bag summary, and unified multi-item checkout.
- **Single & Multi-Item Checkout**: Supports Card (plug-and-play gateway hook) and **Cash on Delivery (COD)** with server-side price calculation, atomic inventory deduction & rollback, and optional customer receipt email capture.
- **Live Order Tracking (`/track-order`)**: Public order concierge page where customers enter their `TOP-...` reference code to view real-time status (`Order Received -> Confirmed -> Dispatched -> Delivered`) and itemized order details.
- **PostgreSQL + Zero-Config JSON Fallback**: Automatically stores orders, line items, and live stock/price overrides in **PostgreSQL** (`pg`) whenever `DATABASE_URL` is configured, and falls back seamlessly to `data/db.json` for local/offline preview.
- **Admin Dashboard (`/admin`)**: Protected order management (status updates, customer contact/email, multi-item breakdown), revenue & status metrics, and inline price & stock editor.

---

## Pages

| Route | Description |
| --- | --- |
| `/` | Brand showcase — 3D ocean hero, compact studio bottle carousel, signature scents, lifestyle gallery, and brand story |
| `/ceo` | Founder & CEO profile, contact cards, and brand philosophy |
| `/collection` | Full storefront — rotating crystal carousel, crystal wave, signature product cards, lifestyle gallery, quick-view modal, and contact section |
| `/collection/[id]` | Dedicated SEO-friendly fragrance detail pages with olfactory notes, Add to Bag, Buy Now, and WhatsApp ordering |
| `/track-order` | Public order tracking page (`?id=TOP-...`) with 4-step live status timeline |
| `/privacy-policy` | Privacy policy (brand placeholder — review before commercial launch) |
| `/terms` | Terms & Conditions (brand placeholder — review before commercial launch) |
| `/refund-shipping` | Refund & Shipping policy (brand placeholder — review before commercial launch) |
| `/admin` | Admin dashboard — order management, stats, inline product price & stock editor (auth required) |
| `/admin/login` | Admin sign-in page |

---

## Database & Persistence

The persistence layer (`src/lib/db.ts` + `src/lib/postgres.ts`) supports **two modes automatically**:

1. **PostgreSQL (`DATABASE_URL` set)**:
   - Uses a singleton `pg.Pool` with TLS/SSL auto-configuration and parameterized SQL queries.
   - Lazily initializes `ocean_products` and `ocean_orders` tables on first request and migrates any existing `data/db.json` records if `ocean_orders` is empty.
   - Performs atomic stock deduction (`WHERE stock >= $2`) during checkout with automatic rollback on failure.
2. **Local File Store (`DATABASE_URL` unset)**:
   - Stores orders and product overrides atomically in `data/db.json` (gitignored).

---

## Checkout, Payment & Email Integration Hooks (Go-Live)

### 1. Card Payment Gateway (`src/lib/payment-gateway.ts`)
Card checkout currently uses a clearly marked demo hook in `processCardPayment`. Replace its body with **Stripe** (for international `$ USD` / multi-currency cards), **JazzCash**, or **EasyPaisa**. Card numbers are never stored on the server — only `last4` is saved for reference.

### 2. Order Confirmation Emails (`src/lib/order-email.ts`)
Customer email addresses are captured during checkout and passed to `sendOrderConfirmationEmail`. Connect **Resend**, **SendGrid**, **Postmark**, or **Nodemailer SMTP** using server-side environment variables to send live HTML receipts.

---

## API Routes

| Route | Method | Auth | Description |
| --- | --- | --- | --- |
| `/api/checkout` | POST | — | Create single or multi-item order (Card or COD), deduct stock, trigger email hook |
| `/api/catalog` | GET | — | Live product catalog with current prices & stock |
| `/api/orders/track` | GET | — | Public-safe order status & items lookup by `?id=TOP-...` |
| `/api/admin/login` | POST | — | Sign in with `ADMIN_PASSWORD`, sets HMAC session cookie |
| `/api/admin/logout` | POST | ✓ | Sign out |
| `/api/admin/session` | GET | — | Check current admin auth status |
| `/api/admin/orders` | GET | ✓ | List all orders (with customer email & multi-item lines) |
| `/api/admin/orders/[id]` | PATCH | ✓ | Update order status (`pending` / `confirmed` / `shipped` / `delivered` / `cancelled`) |
| `/api/admin/stats` | GET | ✓ | Order & revenue summary metrics |
| `/api/admin/products` | GET/PATCH | ✓ | List and edit product prices & stock |

---

## Environment Variables

Copy `.env.example` to `.env.local` (or configure in your hosting/Secrets manager):

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Recommended | PostgreSQL connection URL (`postgresql://user:pass@host:5432/db?sslmode=require`) |
| `ADMIN_PASSWORD` | Yes (prod) | Admin panel login password (never leave default in production) |
| `ADMIN_SESSION_SECRET` | Yes (prod) | Long random HMAC secret for signing admin session cookies |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical production domain (no trailing slash) for SEO & OpenGraph |
| `PG_SSL_REJECT_UNAUTHORIZED` | Optional | Set `"true"` to enforce strict CA verification on custom PostgreSQL certs |

---

## Go-Live Checklist

1. **Secrets**: Set strong `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, and `DATABASE_URL` in server environment / Secrets.
2. **Payment Gateway**: Implement `processCardPayment` in `src/lib/payment-gateway.ts` (e.g., Stripe).
3. **Transactional Email**: Implement `sendOrderConfirmationEmail` in `src/lib/order-email.ts` (e.g., Resend).
4. **Domain & Legal**: Set `NEXT_PUBLIC_SITE_URL`, review `/privacy-policy`, `/terms`, `/refund-shipping`, and verify business contact info in `src/data/site.ts`.

---

## Development & Verification

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

```bash
npm run lint    # ESLint
npm run build   # Next.js production build
```

---

## Design System

- **Palette**: Deep Ocean Navy (`#061A2D`), Midnight Blue (`#020B16`), Ocean Blue (`#0B3D5C`), Champagne Gold (`#D6B36A`), Mist (`#E5EEF7`), Pearl White (`#FFFFFF`)
- **Typography**: `Playfair Display` (headings) + `Manrope` (UI & body)
- **Accessibility & SEO**: Semantic landmarks, ARIA labels, keyboard-accessible drawers/modals, `prefers-reduced-motion` support, per-page metadata, OpenGraph & Twitter cards

---

## Contact

- **Email**: alimuhammd98573@gmail.com
- **Mobile**: 0323-2930657
- **WhatsApp**: 0342-8156086
