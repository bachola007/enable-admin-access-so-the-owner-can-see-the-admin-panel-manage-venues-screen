# Design Brief

## Direction

Mawalking Radio — a late-night broadcast console: full-viewport photographic backdrop, frosted glass panels, amber signal accents, and a green "on-air" heartbeat.

## Tone

Cinematic dark with warm broadcast warmth — deep navy-black field, amber primary reads as signal light, green accent reads as live transmission. Refined, not neon.

## Differentiation

The fixed photographic background bleeds through every glass panel, so the app feels like a radio booth floating over a city at night — not a flat dark UI.

## Color Palette

| Token        | OKLCH          | Role                                   |
| ------------ | -------------- | -------------------------------------- |
| background   | 0.12 0.02 240  | Deep navy-black field, base layer      |
| foreground   | 0.97 0.01 240  | Near-white primary text (AA+ on all)   |
| card         | 0.16 0.025 240 | Glass panel base (with 0.85 alpha)     |
| card-foreground | 0.97 0.01 240 | Headings/body on cards (AA+)        |
| primary      | 0.72 0.18 45   | Amber — CTAs, live indicators, slider  |
| primary-foreground | 0.12 0.02 240 | Dark text on amber (AA+)          |
| secondary    | 0.22 0.03 240  | Recessed controls, secondary surfaces  |
| secondary-foreground | 0.92 0.01 240 | Secondary light-gray text (AA+)  |
| muted        | 0.22 0.03 240  | Inactive surfaces, past-show dimming   |
| muted-foreground | 0.8 0.02 240 | Muted text — raised for WCAG AA (was 0.72) |
| accent       | 0.65 0.2 160   | Green — on-air pulse, success states    |
| accent-foreground | 0.12 0.02 240 | Dark text on green (AA+)          |
| destructive  | 0.55 0.22 25   | Red — errors, destructive actions       |
| destructive-foreground | 0.97 0.01 240 | Near-white on red (AA+)        |
| warning      | 0.8 0.18 80    | Warm yellow — caution, schedule alerts  |
| border       | 0.34 0.04 240  | Visible panel edges/dividers (was 0.28) |
| input        | 0.3 0.04 240   | Visible input borders on card (was 0.22)|
| ring         | 0.72 0.18 45   | Amber focus ring (keyboard access)      |
| chart-1..5    | amber/green/gold/blue/magenta | Schedule + listener data series |
| sidebar      | 0.14 0.02 240  | Recessed nav, darker than content      |
| radio-start/mid/end | 45→75→160 | Amber→gold→green broadcast gradient |

## Readability / Contrast (WCAG AA)

- Primary text `foreground` 0.97 — AA+ on background, card, muted.
- Secondary text `secondary-foreground` 0.92 — AA+ on all dark surfaces.
- Muted text `muted-foreground` raised 0.72 → 0.80 — meets AA on card (0.16) and background (0.12).
- Borders `border` 0.34 and inputs `input` 0.30 — clearly visible against card/background.
- Focus `ring` amber — keyboard-visible on every interactive element.
- Icons inherit text color; keep them on `foreground`/`secondary-foreground`, never below `muted-foreground`.
- Replace hard-coded `text-zinc-300/400/500` and `text-white/60-70` with these semantic tokens — no isolated overrides.

## Typography

- Display: Space Grotesk — show titles, station name, hero numerals
- Body: DM Sans — schedule rows, body copy, form labels
- Mono: JetBrains Mono — timestamps, listener counts, technical readouts
- Scale: hero `text-4xl font-display`, h2 `text-xl font-display`, label `text-xs font-mono uppercase tracking-wider`, body `text-sm font-body`

## Elevation & Depth

Glass-card panels (`backdrop-blur 12px`, `0.85 alpha`) float over the fixed backdrop; `body::before` overlay at `oklch(0.08 0.02 240 / 0.45)` deepens the field for legibility. Shadows kept minimal — depth comes from translucency and the photographic layer beneath.

## Structural Zones

| Zone         | Background                          | Border                  | Notes                                  |
| ------------ | ----------------------------------- | ----------------------- | -------------------------------------- |
| Header       | glass-card                          | border-b border/50      | Sticky, station identity + admin login |
| Now Playing  | glass-card, primary left border     | border-l-4 border-primary | Live show, marquee track, transport    |
| Schedule     | glass-card                          | —                       | show-live/past/upcoming state rows     |
| Content      | transparent over backdrop           | —                       | Alternating glass panels per section   |
| Footer/Nav   | glass-card, pb-safe                 | border-t border/50      | Bottom tab bar on mobile               |
| Sidebar      | sidebar token (recessed)            | border-r border/50      | Desktop admin nav, darker than content |

## Spacing & Rhythm

Section gaps `space-y-6` mobile / `space-y-8` desktop; intra-card grouping `space-y-3`; label-to-value `gap-1`; safe-area padding via `pt-safe`/`pb-safe`. Dense broadcast-console rhythm, not airy marketing.

## Component Patterns

- Buttons: primary `bg-primary text-primary-foreground rounded-lg btn-press`, ghost `text-foreground/80`
- Cards: `glass-card rounded-xl` over backdrop; live shows get `border-l-4 border-primary`
- Badges: `text-xs font-mono uppercase tracking-wider` — LIVE in accent green, past in muted
- Slider: custom amber thumb over `oklch(0.35 0.04 240 / 0.6)` track
- Marquee: `marquee-container` + `marquee-track` for now-playing title scroll

## Notification Controls

Enable/Disable Track Notifications lives in the Notifications section of SettingsAboutScreen. Uses existing dark + amber tokens — no brand change.

- Toggle: `.notif-toggle` switch — amber `primary` track when on, recessed navy `secondary` when off, glass thumb slides 1.25rem; `data-state="checked"` drives state
- Status badges: `.notif-badge` mono uppercase micro-labels with a colored dot
  - `.notif-badge--enabled` — green `success` (subscribed/active)
  - `.notif-badge--disabled` — muted navy (off / no permission yet)
  - `.notif-badge--warning` — warm yellow (permission prompt pending / degraded)
  - `.notif-badge--error` — red `destructive` (permission denied / unsupported)
- Row: label + description on left, toggle + status badge on right; `space-y-3` grouping, `border-t border/50` divider from the settings list above
- Focus: `.notif-toggle:focus-visible` amber ring — keyboard accessible
- No new colors added; reuses `primary`, `success`, `warning`, `destructive`, `muted` tokens

## Motion

- Entrance: sections fade/slide via `animate-accordion-down` timing; staggered
- Hover: `btn-press` scale 0.95 on active, marquee pauses on hover/focus
- Decorative: `live-pulse` 1.5s on-air dot; `marquee-rtl` 20s seamless loop; `glow-pulse` 2s on primary surfaces
- Reduced motion: marquee halts, last item hidden, pulse disabled

## Constraints

- OKLCH only — no hex, no rgb, no hsl wrappers in tokens
- Dark-only — no light mode; `.dark` class assumed on root
- Single source of truth: `src/frontend/src/index.css` only (stale root `src/frontend/index.css` neutralized/deprecated)
- Single-page state-driven app, no router — 9 views via View union
- Audio is a global HTMLAudioElement singleton; UI reflects, does not own, playback
- Exact feature parity with prior draft — no additions or removals
- No blanket `!important` overrides — fix contrast at the token layer

## Signature Detail

The full-viewport photographic backdrop with a `0.45` navy overlay visible through every frosted glass panel — the app reads as a lit radio booth suspended over a nighttime cityscape, with amber signal light and a green on-air pulse as the only chromatic interruptions.
