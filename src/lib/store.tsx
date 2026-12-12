"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type {
  Case,
  CaseEvent,
  Contact,
  DocDraft,
  Evidence,
  Intent,
  IntakeDraft,
  ReviewStatus,
} from "./types";
import { emptyDraft } from "./types";
import { autoStatus, evId, refFor, completeness, EVIDENCE_TYPES, ISSUES } from "./derive";
import { draftFrom, extract } from "./fallback";
import { blankDocFor, makeSeed } from "./seed";

const KEY = "gridproof.v1";

interface State {
  ready: boolean;
  cases: Case[];
  activeRef: string | null;
  draft: IntakeDraft;
  intent: Intent | null; // null = Case Desk
}

type Action =
  | { t: "hydrate"; cases: Case[]; activeRef: string | null }
  | { t: "active"; ref: string | null }
  | { t: "intent"; intent: Intent | null }
  | { t: "draft"; patch: Partial<IntakeDraft> }
  | { t: "draftReset"; draft?: IntakeDraft }
  | { t: "create"; c: Case }
  | { t: "patch"; ref: string; fn: (c: Case) => Case }
  | { t: "replaceAll"; cases: Case[] };

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const nowIso = () => new Date().toISOString();
let intentNonce = 0;
const nextNonce = () => ++intentNonce;

function reducer(s: State, a: Action): State {
  switch (a.t) {
    case "hydrate":
      return { ...s, ready: true, cases: a.cases, activeRef: a.activeRef };
    case "active":
      return { ...s, activeRef: a.ref };
    case "intent": {
      if (!a.intent) {
        if (s.intent === null) return s;
        return { ...s, intent: null };
      }
      if (s.intent && s.intent.kind === a.intent.kind && s.intent.utterance === a.intent.utterance) return s;
      // Intake intents seed a fresh draft from the user's own words — local app
      // state, independent of the generation path.
      if (a.intent.kind === "intake") {
        return { ...s, intent: { ...a.intent, nonce: nextNonce() }, draft: draftFrom(a.intent.utterance, extract(a.intent.utterance)) };
      }
      return { ...s, intent: { ...a.intent, nonce: nextNonce() } };
    }
    case "draft":
      return { ...s, draft: { ...s.draft, ...a.patch } };
    case "draftReset":
      return { ...s, draft: a.draft ?? emptyDraft() };
    case "create":
      return { ...s, cases: [a.c, ...s.cases], activeRef: a.c.ref };
    case "patch":
      return {
        ...s,
        cases: s.cases.map((c) => (c.ref === a.ref ? { ...a.fn(c), updatedAt: nowIso() } : c)),
      };
    case "replaceAll":
      return { ...s, cases: a.cases, activeRef: a.cases[0]?.ref ?? null, intent: null };
  }
}

const initial: State = {
  ready: false,
  cases: [],
  activeRef: null,
  draft: emptyDraft(),
  intent: null,
};

