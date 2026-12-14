---
name: SEKH
colors:
  background: '#F8F8F5'
  on-background: '#202522'
  surface: '#FFFFFF'
  surface-container-lowest: '#FFFFFF'
  surface-container-low: '#F4F5F1'
  surface-container: '#EEEEE9'
  surface-container-high: '#E7E9E5'
  on-surface: '#202522'
  on-surface-variant: '#626A64'
  primary: '#14583D'
  on-primary: '#FFFFFF'
  primary-container: '#EAF2EC'
  on-primary-container: '#14583D'
  outline: '#D8DDD7'
  outline-variant: '#E7E9E5'
  error: '#C53939'
  on-error: '#FFFFFF'
  error-container: '#FDF0F0'
  on-error-container: '#9B2626'
  dark-background: '#151917'
  dark-surface: '#1E2421'
  dark-surface-elevated: '#252D29'
  dark-on-surface: '#F2F4F0'
  dark-on-surface-variant: '#9EA8A0'
  dark-primary: '#6AC48D'
  dark-on-primary: '#0E1F16'
  dark-primary-container: '#1E3327'
  dark-outline: '#303833'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 42px
    letterSpacing: -0.03em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.02em
  body-base:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 23px
    letterSpacing: '0'
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 19px
    letterSpacing: '0'
rounded:
  sm: 0.375rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
---

# Design System: SEKH

## 1. Visual Theme & Atmosphere

SEKH is a calm, editorial personal work journal and career evidence platform built for tired professionals at the end of a long day. Its visual language rejects neon dark-mode dashboards, purple AI sparkles, and bloated analytics cards in favor of warm paper surfaces, crisp hairline structure, and deep botanical forest green accents.

Both Light and Dark themes share the exact same sense of understated craft: **Warm Off-White** (`#F8F8F5`) paired with **Pure Paper White** (`#FFFFFF`) cards by day, and **Deep Pine Charcoal** (`#151917`) paired with **Lifted Charcoal** (`#1E2421`) surfaces by night. Every element earns its space so users can capture work by voice or text within two seconds.

## 2. Color Palette & Roles

### Primary Foundation
- **Warm Paper** (`#F8F8F5`) — Light theme page canvas.
- **Pure White** (`#FFFFFF`) — Light theme primary cards, sidebar, and inputs.
- **Muted Linen** (`#F2F3EF`) — Light theme subtle hover fills and recessed inputs.
- **Deep Pine Charcoal** (`#151917`) — Dark theme page canvas.
- **Lifted Charcoal** (`#1E2421`) — Dark theme primary cards, sidebar, and inputs.

### Accent & Interactive
- **Deep Forest Green** (`#14583D`) — Light theme primary CTAs, active navigation icons/text, and focus indicators. Hover state: **Darker Spruce** (`#0F4630`).
- **Pale Sage Wash** (`#EAF2EC`) — Light theme active nav background, subtle accent callouts, and selected toggles.
- **Soft Sage Green** (`#6AC48D`) — Dark theme primary CTAs (paired with **Deep Ink** `#0E1F16` text for WCAG AA contrast) and active nav highlights.
- **Deep Moss Wash** (`#1E3327`) — Dark theme active nav background and subtle accent containers.

### Typography & Text Hierarchy
- **Charcoal Ink** (`#202522` light / `#F2F4F0` dark) — Headings, body copy, and primary labels.
- **Muted Sage Grey** (`#626A64` light / `#9EA8A0` dark) — Supporting descriptions, timestamps, and metadata (strictly >= 4.5:1 contrast).

### Functional States
- **Botanical Success** (`#1A7A52` light / `#6AC48D` dark) — Saved status, completed tasks, verified connections.
- **Warm Amber** (`#B4690E` light / `#E5A94C` dark) — Blockers, pending drafts, important markers.
- **Muted Crimson** (`#C53939` light / `#F07171` dark) — Active recording stop state, destructive delete actions, and error notices.

## 3. Typography Rules

### Hierarchy & Weights
- **Font Pairing:** `Plus Jakarta Sans` (weights 600, 700) for the SEKH wordmark, page titles, and display greetings; `Inter` (weights 400, 500, 600) for all UI controls, journal entries, and long-form reports.
- **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums` on timers, dates, and counts rather than introducing a third monospace font.
- **Strict 3-Step Body Scale:** Headings (`20–22px`), body prose & lists (`15px`), secondary metadata & compact controls (`13px`). No `< 13px` text above the fold. Sentence-case labels everywhere — avoid tracked-out `ALL CAPS` kickers.

### Spacing Principles
- Display headings use tight tracking (`-0.025em` to `-0.03em`) and crisp `1.15` line-height.
- Body copy stays `<= 65ch` with relaxed `1.55` line-height for effortless late-night reading.

## 4. Component Stylings

### Buttons
- Primary CTA: `8px` radius, **Deep Forest Green** fill with crisp white text (light) or **Soft Sage Green** with `#0E1F16` text (dark), `10px 18px` padding, brisk `160ms cubic-bezier(0.22, 1, 0.36, 1)` hover transition.
- Secondary CTA: `8px` radius, surface background with `1px solid` neutral border, charcoal ink text.
- Mode switches & filters: Connected segmented controls or clean underline tabs rather than clusters of bordered buttons.

### Cards & Containers
- `12px` border radius, `1px solid` hairline border (`#E7E9E5` light / `#303833` dark), whisper-light `0 1px 2px rgba(20, 30, 24, 0.04)` elevation on light mode and flat hairline separation on dark mode. Zero nested card-in-card cages.

### Navigation
- **Desktop:** Compact `228px` left sidebar with SEKH tally mark + wordmark at top, 5 primary destinations (`Home`, `Journal`, `Reports`, `Reminders`, `Settings`), and appearance toggle + account footer at bottom. Clean top utility bar (`56px`) with quick search (`⌘K`), global Voice Note trigger, and profile button.
- **Mobile:** Fixed bottom navigation bar with 5 ergonomic targets (`>= 44px`) plus an ever-accessible quick voice capture sheet so users can record from any view in one tap.

### Inputs & Forms
- `8px` radius, `1px solid` border, comfortable `10px 12px` padding (`44px` minimum height on touch), crisp `2px` forest-green focus ring (`:focus-visible`).

### Domain-Specific Components
- **SEKH Tally Mark:** Four clean vertical strokes crossed by a diagonal fifth stroke in primary forest green — symbolizing daily effort counted and preserved.
- **Voice Capture Studio:** Large circular primary record control, live audio level bars, `00:00 / 1:00` tabular timer, pause/resume, and editable transcription area with independent Save vs. Compile actions.

## 5. Layout Principles

### Grid & Structure
- Centered reading and workspace containers (`max-w-4xl` for Home/Reports/Journal, `max-w-3xl` for Capture/Reminders/Settings) inside the main content pane beside the `228px` sidebar.
- Base `4px` / `8px` rhythm; generous `24px–32px` page padding on desktop, `16px` on mobile.
- Mobile-first touch targets (`>= 44x44px`) and zero horizontal overflow at `390x844`.
