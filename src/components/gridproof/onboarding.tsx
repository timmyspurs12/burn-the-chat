"use client";

// Onboarding — first-time welcome modal + guided tour.
//
// Design constraints (from the task): this must feel like a native part of
// GridProof's editorial utility workbench. No third-party tour library, no new
// dependencies, no changes to existing case/intake/document/evidence flows.
// The overlay renders only after the app has hydrated, and the app root is
// aria-hidden while the overlay is open so the two never fight for focus.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Icon } from "../ui";
import {
  readOnboardingState,
  writeOnboardingState,
  TOUR_STEPS,
  resolveStepTargets,
  isMobileViewport,
  type TourStep,
} from "@/lib/onboarding";

export const ONBOARDING_HELP_EVENT = "gridproof:open-guide";

export type OnboardingPhase = "idle" | "welcome" | "tour";

export interface OnboardingApi {
  phase: OnboardingPhase;
  stepIndex: number;
  isMobile: boolean;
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
  const [phase, setPhase] = useState<OnboardingPhase>("idle");
  const [stepIndex, setStepIndex] = useState(0);

  // Hydration-safe viewport read — no state pokes, no SSR markup change.
  const isMobile = useSyncExternalStore(
    (cb) => {
      window.addEventListener("resize", cb);
      window.addEventListener("orientationchange", cb);
      return () => {
        window.removeEventListener("resize", cb);
        window.removeEventListener("orientationchange", cb);
      };
    },
    () => isMobileViewport(window.innerWidth),
    () => false,
  );

  // Hydration-safe auto-open: only after the app is ready, and only once per
  // browser — dismissing or completing the guide is remembered locally.
  useEffect(() => {
    if (!ready) return;
    const s = readOnboardingState();
    if (!s.welcomeSeen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhase("welcome");
    }
  }, [ready]);

  // Reopen-the-guide event, dispatched by the always-accessible Help control.
  useEffect(() => {
    const onHelp = () => {
      setStepIndex(0);
      setPhase("welcome");
    };
    window.addEventListener(ONBOARDING_HELP_EVENT, onHelp);
    return () => window.removeEventListener(ONBOARDING_HELP_EVENT, onHelp);
  }, []);

  const startTour = useCallback(() => {
    writeOnboardingState({ welcomeSeen: true });
    setStepIndex(0);
    setPhase("tour");
  }, []);

  const dismissWelcome = useCallback(() => {
    writeOnboardingState({ welcomeSeen: true });
    setPhase("idle");
  }, []);

  const next = useCallback(() => setStepIndex((i) => Math.min(i + 1, TOUR_STEPS.length - 1)), []);
  const back = useCallback(() => setStepIndex((i) => Math.max(i - 1, 0)), []);

  const skipTour = useCallback(() => setPhase("idle"), []);

  const finishTour = useCallback(() => {
    writeOnboardingState({ tourCompleted: true });
    setPhase("idle");
  }, []);

  return { phase, stepIndex, isMobile, startTour, dismissWelcome, next, back, skipTour, finishTour };
}

/* ---------------------------------------------------------------------------
 * Focus trap (welcome modal + tour)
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
 * Tour overlay
 * --------------------------------------------------------------------------- */

export interface TourRect { top: number; left: number; width: number; height: number; bottom: number; right: number; }

function readRect(el: Element): TourRect {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, right: r.right };
}

function isDisabledElement(el: Element): boolean {
  const html = el as HTMLElement;
  return (
    html.hasAttribute("disabled") ||
    html.getAttribute("aria-disabled") === "true" ||
    (html as HTMLButtonElement).disabled === true
  );
}

export interface TargetRead {
  key: string;
  el: Element | null;
  shown: boolean;
  disabledReason: string | null;
}

export interface TourMeasure {
  rects: TourRect[];
  anchor: string | null;
  present: string[];
  missing: TargetRead[];
}

