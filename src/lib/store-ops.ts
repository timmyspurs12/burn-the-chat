// Pure, testable case-record operations. The store wires these to React dispatch;
// the Playwright-free verification harness drives them directly. Nothing here is
// async; all effects (localStorage, IndexedDB) live in the caller.

import type { Case, CaseEvent, Contact, DocDraft, Evidence, IntakeDraft, ReviewStatus } from "./types";
import { autoStatus, evId, refFor, EVIDENCE_TYPES, ISSUES } from "./derive";
import { blankDocFor } from "./seed";

export const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export const nowIso = () => new Date().toISOString();
function event(kind: CaseEvent["kind"], text: string, at = nowIso()): CaseEvent {
  return { id: uid("ev"), at, kind, text };
}

export const EXTRA_LABELS: Record<string, string> = {
  scope: "Who is affected",
  damage: "Appliances or stock affected",
  amount: "Amount in dispute",
  meterno: "Meter or account number",
};

/** Restore the document review state after any edit to the record or draft. */
export function resetReview(doc: DocDraft): DocDraft {
  return { ...doc, checks: [false, false, false], reviewedAt: null };
}

/** After evidence changes: re-derive status and invalidate any document review. */
export function afterEvidence(c: Case): Case {
  let next = c;
  if (c.status === "prepared") next = { ...c, status: "evidence", doc: resetReview(c.doc) };
  return { ...next, status: autoStatus(next) };
}

export interface NewEvidence {
  type: Evidence["type"];
  title: string;
  source: string;
  fileName?: string;
  fileSize?: number;
  sample?: boolean;
}
export interface NewContact {
  channel: Contact["channel"];
  at: string;
  ref?: string;
  summary: string;
  outcome: string;
}

/** Add a draft evidence item to the case and return the new case + id. */
export function addEvidenceOp(cur: Case, n: NewEvidence): { case: Case; newId: string } {
  const newId = evId(cur.seq, cur.evidence.length + 1);
  const evidence: Evidence = {
    id: newId,
    type: n.type,
    title: n.title,
    source: n.source,
    addedAt: nowIso(),
    status: "awaiting",
    fileName: n.fileName,
    fileSize: n.fileSize,
    sample: n.sample,
  };
  const next: Case = {
    ...cur,
    evidence: [...cur.evidence, evidence],
    events: [...cur.events, event("evidence", `${newId} added: ${n.title}. Awaiting review.`)],
  };
  return { case: afterEvidence(next), newId };
}

/** Mark a (real) file as present: bytes held by IndexedDB, metadata in the record. */
export function attachFileOp(cur: Case, id: string): Case {
  return {
    ...cur,
    evidence: cur.evidence.map((e) => (e.id === id ? { ...e, hasFile: true } : e)),
  };
}

export function reviewEvidenceOp(cur: Case, id: string, status: ReviewStatus, note?: string): Case {
  const evidence = cur.evidence.map((e) => {
    if (e.id !== id) return e;
    return { ...e, status, clarifyNote: status === "clarify" ? (note ?? e.clarifyNote) : undefined };
  });
  const label =
    status === "accepted"
      ? "accepted into the case record"
      : status === "clarify"
        ? "flagged as needing clarification"
        : status === "removed"
          ? "removed from the case"
          : "returned to awaiting review";
  const next: Case = { ...cur, evidence, events: [...cur.events, event("evidence", `${id} ${label}.`)] };
  return afterEvidence(next);
}

export function addContactOp(cur: Case, n: NewContact): Case {
  const contact: Contact = { id: uid("ct"), ...n };
  const num = cur.contacts.length + 1;
  return {
    ...cur,
    contacts: [...cur.contacts, contact],
    events: [...cur.events, event("contact", `Contact ${num} · ${n.summary} ${n.outcome}.`, new Date(n.at).toISOString())],
  };
}

export function addNoteOp(cur: Case, text: string): Case {
  return { ...cur, events: [...cur.events, event("note", text)] };
}

export function updateCaseOp(cur: Case, p: Partial<Case>): Case {
  const next: Case = { ...cur, ...p };
  const changed = (Object.keys(p) as (keyof Case)[]).filter((k) => JSON.stringify(cur[k]) !== JSON.stringify(p[k]));
  if (!changed.length) return next;
  return {
    ...next,
    doc: resetReview(next.doc),
    status: next.status === "prepared" && changed.length ? autoStatus({ ...next, status: "evidence" }) : next.status,
    events: [...next.events, event("note", `Incident details edited (${changed.join(", ")}).`)],
  };
}

export function updateDocOp(cur: Case, p: Partial<DocDraft>, keepReview = false): Case {
  let doc = { ...cur.doc, ...p };
  let status: Case["status"] = cur.status;
  if (!keepReview) {
    doc = resetReview(doc);
    if (cur.status === "prepared") status = autoStatus({ ...cur, status: "evidence" });
  }
  return { ...cur, doc, status };
}

