---
name: sticker-book-neo-brutalist-fintech
description: Reusable visual design and frontend implementation guidance for playful, tactile, sticker-book neo-brutalist interfaces with contemporary fintech polish. Use when designing dark-first product websites, SaaS tools, dashboards, reward experiences, or conversion-focused landing pages that need expressive typography, contrasting cream surfaces, hard offset shadows, sticker accents, and polished responsive behaviour.
---

# Sticker-Book Neo-Brutalist Fintech Design Skill

## 1. Purpose

Use this skill to create polished, distinctive web interfaces that combine:

- **Playful neo-brutalism-lite:** tactile controls, hard offset shadows, bold shapes, and confident contrast.
- **Sticker-book graphic design:** rotated labels, playful annotations, halftone textures, sparkles, and organic background forms.
- **Contemporary fintech clarity:** strong information hierarchy, legible figures, trustworthy states, and restrained use of colour.
- **Gamified product UX:** visible progress, meaningful status changes, reward or outcome previews, and clear feedback where appropriate.

The target is a coherent design language, not a reproduction of any one website. Use the principles and optional token values below as a starting point, then adapt them to the product's brand, audience, content, and accessibility needs.

## 2. When to use this skill

Activate this skill when a task involves one or more of the following:

- Designing or redesigning a landing page, SaaS product, fintech interface, dashboard, or web application.
- Creating a memorable dark-first interface that should feel friendly rather than sterile.
- Using large expressive typography, cream contrast cards, bright accent colours, stickers, or halftone decoration.
- Building tactile buttons with hard shadows and clear pressed states.
- Creating reward, progress, leaderboard, scoring, onboarding, or claim-related interfaces.
- Translating a visual reference into an original design system and reusable frontend components.

Do not force this visual language onto products whose context calls for restraint, high formality, clinical neutrality, or dense enterprise data presentation. Adapt or omit playful elements when they undermine trust, usability, or the product's purpose.

## 3. Core design direction

### Design classification

**Playful neo-brutalist fintech with a sticker-book visual language.**

The interface should feel bold, energetic, tactile, and approachable while remaining structured and credible. It should not look like a generic dark SaaS dashboard, raw crypto terminal, or maximalist collage.

### Design principles

1. **One clear visual story per screen.** Establish one dominant heading, action, metric, or product preview. Do not give every element equal emphasis.
2. **Dark canvas, light objects.** Use a near-black or warm charcoal background as the structural canvas. Introduce cream surfaces as deliberate objects that anchor important content.
3. **Expressive typography, disciplined layout.** Make headings large and distinctive, but keep grids, spacing, alignment, and reading order controlled.
4. **Tactile interaction.** Primary controls should feel pressable through a hard offset shadow and a convincing active state.
5. **Decoration with a purpose.** Stickers, blobs, dots, and sparkles should reinforce the brand personality or annotate content, not compete with the task.
6. **Explain the product visually.** When useful, show a realistic preview, sample result, score breakdown, or workflow in the first viewport.
7. **Trust through specificity.** Use clear labels, transparent rules, meaningful status messages, and honest explanatory copy. Never manufacture social proof or user metrics.
8. **Mobile is a designed experience.** Re-compose the layout for small screens; do not merely shrink desktop content.
9. **Accessibility is part of the visual system.** Preserve contrast, focus visibility, keyboard access, reduced-motion preferences, and usable touch targets.

## 4. Visual system

### 4.1 Colour palette

The following values are a reference palette inspired by the audited visual direction. They are not mandatory brand colours. Define semantic tokens for each project and adjust them after checking real content and contrast.