export function readTourTargets(
  step: TourStep,
  isMobile: boolean,
  isVisible: (el: Element) => boolean,
): TourMeasure {
  const keys = resolveStepTargets(step, isMobile);
  const results: TargetRead[] = [];
  for (const key of keys) {
    const el = document.querySelector(`[data-tour="${key}"]`);
    if (!el) {
      results.push({ key, el: null, shown: false, disabledReason: "not present in this view" });
      continue;
    }
    if (isDisabledElement(el)) {
      results.push({ key, el, shown: false, disabledReason: "unavailable — no active case" });
      continue;
    }
    if (!isVisible(el)) {
      results.push({ key, el, shown: false, disabledReason: "not visible in this layout" });
      continue;
    }
    results.push({ key, el, shown: true, disabledReason: null });
  }
  const shown = results.filter((r) => r.shown);
  const missing = results.filter((r) => !r.shown);
  return {
    rects: shown.map((r) => readRect(r.el as Element)),
    anchor: shown.length > 0 ? shown[0].key : null,
    present: shown.map((r) => r.key),
    missing: missing.map((r) => ({ key: r.key, el: r.el, shown: false, disabledReason: r.disabledReason })),
  };
}

export interface TourOverlayProps {
  stepIndex: number;
  isMobile: boolean;
  isVisible?: (el: Element) => boolean;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
  onFinish: () => void;
}

