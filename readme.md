# tagv.io — Design System

## What is tagv.io
An AI co-pilot platform for planning, publishing, analyzing, and growing brand presence on social media. Built for marketers, creators, and small teams. Positioning: modern, technological, premium-but-approachable, fast and intelligent, AI-first.

**Taglines:** "Smarter Social. Stronger Brand." · "Plan. Publish. Analyze. Grow." · "AI that works as hard as you do." · "Everything you need. One powerful platform."

## Sources
This system was built from a reference pack, not a live codebase or Figma file:
- `uploads/CLAUDE_DESIGN_BRIEF.md` — brand brief (Polish), colors, typography, taglines, deliverable list.
- `uploads/01–06` — full brandboard visualizations (light + dark theme), including social post, story cover, banner, carousel, promo, quote card, feature spotlight, newsletter concepts.
- `uploads/07–10` — cropped logo lockup compositions.
- `uploads/11–14` — logo/symbol exports with transparent backgrounds.
- `uploads/15_reference_contact_sheet.jpg` — contact sheet of all of the above.

No codebase or Figma file was attached. All colors, type, and layout patterns below were read directly off the brandboard visualizations and the brief. **The logo/symbol PNGs are AI-generated raster visualizations, not vector source** — the brief itself flags this and asks for a clean vector reproduction for production use. `assets/logos/mark.svg` is that vector reproduction (rotated rounded-square "tag" with circular eyelet, diagonal gradient), redrawn to match the reference pixel-for-pixel in proportions and color. The wordmark ("tagv.io") is set in real Sora type rather than traced from the raster, since the brief calls for it to be recreated as clean vector/type. Original raster lockups are kept in `assets/logos/` for reference and are used as-is in the UI kits and templates below wherever a pre-composed lockup image is simplest.

## Index
- `styles.css` — root stylesheet, imports all tokens.
- `tokens/` — `colors.css`, `typography.css`, `spacing.css` (spacing, radii, shadows, motion).
- `assets/logos/` — symbol (light/dark PNG + vector `mark.svg`), horizontal/vertical lockups (light/dark PNG).
- `assets/reference/` — original brandboards + contact sheet, kept for provenance.
- `guidelines/` — 11 foundation specimen cards (Colors, Type, Spacing, Brand) shown in the Design System tab.
- `components/core/` — Button, Badge, Tag, Card, StatCard.
- `components/forms/` — Input, Select, Checkbox, Switch.
- `components/navigation/` — Tabs.
- `components/feedback/` — Avatar, Tooltip, Toast, Dialog.
- `ui_kits/dashboard/` — SaaS dashboard (sidebar nav, stat cards, performance chart, upcoming posts list).
- `ui_kits/landing/` — marketing landing page (nav, hero with product mockup, feature grid, CTA band).
- `templates/` — seven starting-point templates: Social Post (1080×1080), Story/Reel Cover (1080×1920), 5-tile Carousel, Ad Banner, Trial Promo Card, Newsletter Header, Mini Brand Guide.
- `SKILL.md` — portable skill definition for use in Claude Code.

## Intentional additions
No component library was defined by a source (brief is visual/brandboard-only), so the standard primitive set was authored per the design-system authoring guidelines: Button, Badge, Tag, Card, StatCard, Input, Select, Checkbox, Switch, Tabs, Avatar, Tooltip, Toast, Dialog — sized to what the brandboards actually depict (no Toast/Dialog usage was shown on the boards, but both are standard SaaS-product needs and were added for dashboard completeness).

## Content fundamentals
- **Voice:** confident, brief, benefit-first. Headlines are verb-fragments stacked as short lines ("Plan. Publish. Analyze. Grow."), not full sentences — this cadence repeats across every surface (nav CTAs, carousel tiles, dashboard empty states).
- **Sentence style:** short declaratives, often fragments ending in a period even mid-thought ("The best brands don't post more. They post smarter."). Body copy is one sentence of context, rarely two.
- **Person:** speaks directly to the reader in second person for CTAs and body copy ("Everything you need to grow your brand"); first person plural ("we/our") is not used in marketing copy.
- **Casing:** sentence case for headlines and body; a single word per headline (or gradient phrase) is highlighted with the brand gradient for emphasis, e.g. "Everything You Need. **One Powerful Platform.**"
- **Numbers/proof:** dashboard and promo copy leans on concrete metrics (2.45M reach, 128K engagement, 23.5%, 18.7%) rather than vague superlatives — data is the proof point, used sparingly (2-4 stats per surface, never a wall of numbers).
- **CTAs:** always a verb + short object + arrow, e.g. "Start Free Trial →", "Read the Latest →", "Watch demo". Every promotional surface has exactly one primary CTA.
- **Emoji:** not used in body copy or UI. A single lightning-bolt glyph (⚡) appears once on the brandboard as a "LIMITED TIME" badge icon — treat as an occasional badge accent, not a copy device.

