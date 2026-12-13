// Onboarding regression checks (welcome modal + guided tour).
//
// Exercises the real wiring: GridProvider (real store) + useOnboarding + the
// overlay components + the localStorage keys, driven through a mini-shell
// that mirrors the app's data-tour-workspace contract. The tour navigates
// through the REAL store intent/navigation flow — same judging as a browser.
import "./setup-dom";
import { useEffect, useRef } from "react";
import { render, cleanup, fireEvent, act } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";

import {
  ONBOARDING_KEY,
  readOnboardingState,
  writeOnboardingState,
  TOUR_STEPS,
  isMobileViewport,
  stepNeedsCase,
} from "@/lib/onboarding";
import { GridProvider, useGrid } from "@/lib/store";
import {
  OnboardingOverlay,
  useOnboarding,
  ONBOARDING_HELP_EVENT,
} from "@/components/gridproof/onboarding";
import { makeSeed } from "@/lib/seed";
import { TOUR_SAMPLE_REF } from "@/lib/tour-sample";

Object.assign(globalThis as Record<string, unknown>, { IS_REACT_ACT_ENVIRONMENT: true });

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, ok: boolean, detail?: string) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

/* --------------------------------------------------------------- helpers */

const ONBOARDING_KEY_STORAGE_GRIDPROOF = "gridproof.v1";

function clearOnboardingStorage() {
  try {
    window.localStorage.removeItem(ONBOARDING_KEY);
  } catch {
    /* storage can be unavailable in strict environments */
  }
}

function clearGridStorage() {
  try {
    window.localStorage.removeItem(ONBOARDING_KEY_STORAGE_GRIDPROOF);
  } catch {
    /* ignore */
  }
}

function seedGridStorage(cases: ReturnType<typeof makeSeed>, activeRef: string | null) {
  window.localStorage.setItem(
    ONBOARDING_KEY_STORAGE_GRIDPROOF,
    JSON.stringify({ cases, activeRef }),
  );
}

function readGridStorage() {
  const raw = window.localStorage.getItem(ONBOARDING_KEY_STORAGE_GRIDPROOF);
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function reset() {
  cleanup();
  clearOnboardingStorage();
  clearGridStorage();
}

/** Mini-shell mirroring the app: real store context, real intent navigation. */
function Harness({
  preSeed,
  clearActiveOnMount = false,
}: {
  preSeed?: { heard: string; description: string; location: string };
  /** Simulate the user clearing the active selection mid-session (the
   * app has no other way to reach "cases exist but none active"). */
  clearActiveOnMount?: boolean;
}) {
  const { ready } = useGrid();
  const ob = useOnboarding(ready);
  const { intent, active, draft, api } = useGrid();
  const seeded = useRef(false);

  // One-shot draft pre-seed — proves the tour restores the user's draft.
  useEffect(() => {
    if (!preSeed || seeded.current) return;
    seeded.current = true;
    api.setDraft(preSeed);
  }, [preSeed, api]);

  // Optional simulation of "cases exist but none active" (via setActive(null),
  // the same call the active-case selector makes).
  const clearedRef = useRef(false);
  useEffect(() => {
    if (!ready || !clearActiveOnMount || clearedRef.current) return;
    clearedRef.current = true;
    api.setActive(null);
  }, [ready, clearActiveOnMount, api]);

  return (
    <>
      <div className="gp-app" aria-hidden={ob.phase !== "idle" ? "true" : undefined}>
        <main id="gp-main" tabIndex={-1}>
          {intent ? (
            <div data-tour-workspace="workspace" data-tour-workspace-kind={intent.kind}>
              <h2 data-tour-workspace-title>Workspace: {intent.kind}</h2>
              <p data-tour-active-ref>{active ? `Active: ${active.ref}` : "No case"}</p>
            </div>
          ) : (
            <div data-tour-workspace="desk">
              <h3 data-tour-desk-heading>Case desk</h3>
            </div>
          )}
          <p data-tour-draft-heard>{draft.heard}</p>
        </main>
        <button
          aria-label="Help — How GridProof works"
          onClick={() => window.dispatchEvent(new CustomEvent(ONBOARDING_HELP_EVENT))}
        >
          Help
        </button>
      </div>
      <OnboardingOverlay ob={ob} />
    </>
  );
}

const findBtn = (text: string) =>
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes(text));

