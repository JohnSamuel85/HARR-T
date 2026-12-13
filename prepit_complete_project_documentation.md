# PREPIT — Detailed Project & Engineering Documentation

**Project Name:** Prepit (Atelier Kitchen Prep)  
**Domain:** Hyper-local fresh pre-cut vegetable ordering, kitchen preparation batching, and doorstep delivery PWA  
**Last Updated:** December 5, 2026  
**Repository:** `https://github.com/Mavraiken/Prepit` (Private Organization Repository)  
**Active Development Branch:** `Prepit-co` (Capital `P` — **NEVER** commit or push directly to `main`)  
**Team Workflow:** 3 collaborators working on separate laptops on `Prepit-co`, sharing a single Supabase backend and switching across AI platforms (Gemini, Claude, ChatGPT, Cursor).

---

## 1. Non-Negotiable Rules for Any AI Coding Assistant

Every AI assistant (Gemini, Claude, ChatGPT, Cursor, Copilot) working on this repository must obey these rules strictly:

1. **Always Output Complete Files:** Whenever creating or modifying a `.tsx`, `.ts`, `.css`, or `.md` file, output the **entire, ready-to-paste file** from line 1 to the end. Never use partial snippets, diffs, or `// ... existing code` placeholders, because 3 teammates copy-paste updates across laptops.
2. **Never Touch the `main` Branch:** All Git commands, pushes, and Vercel deployments must target the **`Prepit-co`** branch.
3. **Server-Side Price & Anti-Spam Integrity:** Never trust rupee totals, item prices, or delivery fees sent from the browser. All order totals must be calculated and verified on the server inside `app/api/orders/route.ts` using `createAdminClient()`. Preserve the active-order cap (`MAX_ACTIVE_ORDERS_PER_USER = 2`) and 30-second order cooldown.
4. **Strict Customer Data Isolation:**
   * All customer order reads in `components/Storefront.tsx` must verify `user_id === user.id`.
   * Signing out or switching accounts must immediately wipe `userOrders`, `orderPlacedBanner`, address inputs, and GPS state so no leftover data bleeds between accounts.
5. **UI Performance & Responsiveness Guardrails:**
   * **DO NOT** add Framer Motion's `layout` prop to product cards in `components/Storefront.tsx` (recalculating layout on cart updates causes the browser to freeze when clicking `+ Add`).
   * Keep menu reads cached via `unstable_cache` (60s ISR) in `app/page.tsx` and trigger `POST /api/revalidate-menu` whenever Admin updates prices, stock, or settings.
   * Keep Supabase Realtime in `components/Storefront.tsx` conditional: only open a WebSocket channel when the logged-in customer has an active non-delivered order or has the `My Orders` drawer open.
6. **Permanent Revenue Protection:** Never add an order delete button in the UI or a `DELETE` RLS policy on `public.orders`. Revenue history must remain immutable.
7. **Top GPS Bar Architecture:** Location detection lives in the top bar of `Storefront.tsx` (directly beneath the header) and saves `gps_lat` and `gps_lng` directly to `public.profiles` upon login. Do not move the GPS detect button back inside the checkout drawer.

---

## 2. Tech Stack & Environment Variables

* **Framework:** Next.js (App Router, TypeScript)
* **Styling & Motion:** Tailwind CSS, Framer Motion, Lucide React, `canvas-confetti`
* **Audio:** Native Web Audio API (`lib/sound.ts`) for interactive kitchen chopping and order alert chimes
* **Backend & Database:** Supabase (PostgreSQL, Email/Password Auth, Realtime WebSockets, Storage bucket `product-images`)
* **Deployment:** Vercel (connected to `Mavraiken/Prepit` on branch `Prepit-co`)

### Required `.env.local` Keys (Gitignored — Never Commit)
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

---

## 3. Complete File-by-File Architecture Reference