function resetReview(doc: DocDraft): DocDraft {
  return { ...doc, checks: [false, false, false], reviewedAt: null };
}
/** After evidence changes: re-derive status and invalidate any document review. */
function afterEvidence(c: Case): Case {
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

function useStoreImpl() {
  const [state, dispatch] = useReducer(reducer, initial);
  const ref = useRef(state);
  useEffect(() => {
    ref.current = state;
  }, [state]);

  // Hydrate from localStorage (client only, so server and client markup never diverge).
  useEffect(() => {
    let cases: Case[] | null = null;
    let activeRef: string | null = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.cases)) {
          cases = parsed.cases;
          activeRef = parsed.activeRef ?? null;
        }
      }
    } catch {
      /* ignore corrupt storage */
    }
    if (!cases) {
      cases = makeSeed();
      activeRef = cases[0].ref;
    }
    dispatch({ t: "hydrate", cases, activeRef });
  }, []);

  useEffect(() => {
    if (!state.ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ cases: state.cases, activeRef: state.activeRef }));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [state.ready, state.cases, state.activeRef]);

  const patch = useCallback((r: string, fn: (c: Case) => Case) => dispatch({ t: "patch", ref: r, fn }), []);

  const api = useMemo(() => {
    const ev = (kind: CaseEvent["kind"], text: string, at = nowIso()): CaseEvent => ({ id: uid("ev"), at, kind, text });
    return {
      setActive: (r: string | null) => dispatch({ t: "active", ref: r }),
      setIntent: (i: Omit<Intent, "nonce"> | null) => dispatch({ t: "intent", intent: i ? { ...i, nonce: 0 } : null }),
      setDraft: (p: Partial<IntakeDraft>) => dispatch({ t: "draft", patch: p }),
      resetDraft: (d?: IntakeDraft) => dispatch({ t: "draftReset", draft: d }),

      addEvidence: (r: string, n: NewEvidence): string | null => {
        const cur = ref.current.cases.find((c) => c.ref === r);
        if (!cur) return null;
        const newId = evId(cur.seq, cur.evidence.length + 1);
        patch(r, (c) => {
          const e: Evidence = {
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
          return afterEvidence({
            ...c,
            evidence: [...c.evidence, e],
            events: [...c.events, ev("evidence", `${newId} added: ${n.title}. Awaiting review.`)],
          });
        });
        return newId;
      },

      reviewEvidence: (r: string, id: string, status: ReviewStatus, note?: string) =>
        patch(r, (c) => {
          const e = c.evidence.find((x) => x.id === id);
          if (!e) return c;
          const label =
            status === "accepted"
              ? "accepted into the case record"
              : status === "clarify"
                ? "flagged as needing clarification"
                : status === "removed"
                  ? "removed from the case"
                  : "returned to awaiting review";
          return afterEvidence({
            ...c,
            evidence: c.evidence.map((x) =>
              x.id === id ? { ...x, status, clarifyNote: status === "clarify" ? (note ?? x.clarifyNote) : undefined } : x,
            ),
            events: [...c.events, ev("evidence", `${id} ${label}.`)],
          });
        }),

      addContact: (r: string, n: NewContact) =>
        patch(r, (c) => {
          const contact: Contact = { id: uid("ct"), ...n };
          const num = c.contacts.length + 1;
          return {
            ...c,
            contacts: [...c.contacts, contact],
            events: [
              ...c.events,
              ev("contact", `Contact ${num} · ${n.summary} ${n.outcome}.`, new Date(n.at).toISOString()),
            ],
          };
        }),

      addNote: (r: string, text: string) =>
        patch(r, (c) => ({ ...c, events: [...c.events, ev("note", text)] })),

      updateCase: (r: string, p: Partial<Case>) =>
        patch(r, (c) => {
          const next = { ...c, ...p };
          const changed = (Object.keys(p) as (keyof Case)[]).filter((k) => JSON.stringify(c[k]) !== JSON.stringify(p[k]));
          return {
            ...next,
            doc: changed.length ? resetReview(next.doc) : next.doc,
            status: next.status === "prepared" && changed.length ? autoStatus({ ...next, status: "evidence" }) : next.status,
            events: changed.length ? [...next.events, ev("note", `Incident details edited (${changed.join(", ")}).`)] : next.events,
          };
        }),

      updateDoc: (r: string, p: Partial<DocDraft>, keepReview = false) =>
        patch(r, (c) => {
          let doc = { ...c.doc, ...p };
          let status = c.status;
          if (!keepReview) {
            doc = resetReview(doc);
            if (c.status === "prepared") status = autoStatus({ ...c, status: "evidence" });
          }
          return { ...c, doc, status };
        }),

      setDocCheck: (r: string, i: number, v: boolean) =>
        patch(r, (c) => {
          const checks = [...c.doc.checks] as DocDraft["checks"];
          checks[i] = v;
          return { ...c, doc: { ...c.doc, checks, reviewedAt: v ? c.doc.reviewedAt : null } };
        }),

      markReviewed: (r: string) =>
        patch(r, (c) => ({
          ...c,
          status: c.status === "sent" || c.status === "resolved" ? c.status : "prepared",
          doc: { ...c.doc, reviewedAt: nowIso() },
          events: [...c.events, ev("document", "Complaint document reviewed by you.")],
        })),

      markExported: (r: string, how: string) =>
        patch(r, (c) => ({
          ...c,
          doc: { ...c.doc, exportedAt: nowIso() },
          events: [...c.events, ev("document", `Complaint document exported (${how}).`)],
        })),

      markSent: (r: string) =>
        patch(r, (c) => ({
          ...c,
          status: "sent",
          events: [...c.events, ev("document", "You recorded the complaint as sent.")],
        })),

      markResolved: (r: string) =>
        patch(r, (c) => ({
          ...c,
          status: "resolved",
          events: [...c.events, ev("case", "You marked the case resolved.")],
        })),

      reopen: (r: string) =>
        patch(r, (c) => ({
          ...c,
          status: autoStatus({ ...c, status: "evidence" }),
          events: [...c.events, ev("case", "Case reopened by you.")],
        })),

      createFromDraft: (): string | null => {
        const s = ref.current;
        const d = s.draft;
        if (!d.issue || !d.location || !d.date) return null;
        const seq = Math.max(41, ...s.cases.map((c) => c.seq)) + 1;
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
        dispatch({ t: "create", c });
        dispatch({ t: "draftReset" });
        return c.ref;
      },

      loadSample: () => {
        const cases = makeSeed();
        dispatch({ t: "replaceAll", cases });
      },
      clearAll: () => dispatch({ t: "replaceAll", cases: [] }),
    };
  }, [patch]);

  return { state, api };
}

export const EXTRA_LABELS: Record<string, string> = {
  scope: "Who is affected",
  damage: "Appliances or stock affected",
  amount: "Amount in dispute",
  meterno: "Meter or account number",
};

type Store = ReturnType<typeof useStoreImpl>;
const Ctx = createContext<Store | null>(null);

export function GridProvider({ children }: { children: ReactNode }) {
  const store = useStoreImpl();
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useGrid() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useGrid must be used within GridProvider");
  const { state, api } = s;
  const active = state.cases.find((c) => c.ref === state.activeRef) ?? null;
  return { ...state, active, api, comp: active ? completeness(active) : null };
}
