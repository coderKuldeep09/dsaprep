# Project Task Tracker (TASKS.md)

> **Project**: PrepPulse — Company-Wise LeetCode DSA Tracker  
> **Workspace**: `c:\Users\kulde\OneDrive\Desktop\new project`  
> **Template Reference**: [Modern SaaS Project Management Dashboard UI (Light & Dark Mode)](https://dribbble.com/shots/27163776-Modern-SaaS-Project-Management-Dashboard-UI-Light-Dark-Mode)  
> **Dataset Source**: `https://github.com/liquidslr/leetcode-company-wise-problems.git`  
> **Supabase Project**: `dfmfgvvxvlooohplpzjc`

This checklist tracks every requirement and engineering milestone. Completed items are marked `[x]`, active/pending items are `[ ]`, so any agent or contributor can immediately see current progress.

---

## 1. Planning, Docs & Setup
- [x] Select minimalistic & modern Light/Dark SaaS template from Dribbble and share link with user
- [x] Clone `liquidslr/leetcode-company-wise-problems` dataset (`470` companies, `3,396` unique problems, `36,347` company-problem-timeframe rows)
- [x] Install Node.js LTS (`v22.24.0`) and Next.js 15 / React 19 / Tailwind v4 / `@supabase/ssr` dependencies
- [x] Create [README.md](file:///c:/Users/kulde/OneDrive/Desktop/new%20project/README.md) project documentation
- [x] Create living [TASKS.md](file:///c:/Users/kulde/OneDrive/Desktop/new%20project/TASKS.md) task checklist for agents and contributors

## 2. Cloud Database (Supabase Postgres + RLS)
- [x] Apply schema migration `create_dsa_tracker_schema` (`profiles`, `companies`, `problems`, `company_problems`, `user_problem_progress`, `user_api_keys`, `handle_new_user()` trigger, indexes, RLS policies)
- [x] Seed `public.companies` (`470` / `470` rows)
- [x] Seed `public.problems` (`3,396` / `3,396` rows with `leetcode_url` direct links)
- [x] Seed `public.company_problems` (`36,347` rows across timeframes `30d`, `3m`, `6m`, `gt6m`, `all`)
- [x] Run Supabase Security & Performance Advisors (`get_advisors`) and resolve any findings

## 3. Authentication, Authorization Keys & Backend APIs
- [x] Build dual-mode API auth helper (`src/lib/supabase/api-auth.ts`: SSR Cookie auth + `Authorization: Bearer <jwt>` + Personal API key SHA-256 helpers)
- [x] Build auth routes (`src/app/auth/confirm/route.ts`, `src/app/auth/signout/route.ts`)
- [x] Build `GET /api/health`
- [x] Build `GET /api/v1/companies` (searchable & featured company listing)
- [x] Build `GET /api/v1/problems` (company + timeframe + difficulty + topic + status + bookmark + search filters + summary stats, merged per authenticated user)
- [x] Build `GET/POST/PATCH /api/v1/progress` (per-user solved/attempted/todo, bookmark, and notes tracking)
- [x] Build `GET/POST/DELETE /api/v1/keys` (personal authorization key generation with SHA-256 hashing and revocation)
- [x] Build `GET/PATCH /api/v1/profile` (user profile & daily goal settings)

## 4. Minimalist Modern Frontend (Light & Dark Mode)
- [x] Configure Tailwind v4 Light/Dark theme system (`globals.css`, `ThemeProvider`, `ThemeToggle`)
- [x] Build Dribbble-inspired App Shell (`AppShell.tsx`: sidebar navigation, header, user badge, theme toggle)
- [x] Build Sign Up & Sign In pages (`src/app/login/page.tsx`, `src/app/signup/page.tsx`) for independent per-user tracking
- [x] Build main DSA Tracker Dashboard (`src/app/page.tsx`, `src/components/DashboardClient.tsx`) with:
  - [x] Searchable 470-company selector + featured company pills
  - [x] Timeframe tabs (`30d`, `3m`, `6m`, `gt6m`, `all`)
  - [x] KPI summary cards (Overall, Easy, Medium, Hard completion bars)
  - [x] Problem table where every question has a clickable external LeetCode URL opening on `leetcode.com`
  - [x] Per-user status selector (`Todo` / `Attempted` / `Solved`), bookmark toggle, and notes editor
- [x] Build Settings & Authorization Keys page (`src/app/settings/page.tsx`) for profile, daily goal, Bearer JWT / Publishable Key panel, and Personal API Keys

## 5. Build & End-to-End Verification
- [x] Sync `README.md` with final implemented routes and API behavior
- [x] Run `npm.cmd run lint` and `npm.cmd run build` cleanly
- [x] Start local server and test live pages, API endpoints, and per-user auth/tracking isolation

## 6. Customizations (All Tracks)
- [x] Upgrade `api-auth.ts` and `/api/v1/*` routes for `x-api-key` validation, scope checks, and `last_used_at` audit
- [x] Add Google & GitHub OAuth sign-in + `/forgot-password` and `/reset-password` flows
- [x] Add Accent Color Palette theme customizer (`indigo`, `emerald`, `violet`, `amber`, `rose`)
- [x] Add Daily Goal SVG ring, Solve Streak counter, and Global Solved stats
- [x] Add Focus Timer widget, Cross-Company Must-Do Top 50 endpoint/view, and CSV/JSON export
- [x] Re-run `lint`, `tsc`, `build`, and live route verification

## 7. User Customizations Round 2 (Title Links, Custom Timer, LeetCode Sync & All Questions)
- [x] Show only question title as clickable LeetCode link (remove visible URL line below title)
- [x] Add preset & custom minutes input to Focus Timer
- [x] Add `leetcode_username`, `leetcode_auto_sync`, `leetcode_last_synced_at` to `profiles` + `POST /api/v1/leetcode/sync` + Chrome extension & Userscript for automatic sync on LeetCode submission
- [x] Add `public.all_problems_summary` view + `/api/v1/all-problems` + `/api/v1/problem-companies` + **All Questions** master tab showing all `3,396` questions with top MNCs & details
- [x] Re-run `lint`, `tsc`, `build`, and live verification

## 8. Clean UI & Section Separation
- [x] Group sidebar navigation cleanly (`Practice Lists`, `Tools & Insights`, `Preferences`) and add dedicated `Timer & Progress` section (`?view=progress`)
- [x] Declutter `/` problem list header (remove stacked Timer/Goal/4-KPI cards above the table; keep clean compact progress strip & spacious table)
- [x] Extract `FocusProgressPanel.tsx` and `ProblemModals.tsx` for clean modular UI
- [x] Refactor `/settings` into 4 clean tabs (`Profile & Goal`, `LeetCode Sync`, `API Keys & Auth`, `Theme & Accent`)
- [x] Re-verify lint, typecheck, build, and live routes
