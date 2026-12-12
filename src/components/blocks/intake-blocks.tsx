"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useGrid } from "@/lib/store";
import {
  CHANNELS,
  EVIDENCE_TYPES,
  ISSUES,
  fmtDate,
  isoDay,
  refFor,
} from "@/lib/derive";
import type { Channel, EvidenceType, IntakeDraft, IssueType } from "@/lib/types";
import { EV_ICON, Icon, Kicker, Panel, Sticker } from "../ui";

/* -------------------------------- validation ------------------------------- */

export function stepProblems(n: number, d: IntakeDraft): string[] {
  const p: string[] = [];
  if (n === 1) {
    if (d.location.trim().length < 3) p.push("exact location");
    if (!d.disco) p.push("distribution company");
    if (!d.premises) p.push("home or business");
  }
  if (n === 2) {
    if (!d.issue) p.push("type of problem");
    if (!d.date) p.push("incident date");
    else if (d.date > isoDay(0)) p.push("a date that is not in the future");
    if (d.description.trim().length < 15) p.push("a description (15+ characters)");
  }
  if (n === 3) {
    if (!d.attemptsAnswer) p.push("whether you have contacted the provider");
    if (d.attemptsAnswer === "some") {
      if (!d.attempts.length) p.push("at least one attempt");
      else if (d.attempts.some((a) => !a.date || a.date > isoDay(0) || a.summary.trim().length < 3))
        p.push("a date and short note for every attempt");
    }
  }
  return p;
}

const StepCtx = createContext<{ unlocked: boolean }>({ unlocked: true });

/* --------------------------------- heard ----------------------------------- */