```text
prepit/
├── app/
│   ├── admin/
│   │   └── page.tsx                  # Server entry route rendering <AdminDashboard />
│   ├── api/
│   │   ├── orders/
│   │   │   └── route.ts              # Secure order creation API (server price calc, spam limits, profile upsert)
│   │   └── revalidate-menu/
│   │       └── route.ts              # Admin-verified cache purge endpoint for "/"
│   ├── login/
│   │   └── page.tsx                  # Customer login & registration screen
│   ├── globals.css                   # Global Tailwind CSS styles and custom theme variables
│   ├── layout.tsx                    # Root HTML layout, fonts, viewport, and PWA metadata
│   ├── manifest.ts                   # Web App Manifest for installability
│   └── page.tsx                      # Cached storefront loader (unstable_cache with 60s revalidation)
├── components/
│   ├── AdminDashboard.tsx            # Complete kitchen operations & owner dashboard
│   ├── AmbientKitchenCanvas.tsx      # Subtle decorative canvas background
│   ├── PlayablePrepStage.tsx         # Interactive chopping board hero stage
│   ├── ScrollChopHero.tsx            # Hero visual animation component
│   ├── Storefront.tsx                # Customer storefront, top GPS bar, dish kits, cart drawer, live tracking
│   └── VeggieArt.tsx                 # Custom SVG vegetable illustrations & cut-style badges
├── lib/
│   ├── supabase/
│   │   ├── admin.ts                  # Service-role Supabase client (bypasses RLS on server only)
│   │   ├── client.ts                 # Browser Supabase client for client components
│   │   └── server.ts                 # Cookie-aware server Supabase client for auth verification
│   ├── sound.ts                      # Web Audio API synth effects (chop & chime)
│   └── types.ts                      # Shared TypeScript interfaces (Product, Order, StoreSettings, CartItem)
├── AGENTS.md                         # Master rulebook for all AI tools
├── GEMINI.md                         # Gemini entry instructions (points to AGENTS.md)
├── CLAUDE.md                         # Claude entry instructions (points to AGENTS.md)
├── ARCHITECTURE.md                   # Database & data-flow blueprint
├── PROJECTSTATUS.md                  # Current feature checklist & roadmap
├── WORKFLOW.md                       # 3-person Git & multi-AI collaboration workflow
├── PREPIT_DETAILED_DOCUMENTATION.md  # This comprehensive reference file
├── .cursorrules                      # Automatic Cursor AI project rules
├── .env.example                      # Safe template showing required env variable names
└── .env.local                        # Secret Supabase credentials (local only)
```

### Detailed Responsibilities of Core Files

#### `app/page.tsx`
* **Role:** Server Component entry point for `/`.
* **Behavior:** Uses Next.js `unstable_cache` (`revalidate: 60`, tag `menu-data`) to fetch all in-stock rows from `public.products` and the single configuration row (`id = 1`) from `public.store_settings`. Passes both down as props to `<Storefront />` so high concurrent traffic does not hit Supabase on every page load.

#### `app/api/orders/route.ts`
* **Role:** Secure `POST` endpoint for creating customer orders.
* **Step-by-Step Flow:**
  1. Verifies the authenticated user via `createClient()` (`lib/supabase/server.ts`). Returns `401` if unauthenticated.
  2. Queries `public.orders` via `createAdminClient()` (`lib/supabase/admin.ts`) to enforce anti-spam rules:
     * Rejects (`429`) if the user already has `>= 2` orders whose status is not `"Delivered"`.
     * Rejects (`429`) if the user placed an order within the last `30 seconds`.
  3. Validates the incoming `items` array, fetches live product prices (`base_price_250g`, `cutting_charge`, `is_in_stock`) and store delivery rules (`free_delivery_min`, `delivery_fee`) directly from Supabase, and computes the exact `total_amount` on the server.
  4. Generates a Google Maps link (`https://www.google.com/maps?q=lat,lng`) if `gps_lat` and `gps_lng` are provided.
  5. Inserts the order row into `public.orders` (initial status: `"Received"`) and the line items into `public.order_items`.
  6. Upserts the customer's `full_name`, `phone`, `flat_address`, `landmark`, `gps_lat`, and `gps_lng` into `public.profiles` so future checkouts auto-fill automatically.

#### `app/api/revalidate-menu/route.ts`
* **Role:** `POST` endpoint called by `AdminDashboard.tsx` after saving prices, toggling stock, adding/deleting products, or updating shop settings.
* **Behavior:** Verifies `supabase.rpc("is_admin")`, then calls `revalidatePath("/")` so customers immediately see updated prices and stock without waiting for the 60-second cache timer.