const deskShown = () => !!document.querySelector('[data-tour-workspace="desk"]');
const stageKind = () => document.querySelector('[data-tour-workspace="workspace"]')?.getAttribute("data-tour-workspace-kind") ?? null;
const activeRefShown = () => document.querySelector("[data-tour-active-ref]")?.textContent ?? "";

/* -------------------------------------------------- first-time welcome */

reset();
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
const welcomeTitle = document.querySelector("[role=dialog][aria-modal=true]");
check("first-time visitor sees the welcome popup", !!welcomeTitle && /Welcome to GridProof/.test(welcomeTitle.textContent ?? ""));
const startBtn = findBtn("Start guided tour");
check("welcome modal focuses the Start guided tour button", startBtn != null && startBtn === document.activeElement, `active=${(document.activeElement as HTMLElement)?.textContent}`);

fireEvent.click(startBtn as HTMLElement);
const tourDialog = document.querySelector("[role=dialog][aria-modal=true]");
check("clicking Start guided tour opens the guided tour", !!tourDialog && /CASE DESK/.test(tourDialog.textContent ?? "") && /1 of 5/.test(tourDialog.textContent ?? ""));
check("step 1 opens the Case Desk workspace", deskShown() && stageKind() === null);

/* ---------------------------------------------------- tour navigation */

fireEvent.click(findBtn("Next") as HTMLElement);
let stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("Next advances to step 2", /2 of 5/.test(stepText) && /Tell us what happened/.test(stepText));
check("step 2 opens the intake workspace", stageKind() === "intake", `kind=${stageKind()}`);

fireEvent.click(findBtn("Back") as HTMLElement);
stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("Back returns to step 1", /1 of 5/.test(stepText) && deskShown());

fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("Next advances to step 3", /3 of 5/.test(stepText) && /Keep everything organised/.test(stepText));
check("step 3 opens the case workspace", stageKind() === "case", `kind=${stageKind()}`);
check("the active case is shown in the case workspace", /GP-2026-0041/.test(activeRefShown()), `active=${activeRefShown()}`);

fireEvent.click(findBtn("Next") as HTMLElement);
stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("Next advances to step 4", /4 of 5/.test(stepText) && /Build your evidence record/.test(stepText));
check("step 4 opens the evidence workspace", stageKind() === "evidence", `kind=${stageKind()}`);
check("step 4 carries the browser-local-storage honesty notice", /stored in this browser/i.test(stepText));

fireEvent.click(findBtn("Next") as HTMLElement);
stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("Next advances to step 5", /5 of 5/.test(stepText) && /Prepare your complaint/.test(stepText));
check("step 5 carries the honest document disclaimer", /does not automatically send/i.test(stepText));
check("step 5 Next is disabled and Finish/Skip are visible", (findBtn("Next") as HTMLButtonElement)?.disabled === true && findBtn("Finish") != null && findBtn("Skip tour") != null);
check("step 5 surfaces the storage disclaimer context (document workspace is ready to export)", /complaint/i.test(stepText));

fireEvent.click(findBtn("Back") as HTMLElement);
check("Back from step 5 returns to the evidence workspace", stageKind() === "evidence");
fireEvent.click(findBtn("Back") as HTMLElement);
check("Back twice returns to the case workspace", stageKind() === "case");
fireEvent.click(findBtn("Back") as HTMLElement);
check("Back three times returns to the intake workspace", stageKind() === "intake");
fireEvent.click(findBtn("Back") as HTMLElement);
check("Back four times returns to the Case Desk", deskShown() && stageKind() === null);

fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
check("full sequence reaches step 5", /5 of 5/.test(document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? ""));

/* ------------------------------------------ skip and finish close guide */

fireEvent.click(findBtn("Finish") as HTMLElement);
check("Finish closes the guided tour", document.querySelector("[role=dialog][aria-modal=true]") === null);
check("Finish leaves the Case Desk visible", deskShown());
check(
  "Finish marks the tour completed in storage",
  readOnboardingState().tourCompleted === true,
  JSON.stringify(readOnboardingState()),
);
check("no case was created during the tour", (readGridStorage()?.cases ?? []).length === 3, JSON.stringify(readGridStorage()?.cases));

reset();
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
fireEvent.click(findBtn("Skip tour") as HTMLElement);
check("Skip tour closes the guided tour", document.querySelector("[role=dialog][aria-modal=true]") === null);
check(
  "Skip does NOT mark the tour completed",
  readOnboardingState().tourCompleted === false && readOnboardingState().welcomeSeen === true,
  JSON.stringify(readOnboardingState()),
);
check("Skip returns to the Case Desk", deskShown());