| Token | Reference value | Intended use |
|---|---|---|
| `--bg` | `#0c0c0d` | Main page background |
| `--surface-1` | `#151311` | Elevated dark surface |
| `--surface-2` | `#1f1c19` | Secondary dark surface |
| `--line` | `rgba(255,255,255,.10)` | Subtle dark-surface border |
| `--line-strong` | `rgba(255,255,255,.18)` | Stronger border or divider |
| `--text` | `#ffffff` | Primary text on dark surfaces |
| `--text-muted` | `rgba(255,255,255,.66)` | Secondary text; verify contrast |
| `--text-subtle` | `rgba(255,255,255,.44)` | Decorative or non-critical text only; do not use for essential small text |
| `--cream` | `#f3efe4` | High-contrast cards, stickers, toasts |
| `--cream-shadow` | `#d6cdb8` | Hard shadow for cream controls |
| `--ink` | `#0b0b0b` | Text on cream/light surfaces |
| `--lime` | `#c8dc8e` | Positive accent, progress, key figures |
| `--lime-shadow` | `#9db364` | Hard shadow for lime controls |
| `--blue` | `#2c58f2` | Primary action accent |
| `--blue-shadow` | `#1a37ad` | Hard shadow for blue controls |
| `--yellow` | `#f8e14b` | Attention, pending states, focus ring |
| `--yellow-shadow` | `#c7ad22` | Hard shadow for yellow controls |
| `--orange` | `#ff6a2c` | Brand punctuation and decorative details |
| `--pink` | `#ee5fa0` | Error, void, or exceptional states |
| `--forest` | `#163a26` | Confirmed/success status surface |
| `--blob` | `#2b1b13` | Warm organic background shape |

#### Colour usage rules

- Keep the base canvas predominantly dark; use bright accents selectively.
- Use cream for important contrast surfaces rather than turning every section into a light panel.
- Assign colours semantic roles. For example, green means success/confirmed, yellow means pending/attention, and pink means error/void only when those meanings fit the product.
- Pair an accent with a darker shadow tone for tactile controls.
- Do not rely on colour alone to communicate status; include text, icons, or another visible cue.
- Check actual text/background pairs for WCAG contrast. Increase muted text brightness when needed. The reference `--text-subtle` is too weak for essential small text on the dark canvas.
- Avoid adding gradients by default. Prefer flat colours, subtle texture, and solid shapes. Use gradients only when the product identity genuinely benefits from them.

### 4.2 Typography

Use a confident geometric or grotesque sans-serif for display and body text, paired with a readable monospace for metrics, IDs, timestamps, codes, and other numeric data.

Suggested pairing:

- **Display and body:** Urbanist Variable or a comparable geometric grotesque.
- **Numeric and technical data:** Spline Sans Mono or a comparable monospace.

If those exact fonts are unavailable or inappropriate for licensing/performance reasons, choose equivalent fonts. Do not make typography depend on a font that cannot be loaded reliably.

Reference type scale:

| Role | Reference size | Weight | Line height | Tracking |
|---|---:|---:|---:|---:|
| Hero display | `clamp(3.25rem, 8.4vw, 6.5rem)` | 800 | 0.94 | `-0.045em` |
| Page heading | `clamp(2.375rem, 5vw, 3.5rem)` | 800 | 1.0 | `-0.04em` |
| Section heading | `clamp(1.875rem, 3.6vw, 2.75rem)` | 800 | 1.02 | `-0.035em` |
| Card heading | `1.25rem–1.5rem` | 700–800 | 1.15–1.25 | `-0.02em` |
| Lead paragraph | `clamp(1.125rem, 1.7vw, 1.3125rem)` | 400–500 | 1.45 | `-0.02em` |
| Body | `0.875rem–1rem` | 400–600 | 1.4–1.55 | `-0.01em` |
| Label | `0.8125rem` | 600–800 | 1.3 | normal |
| Metrics | Context-dependent | 500–700 | 1.0–1.2 | normal |

Typography rules:

- Use large display type sparingly. One screen should have a clear headline rather than many competing oversized headings.
- Tight tracking is part of the visual character, but do not compress body copy until it becomes difficult to read.
- Use tabular numerals for changing figures where supported.
- Keep labels, helper text, and error messages readable at mobile sizes.
- Avoid all-caps body copy. Reserve it for short labels, chips, or stickers.

### 4.3 Shape, spacing, and layout tokens

Reference values:

```css
:root {
  --radius-card: 24px;
  --radius-control: 999px;
  --radius-medium: 16px;
  --radius-small: 10px;

  --container-max: 1200px;
  --page-gutter: clamp(16px, 4vw, 40px);
  --section-space: clamp(64px, 9vw, 112px);
  --header-height: 64px;

  --ease-out: cubic-bezier(.22, 1, .36, 1);
  --ease-pop: cubic-bezier(.34, 1.56, .64, 1);
}
```

