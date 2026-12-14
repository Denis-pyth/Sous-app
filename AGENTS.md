# AGENTS.md — Development Guide for AI Agents & Contributors

## Project Overview
**Sous** is an open-source, local-first work journal, standup copilot, and proof-of-work tracker designed for tired builders, remote workers, and busy professionals. It turns messy, late-night braindumps into structured standups, actionable reminders, and permanent accomplishment logs.

- **Repository Path:** `C:\Users\Admin\Desktop\Sous`
- **GitHub Origin:** `https://github.com/Denis-pyth/Sous-app.git`
- **Primary Tech Stack:**
  - React 18 + TypeScript + Vite
  - Tailwind CSS v4 (@tailwindcss/vite)
  - TanStack Query v5 (`@tanstack/react-query`) for resilient asynchronous server-state
  - Local-first persistence via `localStorage` (debounced)
  - Target AI Engine: Google Gemini API (structured outputs with `gemini-2.5-flash`)
  - Integration Targets: Jira, Notion, Slack, Linear, Local Reminders

---

## Architectural Principles

1. **Local-First & Offline-Resilient:**
   - Never lose user input. Drafts must always auto-save locally (`src/hooks/useAutosaveDraft.ts`).
   - Network dropouts, power outages, and latency spikes must be handled gracefully with optimistic UI and automatic retries.

2. **Feature-Driven Structure:**
   - Feature code lives in `src/features/<feature-name>/`:
     - `types.ts` (Domain definitions)
     - `hooks/` (Data fetching, mutations, integration dispatches)
     - `components/` (Presentation components)
   - Cross-cutting components live in `src/components/`.

3. **High-Craft UI/UX (Linear / Raycast aesthetic):**
   - No generic "sloppy AI" boilerplate.
   - Deep obsidian/charcoal surfaces, subtle 1px borders (`border-border`), crisp typography, monospace accents for issue keys and timestamps, and keyboard-first accessibility (`Ctrl+Enter` / `Cmd+Enter`).

4. **Structured AI Outputs:**
   - AI calls must use structured JSON schema (`responseSchema` in Gemini) to prevent hallucinated formats and guarantee frontend type safety.

---

## Folder Structure
```
Sous-app/
├── public/                 # Static assets
├── src/
│   ├── components/         # Shared layouts, modals, and auth gates
│   │   ├── AuthGate.tsx
│   │   └── Layout.tsx
│   ├── features/
│   │   └── capture/        # Work braindump & standup generator
│   │       ├── types.ts
│   │       ├── hooks/
│   │       │   ├── useCaptureMutation.ts
│   │       │   └── useIntegrationDispatch.ts
│   │       └── components/
│   │           ├── BraindumpEditor.tsx
│   │           ├── StandupResultCard.tsx
│   │           └── ExtractedTodoList.tsx
│   ├── hooks/              # Global custom hooks (useAuth, useAutosaveDraft)
│   ├── lib/                # Third-party SDK clients (Supabase, Gemini API)
│   ├── pages/              # Top-level view routes (Capture, Home/Journal, Settings)
│   ├── App.tsx             # Route declarations
│   ├── index.css           # Design tokens, themes, animations
│   └── main.tsx            # QueryClientProvider & root mount
├── AGENTS.md               # Context & guidelines for AI assistants
└── README.md               # Public project documentation
```

---

## Common Commands
- `npm run dev`: Launch local Vite development server (frontend on `:5173`)
- `npm run build`: Compile TypeScript and build production bundle
- `npm run preview`: Preview production build
- `cd server && npm run dev`: Launch Express API server (backend on `:5000`)
- `cd server && npm run build`: Compile backend TypeScript
- `cd server && npm run db:push`: Push Drizzle schema to PostgreSQL

---

## AI Agent Collaboration Rules (MANDATORY)

1. **Act as a Senior Engineer & Product Designer — Never a Yes-Man:**
   - Do **not** blindly agree with every request or rubber-stamp shortcuts.
   - Actively challenge scope creep, premature scaling (e.g., building billion-user multi-tenant OAuth/infra before validating the core personal daily loop), inconsistent UX patterns, and security gaps (such as storing OAuth tokens unencrypted).
   - Explain trade-offs clearly (speed to personal daily use vs. public SaaS readiness) and recommend the sharpest product decision.
2. **Stay Anchored to the Core Product Loop & Phase Plan:**
   - Core loop: **Raw Braindump (Text or Voice) → Crisp Standup → Permanent Proof-of-Work Journal + Reminders → 3–6 Month Performance Dossier → Workspace Dispatch**.
   - Read `docs/conversation/session-history.md` and this file before proposing new work. Never invent parallel sprint numbering that contradicts the Phase 1–4 roadmap.
3. **Update the Live Roadmap Below** at the end of every phase or significant change so status is never lost across sessions.

---

## Live Roadmap (Phases 1–5 — ALWAYS KEEP UPDATED)

