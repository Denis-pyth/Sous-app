<p align="center">
  <img src="public/sekh-app-icon-dark.svg" alt="SEKH logo" width="64" height="64" />
</p>

<h1 align="center">SEKH</h1>

<p align="center">
  <strong>Your work. Documented.</strong><br />
  Capture messy daily notes or voice memos and turn them into structured standups, a searchable proof-of-work journal, actionable reminders, and evidence-grounded performance reports.
</p>

<p align="center">
  <a href="https://sekh.app">Live App (sekh.app)</a> ·
  <a href="#features">Features</a> ·
  <a href="#tech-stack--architecture">Architecture</a> ·
  <a href="#local-development">Local Setup</a> ·
  <a href="#production-deployment">Deployment</a>
</p>

---

SEKH is built for working professionals across engineering, product, design, consulting, operations, and business who do meaningful work and want a permanent record of it without extra administrative overhead.

> **Core philosophy:** You do the work. SEKH makes sure it doesn't disappear.

---

## Features

### Voice & Text Capture (`/capture`, Quick Voice, `V` / `N`)
- **Equal Voice & Write workflows:** Launch directly into voice (`V`) or writing (`N`) from Home, or open Quick Voice from anywhere on mobile/tablet.
- **2-minute voice capture (`02:00`):** Pause/resume controls, live microphone-reactive waveform (Web Audio `AnalyserNode`, flattens in silence), and multimodal audio transcription via Gemini with automatic browser Web Speech API fallback.
- **Independent saving & compilation:** Save raw notes directly to your Journal with zero AI usage, or compile structured updates in **Concise Slack**, **Detailed Manager**, or **Jira Comment** formats.
- **Optional Auto-compile & 1-click Reset:** Automatically compile transcripts after recording, and clear drafts, compiled results, dispatch badges, and recording timers in one click.
- **Local-first autosave:** Debounced `localStorage` draft persistence protects work against closed tabs, dropouts, and refreshes.

### Proof-of-Work Journal (`/journal`)
- **Chronological record:** Entries grouped into *Today*, *Yesterday*, *This Week*, and *Earlier* with Voice/Text source indicators.
- **Desktop split inspector & mobile modal:** Browse entries on the left and inspect, edit inline, copy, or delete (with confirmation) on the right.
- **Fast search & filtering:** Global `⌘K` search dialog across Journal entries and Reminders, plus `7d / 30d / 90d / All` range filters.
- **Clean Markdown rendering:** Zero-dependency pure-JSX renderer formats headings, bold/italic text, code spans, and lists without raw `###` or `**` clutter.

### Evidence-Grounded Reports (`/reports`)
- **Flexible Reporting Window picker:** Defaults to **Last 7 days** and supports 1-click ranges (`Last 3 / 7 / 14 / 30 days`, `Last 3 / 6 months`), a rolling `Last N days` input (e.g. `2`, `5`, `12` days), an interactive calendar highlighting dates with logged entries, and 1-click **Reset**.
- **5 professional report formats:** *Performance review*, *Promotion packet*, *Resume achievements*, *Standup summary*, and *Activity overview*.
- **Strictly grounded output:** Prompts prohibit fabricating numbers, skills, or achievements absent from logged entries. Includes inline Markdown editing and deterministic offline compilation when the server is unreachable or rate-limited.

### 100% Client-Side Exports
Works offline with zero server cost:
- **Vector PDF (`.pdf`):** Isolated hidden `<iframe>` with `@page` print CSS triggers crisp, selectable browser PDF output.
- **Word Document (`.doc`):** Semantic HTML with Word XML namespaces and UTF-8 BOM that opens directly in Microsoft Word, Google Docs, and Apple Pages.
- **Markdown (`.md`) & JSON backup:** Portable archives with Journal JSON import support.

### Reminders & Auto Roll-In (`/reminders`)
- **Extracted next steps:** Select and push action items from compiled standups into Reminders with persistent **Pushed to Reminders** confirmation, per-item *Saved* indicators, deduplication, and instant sidebar count updates.
- **Task management:** *Pending*, *Today*, *Scheduled*, and *Completed* views, manual quick-add, priority stars, due dates, editing, and deletion.
- **Automatic roll-in & Calendar push:** Completed reminders automatically roll into Today's Work Journal, and any item or batch can be pushed straight to Google Calendar.

