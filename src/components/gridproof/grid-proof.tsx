"use client";

import { useEffect, useMemo, useState } from "react";
import { usePersistedModel } from "@/hooks/use-persisted-model";
import { MODEL_OPTIONS } from "@/lib/models";
import { useGrid, GridProvider } from "@/lib/store";
import { ChatProvider, useThread, fetchLLM, vercelAIAdapter, vercelAIMessageFormat } from "@openuidev/react-headless";
import { compose } from "@/lib/fallback";
import type { FallbackMeta } from "./workspace-stage";
import { TopBar } from "./top-bar";
import { MobileTabBar } from "./mobile-tab-bar";
import { CaseDesk } from "./case-desk";
import { WorkspaceStage } from "./workspace-stage";
import { Composer } from "./composer";
import { OnboardingOverlay, useOnboarding } from "./onboarding";
import { GridMark } from "../ui";
import type { Intent } from "@/lib/types";

function useGridChat() {
  const [selectedModel, setSelectedModel] = usePersistedModel();

  // The same live OpenUI pipeline as the chat app: fetch /api/chat, parse the
  // UIMessage stream with the vercel AI SDK adapter. The route is the real
  // generation path — tools, gateway, key, model resolution — unchanged.
  const llm = useMemo(
    () =>
      fetchLLM({
        url: "/api/chat",
        streamAdapter: vercelAIAdapter(),
        messageFormat: vercelAIMessageFormat,
        body: { model: selectedModel },
      }),
    [selectedModel],
  );

  return { llm, selectedModel, setSelectedModel };
}

function fallbackCompose(intent: Intent, active: ReturnType<typeof useGrid>["active"]): FallbackMeta {
  const composed = compose(intent, active);
  return { program: composed.program, utterance: intent.utterance, reason: intent.reason, kind: composed.kind };
}

function ShellInner({ model, onModelChange }: { model: string; onModelChange: (m: string) => void }) {
  const { ready, intent, active } = useGrid();
  const onboarding = useOnboarding(ready);
  const inTour = onboarding.phase === "tour";
  const [sheet, setSheet] = useState(false);

  const processMessage = useThread((s) => s.processMessage);
  const threadError = useThread((s) => s.threadError);

  // The live path is the source of truth for the stage. A failed attempt
  // (threadError set) means we fall back to the deterministic composer —
  // computed from the same intent + case record, never a second source.
  // This is derived, not stored, so it cannot go stale and cannot be
  // refreshed without an intent change.
  // During the guided tour the stage renders the same deterministic composer
  // as offline use — the tour navigates via the real intent flow without ever
  // invoking the model or submitting a complaint.
  const fallback = (threadError || inTour) && intent ? fallbackCompose(intent, active) : null;

  // Seed the intake draft is handled inside the store's setIntent (local
  // application state seeded from the user's own words, independent of path).
  useEffect(() => {
    if (!intent || inTour) return;
    void processMessage({ role: "user", content: intent.utterance });
  }, [intent, processMessage, inTour]);

  const retryLive = inTour
    ? undefined
    : intent
      ? () => void processMessage({ role: "user", content: intent.utterance })
      : undefined;

  if (!ready) {
    return (
      <div className="gp-boot" role="status">
        <GridMark size={44} />
        <p className="gp-mono">Opening your desk…</p>
      </div>
    );
  }

  const modelLabel = MODEL_OPTIONS.find((m) => m.id === model)?.name ?? model;

  return (
    <>
      <div className="gp-app" aria-hidden={onboarding.phase !== "idle" ? "true" : undefined}>
      <a className="gp-skip" href="#gp-main">
        Skip to workspace
      </a>

      <TopBar model={model} onModelChange={onModelChange} />

      <main id="gp-main" className="gp-main" tabIndex={-1}>
        {intent ? (
          <WorkspaceStage fallback={fallback} onRetryLive={fallback ? retryLive : undefined} modelLabel={modelLabel} tour={inTour} />
        ) : (
          <CaseDesk />
        )}
      </main>

      {intent && (
        <div className="gp-dock" data-open={sheet || undefined}>
          <Composer variant="dock" onSent={() => setSheet(false)} />
        </div>
      )}

      <MobileTabBar
        sheet={sheet}
        onDescribeToggle={() =>
          intent
            ? setSheet((s) => !s)
            : (document.getElementById("composer-hero")?.focus(), window.scrollTo({ top: 0, behavior: "smooth" }))
        }
      />
      </div>
      <OnboardingOverlay ob={onboarding} />
    </>
  );
}

export default function GridProof() {
  const { llm, selectedModel, setSelectedModel } = useGridChat();
  // ChatProvider's default in-memory storage: threads are session-local, not
  // persisted, and the browser never needs a cloud-storage handshake before
  // sending. A missing server key degrades honestly to the labelled fallback at
  // the /api/chat boundary.
  return (
    <GridProvider>
      <ChatProvider llm={llm}>
        <ShellInner model={selectedModel} onModelChange={setSelectedModel} />
      </ChatProvider>
    </GridProvider>
  );
}
