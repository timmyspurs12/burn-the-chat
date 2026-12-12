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

The browser creates and reads conversations through `useOpenuiCloudStorage()`
with a short-lived token from `/api/frontend-token`. The chat route checks the
thread is this user's, then loads its earlier turns with
`openui.langgraph.conversations.items.list` from `@openuidev/server`: only the
browser's last message, the new question, is used. The LangGraph `afterAgent`
middleware saves the complete new turn with `items.create` once after a
successful run: user message, assistant messages, tool calls, and tool results.
Persistence finishes before the stream ends; failed or stopped runs are not
persisted.

The model route sends the loaded history to stateless Chat Completions. The
browser storage adapter does not write messages, so turns are not saved twice.
Vercel AI SDK and Eve use their own generation paths; this LangGraph persistence
hook does not apply to those overlays.

Add a LangGraph checkpointer only for graph-specific durable state, interrupts,
or resumable runs.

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