## Visual foundations
- **Color:** cool, saturated brand gradient (sky blue → violet → magenta) used as the single expressive device — on gradient text for emphasis words, primary buttons, and icon tiles. Neutrals do the heavy lifting everywhere else (navy text on white in light theme; near-black navy backgrounds with white text in dark theme). Light theme keeps gradients restrained (buttons, one headline word, thin accent bars); dark theme allows the same gradients to carry radial glow behind the mark and around promo art. See `guidelines/colors-*.card.html`.
- **Type:** Sora throughout — headings at 600–700 weight, tight tracking (~-0.02em), tight line-height (1.1); body/UI text at 400–500 weight with relaxed line-height (1.5–1.7) for breathing room. No secondary typeface.
- **Spacing:** 4px base unit scaling to 96px; layouts are generous and airy — large gaps between hero copy and product mockups, roomy card padding (20–28px). See `tokens/spacing.css`.
- **Corners:** consistently soft. Cards/panels 16–28px radius; buttons and pill badges are fully rounded (999px). No sharp corners anywhere in the system.
- **Shadows:** soft and low-contrast in light theme (`--shadow-sm`/`md`/`lg`, all navy-tinted at low opacity) — never a hard drop shadow. Dark theme trades shadow for **glow**: soft radial color blooms (blue/violet/magenta at 25–35% opacity) behind the mark, behind hero art, and around promo graphics. Never combine heavy shadow + heavy glow on the same element.
- **Borders:** hairline (1px) low-contrast borders (`--border-subtle`, `--border-default`) on light-theme cards instead of shadow-only separation; dark-theme cards rely on a slightly lighter fill (`--surface-card` navy-800 vs page navy-950) rather than borders.
- **Backgrounds:** flat color or the brand gradient — no photography, no textures, no hand-drawn illustration, no repeating patterns. The only "imagery" in the brandboards is abstract: soft blurred radial color blooms, thin wireframe circles, and a scatter of small dots as ambient texture (seen behind hero art and story covers). Reproduce that as CSS radial-gradient blooms, not raster images.
- **Buttons/CTA:** primary CTA is always the warm gradient (violet→magenta) pill with white text and a soft shadow; only one per view. Secondary actions are flat neutral pills or outlined pills — never a second gradient button competing for attention.
- **Cards:** rounded-rectangle, white/navy-800 fill, hairline border (light) or none (dark), soft shadow (light) or none (dark), 20–28px padding. Stat cards stack a small label, a large bold number, and a small colored delta (green up / red down).
- **Hover/press states:** buttons lift slightly (`translateY(-1px)`) and cards raise their shadow + lift on hover; no color-darken hover style is used — motion (lift) carries the affordance instead. Presses are not explicitly shown on the brandboards; the system uses a fast, standard ease (120–200ms, cubic-bezier(0.4,0,0.2,1)) consistent with the rest of the motion system.
- **Motion:** boards show static compositions only — no animation reference exists. Component transitions (hover lift, toggle slide, tab pill switch) use short, standard-ease durations (120–320ms); nothing bounces, nothing loops.
- **Transparency/blur:** used sparingly — semi-transparent gradient tints (12–25% opacity) behind AI-related badges and radial glow blooms in dark theme. No frosted-glass/backdrop-blur panels appear on any brandboard.
- **Imagery color vibe:** N/A — the brand uses no photography; all "imagery" is gradient-and-glow abstraction in cool blue-violet-magenta hues.

## Iconography
- No icon font, SVG icon set, or icon library was included in the reference pack. The brandboards depict icons only as simple glyph-in-tile compositions (calendar, paper-plane, bar-chart, sparkles, people, globe) rendered as flat colored shapes — not from a named icon system.
- Components and UI kits in this system use plain Unicode glyphs (▦ ◧ ▲ ✦ ◍ ◎ ⚙ ✓ ✕ →) sized and colored via CSS, matching the brandboard's simple-glyph-in-tile look, instead of hand-drawn SVGs.
- **If a production icon set is needed**, the closest CDN match for this brand's flat, medium-weight glyph style is **Phosphor Icons** (regular weight) or **Lucide** — either substitutes cleanly; flagging this as a substitution, not a source-confirmed choice.
- Emoji are not used as icons anywhere in the reference material.

## Font substitution note
Sora was requested by name in the brief and is available directly on Google Fonts — this is not a substitution, just sourced via `@import url('https://fonts.googleapis.com/css2?family=Sora...')` in `tokens/typography.css` since no local font files were provided. If you'd rather self-host, drop the `.woff2` files into `assets/fonts/` and swap the `@import` for `@font-face` rules — ask and I'll wire it up.