export function TourOverlay({ stepIndex, isMobile, isVisible, onBack, onNext, onSkip, onFinish }: TourOverlayProps) {
  const step = TOUR_STEPS[stepIndex];
  const last = stepIndex === TOUR_STEPS.length - 1;
  const cardRef = useRef<HTMLDivElement>(null);
  const [measure, setMeasure] = useState<TourMeasure | null>(null);
  const [cardSize, setCardSize] = useState<{ width: number; height: number } | null>(null);
  const viewport = typeof window !== "undefined"
    ? { w: window.innerWidth, h: window.innerHeight }
    : { w: 1024, h: 768 };
  const reducedMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

  // Re-measure on step change / resize / scroll (throttled via rAF).
  useLayoutEffect(() => {
    if (typeof document === "undefined") return;
    let raf = 0;
    let settle = 0;
    const run = () => {
      const m = readTourTargets(step, isMobile, isVisible ?? defaultVisible);
      setMeasure(m);
      const shownEls = m.present.length
        ? m.present.map((k) => document.querySelector(`[data-tour="${k}"]`) as Element | null).filter(Boolean) as Element[]
        : ([] as Element[]);
      if (shownEls[0]) {
        const r = readRect(shownEls[0]);
        const inView = r.top >= 0 && r.bottom <= (typeof window !== "undefined" ? window.innerHeight : 768);
        if (!inView) {
          shownEls[0].scrollIntoView?.({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
          settle = window.setTimeout(() => {
            const m2 = readTourTargets(step, isMobile, isVisible ?? defaultVisible);
            setMeasure(m2);
            const els2 = m2.present.map((k) => document.querySelector(`[data-tour="${k}"]`) as Element | null).filter(Boolean) as Element[];
            void els2;
          }, reducedMotion ? 0 : 350);
        }
      }
    };
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const m = readTourTargets(step, isMobile, isVisible ?? defaultVisible);
        setMeasure(m);
        void m;
      });
    };
    run();
    window.addEventListener("resize", onScroll);
    window.addEventListener("orientationchange", onScroll);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("orientationchange", onScroll);
      document.removeEventListener("scroll", onScroll, true);
      if (raf) cancelAnimationFrame(raf);
      if (settle) window.clearTimeout(settle);
    };
  }, [step, isMobile, isVisible, reducedMotion]);

  // Measure the card itself once it is rendered.
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      setCardSize((prev) => (prev && Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1 ? prev : { width: rect.width, height: rect.height }));
    }
  }, [stepIndex, measure]);

  useFocusTrap(cardRef, onSkip, true);
  useFocusReturn(cardRef, true);

  // Keep focus on the primary action as the step changes (the Next button is
  // disabled on the last step, where Finish is the primary control).
  useEffect(() => {
    const card = cardRef.current;
    const primary = card?.querySelector<HTMLElement>("[data-focus-primary]");
    primary?.focus();
  }, [stepIndex]);

  const anchorRect = measure?.anchor && measure.rects.length > 0 ? measure.rects[0] : null;

  const cardWidth = Math.min(400, viewport.w - 24);
  const cardHeight = cardSize?.height ?? 260;
  const placement: CSSProperties = cardPlacement(anchorRect, viewport, { width: cardWidth, height: cardHeight });

  const present = measure?.present ?? [];
  const missing = measure?.missing ?? [];

  return (
    <div className="gp-ovl" role="presentation" data-onboarding-tour="true">
      {measure && anchorRect ? (
        <>
          <div className="gp-ovl__band gp-ovl__band--top" style={{ height: Math.max(0, anchorRect.top) }} aria-hidden="true" />
          <div className="gp-ovl__band gp-ovl__band--bottom" style={{ top: anchorRect.bottom, bottom: 0 }} aria-hidden="true" />
          <div className="gp-ovl__band gp-ovl__band--left" style={{ top: anchorRect.top, height: anchorRect.height, width: Math.max(0, anchorRect.left) }} aria-hidden="true" />
          <div className="gp-ovl__band gp-ovl__band--right" style={{ top: anchorRect.top, height: anchorRect.height, left: anchorRect.right, right: 0 }} aria-hidden="true" />
        </>
      ) : (
        <div className="gp-ovl__band gp-ovl__band--scrim" aria-hidden="true" />
      )}

      {measure?.rects.map((r, i) => (
        <div
          key={i}
          className="gp-ovl__hl"
          aria-hidden="true"
          style={{ top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12 }}
        />
      ))}

      <section
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gp-tour-title"
        aria-describedby="gp-tour-body"
        className="gp-dlg"
        tabIndex={-1}
        style={placement}
      >
        <header className="gp-dlg__head">
          <span className="gp-dlg__kicker">{step.kicker}</span>
          <span className="gp-dlg__step" aria-live="polite">Step {stepIndex + 1} of {TOUR_STEPS.length}</span>
        </header>
        <h2 id="gp-tour-title" className="gp-dlg__title">{step.title}</h2>
        <p id="gp-tour-body" className="gp-dlg__body">{step.body}</p>
        {step.notice && <p className="gp-dlg__notice">{step.notice}</p>}

        {present.length === 0 && (
          <p className="gp-dlg__missing" role="note">
            <strong>Not available yet.</strong> {step.noteIfMissing}
          </p>
        )}
        {present.length > 0 && missing.length > 0 && (
          <p className="gp-dlg__missing gp-dlg__missing--minor" role="note">
            <strong>Not available here:</strong>{" "}
            {missing.map((m) => `${m.key} (${m.disabledReason ?? "not available"})`).join("; ")}.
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

function defaultVisible(el: Element): boolean {
  const r = readRect(el as HTMLElement);
  return r.width > 0 && r.height > 0;
}

/** Pure placement logic — exported for tests. Returns inline style for the card. */
export function cardPlacement(
  anchor: TourRect | null,
  viewport: { w: number; h: number },
  card: { width: number; height: number },
): CSSProperties {
  if (!anchor) {
    return { left: Math.max(12, (viewport.w - card.width) / 2), top: Math.max(12, (viewport.h - card.height) / 2), width: card.width };
  }
  const gap = 18;
  const centerX = anchor.left + anchor.width / 2 - card.width / 2;
  const clampedLeft = Math.min(Math.max(12, centerX), viewport.w - card.width - 12);
  const belowTop = anchor.bottom + gap;
  const aboveTop = anchor.top - card.height - gap;
  if (belowTop + card.height <= viewport.h - 16) {
    return { left: clampedLeft, top: belowTop, width: card.width };
  }
  if (aboveTop >= 12) {
    return { left: clampedLeft, top: aboveTop, width: card.width };
  }
  return { left: Math.max(12, (viewport.w - card.width) / 2), top: Math.max(12, (viewport.h - card.height) / 2), width: card.width };
}

/* ---------------------------------------------------------------------------
 * Top-level overlay — single source of truth lives in the shell's
 * useOnboarding instance and is passed down.
 * --------------------------------------------------------------------------- */

export function OnboardingOverlay({ ob, isVisible }: { ob: OnboardingApi; isVisible?: (el: Element) => boolean }) {
  if (ob.phase === "idle") return null;
  if (ob.phase === "welcome") return <WelcomeModal onStart={ob.startTour} onDismiss={ob.dismissWelcome} />;
  return (
    <TourOverlay
      stepIndex={ob.stepIndex}
      isMobile={ob.isMobile}
      isVisible={isVisible}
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

