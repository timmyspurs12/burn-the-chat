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
  DocDraft,
  Intent,
  IntakeDraft,
  ReviewStatus,
} from "./types";
import { emptyDraft } from "./types";
import { draftFrom, extract } from "./fallback";
import { makeSeed } from "./seed";
import { completeness } from "./derive";
import { clearEvidenceFiles } from "./files";
import {
  attachFileOp,
  addContactOp,
  addNoteOp,
  addEvidenceOp,
  createCaseOp,
  markExportedOp,
  markResolvedOp,
  markReviewedOp,
  markSentOp,
  reopenOp,
  reviewEvidenceOp,
  setDocCheckOp,
  stateFromPersistence,
  stateToPersistence,
  updateCaseOp,
  updateDocOp,
  EXTRA_LABELS,
  type NewContact,
  type NewEvidence,
} from "./store-ops";

const KEY = "gridproof.v1";

interface State {
  ready: boolean;
  cases: Case[];
  activeRef: string | null;
  draft: IntakeDraft;
  intent: Intent | null; // null = Case Desk
  /**
   * Session-only in-memory case used by the guided tour when the user has no
   * active case. Never written to localStorage or IndexedDB by this store —
   * it exists purely to keep the walkthrough honest and must be cleared on
   * tour exit. It never shadows a real active case.
   */
  tourCase: Case | null;
}

type Action =
  | { t: "hydrate"; cases: Case[]; activeRef: string | null }
  | { t: "active"; ref: string | null }
  | { t: "intent"; intent: Intent | null }
  | { t: "draft"; patch: Partial<IntakeDraft> }
  | { t: "draftReset"; draft?: IntakeDraft }
  | { t: "create"; c: Case }
  | { t: "patch"; ref: string; fn: (c: Case) => Case }
  | { t: "replaceAll"; cases: Case[] }
  | { t: "tourCase"; c: Case | null };

let intentNonce = 0;
const nextNonce = () => ++intentNonce;

export function reducer(s: State, a: Action): State {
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
        cases: s.cases.map((c) => (c.ref === a.ref ? { ...a.fn(c), updatedAt: new Date().toISOString() } : c)),
      };
    case "replaceAll":
      return { ...s, cases: a.cases, activeRef: a.cases[0]?.ref ?? null, intent: null };
    case "tourCase":
      return { ...s, tourCase: a.c };
  }
}

export const initial: State = {
  ready: false,
  cases: [],
  activeRef: null,
  draft: emptyDraft(),
  intent: null,
  tourCase: null,
};

export { EXTRA_LABELS };
export type { State as GridState, Action as GridAction };

function useStoreImpl() {
  const [state, dispatch] = useReducer(reducer, initial);
  const ref = useRef(state);
  useEffect(() => {
    ref.current = state;
  }, [state]);

  // Hydrate from localStorage (client only, so server and client markup never diverge).
  useEffect(() => {
    const persisted = stateFromPersistence(localStorage.getItem(KEY));
    const cases = persisted?.cases ?? makeSeed();
    const activeRef = persisted?.activeRef ?? cases[0]?.ref ?? null;
    dispatch({ t: "hydrate", cases, activeRef });
  }, []);

  const ready = state.ready;
  const cases = state.cases;
  const activeRef = state.activeRef;
  useEffect(() => {
    if (!ready) return;
    try {
      // Only the case set + active case are persisted — the in-progress intake
      // draft and the transient intent are session state and are not stored.
      localStorage.setItem(KEY, stateToPersistence({ cases, activeRef }));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [ready, cases, activeRef]);

  const patch = useCallback((r: string, fn: (c: Case) => Case) => dispatch({ t: "patch", ref: r, fn }), []);

  const api = useMemo(() => {
    return {
      setActive: (r: string | null) => dispatch({ t: "active", ref: r }),
      setIntent: (i: Omit<Intent, "nonce"> | null) => dispatch({ t: "intent", intent: i ? { ...i, nonce: 0 } : null }),
      setDraft: (p: Partial<IntakeDraft>) => dispatch({ t: "draft", patch: p }),
      resetDraft: (d?: IntakeDraft) => dispatch({ t: "draftReset", draft: d }),
      setTourCase: (c: Case | null) => dispatch({ t: "tourCase", c }),

      addEvidence: (r: string, n: NewEvidence): string | null => {
        const cur = ref.current.cases.find((c) => c.ref === r);
        if (!cur) return null;
        const result = addEvidenceOp(cur, n);
        patch(r, () => result.case);
        return result.newId;
      },

      attachFile: (r: string, id: string) => patch(r, (c) => attachFileOp(c, id)),

      reviewEvidence: (r: string, id: string, status: ReviewStatus, note?: string) =>
        patch(r, (c) => reviewEvidenceOp(c, id, status, note)),

      addContact: (r: string, n: NewContact) => patch(r, (c) => addContactOp(c, n)),

      addNote: (r: string, text: string) => patch(r, (c) => addNoteOp(c, text)),

      updateCase: (r: string, p: Partial<Case>) => patch(r, (c) => updateCaseOp(c, p)),

      updateDoc: (r: string, p: Partial<DocDraft>, keepReview = false) =>
        patch(r, (c) => updateDocOp(c, p, keepReview)),

      setDocCheck: (r: string, i: number, v: boolean) => patch(r, (c) => setDocCheckOp(c, i, v)),

      markReviewed: (r: string) => patch(r, (c) => markReviewedOp(c)),

      markExported: (r: string, how: string) => patch(r, (c) => markExportedOp(c, how)),

      markSent: (r: string) => patch(r, (c) => markSentOp(c)),

      markResolved: (r: string) => patch(r, (c) => markResolvedOp(c)),

      reopen: (r: string) => patch(r, (c) => reopenOp(c)),

      createFromDraft: (): string | null => {
        const s = ref.current;
        const result = createCaseOp(s.cases, s.draft);
        if (!result) return null;
        dispatch({ t: "create", c: result.case });
        dispatch({ t: "draftReset" });
        return result.ref;
      },

      loadSample: () => {
        void clearEvidenceFiles().catch(() => {});
        dispatch({ t: "replaceAll", cases: makeSeed() });
      },

      clearAll: () => {
        void clearEvidenceFiles().catch(() => {});
        dispatch({ t: "replaceAll", cases: [] });
      },
    };
  }, [patch]);

  return { state, api };
}

export type UiStore = ReturnType<typeof useStoreImpl>;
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
  const realActive = state.cases.find((c) => c.ref === state.activeRef) ?? null;
  // Priority: a real active case wins; the session-only tour overlay is used
  // only when the user has no real active case. It is never persisted.
  const active = realActive ?? state.tourCase ?? null;
  return { ...state, active, api, comp: active ? completeness(active) : null };
}