export function setDocCheckOp(cur: Case, i: number, v: boolean): Case {
  const checks = [...cur.doc.checks] as DocDraft["checks"];
  checks[i] = v;
  return { ...cur, doc: { ...cur.doc, checks, reviewedAt: v ? cur.doc.reviewedAt : null } };
}

export function markReviewedOp(cur: Case): Case {
  return {
    ...cur,
    status: cur.status === "sent" || cur.status === "resolved" ? cur.status : "prepared",
    doc: { ...cur.doc, reviewedAt: nowIso() },
    events: [...cur.events, event("document", "Complaint document reviewed by you.")],
  };
}

export function markExportedOp(cur: Case, how: string): Case {
  return {
    ...cur,
    doc: { ...cur.doc, exportedAt: nowIso() },
    events: [...cur.events, event("document", `Complaint document exported (${how}).`)],
  };
}

export function markSentOp(cur: Case): Case {
  return {
    ...cur,
    status: "sent",
    events: [...cur.events, event("document", "You recorded the complaint as sent.")],
  };
}

export function markResolvedOp(cur: Case): Case {
  return {
    ...cur,
    status: "resolved",
    events: [...cur.events, event("case", "You marked the case resolved.")],
  };
}

export function reopenOp(cur: Case): Case {
  return {
    ...cur,
    status: autoStatus({ ...cur, status: "evidence" }),
    events: [...cur.events, event("case", "Case reopened by you.")],
  };
}

/** Create a case from the current intake draft. Returns null when the draft is not yet submittable. */
export function createCaseOp(cases: Case[], d: IntakeDraft): { ref: string; case: Case } | null {
  if (!d.issue || !d.location || !d.date) return null;
  const seq = Math.max(41, ...cases.map((c) => c.seq)) + 1;
  const created = nowIso();
  const extras = Object.entries(d.extra)
    .filter(([, v]) => v.trim())
    .map(([k, v]) => ({ label: EXTRA_LABELS[k] ?? k, value: v }));
  const base: Case = {
    ref: refFor(seq),
    seq,
    sample: false,
    issue: d.issue,
    premises: d.premises || "home",
    location: d.location.trim(),
    disco: d.disco,
    incidentDate: d.date,
    startTime: d.time,
    duration: d.duration,
    description: d.description.trim(),
    extras,
    status: "evidence",
    createdAt: created,
    updatedAt: created,
    contacts: [],
    evidence: [],
    events: [],
    doc: blankDocFor(d.disco),
  };
  const events: CaseEvent[] = [
    {
      id: uid("ev"),
      at: new Date(`${d.date}T${d.time || "12:00"}:00`).toISOString(),
      kind: "incident",
      text: `${ISSUES[d.issue].short} reported at ${base.location}.`,
    },
  ];
  const contacts: Contact[] = d.attemptsAnswer === "some"
    ? d.attempts
        .filter((a) => a.date && a.summary.trim())
        .map((a) => ({
          id: uid("ct"),
          channel: a.channel,
          at: new Date(`${a.date}T12:00:00`).toISOString(),
          ref: a.ref || undefined,
          summary: a.summary.trim(),
          outcome: a.ref ? "Ticket number issued" : "Reported by you",
        }))
    : [];
  contacts.forEach((k, i) =>
    events.push({ id: uid("ev"), at: k.at, kind: "contact", text: `Contact ${i + 1} · ${k.summary}${k.ref ? ` Ref ${k.ref}.` : ""}` }),
  );
  const evidence: Evidence[] = d.evidence.map((e, i) => ({
    id: evId(seq, i + 1),
    type: e.type,
    title: e.title || EVIDENCE_TYPES[e.type].label,
    source: e.fileName ? `File: ${e.fileName}` : "Described by you, no file attached",
    addedAt: created,
    status: "awaiting",
    fileName: e.fileName,
    fileSize: e.fileSize,
  }));
  evidence.forEach((e) =>
    events.push({ id: uid("ev"), at: created, kind: "evidence", text: `${e.id} added: ${e.title}. Awaiting review.` }),
  );
  events.push({ id: uid("ev"), at: created, kind: "case", text: `Case file ${base.ref} opened.` });
  const c = { ...base, contacts, evidence, events };
  c.status = autoStatus(c);
  return { ref: base.ref, case: c };
}

/** Hydrate-then-persist round trip helpers: the shape stored in localStorage. */
export function stateToPersistence(state: { cases: Case[]; activeRef: string | null }) {
  return JSON.stringify({ cases: state.cases, activeRef: state.activeRef });
}

export function stateFromPersistence(raw: string | null): { cases: Case[]; activeRef: string | null } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.cases)) {
      return { cases: parsed.cases as Case[], activeRef: parsed.activeRef ?? null };
    }
  } catch {
    /* corrupt storage */
  }
  return null;
}
