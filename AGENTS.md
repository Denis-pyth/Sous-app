# AGENTS.md — Development Guide for AI Agents & Contributors

## Project Overview
**Sous** is an open-source, local-first work journal, standup copilot, and proof-of-work tracker designed for tired builders, remote workers, and busy professionals. It turns messy, late-night braindumps into structured standups, actionable reminders, and permanent accomplishment logs.

- **Repository Path:** `C:\Users\Admin\.gemini\antigravity\scratch\Sous-app`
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
- `npm run dev`: Launch local Vite development server
- `npm run build`: Compile TypeScript and build production bundle
- `npm run preview`: Preview production build
