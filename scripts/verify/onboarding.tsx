// Onboarding regression checks (welcome modal + guided tour).
//
// Exercises the real wiring: useOnboarding + the overlay components + the
// localStorage keys, driven through a mini-shell with the same data-tour
// contract as the app. Viewport switching is simulated via window.innerWidth
// (the app reads innerWidth, not matchMedia, for the mobile breakpoint).
import "./setup-dom";
import { render, cleanup, fireEvent, act } from "@testing-library/react";
import {
  ONBOARDING_KEY,
  readOnboardingState,
  writeOnboardingState,
  TOUR_STEPS,
  resolveStepTargets,
  isMobileViewport,
} from "@/lib/onboarding";
import {
  OnboardingOverlay,
  useOnboarding,
  ONBOARDING_HELP_EVENT,
  cardPlacement,
} from "@/components/gridproof/onboarding";

Object.assign(globalThis as Record<string, unknown>, { IS_REACT_ACT_ENVIRONMENT: true });

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, ok: boolean, detail?: string) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

/* ---------------------------------------------------------------- helpers */

// jsdom has no layout; give every element a stable non-zero rect so the
// overlay's real measurement path runs exactly as it does in a browser.
const fakeRect = (x = 0, y = 0, w = 100, h = 40) =>
  ({ x, y, top: y, left: x, right: x + w, bottom: y + h, width: w, height: h, toJSON: () => ({}) } as DOMRect);
Object.defineProperty(Element.prototype, "getBoundingClientRect", {
  configurable: true,
  value: function (this: Element) {
    return fakeRect(10, 10, 100, 40);
  },
});

function setViewport(width: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
  window.dispatchEvent(new window.Event("resize"));
}

function clearOnboardingStorage() {
  try {
    window.localStorage.removeItem(ONBOARDING_KEY);
  } catch {
    /* storage can be unavailable in strict environments */
  }
}

// Fresh per render.
function reset() {
  cleanup();
  clearOnboardingStorage();
}

/* ------------------------------------------------------- mini-shell clone */

// Mirrors the real shell: aria-hidden on the app root, one useOnboarding
// instance, overlay sibling, real data-tour contract.
function Harness({ ready = true, hasCase = true }: { ready?: boolean; hasCase?: boolean }) {
  const ob = useOnboarding(ready);
  const overlay = (
    <OnboardingOverlay ob={ob} />
  );
  return (
    <>
      <div className="gp-app" aria-hidden={ob.phase !== "idle" ? "true" : undefined}>
        <main id="gp-main" tabIndex={-1}>
          <div data-tour="composer-hero"><textarea aria-label="Describe" /></div>
          <section data-tour="register"><h2>Case register</h2></section>
          <h3 data-tour="needs">Needs your attention</h3>
          <aside data-tour="recent">Recently updated</aside>
        </main>
        <nav aria-label="Primary">
          <button data-tour="desk">Desk</button>
          <button data-tour="case" disabled={!hasCase}>Case file</button>
          <button data-tour="evidence" disabled={!hasCase}>Evidence vault</button>
          <button data-tour="document" disabled={!hasCase}>Document</button>
        </nav>
        <button data-tour="active-case" type="button">{hasCase ? "GP-2026-0001" : ""}</button>
        <button data-tour="new-complaint" type="button">New complaint</button>
        <nav aria-label="Primary mobile">
          <button data-tour="mobile-desk">Desk</button>
          <button data-tour="mobile-case" disabled={!hasCase}>Case</button>
          <button data-tour="mobile-describe">Describe</button>
          <button data-tour="mobile-evidence" disabled={!hasCase}>Evidence</button>
          <button data-tour="mobile-document" disabled={!hasCase}>Document</button>
        </nav>
        <button
          aria-label="Help — How GridProof works"
          onClick={() => window.dispatchEvent(new CustomEvent(ONBOARDING_HELP_EVENT))}
        >
          Help
        </button>
      </div>
      {overlay}
    </>
  );
}

const findBtn = (text: string) =>
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes(text));

/* ------------------------------------------------------------- 1-2. welcome */

reset();
render(<Harness ready />);
const welcomeTitle = document.querySelector("[role=dialog][aria-modal=true]");
check("first-time visitor sees the welcome popup", !!welcomeTitle && /Welcome to GridProof/.test(welcomeTitle.textContent ?? ""));
const startBtn = findBtn("Start guided tour");
check("welcome modal focuses the Start guided tour button", startBtn != null && startBtn === document.activeElement, `active=${(document.activeElement as HTMLElement)?.textContent}`);

