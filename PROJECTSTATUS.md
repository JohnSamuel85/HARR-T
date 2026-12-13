# PROJECTSTATUS.md — Current Project Status

**Last Updated:** December 4, 2026  
**Active GitHub Branch:** `Prepit-co` (`https://github.com/Mavraiken/Prepit`)

---

## 1. Completed Features
* **Customer Storefront (`components/Storefront.tsx`):**
  * Interactive dish kit selector (`Sambar Prep`, `Daily Stir-Fry`, `Biryani Base`) with custom SVG veggie art and optional sound effects.
  * Weight (`250g`, `500g`, `1kg`) and cut-style customization with instant cart additions (smooth, zero-lag state updates).
  * Top-bar GPS location detector that checks the 3 km delivery radius and saves `gps_lat` / `gps_lng` directly to the customer's `profiles` row upon login.
  * Slide-up checkout drawer with delivery slots (`Morning 7–9 AM`, `Evening 5–7 PM`, `Express 45 Min`), cooking notes, and saved profile auto-fill.
  * User-isolated `My Orders` tracking drawer with animated forward shimmer progress bars, pulsing status indicators, and live Supabase Realtime updates.
* **Server Security & Scaling (`app/api/orders/route.ts`, `app/page.tsx`):**
  * Server-side price calculation and stock verification.
  * Spam protection: max 2 active non-delivered orders per customer and 30-second order cooldown.
  * Menu caching via `unstable_cache` + instant Admin cache invalidation (`/api/revalidate-menu`).
  * Conditional Realtime WebSocket connections on the storefront to support high concurrent traffic.
* **Kitchen Admin Dashboard (`components/AdminDashboard.tsx`):**
  * Role-gated login verified via `public.is_admin()`.
  * **Order Queue:** Filterable by stage (`New / Needs Prep`, `Chopping`, `Out for Delivery`, `Delivered`, `All Orders`) with scoped search bar (Order ID, name, phone).
  * **Priority Queue:** Automatically ranks active orders (`P1 Instant/Express` → `P2 Morning` → `P3 Evening/Night`) with scoped search bar.
  * **Total Cutting List:** Aggregates total grams/kg needed per vegetable and cut style across pending orders.
  * **Revenue & Top Veggies:** Supports `Today`, `Yesterday`, `Last 7 Days`, `Custom Dates (From–To)`, `All Time`, and a privacy mask toggle (`Mask Figures`), backed by non-deletable order policies.
  * **Items & Prices / Shop Settings:** Bulk morning price updates, stock toggles, image uploads to Supabase Storage (`product-images`), and geofence radius configuration.

---

## 2. Pending Tasks (Next Steps)
1. **Vercel Deployment (Client Demo):**
   * Connect `Mavraiken/Prepit` (`Prepit-co` branch) to Vercel with the 3 Supabase environment variables.
   * Add the live `.vercel.app` URL to Supabase **Authentication → URL Configuration** (`Site URL` and `Redirect URLs`).
2. **Full PWA Install & Offline Support (After Client Demo Approval):**
   * Configure service worker caching and home-screen install prompt for Android/iOS.
3. **Online Payment Gateway Integration (Future Phase):**
   * Integrate Razorpay or Cashfree so prepaid UPI/card payments settle directly into the owner's bank account alongside `Cash / UPI at Door`.

---

## 3. Known Guardrails & Lessons Learned
* **Testing Admin & Customer Simultaneously:** Always test Customer and `/admin` in separate browser profiles or windows (e.g., Edge for Customer, Chrome for Admin) because they share the same domain cookie.
* **Branch Naming:** The GitHub sub-branch is `Prepit-co` with a capital `P`.