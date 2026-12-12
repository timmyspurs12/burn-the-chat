This is an [OpenUI](https://openui.com) Cloud project bootstrapped with [`openui-cli`](https://openui.com/docs/chat/quick-start).

## OpenUI: guide for coding agents

This project is built with [OpenUI](https://www.openui.com). Before changing it, read [AGENTS.md](AGENTS.md), the OpenUI guide for coding agents.

## Setup

The CLI writes `.env` for you. If you cloned the generated project elsewhere,
run `pnpm generate:apiKey` to mint `THESYS_API_KEY`, then add `DEMO_USER_ID`
and `APP_ID`. All backends use `THESYS_API_KEY`; no `OPENAI_API_KEY` is needed.

## Getting Started

Install dependencies, then run the development server:

Use Node.js 24 for the Vercel Eve scaffold.

```bash
pnpm install
pnpm dev
```

For an npm project, use `npm install` and `npm run dev` instead.

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `src/app/api/chat/route.ts` and improving your agent
by adding system prompts or tools. A LangGraph scaffold puts the implementation in
`src/agent.ts` instead.

## GridProof: OpenUI workspace library

`src/lib/library.tsx` defines the GridProof component library — 19 components
(`Workspace`, `Region`, `CaseHeader`, `IncidentSummary`, `Chronology`,
`ContactLog`, `EvidenceChecklist`, `EvidenceLedger`, `AddEvidence`, `NextAction`,
`DocumentAccess`, `DocumentStudio`, `ReviewGate`, `Note`, `Annotation`,
`IntakeStep`, `Field`, `Understood`, `IntakeSheet`). The stable shell (TopBar,
Case Desk, mobile tab bar) is owned by the app and is never generated; only the
task workspace is generated. The live model receives the library spec as the system
prompt and writes the task-specific workspace as OpenUI Lang, which the
`@openuidev/react-lang` `<Renderer />` (with `library={library}`) parses and renders.

`pnpm generate` runs `openui generate src/lib/library.tsx --spec --out src/generated/spec.json`.
It runs automatically before `pnpm dev`. After changing the library or prompt options,
run it before `pnpm build` too. The checked-in spec supplies the library and prompt
options separately to `generateSystemPrompt({ cloud: true, library, promptOptions })` in the chat route.

The app is a complaint-workbench, not a general chat: there is no `AgentInterface`
and no generic chat bubble UI. `src/components/gridproof/` composes the shell and
the workspace stage. When the live model path is unavailable, a deterministic
fallback (labelled "Deterministic demo fallback") composes the same workspace from
the user's words and the live case record — it is never presented as live generation.

## Deploy

From the project directory, deploy a preview with the pinned OpenUI CLI:

```bash
pnpm run deploy
pnpm run deploy -- --prod
```

When the project uses npm, replace `pnpm run` with `npm run` in both commands. The command deploys
to Vercel. Allowlisted keys from `.env` / `.env.local` (including `THESYS_API_KEY`) are
passed to that deployment unless you use `--skip-env`. Persist them on the Vercel project for later
deploys.

## Framework deployments

The Vercel AI SDK scaffold is a standard Next.js app: `streamText()` owns the
agent loop and UIMessage stream, so the whole project can be deployed to Vercel.

LangGraph is the default backend. LangGraph and Vercel AI SDK use OpenUI Cloud
Chat Completions and execute application tools inside the framework. These
starters do not attach Responses-only provider tools.

## Tools

- `get_weather`: current weather from Open-Meteo, the example to copy for your own tools. Every
  backend ships it.
- `web_search` and `image_search`: web and image search through the
  [OpenUI Gateway Search API](https://www.openui.com/docs/gateway/api/web-search), from
  `openui.search.tools()` in `@openuidev/server`. The LangGraph and Vercel AI SDK backends ship
  them. Searches use credits, also with BYOK.

`src/lib/tools/` holds `get_weather`'s code; the LangGraph agent, the Vercel AI SDK route and the
Eve `agent/tools/` folder wrap it.

## Conversation storage

This app uses an **in-memory, session-local** conversation model:

- `ChatProvider` is created without a storage adapter, so conversations live in
  memory only. No OpenUI Cloud conversation is created, and no Cloud history is
  read or written — `/api/chat` treats the client-supplied `threadId` as
  diagnostic metadata, never as an authorization credential.
- The full message history is preserved and sent with each chat request.
- Genuine OpenUI Gateway streaming is unchanged: the route builds the system
  prompt from the checked-in library spec, calls `streamText({ model:
  openai.chat(model), ... })` against `https://api.thesys.dev/v1`, and returns a
  UI-message stream that `@openuidev/react-headless` parses and the
  `<Renderer />` renders.
- Without a configured `THESYS_API_KEY` the route returns `503` honestly, and
  the UI composes the same workspace deterministically and **labels it**
  "Deterministic demo fallback" — it is never presented as live generation.
- Case data is stored in this browser's localStorage (`gridproof.v1`); evidence
  file bytes are stored in this browser's IndexedDB (`gridproof-files`,
  `lib/files.ts`). Nothing is sent to any server; there is no persistence plane.

To add real persistence, build a `ChatStorage` for `ChatProvider` (e.g. the
OpenUI Cloud storage) and update the chat route to check ownership and save the
turn — do not leave a hybrid (in-memory client + Cloud-owned route).

## Switching Models

Use the model selector in the top bar to choose a model for new messages. The starter keeps a
hardcoded model list in `src/lib/models.tsx`, a curated subset of the
[OpenUI Gateway models page](https://www.openui.com/cloud/gateway/models), and sends the selected
`provider/model` id to `/api/chat`, which validates it against the same list. The list starts with
the free Gemini models (marked with a `Free` badge; Gemini 4 Hydrogen is the default), followed by OpenAI, Anthropic, and Google
models. Edit the list to add or remove models.

The built-in model ids are available on [models.dev's OpenRouter provider
list](https://models.dev/providers/openrouter/).

## SDK packages

- `@openuidev/lang-core` — `generateSystemPrompt({ cloud: true })` used by the
  `/api/chat` route.
- `src/lib/library.tsx` — the GridProof component library (19 components) and `promptOptions`, registered in `/api/chat` and used by the `<Renderer />` via `library={library}`.
- `@openuidev/react-lang` — the `<Renderer />` + `parseMessage` + `createParser` that parse and render the model's OpenUI Lang program against the library.
- `@openuidev/react-headless` — session streaming (`fetchLLM`, `vercelAIAdapter`, `vercelAIMessageFormat`).

A devtools widget is available automatically in development.

## Learn More

To learn more about OpenUI, take a look at the following resources:

- [OpenUI Documentation](https://openui.com/docs) - learn about OpenUI features and API.
- [OpenUI GitHub repository](https://github.com/thesysdev/openui) - your feedback and contributions are welcome!

## Verification

```bash
npm run typecheck   # TypeScript
npm run lint        # eslint (0 errors expected; img warnings are pre-existing)
npm run build       # Next.js production build
npm run verify      # state + fallback + live-path checks (Node, no browser)
```

- `verify:state` — creating a case feeds the desk, evidence add/review, case
  edits write chronology, document edits reset review approval, localStorage
  round trip.
- `verify:fallback` — every deterministic-fallback composition parses through
  the real OpenUI parser; intake draft seeding is verified.
- `verify:live` — system prompt carries the library; checked-in spec is the 19-
  component library; and (with `VERIFY_BASE=<your dev server>`) `/api/chat` does
  not reject locally-generated thread ids as missing Cloud conversations.

The full live path (model streams OpenUI Lang, the app identifies the source as
live, no fallback is substituted) requires a configured `THESYS_API_KEY` and a
browser session. Exact acceptance procedure:

1. `cp .env.example .env.local` (or add your `THESYS_API_KEY`) — never commit it.
2. `npm run dev` — opens `localhost:3000`.
3. In a browser: describe a new complaint in the hero (e.g. "My shop has had no
   electricity since yesterday"). The stage label must read "Live model ·
   streaming" / "Live · <model>", never "Deterministic demo fallback".
4. "What evidence am I missing?" — choose the evidence vault, add a file, accept
   it in the ledger. Refresh the page: the case must survive.
5. In the document studio, review the draft, then edit an incident detail — the
   review approval must reset (the document cannot be treated as reviewed).

Without `VERIFY_BASE`/`THESYS_API_KEY` the live-API check reports the honest
503 (the fallback is then the expected, labelled behavior). Without a browser,
layout/visual QA is not performed.
