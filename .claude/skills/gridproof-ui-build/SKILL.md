---
name: gridproof-ui-build
description: Design, implement, or refine GridProof's distinctive electricity-complaint case-management interface in the existing Next.js and OpenUI repository. Use for the Case Desk, complaint intake, case workspace, evidence ledger, complaint document studio, responsive UI, or frontend visual polish.
---

# GridProof Product UI Build Skill

## Mission

Build GridProof as an electricity complaint intelligence and case-management workbench. It turns a user's description of a power problem into an organized case, incident chronology, evidence ledger, next actions, and a reviewable complaint document.

This is an implementation skill, not a request to produce a design essay or mockup. When invoked in the GridProof repository, inspect only the files needed to understand the affected path, then implement the approved work in the actual project, run checks, and report concrete results.

## Required design reference

Before making visual decisions, read:

`../sticker-book-neo-brutalist-fintech/SKILL.md`

Apply its useful principles: dark-first canvas, warm cream contrast surfaces, expressive but disciplined typography, tactile controls, purposeful annotation/sticker accents, strong information hierarchy, accessible interaction states, responsive re-composition, reduced motion, and truthful data presentation.

Adapt the style to a serious consumer-utility workflow. GridProof is not a playful crypto dashboard. Trust, legibility, clear evidence provenance, and task completion take priority. Do not copy another product's branding or assets.

## GridProof visual direction

Use the direction: **Editorial Utility Workbench + Restrained Neo-Brutalism**.

The interface should feel like a digital case jacket and evidence registry, not a generic SaaS dashboard.

Visual anchors:
- Graphite/near-black structural canvas.
- Warm cream document and evidence surfaces.
- Lime for confirmed/completed states only.
- Yellow for pending/attention states.
- Cobalt for the primary action.
- Orange for occasional annotation, never as a dominant wash.
- Consistent geometric sans for display/body and monospace for case IDs, timestamps, reference codes, and data.
- Docket labels, numbered incident entries, evidence provenance, case-status stamps, document margins, and ledger rows where they improve comprehension.

Do not use purple gradients, glassmorphism, generic AI sparkles, repetitive bento metric cards, random stickers, decorative blob overload, or a conventional chat-bubble-first layout. A few intentional graphic annotations are acceptable; decoration must never obscure evidence or controls.

## Product information architecture

Build a coherent stable application shell with these destinations:
1. Case Desk — current workload, attention-required cases, recent case files, and a clear New Complaint action.
2. Cases — searchable/listable case records with explicit status and updated time.
3. Evidence Vault — evidence items grouped by case and evidence type.
4. Documents — complaint drafts ready for review/export.
5. Settings — minimal preferences only if needed.

Core workspace screens:
- New Complaint: structured intake for location, provider, issue, incident date/time, known duration, description, previous contact attempts, and available evidence. Use progressive disclosure when useful.
- Case Workspace: case identity, incident summary, timeline, evidence ledger, missing evidence, prior contacts, next action, and document access.
- Evidence Vault: bill, photo, correspondence, reference number, and supporting document records; show received/needs-review/accepted/rejected states accurately. Never call evidence verified unless a real verification process exists.
- Complaint Document Studio: editorial document preview with editable fields, incident chronology, evidence references, requested resolution, review state, and export.

## OpenUI is load-bearing

The stable React shell owns global navigation, case selection, account/session-level chrome, and persistent app controls.

OpenUI-generated content must own the task-specific workspace. Different user intents must result in meaningfully different component structures and controls—not one fixed screen with swapped strings.

Demonstrate at minimum:
- Outage description -> structured incident intake / case creation workspace.
- "What evidence am I missing?" -> evidence review workspace.
- "Prepare a formal complaint" -> complaint document review workspace.
- Existing case update -> incident history and editable update workspace.

Keep the generation surface visually distinct but native to the product. Do not place a generic chat transcript as the primary product experience. A compact command/intake composer can exist as the way to initiate or change tasks, but generated interfaces—not chat bubbles—must dominate.

## Engineering constraints

The repository is already scaffolded. Preserve its stack and existing working integration unless a verified technical reason requires a focused change.

Known scaffold facts to verify against the current files before editing:
- Next.js 16, React 19, TypeScript.
- `@openuidev/lang-core`, `@openuidev/react-lang`, `@openuidev/react-ui`, `@openuidev/server`.
- Vercel AI SDK and OpenAI-compatible OpenUI Gateway route.
- Current route: `src/app/api/chat/route.ts`.
- Current UI entry: `src/components/gridproof/grid-proof.tsx` (shell) and `src/app/page.tsx`.
- Current library entry: `src/lib/library.tsx` (GridProof's own library of 19 components; no generic intelligent-ui-library).
- Existing tools: `src/lib/tools.ts` and `src/lib/tools/`.

Use installed package types, source, and existing project code as the authority for API signatures. Do not invent props or assume a renderer/tool API from memory. Do not replace the OpenUI renderer with ordinary hardcoded React screens. Do not break the Gateway/streaming path simply to change the layout.

The existing server route currently calls `generateSystemPrompt({ cloud: true, library, promptOptions })` and provides Vercel AI SDK tools. Before changing prompt generation or tool wiring, inspect the installed `@openuidev/lang-core` and `@openuidev/react-ui` types and the current generated spec. Verify whether the actual tool definitions are available to the model under the selected Gateway mode. Do not assume cloud-mode prompt options support every tools/bindings flag. If a change is needed, implement the smallest supported correction and document it.

Keep secrets server-side. Browser-side tool adapters may call authenticated application API routes; database credentials and privileged mutations must never be exposed to the browser. Treat all model-produced arguments as untrusted and validate them server-side.

## UX and interaction rules

Every visible primary control must work. No dead buttons or fake links.

For important actions, implement loading, disabled, success, and error states. Confirm success only after persistence succeeds. Keep entered form data through recoverable errors. Use semantic HTML, persistent field labels, keyboard operation, visible focus, accessible names, at least 44px touch targets where practical, and `prefers-reduced-motion` support.

Use real seeded demonstration data and visibly label it as sample/demo data. Do not invent live outage statistics, provider integrations, regulatory submission, customer counts, or evidence verification.

## Implementation workflow

1. Read the relevant current source files and installed type definitions only; do not perform broad repetitive repository audits.
2. State a concise implementation plan and the exact files you intend to change.
3. Implement the first complete vertical slice, not a pile of static mockups.
4. Keep the stable shell and OpenUI-generated workspace separated.
5. Run `npm run typecheck`, `npm run lint`, and `npm run build` (or identify genuine pre-existing failures).
6. Run the app and visually inspect the actual browser UI at desktop (1440px), tablet (768px), and mobile (390px), where browser tooling is available.
7. Fix defects found. Do not claim visual QA was performed if it was not.
8. Summarize implemented behaviour, changed files, checks run, and remaining limitations.

## Quality bar

Reject the result if it looks like a generic admin dashboard with a sidebar, four metric cards, and a chat widget. Reject decorative cards that do not represent real case data or real actions. Prioritize a strong case-file identity, distinctive incident chronology, a useful evidence ledger, and a polished document review surface.
