"use client";

// Onboarding — first-time welcome modal + guided tour.
//
// Design constraints (from the task): this must feel like a native part of
// GridProof's editorial utility workbench. No third-party tour library, no new
// dependencies, no changes to existing case/intake/document/evidence flows.
// The overlay renders only after the app has hydrated, and the app root is
// aria-hidden while the overlay is open so the two never fight for focus.
//
// Phase 2 changes: the tour no longer highlights target rectangles. The
// workspace under the guide panel navigates through the REAL intent flow
// (Case Desk → intake → case file → evidence → document) so the tour shows the
// actual workspaces, not frames on top of them. Workspace state is never
// persisted for the tour, and nothing is created, deleted or overwritten.

import { useCallback, useEffect, useRef, useState } from "react";
import { useGrid } from "@/lib/store";
import { Icon } from "../ui";
import {
  readOnboardingState,
  writeOnboardingState,
  TOUR_STEPS,
} from "@/lib/onboarding";
import type { IntakeDraft, WorkspaceKind } from "@/lib/types";
import { tourSampleCase } from "@/lib/tour-sample";
import { isRecordingMode } from "@/lib/recording";

export const ONBOARDING_HELP_EVENT = "gridproof:open-guide";

export type OnboardingPhase = "idle" | "welcome" | "tour";

export interface OnboardingApi {
  phase: OnboardingPhase;
  /** True when the URL carries ?recording=1 — onboarding must not render. */
  recording: boolean;
  stepIndex: number;
  startTour: () => void;
  dismissWelcome: () => void;
  next: () => void;
  back: () => void;
  skipTour: () => void;
  finishTour: () => void;
}

/* ---------------------------------------------------------------------------
 * Hook
 * --------------------------------------------------------------------------- */

export function useOnboarding(ready: boolean): OnboardingApi {
  // Opt-in recording mode: presentation-only gate. It must never write onboarding
  // state, never touch gridproof.onboarding.v1 / gridproof.v1, never load or
  // clear sample data, and never change the normal visitor experience.
  const recording = isRecordingMode();
  const { api, active, cases, draft } = useGrid();
  const [phase, setPhase] = useState<OnboardingPhase>("idle");
  const [stepIndex, setStepIndex] = useState(0);
  // Draft snapshot taken when the tour starts, restored on exit — the intake
  // step seeds a draft from the tour's own utterance, and the user's
  // in-progress draft must not be left clobbered.
  const savedDraft = useRef<IntakeDraft | null>(null);
  // For each tour session, prepare the in-memory case overlay exactly once.
  const tourOverlayPrepared = useRef(false);

  // Hydration-safe auto-open: only after the app is ready, and only once per
  // browser — dismissing or completing the guide is remembered locally.
  useEffect(() => {
    if (!ready || recording) return;
    const s = readOnboardingState();
    if (!s.welcomeSeen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhase("welcome");
    }
  }, [ready, recording]);

  // Reopen-the-guide event, dispatched by the always-accessible Help control.
  useEffect(() => {
    if (recording) return; // recording mode: Help must not reopen the guide
    const onHelp = () => {
      setStepIndex(0);
      setPhase("welcome");
    };
    window.addEventListener(ONBOARDING_HELP_EVENT, onHelp);
    return () => window.removeEventListener(ONBOARDING_HELP_EVENT, onHelp);
  }, [recording]);

  // The tour navigates the REAL store: each step opens the matching workspace.
  // An active case drives steps 3-5; otherwise an in-memory case stands in.
  useEffect(() => {
    if (phase !== "tour") return;
    const step = TOUR_STEPS[stepIndex];

    if (!tourOverlayPrepared.current && !active) {
      tourOverlayPrepared.current = true;
      // No real active case — use an existing real case, or a temporary,
      // clearly-labelled sample. Never persisted; removed on tour exit.
      api.setTourCase(cases.length > 0 ? cases[0] : tourSampleCase());
    }

    if (step.workspace === "desk") {
      api.setIntent(null); // back to the Case Desk
      return;
    }
    api.setIntent({
      kind: step.workspace as WorkspaceKind,
      utterance: step.intent?.utterance ?? "Continue the tour",
      reason: step.intent?.reason ?? "Showing the documented workspace for this step.",
    });
  }, [phase, stepIndex, active, cases, api]);

  // Exit cleanup: leave the Case Desk, drop the in-memory tour case and
  // restore the user's draft — nothing but "tour ended" is left behind.
  const prevPhase = useRef<OnboardingPhase>(phase);
  useEffect(() => {
    if (prevPhase.current === "tour" && phase !== "tour") {
      api.setIntent(null);
      api.setTourCase(null);
      if (savedDraft.current) {
        api.resetDraft(savedDraft.current);
        savedDraft.current = null;
      }
      tourOverlayPrepared.current = false;
    }
    prevPhase.current = phase;
  }, [phase, api]);

  // Bring the workspace into view after each navigation — the sticky header
  // is accounted for via scroll-margin-top in the CSS (never manually).
  useEffect(() => {
    if (phase !== "tour") return;
    const step = TOUR_STEPS[stepIndex];
    const t = window.setTimeout(() => {
      const el = document.querySelector(
        step.workspace === "desk"
          ? '[data-tour-workspace="desk"]'
          : '[data-tour-workspace="workspace"]',
      );
      if (!el || typeof el.scrollIntoView !== "function") return;
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
      el.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    }, 80);
    return () => window.clearTimeout(t);
  }, [phase, stepIndex]);

  const startTour = useCallback(() => {
    if (recording) return; // recording mode: no onboarding writes
    writeOnboardingState({ welcomeSeen: true });
    savedDraft.current = draft; // session-only snapshot, restored on exit
    tourOverlayPrepared.current = false;
    setStepIndex(0);
    setPhase("tour");
  }, [draft, recording]);

  const dismissWelcome = useCallback(() => {
    if (recording) return; // recording mode: no onboarding writes
    writeOnboardingState({ welcomeSeen: true });
    setPhase("idle");
  }, [recording]);

  const next = useCallback(() => setStepIndex((i) => Math.min(i + 1, TOUR_STEPS.length - 1)), []);
  const back = useCallback(() => setStepIndex((i) => Math.max(i - 1, 0)), []);

  const skipTour = useCallback(() => setPhase("idle"), []);

  const finishTour = useCallback(() => {
    if (recording) return; // recording mode: no onboarding writes
    writeOnboardingState({ tourCompleted: true });
    setPhase("idle");
  }, [recording]);

  return { phase, recording, stepIndex, startTour, dismissWelcome, next, back, skipTour, finishTour };
}