#### `components/Storefront.tsx`
* **Role:** Complete customer-facing storefront and live order tracker.
* **Key Sub-Systems:**
  * **Header & Auth Controls:** Displays brand logo, `My Orders` button (triggers `fetchMyOrders()`), `Login` / `Logout` buttons, sound mute toggle, and cart counter pill.
  * **Top Doorstep GPS Bar:** Sits directly below the header. When a customer logs in, `loadProfileForUser` checks `public.profiles` for saved `gps_lat` and `gps_lng`. If present, it calculates the Haversine distance to `settings.shop_lat`/`shop_lng` (`delivery_radius_km` default 3 km). If missing, it prompts for browser geolocation and upserts the coordinates into `public.profiles`.
  * **What's Cooking Today (Prep Bowl Kits):** Pre-configured dish kits (`Sambar Prep`, `Daily Stir-Fry`, `Biryani Base`) that add all matching 250g pre-cut vegetables in one tap.
  * **Vegetable Catalog:** Search by English or local name (Hindi/Telugu), filter by category, pick weight (`250g`, `500g`, `1kg`) and cut style (`Whole`, `Fine Chop`, `Slices`, `Medium Cubes`, `Peeled`, `Peeled & Cubed`), and add to cart with zero layout-recalculation lag.
  * **Cart & Checkout Drawer:** Features a free-delivery progress bar (`free_delivery_min`), item quantity controls, delivery slot selector (`Morning 7–9 AM`, `Evening 5–7 PM`, `Express 45 Min`), quick cooking notes chips, auto-filled saved address fields, and a `GPS Pin Saved` badge.
  * **My Orders Live Tracking Drawer:** Displays only orders belonging to `user.id` with a 4-stage animated progress bar (`Received` → `Chopping` → `Out for Delivery` → `Delivered`) featuring a Framer Motion shimmer sweep and pulsing indicator, updated live via Supabase Realtime (`user_id=eq.${user.id}`).

#### `components/AdminDashboard.tsx`
* **Role:** Complete kitchen operations and owner management portal (`/admin`).
* **Key Sub-Systems:**
  * **Owner Login Gate:** Authenticates via Supabase Auth and verifies `supabase.rpc("is_admin")`.
  * **Live Kitchen Sync:** Subscribes to `INSERT` and `UPDATE` events on `public.orders` and `public.order_items`, playing an audio chime when new orders arrive.
  * **Order Queue Tab:** Stage filter pills (`1. New / Needs Prep`, `2. Chopping`, `3. Out for Delivery`, `4. Delivered`, `All Orders`), scoped search bar (searches Order ID, customer name, or phone strictly inside the active stage tab), one-tap stage advancement buttons, Google Maps pin links, and pre-filled WhatsApp status message links.
  * **Priority Queue Tab:** Automatically ranks all non-delivered orders by urgency (`P1 • Instant / Express` → `P2 • Morning Slot` → `P3 • Evening / Night`), with slot filter pills and a scoped search bar.
  * **Total Cutting List Tab:** Aggregates total grams/kilograms required per vegetable and cut style across all `"Received"` and `"Cutting"` orders so kitchen staff can batch-chop efficiently.
  * **Revenue & Top Veggies Tab:** Date range filters (`Today`, `Yesterday`, `Last 7 Days`, `Custom Dates` with From–To date pickers, `All Time`), `Mask Figures` privacy toggle, total revenue, delivered order count, and top-selling vegetables by weight and revenue.
  * **Items & Prices Tab:** Add/edit/delete vegetables, upload photos to Supabase Storage (`product-images`), toggle `In Stock` / `Out of Stock`, and bulk-update daily 250g and cutting prices (`Save All Morning Prices`).
  * **Shop Settings Tab:** Edit shop name, morning freshness banner text, shop GPS coordinates, max delivery radius (km), free delivery threshold (`₹`), and delivery fee (`₹`).

---

## 4. Supabase Database Schema & Security Policies

