# Design System: Tech Explainer Studio — Swiss AI Video Workbench

## 1. Visual Theme & Atmosphere
- **Vibe:** Swiss International Typographic Studio meets Precision Broadcast Suite (Dieter Rams / Teenage Engineering / Linear).
- **Density:** 5 / 10 (Editorial Airy on Landing, Cockpit Balanced in Studio & Editor).
- **Variance:** 7 / 10 (Asymmetric Split Hero, 2-column non-equal grids, zero generic 3-equal-card rows).
- **Motion:** 6 / 10 (Spring-physics transitions, subtle perpetual timeline playhead & audio-wave micro-motion).

## 2. Color Palette & Roles

### Dark Mode (Default — Graphite Studio)
- **Graphite Canvas** (`#121316`) — Primary background surface (never `#000000`)
- **Slate Surface** (`#1A1B20`) — Elevated cards, panels, and editor docks
- **Inset Charcoal** (`#101114`) — Recessed input tracks and segmented wells
- **Ink White** (`#F4F4F5`) — Primary display and body text
- **Muted Pewter** (`#82828F`) — Secondary metadata, monospace labels, captions
- **Hairline Border** (`rgba(255, 255, 255, 0.08)`) — Crisp 1px structural dividers
- **Coral Signal** (`#E8453C`) — Single primary accent for CTAs, active playheads, and focus rings

### Light Mode (Warm Editorial Paper)
- **Warm Paper** (`#F6F5F1`) — Primary background surface
- **Pure Card** (`#FFFFFF`) — Elevated cards and interactive panels
- **Soft Stone** (`#F0EEE8`) — Recessed wells and secondary surfaces
- **Charcoal Ink** (`#141518`) — Primary display and body text
- **Stone Gray** (`#706F69`) — Secondary metadata and captions
- **Paper Hairline** (`#E4E2DC`) — Crisp 1px structural dividers
- **Coral Signal** (`#E8453C`) — Single primary accent (saturation < 80%)

## 3. Typography Rules
- **Display / Headings:** `Outfit`, `PingFang TC`, `Noto Sans TC`, sans-serif — tight tracking (`-0.025em`), weight-driven hierarchy.
- **Body:** `Outfit`, `PingFang TC`, `Microsoft JhengHei UI`, sans-serif — relaxed leading (`1.65`), max `65ch` width.
- **Monospace:** `JetBrains Mono`, `Cascadia Code`, monospace — section codes (`01 / HERO`), frame counts, durations, and keyboard shortcuts.
- **Banned:** `Inter`, generic serifs (`Times New Roman`, `Georgia`), pure `#000000`, neon purple/blue gradients.

## 4. Component Stylings
- **Buttons:** Crisp `8px`–`10px` radius, tactile `-1px` hover lift, solid Coral Signal (`#E8453C`) for the single primary CTA, hairline outline for secondary actions. No neon outer glows.
- **Cards & Containers:** `12px` radius with `1px` hairline borders; high-density inspector sections separated by `1px` horizontal dividers rather than nested boxes.
- **Inputs:** Clear label above, subtle focus ring in Coral Signal, `color-scheme` synced with active theme.
- **Interactive Preview:** Live animated 2D stage + audio waveform + timeline track representation in the Hero right column.

## 5. Layout Principles
- **Asymmetric Split Hero:** Left column (headline, concise value proposition, single primary CTA + secondary jump to showcase) paired with Right column (interactive live studio preview card). Centered Hero is banned.
- **No 3-Equal-Card Feature Grids:** Use asymmetric 2-column zig-zag or bento splits for the Audio-First workflow and 101+1 Visual Blocks showcase.
- **Viewport Discipline:** Use `min-height: 100dvh` for full-height sections; strict single-column collapse below `768px`.

## 6. Anti-Patterns (Never Do)
- No emojis in UI controls (use `lucide-react` monochrome icons).
- No fabricated metrics or fake uptime/view-count numbers; display only real project data from `/api/episodes` and real capability specs (`101+1` blocks, `1080p 60fps`).
- No `LABEL // YEAR` clichés or AI buzzwords.