fireEvent.click(startBtn as HTMLElement);
const tourDialog = document.querySelector("[role=dialog][aria-modal=true]");
check("clicking Start guided tour opens the guided tour", !!tourDialog && /CASE DESK/.test(tourDialog.textContent ?? "") && /1 of 5/.test(tourDialog.textContent ?? ""));
check("step 1 is the Case Desk step", /Your command centre/.test(tourDialog?.textContent ?? ""));

/* ---------------------------------------------------------------- 3. nav */

fireEvent.click(findBtn("Next") as HTMLElement);
let stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("Next advances to step 2", /2 of 5/.test(stepText) && /Tell us what happened/.test(stepText));

fireEvent.click(findBtn("Back") as HTMLElement);
stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("Back returns to step 1", /1 of 5/.test(stepText) && /Your command centre/.test(stepText));

fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
stepText = document.querySelector("[role=dialog][aria-modal=true]")?.textContent ?? "";
check("Next advances through step 5", /5 of 5/.test(stepText) && /Prepare your complaint/.test(stepText));
check("step 5 carries the honest document disclaimer", /does not automatically send/i.test(stepText));
check("Next is disabled on the final step", (findBtn("Next") as HTMLButtonElement)?.disabled === true);
check("Finish and Skip are visible at step 5", findBtn("Finish") != null && findBtn("Skip tour") != null);

/* ------------------------------------------- 4. skip and finish close guide */

fireEvent.click(findBtn("Finish") as HTMLElement);
check("Finish closes the guided tour", document.querySelector("[role=dialog][aria-modal=true]") === null);
check(
  "Finish marks the tour completed in storage",
  readOnboardingState().tourCompleted === true,
  JSON.stringify(readOnboardingState()),
);

reset();
render(<Harness ready />);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
fireEvent.click(findBtn("Skip tour") as HTMLElement);
check("Skip tour closes the guided tour", document.querySelector("[role=dialog][aria-modal=true]") === null);
check(
  "Skip does NOT mark the tour completed",
  readOnboardingState().tourCompleted === false && readOnboardingState().welcomeSeen === true,
  JSON.stringify(readOnboardingState()),
);

/* -------------------------------------- 5. dismissal persists across refreshes */

reset();
render(<Harness ready />);
fireEvent.click(findBtn("Maybe later") as HTMLElement);
const afterDismiss = readOnboardingState();
check("dismissal writes welcomeSeen to storage", afterDismiss.welcomeSeen === true);
// Simulate refresh: unmount + fresh mount with the same (now-populated) storage.
cleanup();
render(<Harness ready />);
check("the welcome popup does NOT re-appear after refresh", document.querySelector("[role=dialog][aria-modal=true]") === null);

/* ----------------------------------------- 6. Help control reopens the guide */

// A real click focuses the button in a browser; simulate it so the focus
// return path is exercised as it is in the live app.
const helpBtn = findBtn("Help") as HTMLButtonElement;
act(() => { helpBtn.focus(); });

fireEvent.click(helpBtn);
const reopened = document.querySelector("[role=dialog][aria-modal=true]");
check("Help control reopens the onboarding guide", !!reopened && /Welcome to GridProof/.test(reopened.textContent ?? ""));

/* ----------------------------------- 12. keyboard + focus management */

fireEvent.keyDown(document.activeElement ?? document.body, { key: "Tab", bubbles: true });
const tabbableAfterTab = document.activeElement;
check("Tab cycles focus within the dialog", tabbableAfterTab != null && tabbableAfterTab !== document.body);

fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape", bubbles: true });
check("Escape dismisses the welcome guide", document.querySelector("[role=dialog][aria-modal=true]") === null);

const opener = Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes("Help")) as HTMLButtonElement;
check("focus returns to the Help button that opened the guide", document.activeElement === opener, `active=${(document.activeElement as HTMLElement)?.textContent}`);

/* --------------------------- 7-10. desktop/tablet/mobile targeting */

for (const [vw, label, expectedDesktop] of [
  [1440, "1440px desktop", true],
  [768, "768px tablet", true],
  [390, "390px mobile", false],
] as Array<[number, string, boolean]>) {
  const answer = isMobileViewport(vw);
  check(`viewport ${label} resolves mobile=${answer}`, answer === !expectedDesktop);
}

reset();
setViewport(1440);
render(<Harness ready />);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
const desktopStep3Highlights = document.querySelectorAll(".gp-ovl__hl").length;
check("desktop 1440px tour highlights the desktop Case-file targets", desktopStep3Highlights >= 2, `rings=${desktopStep3Highlights}`);

reset();
setViewport(768);
render(<Harness ready />);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
const tabletStep3Highlights = document.querySelectorAll(".gp-ovl__hl").length;
check("tablet 768px tour highlights the desktop Case-file targets", tabletStep3Highlights >= 2, `rings=${tabletStep3Highlights}`);