/* ---------------------------------------------------------------------------
 * Focus trap (welcome modal + tour panel)
 * --------------------------------------------------------------------------- */

function useFocusTrap(
  containerRef: React.RefObject<HTMLElement | null>,
  onEscape: () => void,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onEscape();
        return;
      }
      if (e.key !== "Tab") return;
      const card = containerRef.current;
      if (!card) return;
      const tabbable = Array.from(
        card.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(
        (el) =>
          !el.hasAttribute("disabled") &&
          el.getAttribute("aria-disabled") !== "true" &&
          el.getAttribute("tabindex") !== "-1",
      );
      if (tabbable.length === 0) {
        e.preventDefault();
        card.focus();
        return;
      }
      const first = tabbable[0];
      const last = tabbable[tabbable.length - 1];
      const activeEl = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (!activeEl || !card.contains(activeEl) || activeEl === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (!activeEl || !card.contains(activeEl) || activeEl === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [containerRef, onEscape, enabled]);
}

function useFocusReturn(containerRef: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const prev = useRef<Element | null>(null);
  useEffect(() => {
    if (!enabled) return;
    prev.current = document.activeElement;
    const card = containerRef.current;
    const primary = card?.querySelector<HTMLElement>("[data-focus-primary]") ?? (card?.firstElementChild as HTMLElement | null);
    primary?.focus();
    return () => {
      const el = prev.current;
      prev.current = null;
      if (el && el !== document.body && el.isConnected !== false && typeof (el as HTMLElement).focus === "function") {
        try {
          (el as HTMLElement).focus();
          return;
        } catch {
          /* fall through */
        }
      }
      const main = document.getElementById("gp-main");
      if (main && typeof (main as HTMLElement).focus === "function") {
        (main as HTMLElement).focus();
      }
    };
  }, [containerRef, enabled]);
}

/* ---------------------------------------------------------------------------
 * Welcome modal
 * --------------------------------------------------------------------------- */

export function WelcomeModal({ onStart, onDismiss }: { onStart: () => void; onDismiss: () => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  useFocusTrap(cardRef, onDismiss, true);
  useFocusReturn(cardRef, true);

  return (
    <div className="gp-wm-scrim" role="presentation" data-onboarding-modal="welcome">
      <section
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gp-welcome-title"
        aria-describedby="gp-welcome-body"
        className="gp-wm"
        tabIndex={-1}
      >
        <button
          type="button"
          className="gp-wm__close"
          aria-label="Close welcome"
          title="Close welcome"
          onClick={onDismiss}
        >
          <Icon name="x" size={16} />
        </button>
        <p className="gp-wm__kicker">GridProof · Getting started</p>
        <h2 id="gp-welcome-title" className="gp-wm__title">Welcome to GridProof.</h2>
        <p className="gp-wm__sub">Turn electricity problems into organised, evidence-backed case files.</p>
        <p id="gp-welcome-body" className="gp-wm__body">
          GridProof helps you document electricity complaints, organise supporting evidence and prepare formal
          complaint documents. Let&apos;s take a quick tour.
        </p>
        <div className="gp-wm__actions">
          <button type="button" className="gp-btn gp-wm__start" data-focus-primary onClick={onStart}>
            Start guided tour
            <Icon name="arrow" size={16} />
          </button>
          <button type="button" className="gp-btn gp-wm__later" onClick={onDismiss}>
            Maybe later
          </button>
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Tour panel (fixed, never re-follows the workspace)
 * --------------------------------------------------------------------------- */

export interface TourOverlayProps {
  stepIndex: number;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
  onFinish: () => void;
}

export function TourOverlay({ stepIndex, onBack, onNext, onSkip, onFinish }: TourOverlayProps) {
  const { active, cases } = useGrid();
  const step = TOUR_STEPS[stepIndex];
  const last = stepIndex === TOUR_STEPS.length - 1;
  const cardRef = useRef<HTMLDivElement>(null);

  useFocusTrap(cardRef, onSkip, true);
  useFocusReturn(cardRef, true);

  // Keep focus on the primary action as the step changes (the Next button is
  // disabled on the last step, where Finish is the primary control).
  useEffect(() => {
    const card = cardRef.current;
    const primary = card?.querySelector<HTMLElement>("[data-focus-primary]");
    primary?.focus();
  }, [stepIndex]);

  // Whether the case being shown is a real user case, or the in-memory
  // sample/overlay used while the user has no real active case.
  const isRealCase = active ? cases.some((c) => c.ref === active.ref) : false;
  const missingCase = step.requiresCase && !active;
  const usingSample = step.requiresCase && !isRealCase && active != null;

  return (
    <div className="gp-ovl" role="presentation" data-onboarding-tour="true">
      <section
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gp-tour-title"
        aria-describedby="gp-tour-body"
        className="gp-dlg"
        tabIndex={-1}
      >
        <header className="gp-dlg__head">
          <span className="gp-dlg__kicker">{step.kicker}</span>
          <span className="gp-dlg__step" aria-live="polite">Step {stepIndex + 1} of {TOUR_STEPS.length}</span>
        </header>
        <h2 id="gp-tour-title" className="gp-dlg__title">{step.title}</h2>
        <p id="gp-tour-body" className="gp-dlg__body">{step.body}</p>
        {step.notice && <p className="gp-dlg__notice">{step.notice}</p>}
        {missingCase && (
          <p className="gp-dlg__missing" role="note">
            <strong>Not available yet.</strong> {step.noteIfMissing}
          </p>
        )}
        {usingSample && (
          <p className="gp-dlg__missing" role="note">
            <strong>Sample data.</strong> This walkthrough is using an in-memory sample case — nothing was created,
            sent or saved. Exit the tour to continue with your own desk.
          </p>
        )}

        <div className="gp-dlg__prog" aria-hidden="true">
          {TOUR_STEPS.map((s, i) => (
            <span key={s.id} data-on={i <= stepIndex || undefined} />
          ))}
        </div>

        <footer className="gp-dlg__foot">
          <button type="button" className="gp-dlg__skip" onClick={onSkip}>
            Skip tour
          </button>
          <span className="gp-dlg__btns">
            <button type="button" className="gp-btn gp-dlg__back" disabled={stepIndex === 0} onClick={onBack}>
              <Icon name="back" size={16} /> Back
            </button>
            <button type="button" className="gp-btn gp-dlg__next" data-focus-primary={last ? undefined : "true"} disabled={last} onClick={onNext}>
              Next <Icon name="arrow" size={16} />
            </button>
            <button type="button" className="gp-btn gp-dlg__finish" data-focus-primary={last ? "true" : undefined} onClick={onFinish}>
              Finish
            </button>
          </span>
        </footer>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Top-level overlay — single source of truth lives in the shell's
 * useOnboarding instance and is passed down.
 * --------------------------------------------------------------------------- */

export function OnboardingOverlay({ ob }: { ob: OnboardingApi }) {
  if (ob.recording || ob.phase === "idle") return null;
  if (ob.phase === "welcome") return <WelcomeModal onStart={ob.startTour} onDismiss={ob.dismissWelcome} />;
  return (
    <TourOverlay
      stepIndex={ob.stepIndex}
      onBack={ob.back}
      onNext={ob.next}
      onSkip={ob.skipTour}
      onFinish={ob.finishTour}
    />
  );
}

/** Auto-open glue: mounted once by the shell. Returns nothing to render; the
 * overlay is rendered by the shell alongside the app root. */
export function Onboarding({ ready }: { ready: boolean }) {
  const ob = useOnboarding(ready);
  return <OnboardingOverlay ob={ob} />;
}
