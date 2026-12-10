# CookOnce — Shared Weekly Meal Planner

A mobile-friendly Progressive Web App (PWA) built with the **Vite+** (`vp`) toolchain, React, TypeScript, Tailwind CSS v4, and Supabase for couples who **cook once a day** (Lunch or Dinner) and enjoy **linked leftovers** for the other meal—leaving breakfast easy and unplanned.

## What's Included

- **Cook-Once & Linked Leftovers**:
  - Lunch & Dinner slots for every day of the week (Mon–Sun), with a daily cadence indicator (`1 cook`, `No cooking`, or a heads-up if `2 cooks` are scheduled on one day).
  - Scheduling a **Cook** meal defaults to auto-filling the natural leftover slot (Dinner → next-day Lunch; Lunch → same-day Dinner).
  - Renaming a cooked meal automatically updates its linked leftover slot(s).
  - Empty slots offer **1-tap leftovers** from recently cooked meals, and every day card supports **1-tap Lunch ↔ Dinner swap** without breaking leftover links.
- **Local Mode + Supabase Live Sync**:
  - Works out of the box in **Local Mode** (saved to `localStorage` with a sample week).
  - Add Supabase keys to enable email/password sign-in, a shared household with a 6-character invite code / `?join=CODE` link, Row Level Security, and live Realtime updates between phones.
- **Installable Mobile PWA**:
  - Includes web app manifest, custom SVG icon, adaptive light/dark theme (`color-scheme: light dark`), and offline shell service worker.

## Quick Start (Vite+)

Requires **Node.js 22.13+** (see `.node-version`).

```bash
pnpm install
pnpm dev
```

### Vite+ Commands

| Script          | Underlying `vp` command | Purpose                        |
| --------------- | ----------------------- | ------------------------------ |
| `pnpm dev`      | `vp dev`                | Start dev server               |
| `pnpm build`    | `vp build`              | Production bundle (Rolldown)   |
| `pnpm test:run` | `vp test run`           | Run Vitest unit tests          |
| `pnpm check`    | `vp check`              | Run Oxfmt + Oxlint + typecheck |
| `pnpm fmt`      | `vp fmt`                | Format codebase with Oxfmt     |

## Enabling Shared Live Sync with Supabase

All tables and functions live in a dedicated **`meal_planning`** PostgreSQL schema, so you can safely share one Supabase project with other apps without table or function name collisions.

1. Create (or reuse) a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and run it.
3. In **Project Settings → Data API (API) → Exposed schemas**, add **`meal_planning`** and save.
4. Copy `.env.example` to `.env.local` and fill in your **Project URL** and **anon public key** (from **Project Settings → API**):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

5. Restart `pnpm dev` (or add those two keys to GitHub Actions variables/secrets—see below).
6. Create an account, create your kitchen, and send your wife the invite link or 6-character code from the **Share** modal.
7. _(Optional)_ If this Supabase project is only for your household, disable **Allow new users to sign up** in **Supabase Dashboard → Authentication → Sign In / Providers** after both of you register.
8. On iPhone (**Safari → Share → Add to Home Screen**) or Android (**Chrome → Install app**) to use it like a native app.

## Deploying to GitHub Pages

This repo includes [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) to automatically test, build, and deploy to GitHub Pages on every push to `main`.

To enable live Supabase sync on your GitHub Pages site:

1. In your GitHub repo, go to **Settings → Secrets and variables → Actions → Variables** (or **Secrets**).
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Re-run the **Deploy to GitHub Pages** workflow from the **Actions** tab.
4. In **Supabase Dashboard → Authentication → URL Configuration**, add your GitHub Pages URL (e.g., `https://<username>.github.io/meal-planning/`) to **Site URL** / **Redirect URLs**.
