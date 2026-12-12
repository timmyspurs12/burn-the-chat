// Mobile responsive regression checks — GridProof's header + bottom tabbar.
//
// Two layers of checks:
//   1. The real <TopBar> / <MobileTabBar> components rendered inside a real
//      GridProvider over a jsdom DOM (no mocks, no store surgery) — brand,
//      Help, New Complaint, the two selectors and all five tab actions.
//   2. The CSS source itself: the two-row header layout, the tab bar's
//      minmax(0, 1fr) columns, ellipsis labels, and the absence of the old
//      body overflow-x: hidden cosmetic patch. jsdom does not apply media
//      queries, so the layout contract is verified lexically (this is the
//      honest proxy for "the mobile rules exist and are correct").
import "./setup-dom";
import { render, fireEvent, cleanup, act } from "@testing-library/react";
import { GridProvider, useGrid } from "@/lib/store";
import { TopBar } from "@/components/gridproof/top-bar";
import { MobileTabBar } from "@/components/gridproof/mobile-tab-bar";
import { MODEL_OPTIONS, DEFAULT_MODEL } from "@/lib/models";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ONBOARDING_HELP_EVENT } from "@/components/gridproof/onboarding";

Object.assign(globalThis as Record<string, unknown>, { IS_REACT_ACT_ENVIRONMENT: true });

// ---------------------------------------------------------------- fixtures

type Store = ReturnType<typeof useGrid>;
// Property assignment on an object so TS never narrows the binding to null.
const store = { current: null as Store | null };

const cssText = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

const block = (media: number): string => {
  // Concatenate every @media block at this breakpoint (incl. compound
  // queries like "(max-width: 1179px) and (min-width: 721px)") — the app
  // defines layout rules in several places (layout, empty state, onboarding).
  const re = new RegExp(`@media [^{]*max-width: ${media}px[^{]*\\{([\\s\\S]*?)\\n\\}`, "g");
  let out = "";
  let m: RegExpExecArray | null;
  while ((m = re.exec(cssText)) !== null) out += m[1];
  return out;
};
const mob = block(720);
const tight = block(1399);   // 1180–1399px single-row, tightened
const twoRow = block(1179);  // 721–1179px deliberate two-row
const baseBlock = (sel: string): string => {
  const m = cssText.match(new RegExp(`${sel}\\s*\\{([^}]*)\\}`));
  return m?.[1] ?? "";
};

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, ok: boolean, detail?: string) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

function renderHeader(sheet = false, spy?: () => void) {
  const Probe = () => {
    store.current = useGrid();
    return null;
  };
  const utils = render(
    <GridProvider>
      <Probe />
      <TopBar model={DEFAULT_MODEL} onModelChange={() => undefined} />
      <MobileTabBar sheet={sheet} onDescribeToggle={spy ?? (() => undefined)} />
    </GridProvider>,
  );
  return utils;
}

const frame = (q: (c: HTMLElement) => boolean) => {
  // Iterate the whole document tree — jsdom renders into document.body via
  // testing-library's default container.
  const all: Element[] = [];
  document.querySelectorAll("*").forEach((el) => all.push(el));
  return all.find((el) => q(el as HTMLElement)) ?? null;
};

/* =============================================================== CSS layout */