### Encrypted Workspace Integrations (`/settings`)
1-click multi-tenant OAuth (zero manual API keys or secrets stored in the browser):
- **Slack:** Workspace OAuth + channel picker (`chat.postMessage`)
- **Notion:** Public integration OAuth + database picker
- **Jira Cloud:** Atlassian 3LO OAuth + site/project picker with automatic refresh-token rotation
- **Google Calendar:** `calendar.events` OAuth + automatic token refresh

### Local-First Guest Mode & Cloud Sync (`/auth`)
- **Guest-first access:** Use Capture, Journal, Reminders, Reports, and exports locally without creating an account.
- **Multi-provider auth:** **Google OAuth**, **GitHub OAuth**, and **Resend** passwordless email magic links via Auth.js.
- **Automatic migration:** Local guest entries and reminders sync into PostgreSQL upon sign-in with deduplication.
- **Active-engagement nudges:** Soft dismissible sign-in prompt after **30 active minutes** (repeating every 30 active min) and hard gate after **3 active hours** — pauses on background tabs and after 2 minutes of inactivity.

### SEKH v2.1 Design System
- Warm Ivory light theme (`#FAFAF7` canvas, `#F3F4F0` sidebar, `#14583D` Forest Green accent) and Matte Charcoal dark theme (`#111312` canvas, `#0B0D0C` sidebar, `#76C893` Sage Green accent).
- FOUC-safe theme switching (`Light / Dark / System`) with cross-tab sync.
- `Plus Jakarta Sans` typography, `236px` desktop left sidebar, and dedicated mobile top bar + fixed bottom navigation.

---

## Tech Stack & Architecture

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite 7, Tailwind CSS v4, TanStack Query v5, React Router v7, Lucide Icons |
| **Backend** | Node.js, Express 4, TypeScript, Drizzle ORM, PostgreSQL (`pg`), Zod, `express-rate-limit` |
| **Auth** | Auth.js (`@auth/express`, `@auth/core`, `@auth/drizzle-adapter`) — Google, GitHub, Resend Email |
| **AI Strategy Engine** | Switchable provider layer: **Google Gemini** (default `gemini-3.5-flash-lite` with retry/fallback to `gemini-3.5-flash` and strict JSON `responseSchema`), plus **OpenAI**, **Groq**, **DeepSeek**, and **OpenRouter** |
| **Persistence** | Local-first `localStorage` drafts/data + PostgreSQL sync (`users`, `accounts`, `sessions`, `verification_tokens`, `work_logs`, `reminders`, `integration_connections`) |

### Security & Rate Limiting
- **Encrypted OAuth tokens:** Stored in PostgreSQL encrypted with **AES-256-GCM** (`enc:v1:<iv>.<authTag>.<ciphertext>`) via `server/src/utils/tokenCrypto.ts`.
- **CSRF-protected OAuth flows:** HMAC-SHA256 signed `state` verified with `crypto.timingSafeEqual` and a 15-minute TTL (`server/src/utils/oauthState.ts`).
- **Session isolation:** Production returns `401 Unauthorized` on `/api/work-logs`, `/api/reminders`, and `/api/integrations/*/push` without a valid Auth.js session. Shared root-domain cookies support first-party setups (`sekh.app` / `api.sekh.app`).
- **AI rate limiting & payload guards** (`server/src/middleware/aiRateLimit.ts`):
  - **Guests (per IP / 24h):** 3 voice transcriptions, 3 standup compiles, 3 AI reports (4th returns `429` prompting free sign-in).
  - **Signed-in users:** 30 AI requests / hour.
  - **Audio guard:** `12 MB` base64 payload limit (~2-minute compressed recording).

---

## Project Structure

