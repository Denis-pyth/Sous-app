# Sous Architecture & Development Conversation History

**Session Date:** November 2026  
**Project:** Sous (Standup Copilot & Proof-of-Work Journal)  
**Repository:** [github.com/Denis-pyth/Sous-app](https://github.com/Denis-pyth/Sous-app)  
**Location:** `C:\Users\Admin\Desktop\Sous`

---

## 1. Initial Project Inspection & Vision Refocus

### The User's Goal & Context
The user is located in Nigeria and targeting the working class—busy professionals, software engineers, and remote workers who finish long shifts (e.g. 6:00 PM – 12:00 AM) and are too exhausted to write corporate standups or log tickets.
* **The Problem:** Undocumented work is invisible work. Workers need a quick way to braindump what they solved that day, retain permanent evidence of their accomplishments, and extract actionable next steps for reminders or Jira/Notion.
* **Original Codebase Audit (`Sous-app`):**
  * Mixed domains: had a task reminder list, a food/chill-spot finder (`FindNearby.tsx`), and a capture page calling an expired Supabase Edge Function (`ai-chat` returning `ENOTFOUND`).
  * Layout was constrained to a mobile phone frame (`max-w-lg`).
  * Fragile state management: no local autosave drafts, risking data loss during network drops or power outages.

---

## 2. Architectural Transformations Implemented

### A. Frontend Architecture
1. **Pruned Dead Weight:** Removed `FindNearby.tsx` and all references in `App.tsx` and `Layout.tsx`.
2. **TanStack Query (React Query):** Integrated `QueryClientProvider` in `main.tsx` for server-state caching, automatic retries with exponential backoff, and optimistic updates.
3. **Local-First Resilience (`useAutosaveDraft.ts`):** Debounced (400ms) persistence to `localStorage` so tired users never lose typed notes during browser crashes or power cuts.
4. **Feature-Driven Modularization (`src/features/capture/`):**
   * `BraindumpEditor.tsx`: Responsive textarea, starter chips, live autosave status ("Draft saved locally ✓"), and keyboard shortcuts (`Ctrl+Enter`).
   * `StandupResultCard.tsx`: Formatted Markdown output with 1-click copy, celebration confetti (`canvas-confetti`), and Jira/Notion push buttons.
   * `ExtractedTodoList.tsx`: Checkbox list of next steps with "Select All" and "Add to Reminders" triggers.
5. **Responsive Command Center (`Layout.tsx`):** Sleek desktop header navigation for laptops and monitors + ergonomic bottom navigation bar for mobile devices.
6. **Guest-First Access Model:** Removed the blocking `<AuthGate>` from `App.tsx`. Guests can explore and test the braindump freely; only when saving to history, adding to reminders, or syncing to Jira/Notion does the sleek `SignInModal.tsx` appear.

---

### B. Backend Architecture (Monorepo in `server/`)
1. **Drizzle ORM & PostgreSQL Schema:**
   * Tables: `users`, `accounts` (Auth.js OAuth), `sessions`, `work_logs` (daily proof of work with JSONB accomplishments, blockers, and next steps), `reminders` (actionable tasks), and `integration_connections` (Jira, Notion, Slack tokens).
   * Drizzle ORM client created in `server/src/db/index.ts`.
2. **Switchable Multi-Model AI Engine (Strategy Pattern):**
   * Location: `server/src/services/ai/`
   * Clean `AIProvider` interface with zero fake fallbacks (genuine errors returned with HTTP 500).
   * `GeminiProvider`: Native Google Gemini (free tier: 1,500 requests/day).
   * `OpenAICompatibleProvider`: Connects to OpenAI, Groq (Llama 3), DeepSeek, or OpenRouter via a single environment variable change (`AI_PROVIDER=...`).
3. **Auth.js with Graceful Error Handling (`server/src/auth.ts`):**
   * Express middleware with `@auth/express`.
   * Providers dynamically registered only when environment credentials exist.
   * Graceful fallback when unconfigured in development.
4. **Shared Type Contracts:**
   * `server/src/contracts/index.ts` mirrored directly to client `src/types/contracts.ts` for end-to-end type safety.

---

### C. The 6-Month Work Review: Why RAG is Over-Engineering
* Gemini 2.5 Flash has a 1-million-token context window.
* 6 months of daily work entries (~180 days) is only ~30,000 to 50,000 tokens (less than 5% of Gemini's capacity).
* Instead of maintaining vector databases and embeddings pipelines, a simple SQL query aggregates the date range, and Gemini generates an executive performance review, resume brag sheet, or recommendation letter in 2 seconds.

---

## 3. Raw Transcript Logs
The complete system-generated JSONL event streams are also preserved in this directory:
- `transcript.jsonl`: Compact machine-readable action stream.
- `transcript_full.jsonl`: Full payload logs including code diffs and responses.