Layout rules:

- Use a centred content container with a maximum width around 1200px unless the product requires a different density.
- Use fluid horizontal gutters and vertical section spacing.
- Use CSS Grid for major compositions and Flexbox for component-level alignment.
- Prefer content-driven breakpoints over device-specific assumptions.
- Use asymmetry in a hero or feature section when it improves the story; keep the rest of the page coherent.
- Alternate dark content areas with carefully placed cream cards to create rhythm.
- Preserve enough whitespace around headings and primary actions.
- Do not use bento grids automatically. Use them only when the information architecture supports independent, scan-friendly tiles.

## 5. Signature graphic language

### 5.1 Stickers and annotation labels

Use short pill-shaped labels as visual annotations, such as a category, status, aside, or playful emphasis.

Characteristics:

- Fully rounded pill shape.
- Cream, lime, yellow, orange, or blue fill.
- Dark text on light fills; white text where contrast supports it.
- Slight rotation, generally within `-7deg` to `+5deg`.
- Small hard offset shadow.
- Short copy: one to three words is ideal.

Guidelines:

- Use a small number of stickers per viewport.
- Ensure a sticker does not obscure content, controls, or text.
- Keep important information in normal semantic text; a decorative sticker must not be the only place where critical information appears.
- Do not add random rotations to every card or heading.

### 5.2 Organic background shapes

Use large, low-contrast blobs to give depth and warmth to an otherwise flat dark canvas.

- Position blobs behind content, never over text or controls.
- Use pseudo-elements or simple SVG shapes rather than large raster images when practical.
- Keep opacity and contrast low enough that the page's hierarchy remains clear.
- Avoid excessive blur or glass effects; this visual language relies mainly on solid surfaces.

### 5.3 Halftone and print-like textures

A subtle radial-dot field can create a print/zine feel.

Example:

```css
.halftone {
  background-image: radial-gradient(circle, var(--orange) 1.4px, transparent 1.8px);
  background-size: 19px 19px;
  opacity: 0.24;
  mask-image: radial-gradient(ellipse at center, #000 0%, transparent 72%);
  pointer-events: none;
}
```

Use texture as background decoration only. Do not put dense dots behind small text or controls.

### 5.4 Sparkles and icons

- Use simple, consistent line icons with a consistent stroke weight and a 24px design grid.
- Inline SVG is appropriate for a small custom icon set.
- Keep decorative sparkles separate from functional icons.
- Do not use emoji as a substitute for a coherent icon system in a polished product interface.
- Give functional icons accessible names when they are not accompanied by visible text; hide purely decorative SVGs from assistive technology.

## 6. Component recipes

Build reusable components and variants. The visual language should come from a small, consistent set of primitives rather than many one-off styles.

### 6.1 Buttons

Reference characteristics:

- Pill radius.
- Approximately 48px high for a standard primary action.
- Strong 16px, 700-weight label.
- Solid fill and a darker hard shadow offset vertically by about 4px.
- Hover: lift slightly and strengthen the shadow.
- Active: translate down to meet the shadow, removing the gap.
- Visible keyboard focus ring.

Example:

```css
.button {
  --button-bg: var(--blue);
  --button-shadow: var(--blue-shadow);
  min-height: 48px;
  padding: 0 22px;
  border: 0;
  border-radius: var(--radius-control);
  background: var(--button-bg);
  color: #fff;
  box-shadow: 0 4px 0 var(--button-shadow);
  font: 700 1rem/1 Urbanist, sans-serif;
  cursor: pointer;
  transition: transform 160ms var(--ease-out), box-shadow 160ms var(--ease-out);
}

.button:hover {
  transform: translateY(-1px);
  box-shadow: 0 5px 0 var(--button-shadow);
}

.button:active {
  transform: translateY(4px);
  box-shadow: 0 0 0 var(--button-shadow);
}

.button:focus-visible {
  outline: 3px solid var(--yellow);
  outline-offset: 3px;
}

.button:disabled {
  cursor: not-allowed;
  opacity: .55;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .button { transition: none; }
}
```