```text
Sous/
├── public/                     # SEKH favicons, SVG marks, and app icons
├── src/
│   ├── components/             # Layout, ModalDialog, DateRangePicker, MarkdownDocument,
│   │                           # QuickVoiceSheet, GuestSignInNudge, Reminders UI, SekhLogo
│   ├── features/
│   │   ├── capture/            # BraindumpEditor, StandupResultCard, ExtractedTodoList,
│   │   │                       # useCaptureMutation, useVoiceDictation, useIntegrationDispatch
│   │   └── journal/            # useWorkJournal, journal types
│   ├── hooks/                  # useAuth (AuthProvider), useAutosaveDraft, useTheme
│   ├── lib/                    # calendarDate, exportDocument, guestSync
│   ├── pages/                  # HomeOverview, Capture, Home (Journal), Reports,
│   │                           # Reminders, Settings, Auth
│   ├── types/                  # Shared frontend contract re-exports & Reminder types
│   ├── App.tsx                 # Route definitions
│   └── index.css               # SEKH v2.1 design tokens, Tailwind theme & popover/dialog CSS
├── server/
│   ├── src/
│   │   ├── contracts/          # Shared Client/Server API TypeScript contracts
│   │   ├── db/                 # Drizzle connection & PostgreSQL schema
│   │   ├── middleware/         # aiRateLimit, userContext
│   │   ├── routes/             # workLogs, reminders, slackOAuth, notionOAuth,
│   │   │                       # jiraOAuth, googleCalendarOAuth
│   │   ├── services/
│   │   │   ├── ai/             # Gemini & OpenAI-compatible strategy providers
│   │   │   └── integrations/   # Slack, Notion, Jira Cloud & Google Calendar dispatchers
│   │   ├── utils/              # tokenCrypto (AES-256-GCM), oauthState (HMAC-SHA256)
│   │   ├── auth.ts             # Auth.js configuration (Google, GitHub, Resend)
│   │   └── index.ts            # Express server & AI/integration endpoints
│   ├── drizzle.config.ts
│   └── .env.example
├── Procfile                    # Heroku start command (`web: cd server && npm start`)
├── vercel.json                 # SPA rewrite rules for Vercel
├── AGENTS.md                   # Contributor & AI agent architectural guide
└── package.json                # Frontend scripts & `heroku-postbuild`
```

---

## API Overview

| Method & Endpoint | Description | Auth / Limit |
| --- | --- | --- |
| `GET /api/health` | Service status, active AI provider/model, DB config check | Public |
| `GET /api/auth-meta/providers` | Reports which login providers (`google`, `github`, `emailMagicLink`) are configured | Public |
| `/api/auth/*` | Auth.js endpoints (CSRF, session, Google/GitHub/Resend callbacks) | Auth.js |
| `POST /api/capture` | Compile raw notes into structured standup JSON (`concise_slack`, `detailed_manager`, `jira_comment`) | Guest `3/24h` · User `30/h` |
| `POST /api/capture/transcribe` | Transcribe up to 2-minute audio note via Gemini | Guest `3/24h` · User `30/h` |
| `POST /api/work-logs/generate-review` | Generate grounded report for any date window (`startDate`, `endDate`, `rangeLabel`, `format`) | Guest `3/24h` · User `30/h` |
| `GET/POST/PATCH/DELETE /api/work-logs` | PostgreSQL Work Journal CRUD with search & `since` filters | Session required in prod |
| `GET/POST/PATCH/DELETE /api/reminders` | PostgreSQL Reminders CRUD (single or batch insert) | Session required in prod |
| `GET /api/integrations/status` | Reports configured workspace OAuth integrations | Public |
| `/api/integrations/{slack,notion,jira,google-calendar}/*` | Multi-tenant OAuth connect/callback, metadata/picker routes, disconnect, and push endpoints | Session required in prod |

---

## Local Development

### Prerequisites
- Node.js 20+
- PostgreSQL database (optional for guest/local-only frontend testing; required for auth, cloud sync, and OAuth integrations)
- Google Gemini API key (or OpenAI / Groq / DeepSeek / OpenRouter key)

### 1. Start the Backend Server (`:5000`)
```bash
cd server
cp .env.example .env       # Configure DATABASE_URL, AI_API_KEY, AUTH_SECRET, TOKEN_ENCRYPTION_KEY
npm install
npm run db:push            # Push Drizzle schema to PostgreSQL
npm run dev                # Launches Express API on http://localhost:5000
```

### 2. Start the Frontend Client (`:5173`)
From the repository root:
```bash
npm install
npm run dev                # Launches Vite dev server on http://localhost:5173
```

### Common Scripts
- **Frontend (root):** `npm run dev` · `npm run build` · `npm run preview` · `npx tsc --noEmit`
- **Backend (`server/`):** `npm run dev` · `npm run build` · `npm start` · `npm run db:push`

---

## Environment Variables

### Backend (`server/.env` / Heroku Config Vars)