### Completed
- [x] **Foundation:** Local-first autosave (`useAutosaveDraft`), TanStack Query, responsive shell, guest-first access, Express + Drizzle ORM PostgreSQL schema, switchable AI Strategy Pattern, Auth.js middleware.
- [x] **Phase 1 — Work Evidence Journal & Brag Document Generator:** Chronological Proof-of-Work timeline (`Home.tsx`, `JournalTimeline`, `WorkLogCard`), date grouping, keyword search, inline editing, `.md`/`.json` export/import, and 1–6 month Performance Dossier (`BragDocumentModal`).
- [x] **Phase 2 — Interactive Reminders & Auto Roll-In:** Task queue (`Reminders.tsx`) with Today/Tomorrow/Scheduled/Completed filters, edit modal, and automatic roll-in of completed tasks into today's Work Journal.
- [x] **Phase 3 — Live Workspace Integrations & Real DB Persistence:**
  - PostgreSQL CRUD API routes (`/api/work-logs`, `/api/reminders`) with graceful offline/local-first fallback.
  - Unified frontend `useAuth` onto Auth.js (`/api/auth/session`); removed dead Supabase calls and forced fake demo seeds.
  - Live Notion & Jira Cloud REST dispatchers (`server/src/services/integrations/`).
  - Multi-tenant Slack OAuth (`server/src/routes/slackOAuth.ts` + `chat.postMessage` + channel picker in Settings, with optional manual webhook fallback).
  - **Token Security Hardening:** AES-256-GCM at-rest encryption (`server/src/utils/tokenCrypto.ts`) for `integration_connections.accessToken` / `refreshToken`, length-safe HMAC OAuth state verification, and production session enforcement on OAuth connect.
- [x] **Phase 4 — Audio & Voice Note Braindump:**
  - `useVoiceDictation` (`MediaRecorder` → `POST /api/capture/transcribe` via Gemini 2.5 Flash multimodal audio, with automatic Web Speech API fallback) + standup format presets.
  - *Remaining polish on Phase 4:* Enforce 60s recording cap/indicator and optional 1-click "Record → Auto-Compile Standup" flow.

- [x] **Phase 5A — Multi-Tenant Notion & Jira Cloud OAuth + Clean 1-Click Settings:**
  - Shared HMAC CSRF state utility (`server/src/utils/oauthState.ts`) used across Slack, Notion, and Jira.
  - Notion Public Integration OAuth (`server/src/routes/notionOAuth.ts`: `/connect`, `/callback`, `/connection`, `/databases`, `/database`, `/disconnect`, encrypted per-user token storage, auto-selected database).
  - Jira Cloud (Atlassian 3LO) OAuth (`server/src/routes/jiraOAuth.ts`: `/connect`, `/callback` with `offline_access` automatic refresh token rotation, site/project picker, OAuth Bearer `pushToJira`).
  - Clean 1-click Settings UI across Slack, Notion, and Jira (all manual API token/webhook forms removed from Settings; zero client-side secrets in `localStorage`).

- [x] **Phase 5B — Multi-Tenant Google Calendar OAuth (Push Reminders → Calendar) + Voice Polish:**
  - Google Calendar OAuth (`server/src/routes/googleCalendarOAuth.ts`: `/connect`, `/callback` with `calendar.events` scope, encrypted `access_token` + `refresh_token` rotation in `integration_connections`, `/connection`, `/disconnect`).
  - Google Calendar event dispatcher (`server/src/services/integrations/googleCalendar.ts` + `POST /api/integrations/google-calendar/push` supporting single reminder or batch extracted next steps).
  - 1-click "Connect Google Calendar" in Settings + 1-click Calendar push buttons on `ReminderItem` and `ExtractedTodoList`.
  - Phase 4 Voice Polish: 60-second recording cap (`MAX_VOICE_SECONDS = 60`), live `0:14 / 1:00` countdown + progress bar, and optional 1-click **Auto-compile** toggle.

- [x] **Phase 5C (Frontend Redesign & SEKH Brand Implementation):**
  - Unified brand identity to **SEKH** (*"Your work. Documented."*) with geometric `S` monogram mark (`public/sekh-mark.svg`, `SekhLogo.tsx`) and full design system documented in `.stitch/DESIGN.md`.
  - Complete light (`#F8F8F5` / `#14583D`) & dark (`#151917` / `#6CC48E`) semantic token architecture (`src/index.css`, `ThemeProvider` with FOUC prevention & cross-tab sync) and `Plus Jakarta Sans` + `Inter` typography.
  - Rebuilt responsive shell (`Layout.tsx`): compact `228px` desktop left sidebar (`Home`, `Journal`, `Reports`, `Reminders`, `Settings`), top search (`⌘K`) + global `QuickVoiceSheet`, and mobile bottom navigation.
  - Rebuilt all screens: `HomeOverview.tsx`, dual equal-prominence Voice (pause/resume + waveform + 60s timer) & Write `Capture.tsx` with independent Save Note vs. Compile Standup, split-layout `/auth` (`Auth.tsx`: 1-click OAuth + passwordless email), `Journal` (`Home.tsx`: date rail, search, date filter, entry detail modal, inline edit, confirmed delete), `Reminders.tsx`, dedicated 5-format evidence-grounded `Reports.tsx`, and structured `Settings.tsx` (Account, Appearance, 4 OAuth integrations: Notion, Jira Cloud, Google Calendar, Slack, and Data & Export).
  - Removed legacy `AuthGate.tsx`, `src/lib/supabase.ts`, and unused modal/timeline components; verified desktop (`1440×900`) and mobile (`390×844`) across Light & Dark themes.

### Next Up — Phase 5D: Live Backend Dogfooding & Production Deployment
- [ ] **Phase 5D — Live Backend Dogfooding & Production Deployment:**
  - Boot client (`:5173`) + server (`:5000`) against live Postgres (`db:push`), Gemini API key, and OAuth credentials (Google, Slack, Notion, Jira Cloud, Google Calendar); deploy to production (Vercel + Render/Railway + managed Postgres).
