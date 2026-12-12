"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useGrid } from "@/lib/store";
import {
  CHANNELS,
  DISCOS,
  DURATIONS,
  ISSUES,
  OUTCOMES,
  STATUS,
  completeness,
  docChecklist,
  fmtDate,
  fmtStamp,
  fmtTime,
  isoDay,
  nextAction,
  relTime,
} from "@/lib/derive";
import type { Case, Channel, WorkspaceKind } from "@/lib/types";
import { EvidenceMeter, Icon, Kicker, Panel, SampleTag, Stamp } from "../ui";

export function useGo() {
  const { api } = useGrid();
  return (kind: WorkspaceKind, label: string) =>
    api.setIntent({ kind, utterance: label, reason: "Opened from a control inside the workspace." });
}

export function NoCase({ children }: { children?: ReactNode }) {
  const go = useGo();
  void go;
  return (
    <div className="gp-empty-slip">
      <Kicker>No case selected</Kicker>
      <p>{children ?? "Open or choose a case file from the Case Desk to use this panel."}</p>
    </div>
  );
}

/* ------------------------------- case header ------------------------------- */

export function CaseHeader() {
  const { active: c, api } = useGrid();
  if (!c) return <NoCase />;
  const st = STATUS[c.status];
  return (
    <header className="gp-casehead" data-tone={st.tone}>
      <div className="gp-casehead__tab">
        <Icon name="folder" size={14} /> CASE FILE
        {c.sample && <SampleTag className="gp-casehead__sample" />}
      </div>
      <div className="gp-casehead__main">
        <p className="gp-mono gp-casehead__ref">{c.ref}</p>
        <h2 className="gp-casehead__title">{ISSUES[c.issue].short}</h2>
        <p className="gp-casehead__loc">{c.location}</p>
        <div className="gp-casehead__stamp">
          <Stamp status={c.status} />
        </div>
      </div>
      <dl className="gp-casehead__meta">
        <div>
          <dt>Opened</dt>
          <dd className="gp-mono">{fmtDate(c.createdAt)}</dd>
        </div>
        <div>
          <dt>Updated</dt>
          <dd className="gp-mono">{relTime(c.updatedAt)}</dd>
        </div>
        <div>
          <dt>Provider</dt>
          <dd>{c.disco || "Not set"}</dd>
        </div>
        <div>
          <dt>Contacts</dt>
          <dd className="gp-mono">{c.contacts.length} logged</dd>
        </div>
      </dl>
      <div className="gp-casehead__foot">
        {c.status === "resolved" ? (
          <button className="gp-btn gp-btn--ghost gp-btn--sm" onClick={() => api.reopen(c.ref)}>
            Reopen case
          </button>
        ) : (
          <button className="gp-btn gp-btn--ghost gp-btn--sm" onClick={() => api.markResolved(c.ref)}>
            <Icon name="check" size={14} /> I consider this resolved
          </button>
        )}
      </div>
    </header>
  );
}

/* ----------------------------- incident summary ---------------------------- */

export function IncidentSummary() {
  const { active: c } = useGrid();
  const [editing, setEditing] = useState(false);
  if (!c) return <NoCase />;
  return (
    <Panel
      id="incident"
      title="Incident summary"
      kicker="01 · What happened"
      action={
        !editing && (
          <button className="gp-btn gp-btn--ghost gp-btn--sm" onClick={() => setEditing(true)}>
            <Icon name="edit" size={14} /> Edit
          </button>
        )
      }
    >
      {editing ? (
        <IncidentEditor c={c} onClose={() => setEditing(false)} />
      ) : (
        <>
          <dl className="gp-facts">
            <div>
              <dt>Location</dt>
              <dd>{c.location}</dd>
            </div>
            <div>
              <dt>Started</dt>
              <dd className="gp-mono">
                {fmtDate(c.incidentDate)}
                {c.startTime ? ` · ${c.startTime}` : ""}
              </dd>
            </div>
            <div>
              <dt>Duration</dt>
              <dd>{c.duration || "Not stated"}</dd>
            </div>
            <div>
              <dt>Premises</dt>
              <dd>{c.premises === "business" ? "Business" : "Home"}</dd>
            </div>
            {c.extras.map((x) => (
              <div key={x.label}>
                <dt>{x.label}</dt>
                <dd>{x.value}</dd>
              </div>
            ))}
          </dl>
          <blockquote className="gp-quote">{c.description}</blockquote>
          {c.sample && <p className="gp-fine">Sample data for demonstration. Nothing here was sent to any provider.</p>}
        </>
      )}
    </Panel>
  );
}

