# PrepPulse — Company-Wise LeetCode DSA Tracker

A minimalist, modern full-stack SaaS web application for tracking company-wise Data Structures & Algorithms (DSA) interview preparation across **470 top tech companies** and **3,396 unique LeetCode problems**, with per-user cloud progress tracking, authentication, and REST API authorization keys.

- **Design Inspiration**: [Modern SaaS Project Management Dashboard UI (Light & Dark Mode)](https://dribbble.com/shots/27163776-Modern-SaaS-Project-Management-Dashboard-UI-Light-Dark-Mode)
- **Dataset Source**: [`liquidslr/leetcode-company-wise-problems`](https://github.com/liquidslr/leetcode-company-wise-problems.git)
- **Task Checklist**: [TASKS.md](file:///c:/Users/kulde/OneDrive/Desktop/new%20project/TASKS.md)

---

## Core Features

1. **470 Companies & 5 Interview Timeframes**
   - Browse all 470 companies (including featured giants like Google, Amazon, Meta, Microsoft, Apple, Netflix, Uber, Adobe, Bloomberg, Goldman Sachs, and more).
   - Switch timeframes per company:
     - `30d` — Thirty Days
     - `3m` — Three Months
     - `6m` — Six Months
     - `gt6m` — More Than Six Months
     - `all` — All Time

2. **Direct Clickable LeetCode Links**
   - Every problem row includes a direct `https://leetcode.com/problems/<slug>/` link that opens the exact problem on LeetCode in a new tab (`target="_blank" rel="noopener noreferrer"`), along with difficulty (`EASY` / `MEDIUM` / `HARD`), acceptance rate, company frequency score, and topic tags.

3. **Multi-User Authentication & Per-User Tracking**
   - Sign up and sign in with your own account (Supabase Auth with Email + Password).
   - Every user has an **isolated personal tracker** backed by Postgres Row-Level Security (`RLS`):
     - Track problem status: `Todo`, `Attempted`, or `Solved`
     - Bookmark favorite/high-priority problems
     - Save personal notes/approach hints per problem
     - Customize daily solved goal & target role

4. **Authorization Keys & Backend REST API (`/api/v1/*`)**
   - Supports **Cookie SSR Session**, **Bearer JWT (`Authorization: Bearer <access_token>`)**, and **Personal API Keys** (hashed with SHA-256 and stored in `public.user_api_keys`).
   - Users can generate, copy, and revoke their own Personal API Keys and inspect their live Supabase JWT & Publishable API Key from `/settings`.

5. **Minimalist Light & Dark Mode UI**
   - Crisp hairline borders, sidebar navigation, searchable company selector, KPI breakdown cards (Overall, Easy, Medium, Hard), topic/difficulty/status filters, and seamless Light & Dark theme toggle.

---

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend**: Next.js Route Handlers (`/api/health`, `/api/v1/*`, `/auth/*`)
- **Cloud Database & Auth**: Supabase Postgres 17 + Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`)
- **Security**: Postgres Row-Level Security (RLS) on all user tables, SHA-256 hashed personal API keys, strict JWT claim verification (`supabase.auth.getClaims()` / `getUser()`)

---

## Database Schema (Supabase Postgres)

| Table | Purpose | RLS |
| --- | --- | --- |
| `public.profiles` | User profile metadata (`full_name`, `username`, `target_role`, `daily_goal`) auto-created on signup | Own rows only (`auth.uid() = id`) |
| `public.companies` | 470 companies (`slug`, `name`, `problem_count`, `thirty_days_count`, `is_featured`) | Public read |
| `public.problems` | 3,396 unique problems (`slug`, `title`, `difficulty`, `acceptance_rate`, `leetcode_url`, `topics`) | Public read |
| `public.company_problems` | 36,347 `(company_id, problem_id, timeframe, frequency)` mappings | Public read |
| `public.user_problem_progress` | Per-user `status`, `is_bookmarked`, `notes`, `solved_at` | Own rows only (`auth.uid() = user_id`) |
| `public.user_api_keys` | Per-user hashed authorization keys (`name`, `key_prefix`, `key_hash`, `scopes`, `revoked_at`) | Own rows only (`auth.uid() = user_id`) |

---

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## REST API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Database connectivity and dataset counts |
| `GET` | `/api/v1/companies` | Public | List/search companies (`?q=`, `?featured=true`, `?limit=`) |
| `GET` | `/api/v1/problems` | Optional Auth | Filter problems by `company`, `timeframe`, `difficulty`, `topic`, `q`, `status`, `bookmarked`, `page`, `limit` (merges personal progress & streak stats when authenticated) |
| `GET` | `/api/v1/all-problems` | Optional Auth | Master All Questions (`3,396`) listing with Top MNC overlap, timeframes, filters, and user progress |
| `GET` | `/api/v1/problem-companies` | Public | All companies, timeframes, and frequencies asking a given `?problemId=` |
| `GET` | `/api/v1/top-problems` | Optional Auth | Cross-company Must-Do Top 50 / Top 100 problems ranked by company reach + filters |
| `GET` / `POST` | `/api/v1/leetcode/sync` | Required (`Cookie` / `Bearer` + optional `x-api-key`) | LeetCode sync status & automatic Chrome extension / userscript webhook for solved problems |
| `GET` / `POST` / `PATCH` | `/api/v1/progress` | Required (`Cookie` / `Bearer` + optional `x-api-key`) | Fetch or upsert user problem progress (`problem_id`, `status`, `is_bookmarked`, `notes`) |
| `GET` / `PATCH` | `/api/v1/profile` | Required (`Cookie` / `Bearer` + optional `x-api-key`) | Read or update profile & `daily_goal` |
| `GET` / `POST` / `DELETE` | `/api/v1/keys` | Required (`Cookie` / `Bearer`) | List, create, or revoke Personal API Keys |

---

## Local Development (Windows PowerShell)

```powershell
# Install dependencies
npm.cmd install

# Start development server
npm.cmd run dev

# Lint & production build
npm.cmd run lint
npm.cmd run build
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