Create clear variants such as primary blue, lime, cream, dark, and ghost. Do not use multiple competing primary button styles on the same screen. Ensure disabled, loading, hover, focus, and active states are implemented rather than merely designed.

### 6.2 Cards

Reference characteristics:

- Around 24px radius.
- Subtle 1px border on dark surfaces.
- Consistent internal padding, fluid where appropriate.
- Cream variant for important data, product previews, or conversion anchors.
- Avoid excessive shadows on every card; reserve hard offset shadows primarily for pressable objects and stickers.

Recommended variants:

- `card--dark`: dark raised surface with subtle border.
- `card--cream`: cream surface with ink text.
- `card--interactive`: hover/focus treatment and clear affordance.
- `card--feature`: larger padding and room for a key message or metric.

### 6.3 Chips and status pills

Use compact rounded chips for statuses and short metadata. A status must always include text, not colour alone.

Suggested semantic mapping:

- Confirmed/success: forest background with a readable light label, or lime with ink text.
- Pending/attention: yellow with ink text.
- Error/void: pink with ink text or a sufficiently dark complementary treatment.
- Neutral: cream or dark surface depending on context.

### 6.4 Metrics and data displays

- Use the monospace face for key numbers, IDs, amounts, and timestamps.
- Make the most important metric visually dominant.
- Include units and explanatory labels.
- Use tabular numerals to prevent layout jumps when counters update.
- Animate changing numbers only when doing so helps users understand a real update; do not fake live activity.

### 6.5 Progress meters

- Use a slim rounded track with a clearly visible fill.
- Label the metric and, where meaningful, display the value or percentage in text.
- Animate fill with `transform: scaleX()` or another performant property.
- Respect reduced-motion preferences.
- Do not imply precision or completion beyond what the underlying data supports.

### 6.6 Inputs

- Use a rounded pill or softly rounded field, depending on field length and content.
- Provide a visible label; placeholder text is not a label.
- Use monospace for technical values such as wallet addresses, codes, and IDs only when it improves scanning.
- Display inline validation and preserve the user's entered value after recoverable errors.
- Make errors programmatically associated with the relevant input.
- Ensure the field remains usable on touch devices and with browser zoom.

### 6.7 Tables and feeds

- Use cream or dark surfaces to establish clear table boundaries.
- Keep row spacing generous on desktop.
- On mobile, simplify non-essential columns or switch to stacked compact rows; do not simply shrink text until it is unreadable.
- Make sort and filter states obvious.
- Use avatars only when they add useful identity/context and have a safe fallback.
- Clearly distinguish confirmed, pending, failed, and historical states.

### 6.8 Navigation

- Desktop: compact sticky header with a pill-like brand mark, restrained navigation, and one prominent primary action where appropriate.
- Mobile: simplify the header. A fixed bottom navigation bar may be used for app-like products with a few high-frequency destinations.
- Use a blurred/translucent backdrop sparingly and ensure content is not hidden beneath fixed navigation.
- Account for safe-area insets on devices with gesture navigation.
- Indicate the active route with both styling and semantic state such as `aria-current="page"`.

### 6.9 Modals, sheets, toasts, and feedback

- Desktop modal: centred, clearly bounded surface on a dimmed backdrop.
- Mobile modal: consider a bottom sheet if it improves reachability and matches the task.
- Toast: short, actionable feedback; do not use a toast as the only way to communicate a critical error.
- Loading: use a skeleton or clear progress state when waiting for data.
- Error: describe what happened and what the user can do next.
- Success: confirm the actual completed action; never show success before the operation is confirmed.

## 7. Page composition and UX patterns

### 7.1 Landing page structure

Use this sequence as a flexible pattern, not a mandatory template:

1. Compact navigation and one primary action.
2. Hero with a strong headline, concise explanation, CTA, and product preview.
3. Proof or key metrics, only when they are genuine and attributable.
4. How it works, ideally in a small number of clear steps.
5. Benefits, feature explanation, or transparent scoring/pricing details.
6. Activity feed, case studies, or social proof when real and appropriate.
7. FAQ addressing genuine user concerns.
8. Final CTA and restrained footer.

The first viewport should communicate what the product does, who it is for, and what the next action is. A product preview can explain the experience more effectively than decorative marketing copy.

### 7.2 Dashboard and app screens