function IncidentEditor({ c, onClose }: { c: Case; onClose: () => void }) {
  const { api } = useGrid();
  const [f, setF] = useState({
    location: c.location,
    incidentDate: c.incidentDate,
    startTime: c.startTime,
    duration: c.duration,
    disco: c.disco,
    description: c.description,
  });
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const bad = f.location.trim().length < 3 || f.description.trim().length < 15 || !f.incidentDate || f.incidentDate > isoDay(0);
  return (
    <form
      className="gp-form"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (bad) return;
        api.updateCase(c.ref, { ...f, location: f.location.trim(), description: f.description.trim() });
        onClose();
      }}
    >
      <label className="gp-field">
        <span>Location</span>
        <input value={f.location} onChange={(e) => set("location", e.target.value)} required minLength={3} />
      </label>
      <div className="gp-row2">
        <label className="gp-field">
          <span>Incident date</span>
          <input type="date" max={isoDay(0)} value={f.incidentDate} onChange={(e) => set("incidentDate", e.target.value)} required />
        </label>
        <label className="gp-field">
          <span>Start time</span>
          <input type="time" value={f.startTime} onChange={(e) => set("startTime", e.target.value)} />
        </label>
      </div>
      <label className="gp-field">
        <span>Duration</span>
        <select value={f.duration} onChange={(e) => set("duration", e.target.value)}>
          <option value="">Not stated</option>
          {DURATIONS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <label className="gp-field">
        <span>Distribution company</span>
        <select value={f.disco} onChange={(e) => set("disco", e.target.value)}>
          <option value="">Not set</option>
          {DISCOS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <label className="gp-field">
        <span>Description</span>
        <textarea rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} />
      </label>
      <p className="gp-fine">Saving changes returns the complaint document to unreviewed, because its facts changed.</p>
      <div className="gp-actions">
        <button className="gp-btn gp-btn--primary gp-btn--sm" disabled={bad}>
          Save changes
        </button>
        <button type="button" className="gp-btn gp-btn--ghost gp-btn--sm" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/* ------------------------------- chronology -------------------------------- */

const KIND_LABEL: Record<string, string> = {
  incident: "INCIDENT",
  contact: "CONTACT",
  evidence: "EVIDENCE",
  case: "CASE",
  document: "DOCUMENT",
  note: "NOTE",
};

export function Chronology({ allowAdd }: { allowAdd?: boolean }) {
  const { active: c, api } = useGrid();
  const [note, setNote] = useState("");
  if (!c) return <NoCase />;
  const events = [...c.events].sort((a, b) => a.at.localeCompare(b.at));
  return (
    <Panel id="chrono" title="Incident chronology" kicker="02 · In order" action={<span className="gp-mono gp-count">{events.length} entries</span>}>
      <ol className="gp-timeline">
        {events.map((e, i) => (
          <li key={e.id} className={`gp-tl gp-tl--${e.kind}`}>
            <span className="gp-tl__n gp-mono" aria-hidden="true">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="gp-tl__body">
              <p className="gp-tl__meta gp-mono">
                <span className="gp-tl__kind">{KIND_LABEL[e.kind]}</span> {fmtStamp(e.at)}
              </p>
              <p className="gp-tl__text">
                <span className="gp-sr">Entry {i + 1}. </span>
                {e.text}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {allowAdd && (
        <form
          className="gp-inline-add"
          onSubmit={(e) => {
            e.preventDefault();
            if (note.trim().length < 3) return;
            api.addNote(c.ref, note.trim());
            setNote("");
          }}
        >
          <label className="gp-sr" htmlFor="tl-note">
            Add a note to the chronology
          </label>
          <input id="tl-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a dated note, e.g. “Neighbour’s supply returned at 4pm”" />
          <button className="gp-btn gp-btn--secondary gp-btn--sm" disabled={note.trim().length < 3}>
            <Icon name="plus" size={14} /> Add
          </button>
        </form>
      )}
    </Panel>
  );
}

/* ------------------------------- contact log ------------------------------- */

export function ContactLog({ openComposer, prefill }: { openComposer?: boolean; prefill?: string | null }) {
  const { active: c, api } = useGrid();
  const [open, setOpen] = useState(!!openComposer);
  const [f, setF] = useState({
    channel: "phone" as Channel,
    at: isoDay(0),
    ref: "",
    summary: prefill ? prefill.slice(0, 240) : "",
    outcome: OUTCOMES[0],
  });
  const [tried, setTried] = useState(false);
  if (!c) return <NoCase />;
  const invalid = f.summary.trim().length < 5 || !f.at || f.at > isoDay(0);
  return (
    <Panel
      id="contacts"
      title="Previous contact attempts"
      kicker="03 · Already tried"
      action={
        <button className="gp-btn gp-btn--secondary gp-btn--sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name={open ? "x" : "plus"} size={14} /> {open ? "Close" : "Log contact"}
        </button>
      }
    >
      {open && (
        <form
          className="gp-form gp-form--sheet gp-materialize"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (invalid) return;
            api.addContact(c.ref, {
              channel: f.channel,
              at: new Date(`${f.at}T${isoDay(0) === f.at ? fmtTime(new Date().toISOString()) : "12:00"}:00`).toISOString(),
              ref: f.ref.trim() || undefined,
              summary: f.summary.trim(),
              outcome: f.outcome,
            });
            setF({ channel: "phone", at: isoDay(0), ref: "", summary: "", outcome: OUTCOMES[0] });
            setTried(false);
            setOpen(false);
          }}
        >
          <div className="gp-row2">
            <label className="gp-field">
              <span>How</span>
              <select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value as Channel })}>
                {Object.entries(CHANNELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="gp-field">
              <span>Date</span>
              <input type="date" max={isoDay(0)} value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} />
            </label>
          </div>
          <label className="gp-field">
            <span>What you said or asked</span>
            <textarea rows={2} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} aria-invalid={tried && invalid} />
            {tried && f.summary.trim().length < 5 && <em className="gp-err">Add a short description (5+ characters).</em>}
          </label>
          <div className="gp-row2">
            <label className="gp-field">
              <span>Ticket / reference (optional)</span>
              <input className="gp-mono" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} />
            </label>
            <label className="gp-field">
              <span>Outcome</span>
              <select value={f.outcome} onChange={(e) => setF({ ...f, outcome: e.target.value })}>
                {OUTCOMES.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="gp-actions">
            <button className="gp-btn gp-btn--primary gp-btn--sm">Add to case record</button>
          </div>
        </form>
      )}
      {c.contacts.length === 0 ? (
        <div className="gp-empty-slip">
          <p>No contact attempts logged. Record every call, SMS, email or visit, even if there was no answer.</p>
        </div>
      ) : (
        <ul className="gp-contacts">
          {c.contacts.map((k, i) => (
            <li key={k.id} className="gp-contact">
              <span className="gp-contact__n gp-mono">#{i + 1}</span>
              <div>
                <p className="gp-contact__top">
                  <b>{CHANNELS[k.channel]}</b>
                  <span className="gp-mono">{fmtDate(k.at)}</span>
                </p>
                <p>{k.summary}</p>
                <p className="gp-contact__out">
                  <span className="gp-chip">{k.outcome}</span>
                  {k.ref && <span className="gp-chip gp-chip--mono">REF {k.ref}</span>}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ------------------------------- next action ------------------------------- */

export function NextAction() {
  const { active: c } = useGrid();
  const go = useGo();
  if (!c) return <NoCase />;
  const n = nextAction(c);
  return (
    <section className={`gp-next gp-next--${n.tone}`} aria-labelledby="next-h" key={n.title}>
      <Kicker className="gp-next__k">Recommended next action</Kicker>
      <h3 id="next-h" className="gp-next__title">
        {n.title}
      </h3>
      <p className="gp-next__why">{n.why}</p>
      <button className="gp-btn gp-btn--primary" onClick={() => go(n.go, n.cta)}>
        {n.cta} <Icon name="arrow" size={16} />
      </button>
    </section>
  );
}

/* ----------------------------- document access ----------------------------- */

export function DocumentAccess() {
  const { active: c } = useGrid();
  const go = useGo();
  if (!c) return <NoCase />;
  const done = c.doc.checks.filter(Boolean).length;
  const total = docChecklist(c).length;
  const comp = completeness(c);
  const state = c.doc.reviewedAt ? "Reviewed" : done ? "In review" : "Draft";
  return (
    <section className="gp-docaccess" aria-labelledby="docaccess-h">
      <div className="gp-docaccess__sheet" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div>
        <Kicker>04 · Complaint document</Kicker>
        <h3 id="docaccess-h" className="gp-panel__title">
          Formal complaint
        </h3>
        <p className="gp-docaccess__state">
          <span className={`gp-chip gp-chip--${state === "Reviewed" ? "lime" : "yellow"}`}>
            {state === "Reviewed" ? "✓ " : "◐ "}
            {state}
          </span>
          <span className="gp-mono">
            {done}/{total} checks
          </span>
        </p>
        <p className="gp-fine">
          Auto-drafted from this record. {comp.missing.length ? `${comp.missing.length} evidence type${comp.missing.length > 1 ? "s" : ""} will be listed as not provided.` : "All core evidence listed."}
        </p>
        <button className="gp-btn gp-btn--secondary gp-btn--sm" onClick={() => go("document", "Open the complaint document")}>
          Open document studio <Icon name="arrow" size={14} />
        </button>
      </div>
    </section>
  );
}

export { EvidenceMeter };
