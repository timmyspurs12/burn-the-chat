// Onboarding state — welcome modal + guided tour.
//
// Kept deliberately separate from complaint and case state (the GridProvider
// store): this file knows nothing about cases, evidence or documents, and
// touching it can never change user records.
//
// Persistence is a versioned localStorage key so the guide can be revised in
// future releases ("gridproof.onboarding.v2" would start a fresh one).

export const ONBOARDING_VERSION = 1;
export const ONBOARDING_KEY = `gridproof.onboarding.v${ONBOARDING_VERSION}`;

export interface OnboardingState {
  /** Set once the welcome modal has been dismissed (by any means). */
  welcomeSeen: boolean;
  /** Set when the guided tour is finished via its Finish control. */
  tourCompleted: boolean;
}

export function readOnboardingState(): OnboardingState {
  if (typeof window === "undefined") return { welcomeSeen: false, tourCompleted: false };
  try {
    const raw = window.localStorage.getItem(ONBOARDING_KEY);
    if (!raw) return { welcomeSeen: false, tourCompleted: false };
    const parsed = JSON.parse(raw) as Partial<OnboardingState>;
    return {
      welcomeSeen: parsed?.welcomeSeen === true,
      tourCompleted: parsed?.tourCompleted === true,
    };
  } catch {
    return { welcomeSeen: false, tourCompleted: false };
  }
}

export function writeOnboardingState(patch: Partial<OnboardingState>): OnboardingState {
  const next = { ...readOnboardingState(), ...patch };
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(ONBOARDING_KEY, JSON.stringify({ v: ONBOARDING_VERSION, ...next }));
    } catch {
      // Storage full or blocked: the guide still works for this session.
    }
  }
  return next;
}

/* ---------------------------------------------------------------------------
 * Tour steps
 * --------------------------------------------------------------------------- */

export interface TourStep {
  id: string;
  /** Step kicker shown above the title. */
  kicker: string;
  title: string;
  body: string;
  /** Optional honesty notice rendered under the body. */
  notice?: string;
  /** data-tour keys to highlight; desktop and mobile differ where needed. */
  targets: { desktop: string[]; mobile: string[] };
  /**
   * When missing/empty, the card explains why rather than breaking the tour.
   * Missing keys are reported and explorable; this text is only shown when
   * NO target in the list can be shown.
   */
  noteIfMissing: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "case-desk",
    kicker: "CASE DESK",
    title: "Your command centre.",
    body: "This is your Case Desk. See your complaint files, identify cases needing attention and follow recent updates.",
    targets: { desktop: ["register", "needs", "recent"], mobile: ["register", "needs", "recent"] },
    noteIfMissing:
      "The register and recent-activity feed appear on the Case Desk once you have case files. Start a complaint or load sample cases, then continue the tour.",
  },
  {
    id: "start-complaint",
    kicker: "START A COMPLAINT",
    title: "Tell us what happened.",
    body: "Describe your electricity problem in your own words. GridProof uses your description to prepare a structured complaint-intake workspace.",
    targets: { desktop: ["composer-hero", "new-complaint"], mobile: ["composer-hero", "mobile-describe"] },
    noteIfMissing: "The complaint composer is available on the Case Desk.",
  },
  {
    id: "case-file",
    kicker: "CASE FILE",
    title: "Keep everything organised.",
    body: "Open a case to review incident details, your contact history, chronology and next actions. Use the active-case selector to switch between cases.",
    targets: { desktop: ["case", "active-case"], mobile: ["mobile-case", "active-case"] },
    noteIfMissing:
      "The Case file navigation is disabled while there is no active case. Open a case from the Case Desk first — the selector appears once you have case files.",
  },
  {
    id: "evidence-vault",
    kicker: "EVIDENCE VAULT",
    title: "Build your evidence record.",
    body: "Add electricity bills, meter or token receipts, photos, provider messages and other supporting documents. Review each evidence item and keep track of what is missing.",
    notice: "Case information and uploaded files are stored in this browser. They are not synchronised across devices.",
    targets: { desktop: ["evidence"], mobile: ["mobile-evidence"] },
    noteIfMissing:
      "The Evidence vault navigation is disabled while there is no active case. Open a case from the Case Desk first.",
  },
  {
    id: "document-studio",
    kicker: "DOCUMENT STUDIO",
    title: "Prepare your complaint.",
    body: "Use the Document workspace to review and edit a formal complaint drafted from your case information. Complete the review steps and export your document when ready.",
    notice: "GridProof prepares and organises complaints. It does not automatically send them to your electricity provider.",
    targets: { desktop: ["document"], mobile: ["mobile-document"] },
    noteIfMissing:
      "The Document navigation is disabled while there is no active case. Open a case from the Case Desk first.",
  },
];

/** The key of the first step whose targets can be shown (used to stop the tour gracefully). */
export function resolveStepTargets(step: TourStep, isMobile: boolean): string[] {
  return (isMobile ? step.targets.mobile : step.targets.desktop) ?? [];
}

/** Breakpoint matching the app's own mobile tabbar media query. */
export const MOBILE_BREAKPOINT_PX = 720;

export function isMobileViewport(viewportWidth: number): boolean {
  return viewportWidth <= MOBILE_BREAKPOINT_PX;
}
