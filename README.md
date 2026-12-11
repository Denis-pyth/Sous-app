# Logit ⚡

> **Turn messy end-of-day notes into structured standups, permanent proof-of-work evidence, and career review dossiers in 30 seconds.**

Logit is built for working professionals, operators, and builders who do high-impact work and need their accomplishments documented without corporate friction.

---

## How It Works (Step-by-Step)

1. **Daily Work Capture:**
   - Type or jot down raw bullet points about what you handled, shipped, or fixed.
   - Continuous local autosave ensures you never lose a draft even if the power cuts or your browser restarts.

2. **Instant Standup & Evidence Extraction:**
   - Logit transforms your raw notes into a crisp daily standup (Accomplishments, Obstacles, Next Steps).
   - Formatted in clean Markdown ready for Slack, Teams, or manager updates.

3. **Proof-of-Work Journal:**
   - Every daily entry is automatically preserved in your chronological timeline.
   - Grouped by *Today*, *Yesterday*, and *This Week* with live keyword search.

4. **1-Click Career Performance Dossier:**
   - When appraisal time comes, select 1, 3, or 6 months of history.
   - Synthesizes an executive performance review, promo packet, or resume brag sheet in seconds.

5. **Actionable Reminders:**
   - Next steps extracted from your day are queued up as tasks for tomorrow.

---

## Tech Stack & Architecture

* **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, TanStack Query v5.
* **Backend:** Express, TypeScript, Drizzle ORM (PostgreSQL).
* **AI Engine:** Strategy Pattern supporting Google Gemini, Groq (Llama 3), DeepSeek, and OpenAI with zero mock fallbacks.
* **Persistence:** Local-first debounced storage (offline-resilient) with optional database sync.

---

## How to Run Locally

### 1. Backend Server
```bash
cd server
cp .env.example .env     # Add your Gemini or AI API key
npm install
npm run dev              # Starts Express on http://localhost:5000
```

### 2. Frontend Client
```bash
npm install
npm run dev              # Starts Vite on http://localhost:5173
```

---

## Roadmap

- [x] Local-first draft recovery and offline resilience
- [x] Universal Daily Work Log for builders and working professionals
- [x] Proof-of-Work Journal timeline with date grouping, inline editing, search & JSON/Markdown export
- [x] 1-Click Performance Dossier generator (1, 3, 6-month reviews)
- [x] Switchable multi-model AI backend (`gemini-2.5-flash`, Groq, DeepSeek, OpenAI)
- [x] Phase 2: Interactive Reminders & automatic roll-in to daily evidence
- [x] Phase 3: 1-Click push to Jira & Notion + PostgreSQL CRUD sync
- [x] Phase 4: Hands-free voice note braindump (Gemini 2.5 Flash audio transcription), standup format presets & multi-tenant Slack OAuth + channel picker
- [x] Phase 5A: 1-click multi-tenant OAuth for Notion (database picker) & Jira Cloud (Atlassian 3LO with automatic refresh token rotation) + AES-256-GCM token encryption
- [x] Phase 5B: Multi-tenant Google Calendar OAuth (push reminders & extracted next steps to Calendar) + 60s voice cap & 1-click Voice → Auto-Compile
- [ ] Phase 5C: Live E2E verification, final brand polish & production deployment

---

## License
MIT License.