### Tables & Columns
1. **`public.products`**
   * `id` (`uuid`, primary key, default `gen_random_uuid()`)
   * `name_en` (`text`, not null)
   * `name_local` (`text`, not null)
   * `category` (`text`, not null)
   * `base_price_250g` (`numeric`, not null)
   * `cutting_charge` (`numeric`, not null, default `0`)
   * `cut_styles` (`text[]`, not null, default `'{Whole}'`)
   * `image_url` (`text`, nullable)
   * `is_in_stock` (`boolean`, not null, default `true`)
   * `created_at` (`timestamptz`, default `now()`)
   * *Index:* `idx_products_in_stock_created (is_in_stock, created_at asc)`

2. **`public.store_settings`**
   * `id` (`int`, primary key, default `1`)
   * `shop_name` (`text`)
   * `freshness_stamp` (`text`)
   * `shop_lat` (`double precision`)
   * `shop_lng` (`double precision`)
   * `delivery_radius_km` (`numeric`, default `3`)
   * `free_delivery_min` (`numeric`, default `149`)
   * `delivery_fee` (`numeric`, default `20`)
   * `updated_at` (`timestamptz`)

3. **`public.profiles`**
   * `id` (`uuid`, primary key, references `auth.users(id)`)
   * `full_name` (`text`)
   * `phone` (`text`)
   * `flat_address` (`text`)
   * `landmark` (`text`)
   * `gps_lat` (`double precision`, nullable)
   * `gps_lng` (`double precision`, nullable)

4. **`public.orders`**
   * `id` (`uuid`, primary key, default `gen_random_uuid()`)
   * `user_id` (`uuid`, references `auth.users(id)`)
   * `customer_name` (`text`, not null)
   * `customer_phone` (`text`, not null)
   * `flat_address` (`text`, not null)
   * `landmark` (`text`, nullable)
   * `gps_lat` (`double precision`, nullable)
   * `gps_lng` (`double precision`, nullable)
   * `maps_link` (`text`, nullable)
   * `delivery_slot` (`text`, not null)
   * `cooking_notes` (`text`, nullable)
   * `payment_mode` (`text`, default `'Cash / UPI at Door'`)
   * `total_amount` (`numeric`, not null)
   * `status` (`text`, not null, default `'Received'`) — values: `'Received'`, `'Cutting'`, `'Out for Delivery'`, `'Delivered'`
   * `created_at` (`timestamptz`, default `now()`)
   * *Index:* `idx_orders_status_created_at (status, created_at desc)`

5. **`public.order_items`**
   * `id` (`uuid`, primary key, default `gen_random_uuid()`)
   * `order_id` (`uuid`, references `public.orders(id)` on delete cascade)
   * `product_id` (`uuid`, references `public.products(id)` on delete set null)
   * `product_name` (`text`, not null)
   * `weight_grams` (`int`, not null)
   * `cut_style` (`text`, not null)
   * `quantity` (`int`, not null)
   * `item_total` (`numeric`, not null)
   * *Index:* `idx_order_items_order_id (order_id)`

### Row-Level Security (RLS) Rules
* **`public.products` & `public.store_settings`:** Public `SELECT`; Admin (`public.is_admin()`) full write access.
* **`public.profiles`:** Users can `SELECT`, `INSERT`, and `UPDATE` only their own row (`id = auth.uid()`).
* **`public.orders`:** Customers can `SELECT` only rows where `user_id = auth.uid()`. Admins (`public.is_admin()`) can `SELECT`, `INSERT`, and `UPDATE`. **No `DELETE` policy exists** so revenue history is permanently protected.
* **`public.order_items`:** Customers can `SELECT` items belonging to their own orders; Admins can `SELECT` and `INSERT`.

---

## 5. Team Collaboration & Multi-AI Handoff Protocol

### Git Branching Rules (`Mavraiken/Prepit`)
* **Working Branch:** `Prepit-co` (capital `P`).
* **Protected Reference Branch:** `main` (do not push here).
* **Before starting any session:**
  ```powershell
  git pull origin Prepit-co
  ```
* **After testing changes locally (`npm run dev`):**
  ```powershell
  git add .
  git commit -m "Clear summary of changes"
  git push origin Prepit-co
  ```