- Keep the user's current task and key status at the top of the page.
- Use a clear primary metric or next action.
- Group secondary metrics into cards without making every metric equally prominent.
- Use progressive disclosure for complex settings or explanations.
- Make empty, loading, error, and success states first-class parts of the design.
- Use a consistent status language across tables, detail views, and notifications.

### 7.3 Gamification

Use progress, rewards, levels, referrals, and leaderboards only when they serve the product's real purpose.

- Explain how scores and rewards are calculated.
- Make eligibility, caps, expiry, and verification rules discoverable.
- Do not use fake scarcity, fabricated user counts, or misleading countdowns.
- Make progress states meaningful and truthful.
- Avoid manipulative urgency or dark patterns.

## 8. Responsive design rules

Use fluid sizing with `clamp()` and content-driven breakpoints. A useful starting set is approximately 560px, 760px, and 940px, but choose breakpoints based on where the actual layout stops working.

### Desktop

- Use an asymmetric two-column hero where a preview or illustration meaningfully supports the message.
- Keep the content container around 1200px maximum.
- Use three-column step/feature layouts where the content is short enough to scan.
- Keep tables spacious and readable.

### Tablet

- Collapse a multi-column hero into a single vertical flow when columns become cramped.
- Let important preview cards take the full available width.
- Reduce decorative elements that collide with content.
- Maintain generous section spacing without wasting vertical space.

### Mobile

- Use a single-column composition.
- Ensure the headline wraps naturally and does not create awkward single-word lines.
- Stack cards and actions in a clear reading order.
- Keep primary buttons comfortably touchable (aim for at least 44px high).
- Consider a bottom tab bar only for app-like products with a small number of frequent destinations.
- Account for `env(safe-area-inset-bottom)` when using fixed bottom navigation.
- Convert dense tables to concise rows or cards, preserving essential information.
- Use mobile bottom sheets only when the interaction genuinely benefits from them.
- Prevent horizontal overflow at 320px and above unless the product has an intentional horizontal interaction.

## 9. Motion and interaction

Motion should make the interface feel tactile and alive without delaying tasks or distracting users.

Recommended motion vocabulary:

- Button press: 120–180ms, translate down to meet the hard shadow.
- Hover lift: 120–180ms, subtle one-pixel rise.
- Sticker entrance: short scale/rotate pop with restrained overshoot.
- Scroll reveal: gentle fade and small vertical movement, used sparingly.
- Progress reveal: animate fill from zero to the real value.
- Toast entrance: brief pop/fade; dismiss predictably.

Implementation guidance:

- Prefer CSS transitions and keyframes for small, self-contained effects.
- Use `IntersectionObserver` for scroll reveal only when it adds value.
- Animate `transform` and `opacity` rather than layout-affecting properties where possible.
- Avoid animating large background filters or expensive blur layers on mobile.
- Honor `prefers-reduced-motion: reduce` and provide a usable static state.
- Do not make essential content appear only after an animation finishes.

## 10. Accessibility and trust requirements

Treat these as release requirements, not optional polish:

- Maintain WCAG-appropriate contrast for text and important UI states.
- Use semantic landmarks, headings, buttons, forms, and navigation.
- Provide a skip link on long pages.
- Keep a visible `:focus-visible` treatment.
- Ensure all interactions are keyboard operable.
- Give form fields persistent labels and accessible error descriptions.
- Give icon-only controls accessible names.
- Hide decorative graphics from assistive technology.
- Use `aria-current` for active navigation and appropriate state attributes for expandable content.
- Ensure accordion controls expose expanded/collapsed state and work with keyboard input.
- Use at least 44px touch targets where practical.
- Avoid communicating meaning through colour alone.
- Respect reduced motion and browser zoom.
- Do not obstruct page content with fixed headers, tab bars, or overlays.
- Make privacy, payment, eligibility, and security claims accurate and easy to find in products where those topics apply.

## 11. Frontend implementation guidance

The design language is framework-independent. Choose the stack that best fits the existing project rather than changing frameworks just to match a reference.

Recommended implementation approach:

