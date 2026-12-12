// Intake issue dropdown regression checks.
//
// Bug: the Field issue handler matched AI-generated option labels against
// ISSUES[i].label with exact string equality. Live-model labels ("Token not
// received", "Meter fault", ...) never matched, so api.setDraft saved "" and
// the field stayed Required. The dropdown is now application-controlled:
// options derive from the canonical ISSUES mapping via Object.entries(ISSUES),
// each option's HTML value is the IssueType key, and the select is bound to
// draft.issue directly. Model-supplied options are ignored for fieldKey="issue"
// only.
//
// These checks drive the real <Field> component inside a real GridProvider
// over a jsdom DOM — no mocks, no store surgery.
import "./setup-dom";
import { render, fireEvent, cleanup, act } from "@testing-library/react";
import { GridProvider, useGrid } from "@/lib/store";
import { ISSUES, autoSummary, autoRequest, docPlainText } from "@/lib/derive";
import { makeSeed } from "@/lib/seed";
import type { Case, IssueType } from "@/lib/types";
import { Field } from "@/components/blocks/intake-blocks";
const importedMakeSeed = () => makeSeed();

// Flush effects between interactions.
Object.assign(globalThis as Record<string, unknown>, { IS_REACT_ACT_ENVIRONMENT: true });

const ISSUE_KEYS = Object.keys(ISSUES) as IssueType[];
// Live-model labels observed in production that must never match.
const MODEL_LABELS = ["Token not received", "Meter fault", "Billing dispute", "Loss of supply", "Low voltage"];

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];
const check = (name: string, ok: boolean, detail?: string) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

function renderIssueField(options: string[] | null) {
  let store: ReturnType<typeof useGrid> | null = null;
  const Probe = () => {
    store = useGrid();
    return null;
  };
  const utils = render(
    <GridProvider>
      <Probe />
      <Field fieldKey="issue" label="Issue" kind="select" options={options} />
    </GridProvider>,
  );
  return {
    utils,
    store: () => store,
    select: () => utils.container.querySelector("select") as HTMLSelectElement | null,
    options: () => Array.from(utils.container.querySelectorAll("select option")) as HTMLOptionElement[],
    errorText: () => {
      const el = utils.container.querySelector("small.gp-err");
      return el ? (el.textContent ?? "").trim() : "";
    },
  };
}

const setSelect = (sel: HTMLSelectElement, value: string) => {
  fireEvent.change(sel, { target: { value } });
};

// 1-4. Rendering, canonical options, model-label ignore, selection, re-render.
const ALL_OPTIONS = [...MODEL_LABELS, ...Object.values(ISSUES).map((i) => i.label)];
{
  const h = renderIssueField(ALL_OPTIONS);
  const opts = h.options();
  check(
    "select renders the canonical issue options",
    opts.length === 8, // 7 canonical + default "Choose…"
    `got ${opts.length} options: ${opts.map((o) => o.textContent).join(" | ")}`,
  );
  check(
    "every canonical option uses its IssueType key as HTML value",
    ISSUE_KEYS.every((k) => opts.some((o) => o.value === k)),
    `values: ${opts.map((o) => o.value).join(",")}`,
  );
  check(
    "no AI-generated label text appears among option values",
    !opts.some((o) => MODEL_LABELS.includes(o.value)),
    `values: ${opts.map((o) => o.value).join(",")}`,
  );
  check(
    "model-generated option labels are ignored for the issue field",
    !opts.some((o) => MODEL_LABELS.includes((o.textContent ?? "").trim())),
    `texts: ${opts.map((o) => o.textContent).join(" | ")}`,
  );
  cleanup();
}

// 5. Every canonical issue option selects and persists its canonical key.
for (const k of ISSUE_KEYS) {
  const h = renderIssueField(ALL_OPTIONS);
  const sel = h.select();
  if (!sel) {
    check(`issue "${k}" selects and persists its key`, false, "no select rendered");
    cleanup();
    continue;
  }
  setSelect(sel, k);
  const stored = h.store()?.draft.issue ?? null;
  cleanup();
  check(`issue "${k}" selects and persists its key`, stored === k, `stored=${stored}`);
}