check(
  "body does not hide overflow (no overflow-x: hidden)",
  !/overflow-x:\s*hidden/.test(cssText),
);
check(
  "≥1400px base: original desktop navbar — no wrap, no icon-only collapse, labels kept",
  !/\.gp-top\s*\{[^}]*flex-wrap:\s*wrap/.test(baseBlock("\\\\.gp-top")) &&
    !/\.gp-navtab\s+span\s*\{\s*display:\s*none/.test(cssText) &&
    !/\.gp-casechip select\s*\{[^}]*max-width/.test(baseBlock("\\\\.gp-casechip select")) &&
    !/\.gp-modelchip select\s*\{[^}]*max-width/.test(baseBlock("\\\\.gp-modelchip select")),
);
check(
  "1180–1399px: original single-row kept, spacing tightened, labels visible",
  /\.gp-top\s*\{[^}]*gap:\s*16px/.test(tight) &&
    /\.gp-brand__word\s*\{[^}]*font-size:\s*15px/.test(tight) &&
    !/\.gp-navtab\s+span\s*\{\s*display:\s*none/.test(tight) &&
    !/\.gp-newbtn\s+span\s*\{\s*display:\s*none/.test(tight),
);
check(
  "1180–1399px: selectors bounded with ellipsis, not removed",
  /max-width:\s*150px/.test(tight) &&
    /overflow:\s*hidden; text-overflow:\s*ellipsis/.test(tight) &&
    /\.gp-casechip,\s*\.gp-modelchip\s*\{[^}]*min-width:\s*0/.test(tight),
);
check(
  "721–1179px: deliberate two-row layout — row 1 brand + tabs, row 2 right cluster full width",
  /\.gp-top\s*\{[^}]*flex-wrap:\s*wrap/.test(twoRow) && /\.gp-top__right\s*\{[^}]*width:\s*100%/.test(twoRow) && /\.gp-top__right\s*\{[^}]*border-top:\s*1px dashed/.test(twoRow) && !/\.gp-navtab\s+span\s*\{\s*display:\s*none/.test(twoRow),
);
check(
  "mobile ≤720px: original single-row arrangement (no wrap; desktop nav retired for the tab bar)",
  /\.gp-top\s*\{[^}]*flex-wrap:\s*nowrap/.test(mob) &&
    /\.gp-tabs-nav\s*\{[^}]*display:\s*none/.test(mob) &&
    !/\.gp-navtab\s+span\s*\{\s*display:\s*none/.test(mob),
);
check(
  "mobile ≤720px: selectors can shrink and truncate long values with ellipsis",
  /\.gp-casechip\s*\{[^}]*min-width:\s*0/.test(mob) && /\.gp-modelchip\s*\{[^}]*min-width:\s*0/.test(mob) && /\.gp-casechip select\s*\{[^}]*text-overflow:\s*ellipsis/.test(mob) && /\.gp-modelchip select\s*\{[^}]*text-overflow:\s*ellipsis/.test(mob),
);
check(
  "mobile ≤720px: decorative kicker hidden, selectors labelled for AT instead",
  /\.gp-casechip__k\s*\{[^}]*display:\s*none/.test(mob) &&
    /\.gp-casechip select\s*\{[^}]*min-width:\s*0/.test(mob),
);
check(
  "mobile 720px: tab bar uses 5 minmax(0, 1fr) columns",
  /\.gp-tabbar\s*\{[^}]*repeat\(5,\s*minmax\(0,\s*1fr\)\)/.test(mob) && !/repeat\(5,\s*1fr\)/.test(cssText),
);
check(
  "mobile 720px: tab buttons cannot expand the page",
  /\.gp-tabbar button\s*\{[^}]*min-width:\s*0/.test(mob),
);
check(
  "mobile 720px: tab labels truncate instead of overflowing",
  /\.gp-tabbar__label\s*\{[^}]*text-overflow:\s*ellipsis/.test(mob) && /\.gp-tabbar__label\s*\{[^}]*white-space:\s*nowrap/.test(mob),
);
check(
  "mobile 720px: touch targets stay ≥ 44px tall",
  /\.gp-tabbar button\s*\{[^}]*min-height:\s*52px/.test(mob) && /\.gp-tabbar__ask-circle\s*\{[^}]*(?:width|height):\s*44px/.test(mob),
);
check("mobile 720px: decorative hero blob cannot overflow the viewport", /\.gp-desk__blob\s*\{[^}]*right:\s*0/.test(mob));
check("base: hero dots stay within the viewport", /\.gp-desk__dots\s*\{[^}]*width:\s*min\(420px,\s*100%\)/.test(cssText));
check("mobile: empty-state sticker stays inside its folder", /\.gp-empty__sticker\s*\{[^}]*right:\s*6px/.test(cssText));
check(
  "mobile: dock clears the tab bar",
  /\.gp-dock\s*\{[^}]*bottom:\s*calc\(74px/.test(mob),
);
check(
  "desktop sticky header kept",
  /\.gp-top\s*\{[^}]*position:\s*sticky/.test(cssText),
);
check(
  "mobile: sticky/floating bottom tab bar keeps its own <nav>",
  /\.gp-tabbar\s*\{[^}]*position:\s*fixed/.test(mob),
);

/* ========================================================= TopBar behavior */

act(() => { /* flush mount */ });
renderHeader();
// default hydration seeds sample cases (no localStorage in jsdom)
const brand = frame((c) => c.classList.contains("gp-brand")) as HTMLButtonElement;
check("TopBar renders the brand with an accessible name", brand != null && brand.getAttribute("aria-label") === "GridProof — go to Case Desk" && /GRID/.test(brand.textContent ?? ""));

const tabs = Array.from(document.querySelectorAll(".gp-navtab")) as HTMLButtonElement[];
check("TopBar renders the 4 primary desktop tabs", tabs.length === 4, tabs.map((t) => t.textContent).join(" | "));
check(
  "desktop tabs carry their visible labels + data-tour contracts",
  tabs.map((t) => t.textContent?.trim() ?? "").join("|") === "Case Desk|Case file|Evidence vault|Document" &&
    tabs.map((t) => t.getAttribute("data-tour")).join("|") === "desk|case|evidence|document",
);

const caseSelect = frame((c) => c.getAttribute("aria-label") === "Active case") as HTMLSelectElement;
check("case selector is present and labelled", caseSelect != null && caseSelect.tagName === "SELECT");
const caseOptions = caseSelect ? Array.from(caseSelect.options) : [];
check(
  "case selector lists every hydrated case",
  caseOptions.length === (store.current?.cases.length ?? 0) && caseOptions.length > 0,
  `options=${caseOptions.length}, cases=${store.current?.cases.length}`,
);

const modelSelect = frame((c) => c.getAttribute("aria-label") === "Model used for generation") as HTMLSelectElement;
check("model selector is present and labelled", modelSelect != null, `found=${!!modelSelect}`);
check(
  "model selector lists the canonical model names",
  modelSelect != null && Array.from(modelSelect.options).some((o) => o.textContent?.startsWith(MODEL_OPTIONS[0].name)),
);

const helpBtn = frame((c) => c.getAttribute("aria-label") === "Help — How GridProof works") as HTMLButtonElement;
check("Help control is present", helpBtn != null);
check("Help control stays usable as icon-only (44px touch target, text hidden)",
  /\.gp-topbtn\s*\{[^}]*width:\s*44px/.test(cssText) && /\.gp-topbtn__t\s*\{[^}]*display:\s*none/.test(cssText),
);

let helpFired = false;
const onHelp = () => { helpFired = true; };
window.addEventListener(ONBOARDING_HELP_EVENT, onHelp);
act(() => {
  fireEvent.click(helpBtn);
});
window.removeEventListener(ONBOARDING_HELP_EVENT, onHelp);
check("Help control dispatches the onboarding help event", helpFired);

const newComplaint = frame((c) => c.classList.contains("gp-newbtn")) as HTMLButtonElement;
check("New Complaint control is present with a visible accessible name", newComplaint != null && /New complaint/.test(newComplaint.textContent ?? ""));
act(() => {
  fireEvent.click(newComplaint);
});
check("New Complaint starts an intake intent", store.current?.intent?.kind === "intake", `kind=${store.current?.intent?.kind}`);

act(() => {
  fireEvent.click(brand);
});
check("brand click returns to the Case Desk (clears the intent)", store.current?.intent === null, `intent=${store.current?.intent?.kind}`);

/* ================================== MobileTabBar behavior */

const mtabBar = frame((c) => c.classList.contains("gp-tabbar")) as HTMLElement;
check("mobile tab bar renders inside the same root", mtabBar != null);
const tabButtons = Array.from(document.querySelectorAll(".gp-tabbar button")) as HTMLButtonElement[];
check("all 5 mobile nav actions are present", tabButtons.length === 5, tabButtons.map((b) => b.textContent?.trim()).join(" | "));
const [mDesk, mCase, mDescribe, mEvidence, mDocument] = tabButtons;
check(
  "mobile nav carries the data-tour contract",
  tabButtons.map((b) => b.getAttribute("data-tour")).join("|") === "mobile-desk|mobile-case|mobile-describe|mobile-evidence|mobile-document",
);
check(
  "mobile nav labels are rendered",
  ["Desk", "Case", "Describe", "Evidence", "Document"].every((label) =>
    tabButtons.some((b) => b.textContent?.includes(label)),
  ),
);

// No active case case: tabs inherit disabled state — clear all cases first and re-render.
act(() => {
  // clear hydrated sample cases
  store.current!.api.clearAll();
});
act(() => { /* allow re-render */ });
check("after clearing all cases, the case tab is disabled", !store.current?.active && mCase.hasAttribute("disabled") && mEvidence.hasAttribute("disabled"));
check("after clearing all cases, the evidence tab is disabled", mEvidence.hasAttribute("disabled"));
check("after clearing all cases, the document tab is disabled", mDocument.hasAttribute("disabled"));
check("the desk and describe tabs are never disabled", !mDesk.hasAttribute("disabled") && !mDescribe.hasAttribute("disabled"));

act(() => {
  fireEvent.click(mDesk);
});
check("desk action is available and clears intent/active", store.current?.intent === null);

let describeToggles = 0;
cleanup();
renderHeader(false, () => { describeToggles += 1; });
act(() => { store.current!.api.loadSample(); });
const [mDesk2, mCase2, mDescribe2, mEvidence2, mDocument2] = Array.from(document.querySelectorAll(".gp-tabbar button")) as HTMLButtonElement[];
check("re-loaded sample cases re-enable case/evidence/document tabs", !mCase2.hasAttribute("disabled") && !mEvidence2.hasAttribute("disabled") && !mDocument2.hasAttribute("disabled"));
check("active case is restored after loadSample", !!store.current?.active, store.current?.active?.ref);

const evidenceIntent = () => store.current?.intent?.kind;
act(() => { fireEvent.click(mEvidence2); });
check("evidence mobile tab opens the evidence workspace", evidenceIntent() === "evidence", `kind=${evidenceIntent()}`);
check("evidence tab is marked current only while it is the intent", mEvidence2.getAttribute("aria-current") === "page" && mDesk2.getAttribute("aria-current") !== "page");

act(() => { fireEvent.click(mDocument2); });
check("document mobile tab opens the document workspace", store.current?.intent?.kind === "document");

act(() => { fireEvent.click(mCase2); });
check("case mobile tab opens the case file workspace", store.current?.intent?.kind === "case");

act(() => { fireEvent.click(mDescribe2); });
check("describe mobile tab toggles the composer sheet", describeToggles === 1, `toggles=${describeToggles}`);

check("describe button is never disabled (the hero composer entry point)", !mDescribe2.hasAttribute("disabled"));

// Sheet affordance: aria-expanded reflects the sheet state
cleanup();
render(
  <GridProvider>
    <MobileTabBar sheet={true} onDescribeToggle={() => undefined} />
  </GridProvider>,
);

const describeBtn3 = document.querySelector(".gp-tabbar__ask") as HTMLButtonElement;
check("describe button reflects the sheet state (aria-expanded)", describeBtn3?.getAttribute("aria-expanded") === "true");
cleanup();

const pass = results.filter((r) => r.ok).length;
console.log(`\n${pass}/${results.length} mobile-responsive checks passed`);
process.exit(pass === results.length ? 0 : 1);
