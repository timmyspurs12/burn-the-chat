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
 * Tour steps — each step navigates to a real workspace
 * --------------------------------------------------------------------------- */

/** The workspaces the tour can show. Only the Case Desk and the intake intake
 * workspace are reachable without a case to show. */
export type TourWorkspace = "desk" | "intake" | "case" | "evidence" | "document";

export interface TourStep {
  id: string;
  /** Step kicker shown above the title. */
  kicker: string;
  title: string;
  body: string;
  /** Optional honesty notice rendered under the body. */
  notice?: string;
  /** Which workspace this step navigates to. */
  workspace: TourWorkspace;
  /** True when the step needs an active case to render. */
  requiresCase: boolean;
  /**
   * Explains what is missing when the step needs a case and one is not
   * available. Also used to describe why the workspace is empty.
   */
  noteIfMissing: string;
  /** Intent utterance used when this step opens a workspace (intake only). */
  intent?: { utterance: string; reason: string };
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "case-desk",
    kicker: "CASE DESK",
    title: "Your command centre.",
    body: "This is your Case Desk. See your complaint files, identify cases that need your attention and follow recent updates.",
    workspace: "desk",
    requiresCase: false,
    noteIfMissing: "The Case Desk shows every complaint file you have.",
  },
  {
    id: "start-complaint",
    kicker: "START A COMPLAINT",
    title: "Tell us what happened.",
    body: "Describe your electricity problem in your own words. GridProof uses your description to prepare a structured complaint-intake workspace.",
    workspace: "intake",
    requiresCase: false,
    noteIfMissing: "The complaint composer is available on the Case Desk.",
    intent: {
      utterance: "Describe the electricity problem at my premises",
      reason: "Showing the new-complaint intake workspace.",
    },
  },
  {
    id: "case-file",
    kicker: "CASE FILE",
    title: "Keep everything organised.",
    body: "Open a case to review incident details, your contact history, chronology and next actions. Use the active-case selector to switch between cases.",
    workspace: "case",
    requiresCase: true,
    noteIfMissing:
      "The Case file workspace is shown once there is a case to review. Open a case from the Case Desk first, then continue the tour.",
    intent: {
      utterance: "Open my case",
      reason: "Showing the active case file.",
    },
  },
  {
    id: "evidence-vault",
    kicker: "EVIDENCE VAULT",
    title: "Build your evidence record.",
    body: "Add electricity bills, meter or token receipts, photos, provider messages and other supporting documents. Review each evidence item and keep track of what is missing.",
    notice: "Case information and uploaded files are stored in this browser. They are not synchronised across devices.",
    workspace: "evidence",
    requiresCase: true,
    noteIfMissing:
      "The Evidence vault is shown for a case. Open a case from the Case Desk first, then continue the tour.",
    intent: {
      utterance: "Open the evidence vault",
      reason: "Showing the evidence vault.",
    },
  },
  {
    id: "document-studio",
    kicker: "DOCUMENT STUDIO",
    title: "Prepare your complaint.",
    body: "Use the Document workspace to review and edit a formal complaint drafted from your case information. Complete the review steps and export your document when ready.",
    notice: "GridProof prepares and organises complaints. It does not automatically send them to your electricity provider.",
    workspace: "document",
    requiresCase: true,
    noteIfMissing:
      "The Document workspace is shown for a case. Open a case from the Case Desk first, then continue the tour.",
    intent: {
      utterance: "Prepare my complaint",
      reason: "Showing the complaint-draft workspace.",
    },
  },
];

/** Whether the step needs a case to be open to demonstrate (Case Desk and new-complaint intake do not). */
export function stepNeedsCase(step: TourStep): boolean {
  return step.requiresCase;
}

/** Breakpoint matching the app's own mobile tabbar media query. */
export const MOBILE_BREAKPOINT_PX = 720;

export function isMobileViewport(viewportWidth: number): boolean {
  return viewportWidth <= MOBILE_BREAKPOINT_PX;
}
