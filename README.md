# Sous ⚡
> **From exhausted late-night braindumps to structured standups, proof-of-work evidence, and actionable tasks in 30 seconds.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Built with React](https://img.shields.io/badge/React-18-blue)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-purple)](https://vitejs.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8)](https://tailwindcss.com/)

---

## 🎯 The Problem
At the end of a grueling work day (whether 8:00 AM – 6:00 PM or a 6:00 PM – 12:00 AM night shift), your brain is fried. You don't have the cognitive energy to draft a corporate standup, log Jira tickets with proper formatting, or write a detailed Notion work journal. 

Yet in remote work and modern companies, **undocumented work is invisible work**. If you don't keep a log, your wins go unnoticed during performance reviews, and tomorrow's blockers slip through the cracks.

## 💡 The Solution: Sous
**Sous** is an open-source, local-first work copilot designed specifically for builders, remote workers, and busy professionals.

1. **Zero-Friction Braindump:** Dump raw, unstructured thoughts as text or voice notes.
2. **Local-First Autosave:** Continuous, debounced local persistence ensures you never lose a draft even if the power cuts or your browser restarts.
3. **Structured Transformation:** Automatically extracts:
   - 🌟 **Proof of Work & Accomplishments:** Permanent evidence of what you solved.
   - 📋 **Corporate Standup Summary:** Markdown formatted for Slack, Teams, or email.
   - 🎯 **Actionable Reminders & Blockers:** Next steps that feed into your task list.
4. **1-Click Workspace Sync:** Push updates directly to Notion, Jira, Slack, or local Reminders.

---

## 🏗️ Architecture & Tech Stack

```
[ User Input (Text / Voice) ]
          │
          ▼ (Debounced Local Persistence)
   [ Local Storage / IDB ]
          │
          ▼ (TanStack Query Mutation)
   [ Google Gemini Engine ]  ──► Structured JSON Schema
          │
          ├──► 🌟 Proof-of-Work Journal
          ├──► 📋 Daily Standup (Slack / Markdown copy)
          └──► 🎯 Actionable Tasks (Local Reminders / Jira / Notion)
```

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide Icons.
- **Asynchronous State:** TanStack Query v5 for caching, background syncing, and automatic retries.
- **AI Engine:** Google Gemini (via free tier with structured `responseSchema`).
- **Resilience:** Local-first draft recovery hook with zero external dependencies.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- npm or pnpm

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Denis-pyth/Sous-app.git
cd Sous-app

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Visit `http://localhost:5173` to test the application.

---

## 🗺️ Roadmap
- [x] Resilient local-first auto-save draft hook
- [x] Feature-driven modular architecture
- [x] Dual desktop/mobile responsive navigation
- [ ] Direct Google Gemini 2.5 Flash integration with structured output
- [ ] Voice Braindump (MediaRecorder audio transcription)
- [ ] Proof of Work Timeline (Searchable daily accomplishment feed)
- [ ] Free vs Pro tier monetization & rate-limiting architecture
- [ ] 2-way Jira / Notion OAuth sync

---

## 📄 License
This project is open-source under the [MIT License](LICENSE).
