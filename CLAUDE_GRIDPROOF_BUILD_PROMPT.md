# Claude Code implementation brief — GridProof

You are working in my existing repository `timmyspurs12/burn-the-chat`. The product name is **GridProof**. It is an entry for the Burn The Chat OpenUI Buildathon, Slow Burn/Application track.

## First: use the project skills

Read and apply both project skills:
- `.claude/skills/sticker-book-neo-brutalist-fintech/SKILL.md`
- `.claude/skills/gridproof-ui-build/SKILL.md`

The first is my existing reusable visual-design skill. The second adapts it to GridProof and defines product/engineering constraints. Do not ignore either. Invoke `/gridproof-ui-build` if the skill is available; otherwise read both files directly.

## Product outcome

Build a polished electricity complaint case-management workbench. A user's plain-language description should produce an appropriate interactive OpenUI workspace, not a normal chat answer decorated with cards. The product organizes incident details, timeline, evidence, previous contact attempts, next steps, and a complaint document the user can review and export.

## Visual direction

Use **Editorial Utility Workbench + Restrained Neo-Brutalism**. It should feel like a digital case jacket / evidence registry: near-black graphite structure, deliberate warm-cream document surfaces, semantic lime/yellow/cobalt/orange accents, expressive but disciplined typography, tactile controls, docket labels, numbered incident entries, and evidence provenance. Use the saved visual skill's sticker/halftone language sparingly. No purple gradients, glassmorphism, generic AI sparkles, repetitive bento cards, random decorations, or default SaaS dashboard styling.

## Required product experience

Create a stable shell with Case Desk, Cases, Evidence Vault, Documents, and minimal Settings navigation. The central content must be the task-specific OpenUI-generated workspace. Do not make conversation bubbles or a chat transcript the main product layout. A compact command/intake composer is acceptable as an entry point, but the generated interface must be the visual and functional center.

At minimum support these distinct intents with meaningfully different OpenUI structures:
1. "My shop has had no electricity since yesterday. I contacted my provider twice." -> new complaint / incident intake and case workspace.
2. "What evidence am I missing?" -> evidence review workspace.
3. "Prepare a formal complaint." -> document review workspace.
4. "Update my previous complaint." -> case-history and update workspace.

Build the first complete vertical slice around a clearly marked seeded demo case. The defining interaction is: add an electricity bill or other evidence, persist it through the app's real tool/backend path, and update the existing evidence ledger/checklist without sending another AI turn. Also provide an honest complaint-document preview/export. Never pretend to file a complaint with an actual provider or regulator.

## Technical constraints

Preserve the current Next.js 16 / React 19 / TypeScript / Vercel AI SDK / OpenUI scaffold. Current relevant files include `src/app/api/chat/route.ts`, `src/components/gridproof/` (shell, composer, workspace stage), `src/app/page.tsx`, `src/lib/library.tsx`, `src/lib/store.tsx`, `src/lib/openui.ts`, `src/lib/tools.ts`, and `src/generated/spec.json`.

The existing app currently uses a generic intelligent UI library and `AgentInterface`; it has been replaced by GridProof’s own library and a purpose-built shell. The existing chat route calls OpenUI Gateway and streams Vercel AI SDK UI messages. Inspect only the installed APIs and source files needed to make the design work. Use the exact installed types as authority. Preserve working streaming and storage behaviour unless you can demonstrate why a focused change is required. Do not invent renderer props, tool-provider signatures, or unsupported prompt options. Validate the current Gateway prompt-generation mode and its support for tool definitions before wiring OpenUI Query/Mutation. Keep privileged data operations server-side; validate all tool arguments; never expose `.env` values.

## Execution instructions

Do not return only a design proposal, Figma description, or code snippets. Implement the first working product slice directly in this repository.

Start with a short plan and list the files you will change. Then:
1. Replace the generic starter experience with the GridProof visual identity and stable application shell.
2. Build the Case Desk and a high-fidelity Case Workspace using reusable components and realistic, clearly labelled demo data.
3. Integrate an OpenUI-generated task workspace using the existing supported renderer/Gateway path.
4. Make at least the evidence-add interaction real and persistent, with the existing UI updating without a new model turn.
5. Add an honest complaint-document preview and export path if it fits without compromising the evidence workflow.
6. Implement loading, empty, error, disabled, success, validation, keyboard-focus, and responsive states.
7. Run typecheck, lint, build, and the local app. Visually verify desktop 1440px, tablet 768px, and mobile 390px if browser tooling is available. Report clearly what you did and did not verify.

Do not make unrelated dependency changes. Do not weaken lint or TypeScript checks. Do not add fake metrics, fake users, fake provider integrations, false verification states, or dead buttons. If the full scope is too large, prioritize this complete path: seeded case -> generated case workspace -> add evidence -> in-place update -> complaint preview.

Your success criterion is not "a nice dashboard." It is a distinctive, credible case-management product where OpenUI generates the actual task-specific interface and the user can complete a meaningful workflow without another conversational turn.
