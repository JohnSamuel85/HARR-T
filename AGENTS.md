# AGENTS.md — Master Instructions for All AI Coding Assistants

This file is the **single source of truth** for any AI assistant (Gemini, Claude, ChatGPT, Cursor, Copilot) working on **Prepit (Atelier Kitchen Prep)**. Read `ARCHITECTURE.md`, `PROJECTSTATUS.md`, and `WORKFLOW.md` before making changes.

---

## 1. Project Identity & Stack
* **App Name:** Prepit (Atelier Kitchen Prep) — hyper-local pre-cut vegetable ordering and kitchen operations web app.
* **Tech Stack:** Next.js (App Router, TypeScript), Tailwind CSS, Framer Motion, Lucide React, Supabase (PostgreSQL, Auth, Realtime, Storage), deployed on Vercel.
* **GitHub Repository:** `https://github.com/Mavraiken/Prepit`
* **Active Working Branch:** `Prepit-co` (capital `P`). **NEVER** push directly to `main`.

---

## 2. Non-Negotiable Coding & Architecture Rules
1. **Always Provide Complete Files:** When editing a file, output the full, ready-to-paste file rather than partial snippets with `// ... existing code` placeholders so collaborators can copy-paste without syntax errors.
2. **Server-Side Price & Spam Security:** Never trust prices, delivery fees, or totals sent from the browser. All order totals must be calculated and verified inside `app/api/orders/route.ts` using `createAdminClient()`. Keep the active-order spam limit (`MAX_ACTIVE_ORDERS_PER_USER = 2`) and 30-second cooldown intact.
3. **Strict User Data Isolation:**
   * Customer queries in `components/Storefront.tsx` must always filter by `user_id === user.id`.
   * On logout or account switch, immediately reset `userOrders`, `orderPlacedBanner`, address fields, and GPS state so no leftover data bleeds between accounts.
4. **Performance & UI Responsiveness Guardrails:**
   * **DO NOT** add Framer Motion's `layout` prop to product cards in `Storefront.tsx` (it causes UI freezing when clicking `+ Add`).
   * Keep menu loading cached via `unstable_cache` in `app/page.tsx` and trigger `/api/revalidate-menu` whenever Admin updates prices, stock, or settings.
   * Keep Supabase Realtime in `Storefront.tsx` conditional: only open a WebSocket channel when the logged-in user has an active, non-delivered order or has the tracking drawer open.
5. **Revenue Data Protection:** Never add a delete order button or `DELETE` RLS policy on `public.orders`. Revenue records must remain permanent.
6. **Top GPS Bar Architecture:** Location detection lives in the top bar of `Storefront.tsx` and saves `gps_lat` and `gps_lng` to `public.profiles` on login. Do not move the GPS detect button back into the checkout drawer.

---

## 3. Communication & Handoff Protocol
* Use clear, simple, direct English.
* At the end of any major feature or bug fix, remind the developer to update `PROJECTSTATUS.md` and push to `Prepit-co` so the other two teammates stay synced.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