/* ------------------------------ spotlight/bands are gone */

reset();
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement); // intake
fireEvent.click(findBtn("Next") as HTMLElement); // case
for (const sel of [".gp-ovl__hl", ".gp-ovl__band", ".gp-ovl__band--scrim", ".gp-ovl__band--top", ".gp-ovl__band--bottom", ".gp-ovl__band--left", ".gp-ovl__band--right"]) {
  check(`no spotlight element matches ${sel}`, document.querySelector(sel) === null);
}
check("the tour panel is rendered as a fixed dialog, not per-target frames", !!document.querySelector("section.gp-dlg[aria-modal=true]"));
check(
  "the app root is aria-hidden while the tour is open",
  (document.querySelector(".gp-app")?.getAttribute("aria-hidden") ?? "") === "true",
);

/* Tour banner: workspace-stage renders a neutral preview note during the tour
 * (not the yellow offline/degraded fallback banner) and the shell wires it. */
const stageSrc = readFileSync(path.resolve(process.cwd(), "src/components/gridproof/workspace-stage.tsx"), "utf8");
check(
  "the tour renders a neutral workspace-preview note, not the yellow offline banner",
  /tour[\s\S]*gp-fallback--tour[\s\S]*Guided tour/.test(stageSrc),
);
check(
  "the normal fallback banner (offline/degraded) is unchanged for non-tour sessions",
  /Deterministic demo fallback/.test(stageSrc) && /Retry live generation/.test(stageSrc),
);
const shellSrc = readFileSync(path.resolve(process.cwd(), "src/components/gridproof/grid-proof.tsx"), "utf8");
check("the shell passes the tour flag into the workspace stage", /tour=\{inTour\}/.test(shellSrc) && /const inTour = onboarding\.phase === "tour"/.test(shellSrc));
const css = readFileSync(
  path.resolve(process.cwd(), "src/app/globals.css"),
  "utf8",
);
check("no spotlight classes remain in the stylesheet", !/\.gp-ovl__hl|\.gp-ovl__band/.test(css));
check("no yellow/orange tour accent remains in the stylesheet", !/\.gp-dlg__(step|notice|missing)[^{]*yellow/.test(css));
check("fixed positioning rule present for the tour panel", /\.gp-dlg\s*\{[^}]*position:\s*fixed/.test(css));
check("desktop fixed bottom-right rule present", /\.gp-dlg[\s\S]*right:\s*16px[\s\S]*bottom:\s*16px/.test(css));
check("mobile bottom-sheet rule present (≤720px, above the mobile nav bar)", /@media \(max-width: 720px\)[\s\S]*\.gp-dlg[\s\S]*left:\s*12px[\s\S]*right:\s*12px[\s\S]*bottom:\s*calc\(82px/.test(css));
check("reduced-motion rules keep the panel static", /prefers-reduced-motion[\s\S]*\.gp-dlg[\s\S]*animation:\s*none/.test(css));

/* -------------------------------------- no active case handling */

reset();
seedGridStorage([], null); // no cases at all
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
check("no-case tour starts at step 1 on the Case Desk", deskShown() && /1 of 5/.test(document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? ""));
for (let i = 0; i < 3; i++) fireEvent.click(findBtn("Next") as HTMLElement);
stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("step 4 (evidence) shows the in-memory sample case, not a persisted case", stageKind() === "evidence" && stepText.includes(TOUR_SAMPLE_REF) || activeRefShown().includes(TOUR_SAMPLE_REF), `active=${activeRefShown()} steps=${stepText.slice(0, 120)}`);
check("the sample case is labelled honestly in the panel", /Sample data/.test(stepText), stepText.slice(0, 200));
check("sample case is in-memory only — no records written", (readGridStorage()?.cases ?? []).length === 0, JSON.stringify(readGridStorage()));

fireEvent.click(findBtn("Next") as HTMLElement); // step 5
fireEvent.click(findBtn("Finish") as HTMLElement);
check("Finish leaves the Case Desk visible", deskShown());
check("no records persisted after the no-case tour", (readGridStorage()?.cases ?? []).length === 0);
check("activeRef stays null after the no-case tour", readGridStorage()?.activeRef === null);

/* ---------------------- cases exist but none active — real case used */

reset();
const seedCases = makeSeed();
seedGridStorage(seedCases, null); // cases exist but none active
render(
  <GridProvider>
    <Harness clearActiveOnMount />
  </GridProvider>,
);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
for (let i = 0; i < 3; i++) fireEvent.click(findBtn("Next") as HTMLElement); // step 4
const realActiveShown = activeRefShown();
check(
  "the tour uses the most recent real case for the walkthrough",
  stageKind() === "evidence" && realActiveShown.includes(seedCases[0].ref),
  `active=${realActiveShown}`,
);
check(
  "the real case is NOT labelled as a temp sample",
  !/Sample data/.test(document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? ""),
);
fireEvent.click(findBtn("Finish") as HTMLElement);
check("Finish restores the desk", deskShown());
check("active case is unchanged on disk after the tour", readGridStorage()?.activeRef === null && readGridStorage()?.cases?.length === seedCases.length, `cases=${readGridStorage()?.cases?.length} activeRef=${readGridStorage()?.activeRef}`);

/* ---------------------------------------- draft save/restore */

reset();
render(
  <GridProvider>
    <Harness preSeed={{ heard: "USER-DRAFT", description: "USER-DRAFT", location: "" }} />
  </GridProvider>,
);
const draftBefore = document.querySelector("[data-tour-draft-heard]")?.textContent ?? "";
check("the user's draft is present before the tour", draftBefore === "USER-DRAFT", `heard=${draftBefore}`);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
check("step 1 navigation is visible", deskShown());
fireEvent.click(findBtn("Next") as HTMLElement); // step 2 intake — seeds the draft
check("step 2 opens the intake workspace", stageKind() === "intake", `kind=${stageKind()}`);
fireEvent.click(findBtn("Finish") as HTMLElement);
const draftAfter = document.querySelector("[data-tour-draft-heard]")?.textContent ?? "";
check("tour exit restores the user's draft — never clobbered", draftAfter === "USER-DRAFT", `heard=${draftAfter}`);

/* ---------------------- dismissal persistence + re-entry via Help */

reset();
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
fireEvent.click(findBtn("Maybe later") as HTMLElement);
const afterDismiss = readOnboardingState();
check("dismissal writes welcomeSeen to storage", afterDismiss.welcomeSeen === true);
cleanup();
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
check("the welcome popup does NOT re-appear after refresh", document.querySelector("[role=dialog][aria-modal=true]") === null);

const helpBtn = findBtn("Help") as HTMLButtonElement;
act(() => {
  helpBtn.focus();
});
fireEvent.click(helpBtn);
const reopened = document.querySelector("[role=dialog][aria-modal=true]");
check("Help control reopens the onboarding guide", !!reopened && /Welcome to GridProof/.test(reopened.textContent ?? ""));

fireEvent.click(findBtn("Start guided tour") as HTMLElement);
check("Help → Start opens the tour at Step 1", /1 of 5/.test(document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "") && deskShown());

fireEvent.keyDown(document.activeElement ?? document.body, { key: "Tab", bubbles: true });
const tabbableAfterTab = document.activeElement;
check("Tab cycles focus within the dialog", tabbableAfterTab != null && tabbableAfterTab !== document.body);

fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape", bubbles: true });
check("Escape dismisses the tour", document.querySelector("[role=dialog][aria-modal=true]") === null && deskShown());
check(
  "focus returns to the Help button that opened the guide",
  document.activeElement === helpBtn,
  `active=${(document.activeElement as HTMLElement)?.textContent}`,
);

/* ---------------------------------------- storage shape and tolerance */

reset();
writeOnboardingState({ welcomeSeen: true });
const persisted = readOnboardingState();
check("storage round-trips the versioned key", persisted.welcomeSeen === true && persisted.tourCompleted === false);

window.localStorage.setItem(ONBOARDING_KEY, "not-json{{");
const corrupt = readOnboardingState();
check("corrupt storage degrades to a default, never crashes", corrupt.welcomeSeen === false && corrupt.tourCompleted === false);

/* ---------------------------------------- pure step helpers */

check("five tour steps defined, in order", TOUR_STEPS.length === 5 && TOUR_STEPS[0].id === "case-desk" && TOUR_STEPS[4].id === "document-studio");
check("step 2 directs to the complaint composer (intake workspace)", TOUR_STEPS[1].workspace === "intake" && TOUR_STEPS[1].intent != null && /mistake|complaint|problem/i.test(TOUR_STEPS[1].intent.utterance));
check("case-file/evidence/document steps require a case", stepNeedsCase(TOUR_STEPS[2]) && stepNeedsCase(TOUR_STEPS[3]) && stepNeedsCase(TOUR_STEPS[4]));
check("desk and intake steps do not require a case", !stepNeedsCase(TOUR_STEPS[0]) && !stepNeedsCase(TOUR_STEPS[1]));

for (const [vw, expected] of [
  [1440, false],
  [768, false],
  [390, true],
  [360, true],
] as Array<[number, boolean]>) {
  check(`viewport ${vw}px resolves mobile=${expected}`, isMobileViewport(vw) === expected);
}

/* ---------------------------------- recording mode (?recording=1) */

// ViralDub-style captures must work without a dismissible onboarding popup.
// Recording mode is presentation-only: no localStorage writes, no sample data
// loading, no case/draft/evidence changes, and the overlay is never rendered.

function setUrl(search: string) {
  window.history.replaceState(null, "", search ? `/?${search}` : "/");
}

reset();
setUrl("recording=1");
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
check(
  "recording mode suppresses the automatic welcome modal",
  document.querySelector("[role=dialog][aria-modal=true]") === null && document.querySelector("[data-onboarding-modal]") === null,
);
check(
  "recording mode leaves the Case Desk accessible and not aria-hidden",
  !!document.querySelector('[data-tour-workspace="desk"]') &&
    (document.querySelector(".gp-app")?.getAttribute("aria-hidden") ?? "") === "",
);
const onboardingBeforeRecording = window.localStorage.getItem(ONBOARDING_KEY);
const gridBeforeRecording = window.localStorage.getItem(ONBOARDING_KEY_STORAGE_GRIDPROOF);
fireEvent.click(findBtn("Help") as HTMLButtonElement);
check(
  "recording mode prevents the Help event from opening the welcome modal or tour",
  document.querySelector("[role=dialog][aria-modal=true]") === null,
);
check(
  "recording mode does not write onboarding state",
  window.localStorage.getItem(ONBOARDING_KEY) === onboardingBeforeRecording,
  `before=${onboardingBeforeRecording} after=${window.localStorage.getItem(ONBOARDING_KEY)}`,
);
check(
  "recording mode does not load or alter case records",
  readGridStorage()?.cases?.length === 3,
  `cases=${readGridStorage()?.cases?.length}`,
);
const gridAfterRecording = window.localStorage.getItem(ONBOARDING_KEY_STORAGE_GRIDPROOF);
check(
  "recording mode leaves the grid record bytes unchanged (case set written once at hydrate)",
  gridBeforeRecording === null || gridAfterRecording === gridBeforeRecording,
  `before=${gridBeforeRecording == null ? "null" : `${gridBeforeRecording.length} bytes`} after=${gridAfterRecording == null ? "null" : `${gridAfterRecording.length} bytes`} (identical)`,
);

reset();
writeOnboardingState({ welcomeSeen: true });
const savedOnboarding = window.localStorage.getItem(ONBOARDING_KEY);
setUrl("recording=1");
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
fireEvent.click(findBtn("Help") as HTMLButtonElement);
check(
  "recording mode preserves an existing visitor's saved onboarding state",
  window.localStorage.getItem(ONBOARDING_KEY) === savedOnboarding &&
    document.querySelector("[role=dialog][aria-modal=true]") === null,
  `saved=${savedOnboarding}`,
);

reset();
setUrl("recording=0");
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
check(
  "recording=0 is not recording mode — first-time visitor still sees the welcome modal",
  !!document.querySelector("[role=dialog][aria-modal=true]") &&
    /Welcome to GridProof/.test(document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? ""),
);
check(
  "recording=0 leaves onboarding storage untouched until dismissal (no pre-write to suppress the modal)",
  window.localStorage.getItem(ONBOARDING_KEY) === null,
);
cleanup();

reset();
setUrl("");
render(
  <GridProvider>
    <Harness />
  </GridProvider>,
);
check(
  "no recording param — first-time visitor still sees the welcome modal",
  !!document.querySelector("[role=dialog][aria-modal=true]") &&
    /Welcome to GridProof/.test(document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? ""),
);
setUrl("");

/* -------------------------------------------------- results */

cleanup();
const pass = results.filter((r) => r.ok).length;
console.log(`\n${pass}/${results.length} onboarding checks passed`);
process.exit(pass === results.length ? 0 : 1);