// 6. Required error appears after blur, then clears after a valid selection.
{
  const h = renderIssueField(ALL_OPTIONS);
  const sel = h.select();
  if (!sel) {
    check("Required error appears after blur", false, "no select");
    cleanup();
  } else {
    fireEvent.blur(sel);
    const before = h.errorText();
    setSelect(sel, "billing");
    const after = h.errorText();
    check(
      "Required error appears after blur",
      /required/i.test(before),
      `err=${before}`,
    );
    check(
      "Required error clears after a valid selection",
      !/required/i.test(after) && (h.store()?.draft.issue ?? null) === "billing",
      `err=${after}, issue=${h.store()?.draft.issue}`,
    );
    cleanup();
  }
}

// 7. Selected value remains visible after React re-renders (provider re-render).
{
  const h = renderIssueField(ALL_OPTIONS);
  const sel = h.select();
  if (sel) setSelect(sel, "transformer");
  const before = h.select()?.value ?? null;
  // Force a full re-render of the tree while keeping the same provider.
  const utils = h.utils;
  act(() => {
    utils.rerender(
      <GridProvider>
        <Field fieldKey="issue" label="Issue" kind="select" options={ALL_OPTIONS} />
      </GridProvider>,
    );
  });
  const after = utils.container.querySelector("select")?.value ?? null;
  const label = h.options()[h.options().findIndex((o) => o.value === "transformer")];
  check(
    "selected value remains visible after re-render",
    before === "transformer" && after === "transformer",
    `before=${before} after=${after}`,
  );
  check(
    "selected option keeps canonical display text after re-render",
    label?.textContent === ISSUES.transformer.label,
    `text=${label?.textContent}`,
  );
  cleanup();
}

// 8. Case summaries and document prep still work for every issue type.
//    Use a real seed case (makeSeed) and patch only the issue key, then run
//    the public derive paths the app actually consumes.
for (const k of ISSUE_KEYS) {
  const seedCase = importedMakeSeed()[0];
  const c = { ...seedCase, issue: k, extras: [...seedCase.extras] } as Case;
  let ok = false;
  let detail = "";
  try {
    const s = autoSummary(c as never) as string;
    const r = autoRequest(c as never) as string;
    const p = docPlainText(c as never) as string;
    const short = ISSUES[k].short.toLowerCase();
    const label = ISSUES[k].label.toLowerCase();
    const reflects = [s, p].some((t) => t.toLowerCase().includes(short) || t.toLowerCase().includes(label));
    ok = typeof s === "string" && s.length > 0 && typeof r === "string" && r.length > 0 && typeof p === "string" && p.length > 0 && reflects;
    detail = `summary=${s.slice(0, 70)}`;
  } catch (e) {
    detail = `derive error: ${(e as Error).message}`;
  }
  check(`case summary + document prep work for "${k}"`, ok, detail);
}

// 9. Other select fields keep their model-generated options (scoped regression guard).
{
  const MODEL_SCOPE = ["Past day", "Past week", "Whole day", "This afternoon"];
  // fieldKey "scope" is an EXTRA_KEYS field — it shouldn't be issue handling at all.
  // Use a pre-rendered select from IntakeStep style instead: emulate by checking
  // Field with fieldKey="duration" so the model options are preserved.
  const durationStore = { current: null as ReturnType<typeof useGrid> | null };
  const Probe = () => {
    durationStore.current = useGrid();
    return null;
  };
  const utils = render(
    <GridProvider>
      <Probe />
      <Field fieldKey="duration" label="How long?" kind="select" options={MODEL_SCOPE} />
    </GridProvider>,
  );
  const durationSel = utils.container.querySelector("select") as HTMLSelectElement | null;
  const values = durationSel ? Array.from(durationSel.options).map((o) => o.textContent ?? "") : [];
  check(
    "model-generated options are preserved for other select fields",
    values.filter((v) => MODEL_SCOPE.includes(v)).length === MODEL_SCOPE.length,
    `texts: ${values.join(" | ")}`,
  );
  fireEvent.change(durationSel as HTMLSelectElement, { target: { value: "Past week" } });
  const stored = durationStore.current?.draft.duration ?? null;
  check(
    "the model-option selection persists for duration",
    stored === "Past week",
    `stored=${stored}`,
  );
  cleanup();
}

const pass = results.filter((r) => r.ok).length;
console.log(`\n${pass}/${results.length} intake-issue checks passed`);
process.exit(pass === results.length ? 0 : 1);