export function Understood({ heard, chips, missing }: { heard: string; chips: string[]; missing: string[] }) {
  return (
    <section className="gp-heard" aria-labelledby="heard-h">
      <Kicker>What GridProof understood</Kicker>
      <h3 id="heard-h" className="gp-sr">
        Understood from your description
      </h3>
      <blockquote className="gp-heard__quote">“{heard}”</blockquote>
      <ul className="gp-heard__chips" aria-label="Details found in your words">
        {chips.map((c, i) => (
          <li key={c} className="gp-found" style={{ animationDelay: `${i * 70}ms` }}>
            <Icon name="check" size={12} /> {c}
          </li>
        ))}
      </ul>
      <p className="gp-heard__miss-h">Still needed from you</p>
      <ul className="gp-heard__chips" aria-label="Details still needed">
        {missing.map((c) => (
          <li key={c} className="gp-need">
            {c}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------------------------- step ----------------------------------- */

export function IntakeStep({ n, title, hint, children }: { n: number; title: string; hint: string; children: ReactNode }) {
  const { draft } = useGrid();
  const prior = [1, 2, 3].filter((k) => k < n);
  const unlocked = prior.every((k) => stepProblems(k, draft).length === 0);
  const problems = stepProblems(n, draft);
  const done = unlocked && problems.length === 0 && n <= 3;
  const state = !unlocked ? "locked" : done ? "done" : "open";
  return (
    <section className={`gp-step gp-step--${state}`} aria-labelledby={`step-${n}`} data-step={n}>
      <header className="gp-step__head">
        <span className="gp-step__n gp-mono" aria-hidden="true">
          {done ? "✓" : n}
        </span>
        <div>
          <h3 id={`step-${n}`} className="gp-step__title">
            {title}
          </h3>
          <p className="gp-step__hint">
            {state === "locked" ? (
              <>
                <Icon name="lock" size={12} /> Locked. Finish step {n - 1} first.
              </>
            ) : (
              hint
            )}
          </p>
        </div>
      </header>
      {unlocked && (
        <StepCtx.Provider value={{ unlocked }}>
          <div className="gp-step__body gp-materialize">{children}</div>
          {problems.length > 0 && n <= 3 && (
            <p className="gp-step__need" role="status">
              <span aria-hidden="true">→</span> Needed to continue: {problems.join(", ")}.
            </p>
          )}
        </StepCtx.Provider>
      )}
    </section>
  );
}

/* ---------------------------------- field ---------------------------------- */

const EXTRA_KEYS = new Set(["scope", "damage", "amount", "meterno"]);

export function Field({
  fieldKey,
  label,
  kind,
  hint,
  options,
}: {
  fieldKey: string;
  label: string;
  kind: string;
  hint?: string | null;
  options?: string[] | null;
}) {
  const { draft, api } = useGrid();
  useContext(StepCtx);
  const [touched, setTouched] = useState(false);

  if (kind === "premises")
    return (
      <fieldset className="gp-field gp-field--chips">
        <legend>{label}</legend>
        <div className="gp-bigchoice" role="radiogroup" aria-label={label}>
          {(
            [
              ["business", "Business or shop", "Trading premises, office, workshop"],
              ["home", "Home", "House, flat or family compound"],
            ] as const
          ).map(([v, t, s]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={draft.premises === v}
              data-on={draft.premises === v || undefined}
              className="gp-bigchoice__btn"
              onClick={() => api.setDraft({ premises: v })}
            >
              <b>{t}</b>
              <span>{s}</span>
            </button>
          ))}
        </div>
      </fieldset>
    );

  if (kind === "attempts") return <Attempts options={options ?? []} />;
  if (kind === "evidence") return <EvidencePick />;

  const isExtra = EXTRA_KEYS.has(fieldKey);
  // The issue dropdown is application-controlled: it is never derived from
  // model-supplied options. Options come from the canonical ISSUES mapping and
  // the HTML value is the canonical IssueType key — AI-generated label text
  // ("Token not received", "Meter fault", ...) can never match, because it is
  // never consulted. Model-generated options are preserved for other select
  // fields (duration, scope, ...).
  const isIssue = fieldKey === "issue";
  const issueOptions = isIssue ? (Object.entries(ISSUES) as [IssueType, { label: string }][]) : null;
  const get = (): string => {
    if (isExtra) return draft.extra[fieldKey] ?? "";
    if (isIssue) return draft.issue; // canonical key
    return (draft as unknown as Record<string, string>)[fieldKey] ?? "";
  };
  const set = (v: string) => {
    if (isExtra) return api.setDraft({ extra: { ...draft.extra, [fieldKey]: v } });
    if (isIssue) return api.setDraft({ issue: v as IssueType });
    api.setDraft({ [fieldKey]: v } as Partial<IntakeDraft>);
  };
  const val = get();
  const required = ["location", "disco", "issue", "date", "description"].includes(fieldKey);
  let err = "";
  if (touched) {
    if (required && !val) err = "Required.";
    else if (fieldKey === "location" && val.trim().length < 3) err = "Add a little more detail.";
    else if (fieldKey === "date" && val > isoDay(0)) err = "The incident date cannot be in the future.";
    else if (fieldKey === "description" && val.trim().length < 15) err = "Add at least 15 characters. Say what happened, in order.";
  }
  const id = `f-${fieldKey}`;
  const common = {
    id,
    value: val,
    onBlur: () => setTouched(true),
    "aria-invalid": !!err || undefined,
    "aria-describedby": `${id}-d`,
  };
  return (
    <div className="gp-field">
      <label htmlFor={id}>
        <span>
          {label}
          {required && <i aria-hidden="true"> *</i>}
        </span>
      </label>
      {kind === "textarea" ? (
        <textarea rows={4} {...common} onChange={(e) => set(e.target.value)} />
      ) : kind === "select" ? (
        <select {...common} onChange={(e) => set(e.target.value)}>
          <option value="">Choose…</option>
          {isIssue
            ? (issueOptions ?? []).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))
            : (options ?? []).map((o) => (
                <option key={o}>{o}</option>
              ))}
        </select>
      ) : (
        <input type={kind === "date" || kind === "time" ? kind : "text"} max={kind === "date" ? isoDay(0) : undefined} {...common} onChange={(e) => set(e.target.value)} />
      )}
      <small id={`${id}-d`} className={err ? "gp-err" : "gp-fine"}>
        {err || hint || ""}
      </small>
    </div>
  );
}

function Attempts({ options }: { options: string[] }) {
  const { draft, api } = useGrid();
  void options;
  const set = (i: number, p: Partial<IntakeDraft["attempts"][number]>) =>
    api.setDraft({ attempts: draft.attempts.map((a, j) => (j === i ? { ...a, ...p } : a)) });
  return (
    <div className="gp-field">
      <div className="gp-bigchoice" role="radiogroup" aria-label="Have you contacted the provider?">
        <button
          type="button"
          role="radio"
          aria-checked={draft.attemptsAnswer === "some"}
          data-on={draft.attemptsAnswer === "some" || undefined}
          className="gp-bigchoice__btn"
          onClick={() =>
            api.setDraft({
              attemptsAnswer: "some",
              attempts: draft.attempts.length ? draft.attempts : [{ channel: "phone", date: "", ref: "", summary: "" }],
            })
          }
        >
          <b>Yes, I have contacted them</b>
          <span>Record each attempt</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={draft.attemptsAnswer === "none"}
          data-on={draft.attemptsAnswer === "none" || undefined}
          className="gp-bigchoice__btn"
          onClick={() => api.setDraft({ attemptsAnswer: "none" })}
        >
          <b>Not yet</b>
          <span>This is my first report</span>
        </button>
      </div>
      {draft.attemptsAnswer === "some" && (
        <ol className="gp-attempts">
          {draft.attempts.map((a, i) => (
            <li key={i} className="gp-attempt gp-materialize">
              <span className="gp-attempt__n gp-mono">#{i + 1}</span>
              <div className="gp-attempt__grid">
                <label className="gp-field">
                  <span>How</span>
                  <select value={a.channel} onChange={(e) => set(i, { channel: e.target.value as Channel })}>
                    {Object.entries(CHANNELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="gp-field">
                  <span>When</span>
                  <input type="date" max={isoDay(0)} value={a.date} onChange={(e) => set(i, { date: e.target.value })} />
                </label>
                <label className="gp-field gp-attempt__wide">
                  <span>What happened</span>
                  <input value={a.summary} onChange={(e) => set(i, { summary: e.target.value })} placeholder="e.g. Reported no supply; told a team would come" />
                </label>
                <label className="gp-field">
                  <span>Ticket ref (optional)</span>
                  <input className="gp-mono" value={a.ref} onChange={(e) => set(i, { ref: e.target.value })} />
                </label>
              </div>
              <button
                type="button"
                className="gp-iconbtn"
                aria-label={`Remove attempt ${i + 1}`}
                onClick={() => {
                  const next = draft.attempts.filter((_, j) => j !== i);
                  api.setDraft({ attempts: next, attemptsAnswer: next.length ? "some" : "" });
                }}
              >
                <Icon name="x" size={14} />
              </button>
            </li>
          ))}
        </ol>
      )}
      {draft.attemptsAnswer === "some" && (
        <button
          type="button"
          className="gp-btn gp-btn--secondary gp-btn--sm"
          onClick={() => api.setDraft({ attempts: [...draft.attempts, { channel: "phone", date: "", ref: "", summary: "" }] })}
        >
          <Icon name="plus" size={14} /> Add another attempt
        </button>
      )}
    </div>
  );
}

function EvidencePick() {
  const { draft, api } = useGrid();
  const types = Object.keys(EVIDENCE_TYPES) as EvidenceType[];
  const has = (t: EvidenceType) => draft.evidence.some((e) => e.type === t);
  const toggle = (t: EvidenceType) =>
    api.setDraft({
      evidence: has(t) ? draft.evidence.filter((e) => e.type !== t) : [...draft.evidence, { type: t, title: "" }],
    });
  const upd = (t: EvidenceType, p: Partial<IntakeDraft["evidence"][number]>) =>
    api.setDraft({ evidence: draft.evidence.map((e) => (e.type === t ? { ...e, ...p } : e)) });
  return (
    <div className="gp-field gp-field--chips">
      <div className="gp-chips" role="group" aria-label="Evidence you already have">
        {types.map((t) => (
          <button key={t} type="button" aria-pressed={has(t)} className="gp-chipbtn" data-on={has(t) || undefined} onClick={() => toggle(t)}>
            <Icon name={EV_ICON[t]} size={14} /> {EVIDENCE_TYPES[t].label}
          </button>
        ))}
      </div>
      {draft.evidence.map((e) => (
        <div key={e.type} className="gp-evrow gp-materialize">
          <b>{EVIDENCE_TYPES[e.type].label}</b>
          <input
            aria-label={`Describe your ${EVIDENCE_TYPES[e.type].label.toLowerCase()}`}
            placeholder="What is it? e.g. March vending receipt"
            value={e.title}
            onChange={(ev) => upd(e.type, { title: ev.target.value })}
          />
          <label className="gp-btn gp-btn--secondary gp-btn--xs gp-filebtn">
            <Icon name="clip" size={12} /> {e.fileName ? "Change" : "Attach"}
            <input
              type="file"
              accept="image/*,.pdf,.txt"
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (f) upd(e.type, { fileName: f.name, fileSize: f.size, title: e.title || f.name.replace(/\.[^.]+$/, "") });
              }}
            />
          </label>
          {e.fileName && <span className="gp-mono gp-evrow__file">{e.fileName}</span>}
        </div>
      ))}
      <p className="gp-fine">Items are added as “awaiting review”. Nothing is verified automatically.</p>
    </div>
  );
}

/* --------------------------------- sheet ----------------------------------- */

export function IntakeSheet() {
  const { draft, cases, api } = useGrid();
  const seq = Math.max(41, ...cases.map((c) => c.seq)) + 1;
  const p1 = stepProblems(1, draft);
  const p2 = stepProblems(2, draft);
  const p3 = stepProblems(3, draft);
  const all = [...p1, ...p2, ...p3];
  const stepsDone = [p1, p2, p3].filter((p) => p.length === 0).length;
  const row = (k: string, v: string) => (
    <div className={v ? "" : "gp-sheet__empty"}>
      <dt>{k}</dt>
      <dd>{v || "—"}</dd>
    </div>
  );
  return (
    <section className="gp-sheet" aria-labelledby="sheet-h">
      <div className="gp-sheet__perf" aria-hidden="true" />
      <header>
        <Kicker>Docket preview · not yet a case</Kicker>
        <p className="gp-mono gp-sheet__ref" id="sheet-h">
          {refFor(seq)}
        </p>
        <Sticker tone="yellow" rotate={5} className="gp-sheet__sticker">
          DRAFT
        </Sticker>
      </header>
      <dl className="gp-sheet__rows">
        {row("Issue", draft.issue ? ISSUES[draft.issue as IssueType].short : "")}
        {row("Location", draft.location)}
        {row("Provider", draft.disco)}
        {row("Premises", draft.premises === "business" ? "Business" : draft.premises === "home" ? "Home" : "")}
        {row("Started", draft.date ? `${fmtDate(draft.date)}${draft.time ? ` · ${draft.time}` : ""}` : "")}
        {row("Duration", draft.duration)}
        {row("Prior contacts", draft.attemptsAnswer === "none" ? "None yet" : draft.attemptsAnswer === "some" ? `${draft.attempts.length} to record` : "")}
        {row("Evidence on hand", draft.evidence.length ? draft.evidence.map((e) => EVIDENCE_TYPES[e.type].glyph).join(" · ") : "None listed")}
      </dl>
      <div className="gp-sheet__prog" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={stepsDone} aria-label="Required steps complete">
        {[0, 1, 2].map((i) => (
          <span key={i} data-on={i < stepsDone || undefined} />
        ))}
        <b className="gp-mono">{stepsDone}/3 required steps</b>
      </div>
      <button
        className="gp-btn gp-btn--primary gp-btn--block"
        disabled={all.length > 0}
        onClick={() => {
          const ref = api.createFromDraft();
          if (ref) api.setIntent({ kind: "case", utterance: `Open case file ${ref}`, reason: "Case file opened → showing the new case workspace." });
        }}
      >
        <Icon name="folder" size={16} /> Open case file
      </button>
      {all.length > 0 && <p className="gp-fine">Still needed: {all.join(", ")}.</p>}
    </section>
  );
}

export { Panel };