1. Inspect the existing repository, framework, styling conventions, and component system before making changes.
2. Establish semantic CSS variables for colour, typography, radii, spacing, shadows, and motion.
3. Build a small set of primitives: `Button`, `Card`, `Chip`, `Sticker`, `Metric`, `ProgressMeter`, `Input`, `Toast`, and `Modal`.
4. Add component variants through explicit props or modifier classes.
5. Build page sections from those primitives; avoid one-off CSS duplication.
6. Use inline SVG or the project's existing icon library consistently.
7. Implement responsive behaviour at content-driven breakpoints.
8. Implement loading, empty, error, disabled, success, and focus states alongside the default state.
9. Check visual output at desktop, tablet, and mobile sizes.
10. Run the project's existing typecheck, lint, and tests. Do not weaken existing checks to achieve visual changes.

For a React project, plain CSS/CSS Modules with design tokens can reproduce this system effectively. Tailwind, CSS-in-JS, or a component library may also be used when the existing project requires them; do not introduce dependencies without a clear benefit.

## 12. Quality assurance checklist

Before marking a design task complete, verify the following.

### Visual consistency

- [ ] Clear visual hierarchy and one dominant action per screen.
- [ ] Dark canvas and cream surfaces are balanced rather than repetitive.
- [ ] Accent colours have consistent semantic roles.
- [ ] Typography scale and font weights are consistent.
- [ ] Cards share consistent radii, borders, and padding.
- [ ] Buttons use consistent shadow and press behaviour.
- [ ] Stickers and background decorations are purposeful and restrained.
- [ ] Numeric and status treatments are consistent.

### UX and functionality

- [ ] Primary actions work and have appropriate loading/disabled states.
- [ ] Navigation works and active state is clear.
- [ ] Forms have labels, validation, and understandable errors.
- [ ] Accordions, modals, tabs, and menus work with keyboard input.
- [ ] Loading, empty, error, and success states are covered.
- [ ] No fake metrics, fake activity, misleading timers, or unsupported claims appear.

### Responsive quality

- [ ] Desktop layout is balanced at 1440px.
- [ ] Tablet layout is coherent at 768px.
- [ ] Mobile layout is usable at 390px.
- [ ] No horizontal overflow at narrow widths.
- [ ] Fixed navigation does not cover content or controls.
- [ ] Tables and complex components adapt rather than merely shrink.

### Accessibility and implementation

- [ ] Text contrast has been checked.
- [ ] Keyboard focus is visible.
- [ ] Reduced-motion preferences are respected.
- [ ] Touch targets are appropriately sized.
- [ ] Semantic HTML and accessible names are present.
- [ ] Existing lint, typecheck, and tests pass.
- [ ] No unnecessary dependency or framework changes were introduced.

## 13. Creative guardrails

Do:

- Create an original identity using the principles in this skill.
- Adapt colours, typography, and decorative language to the actual brand.
- Keep playful treatments secondary to the product's core task.
- Use real content and data, and clearly label sample/demo data.
- Prioritise clarity, trust, performance, and accessibility.

Do not:

- Copy another company's logo, exact copy, illustrations, or proprietary assets.
- Recreate a reference website pixel-for-pixel unless the user explicitly has rights and asks for that level of reproduction.
- Add random stickers, blobs, sparkles, or halftone patterns to every section.
- Use hard shadows on every surface; reserve them for controls and selected graphic objects.
- Use very low-contrast tertiary text for important information.
- Add glassmorphism or gradients merely because they are fashionable.
- fabricate live numbers, users, activity, testimonials, financial claims, or reward amounts.
- Make a decorative animation block navigation or delay access to content.
- Sacrifice responsive behaviour or accessibility for visual similarity.

## 14. Agent execution instruction

When this skill is active, first inspect the user's project and requirements. Then propose or implement an original interface using this design language.

Before coding, identify:

- Product type and target users.
- Primary user task and conversion goal.
- Existing framework and styling approach.
- Required routes and components.
- Brand colours or assets that must be preserved.
- Data and interaction states that must be supported.

If those details are already available in the conversation or repository, do not ask the user to repeat them. Make reasonable, reversible design decisions where details are missing.

Keep the result grounded in the existing project. Explain which parts of the skill were applied and identify any deliberate deviations needed for the product's context. Complete the quality assurance checklist before reporting the work as finished.