| Group | Variables | Notes |
| --- | --- | --- |
| **Core & Database** | `PORT`, `NODE_ENV`, `CLIENT_ORIGIN`, `DATABASE_URL` | `CLIENT_ORIGIN` accepts comma-separated origins (e.g. `https://sekh.app,https://www.sekh.app`). |
| **AI Provider** | `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | `AI_PROVIDER`: `gemini` (default), `openai`, `groq`, `deepseek`, `openrouter`. Default model: `gemini-3.5-flash-lite`. |
| **Auth & Security** | `AUTH_SECRET`, `AUTH_URL`, `TOKEN_ENCRYPTION_KEY` | Use separate 32+ char random secrets for `AUTH_SECRET` and `TOKEN_ENCRYPTION_KEY`. |
| **Sign-in Providers** | `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`, `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`, `RESEND_API_KEY`, `AUTH_EMAIL_FROM` | `emailMagicLink` activates only when both `RESEND_API_KEY` and `AUTH_EMAIL_FROM` are set. |
| **Slack OAuth** | `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_REDIRECT_URI` | Callback: `<API_URL>/api/integrations/slack/callback` |
| **Notion OAuth** | `NOTION_CLIENT_ID`, `NOTION_CLIENT_SECRET`, `NOTION_REDIRECT_URI` | Callback: `<API_URL>/api/integrations/notion/callback` |
| **Jira Cloud OAuth** | `JIRA_CLIENT_ID`, `JIRA_CLIENT_SECRET`, `JIRA_REDIRECT_URI` | Callback: `<API_URL>/api/integrations/jira/callback` |
| **Google Calendar OAuth** | `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URI` | Falls back to `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`. Callback: `<API_URL>/api/integrations/google-calendar/callback` |

### Frontend (Vercel Environment Variables)
| Variable | Example | Notes |
| --- | --- | --- |
| `VITE_API_URL` | `https://api.sekh.app` | Backend origin with **no trailing slash**. Defaults to `http://localhost:5000` locally. Set as a public Config variable on Vercel. |

---

## Production Deployment

SEKH runs cleanly on **Vercel** (frontend) + **Heroku** (API + Postgres) with a custom domain:

1. **Backend (Heroku — `https://api.sekh.app`):**
   - Attach **Heroku Postgres** (`DATABASE_URL` auto-populated).
   - Set all required Config Vars (`NODE_ENV=production`, `CLIENT_ORIGIN`, `AUTH_URL`, `AUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, `AI_*`, OAuth & Resend credentials).
   - Deploy `main` (uses root `Procfile` + `heroku-postbuild` in `package.json`).
   - Run schema push via Heroku Console: `cd server && npx drizzle-kit push --force`.
   - Enable custom domain `api.sekh.app` with ACM SSL (Basic dyno or higher).
2. **Frontend (Vercel — `https://sekh.app`):**
   - Connect the repository with `vercel.json` SPA rewrites.
   - Add `VITE_API_URL=https://api.sekh.app` as a **Config** variable and deploy.
3. **Verify:** Check `https://api.sekh.app/api/health` (`"status": "ok"`, `"dbConfigured": true`) and `https://api.sekh.app/api/auth-meta/providers`.

---

## Roadmap

### Completed
- [x] Local-first autosave drafts, offline resilience & guest-to-account cloud migration
- [x] Voice (up to 2 min, pause/resume, live mic-reactive waveform, Gemini transcription) & Write capture with Reset
- [x] Standup compilation presets (`Concise Slack`, `Detailed Manager`, `Jira Comment`) & independent raw-note saving
- [x] Proof-of-Work Journal with date grouping, `⌘K` search, split inspector, inline editing & clean Markdown rendering
- [x] Flexible Reporting Window picker (`Last 7 days` default, `Last N days`, custom calendar with entry dots, Reset) + 5 grounded report formats
- [x] 100% client-side exports: Vector PDF, Word (`.doc`), Markdown (`.md`), and JSON backup/import
- [x] Reminders with persistent push confirmation, deduplication, auto roll-in to Journal & Google Calendar push
- [x] Auth.js authentication (Google OAuth, GitHub OAuth, Resend magic links) with active-engagement guest nudges & IP/user AI rate limiting
- [x] Multi-tenant encrypted OAuth flows (AES-256-GCM + HMAC state) for Slack, Notion, Jira Cloud, and Google Calendar
- [x] SEKH v2.1 design system (Light Ivory / Dark Charcoal, responsive sidebar + mobile bottom bar)
- [x] Live production deployment on Vercel (`https://sekh.app`) + Heroku (`https://api.sekh.app`)

### Next Up
- [ ] Add public `/privacy` and `/terms` pages (linked from `/auth`) for OAuth app review
- [ ] Finish configuring & approving production Slack, Notion, Jira Cloud, and Google Calendar OAuth apps
- [ ] Server-side billing tiers (Paystack / Stripe / LemonSqueezy) with enforced report window & AI quota limits

---

## License

MIT License.
