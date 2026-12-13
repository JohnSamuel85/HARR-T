# ARCHITECTURE.md — Prepit System Architecture

## 1. Directory Structure
```text
prepit/
├── app/
│   ├── admin/
│   │   └── page.tsx                  # Renders AdminDashboard
│   ├── api/
│   │   ├── orders/
│   │   │   └── route.ts              # Server-side price verification, spam limits, order creation
│   │   └── revalidate-menu/
│   │       └── route.ts              # Admin-only cache invalidation for "/"
│   ├── login/
│   │   └── page.tsx                  # Customer email/password login & signup
│   ├── globals.css                   # Tailwind styles
│   ├── layout.tsx                    # Root layout & metadata
│   ├── manifest.ts                   # Web manifest config
│   └── page.tsx                      # Cached storefront loader (unstable_cache, 60s ISR)
├── components/
│   ├── AdminDashboard.tsx            # Kitchen ops: Order Queue, Priority Queue, Cutting List, Revenue, Products, Settings
│   ├── AmbientKitchenCanvas.tsx      # Subtle background canvas animation
│   ├── PlayablePrepStage.tsx         # Interactive hero chopping stage
│   ├── ScrollChopHero.tsx            # Hero visual component
│   ├── Storefront.tsx                # Customer storefront, top GPS bar, cart drawer, animated My Orders tracking
│   └── VeggieArt.tsx                 # Custom SVG vegetable illustrations & cut badges
├── lib/
│   ├── supabase/
│   │   ├── admin.ts                  # Service-role Supabase client (server-only)
│   │   ├── client.ts                 # Browser Supabase client
│   │   └── server.ts                 # Cookie-aware server Supabase client
│   ├── sound.ts                      # Web Audio API kitchen chop & chime sounds
│   └── types.ts                      # Shared TypeScript interfaces
├── AGENTS.md                         # Master AI instructions
├── GEMINI.md                         # Gemini instructions (points to AGENTS.md)
├── CLAUDE.md                         # Claude instructions (points to AGENTS.md)
├── ARCHITECTURE.md                   # This file
├── PROJECTSTATUS.md                  # Current progress & roadmap
└── WORKFLOW.md                       # 3-person Git & multi-AI workflow