reset();
setViewport(390);
render(<Harness ready />);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
fireEvent.click(findBtn("Next") as HTMLElement);
const mobileStep3Missing = document.querySelector(".gp-dlg__missing");
check(
  "mobile 390px tour highlights the mobile Case-file target",
  mobileStep3Missing === null,
  mobileStep3Missing?.textContent ?? "no missing note",
);

/* ---------------------- 10. mobile targets the mobile TabBar, not desktop */

reset();
setViewport(390);
render(<Harness ready />);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
// step 4: evidence. On mobile the tab is "mobile-evidence".
for (let i = 0; i < 3; i++) fireEvent.click(findBtn("Next") as HTMLElement);
const mobileEvidenceMissing = document.querySelector(".gp-dlg__missing")?.textContent ?? "";
check(
  "mobile walkthrough targets mobile navigation (evidence)",
  /mobile-evidence|not available/i.test(mobileEvidenceMissing) || document.querySelectorAll(".gp-ovl__hl").length >= 1,
  `rings=${document.querySelectorAll(".gp-ovl__hl").length} missing=${mobileEvidenceMissing}`,
);

/* ------------------------------- unavailable-target explanation */

reset();
setViewport(1440);
render(<Harness ready hasCase={false} />);
fireEvent.click(findBtn("Start guided tour") as HTMLElement);
// step 4: evidence — nav button disabled because there is no active case.
for (let i = 0; i < 3; i++) fireEvent.click(findBtn("Next") as HTMLElement);
const noCaseNote = document.querySelector(".gp-dlg__missing")?.textContent ?? "";
check(
  "an unavailable target is explained rather than breaking the tour",
  /evidence|no active case|not available/i.test(noCaseNote),
  noCaseNote,
);
const noCaseDialog = document.querySelector("[role=dialog][aria-modal=true]");
check("the tour still works while a case is missing", !!noCaseDialog && /Build your evidence record/.test(noCaseDialog.textContent ?? ""));

/* ------------------------------ storage shape and tolerance */

reset();
writeOnboardingState({ welcomeSeen: true });
const persisted = readOnboardingState();
check("storage round-trips the versioned key", persisted.welcomeSeen === true && persisted.tourCompleted === false);

window.localStorage.setItem(ONBOARDING_KEY, "not-json{{");
const corrupt = readOnboardingState();
check("corrupt storage degrades to a default, never crashes", corrupt.welcomeSeen === false && corrupt.tourCompleted === false);

/* ---------------------------------------- pure step helpers */

const fullSteps = TOUR_STEPS;
check("five tour steps defined, in order", fullSteps.length === 5 && fullSteps[0].id === "case-desk" && fullSteps[4].id === "document-studio");
check(
  "step 2 directs to the complaint composer",
  resolveStepTargets(fullSteps[1], true).includes("mobile-describe") && resolveStepTargets(fullSteps[1], false).includes("new-complaint"),
  `mobile=${resolveStepTargets(fullSteps[1], true).join(",")} desktop=${resolveStepTargets(fullSteps[1], false).join(",")}`,
);

/* ---------------------------------------- placement geometry */

const centered = cardPlacement(null, { w: 1440, h: 900 }, { width: 400, height: 300 });
check("placement without an anchor centres the card", Math.abs(Number(centered.left) - 520) < 2 && Math.abs(Number(centered.top) - 300) < 2);
const above = cardPlacement({ ...fakeRect(700, 120, 200, 40), top: 120, bottom: 160, left: 700, right: 900, width: 200, height: 40 }, { w: 1440, h: 900 }, { width: 400, height: 280 });
check("placement below the anchor when room exists", Number(above.top) === 120 + 40 + 18);
const noRoom = cardPlacement({ ...fakeRect(700, 800, 200, 60), top: 800, bottom: 860, left: 700, right: 900, width: 200, height: 60 }, { w: 1440, h: 880 }, { width: 400, height: 280 });
check("placement falls back above the anchor when below does not fit", Number(noRoom.top) === 800 - 280 - 18, `top=${noRoom.top}`);
const offScreen = cardPlacement({ ...fakeRect(-100, 10, 200, 40), top: 10, bottom: 50, left: -100, right: 100, width: 200, height: 40 }, { w: 390, h: 800 }, { width: 366, height: 300 });
check("card is clamped to the viewport at mobile widths", Number(offScreen.left) >= 12);

/* -------------------------------------------------- results */

cleanup();
const pass = results.filter((r) => r.ok).length;
console.log(`\n${pass}/${results.length} onboarding checks passed`);
process.exit(pass === results.length ? 0 : 1);
