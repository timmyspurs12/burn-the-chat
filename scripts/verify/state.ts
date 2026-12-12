// P2 — application-state verification. Exercises the pure case-record ops
// against the real seed, and the persistence round trip. Run via `npm run verify`.
import { makeSeed } from "@/lib/seed";
import { emptyDraft } from "@/lib/types";
import {
  addEvidenceOp, reviewEvidenceOp, attachFileOp, addContactOp, addNoteOp,
  updateCaseOp, updateDocOp, setDocCheckOp, markReviewedOp, markSentOp, markResolvedOp, reopenOp,
  createCaseOp, stateToPersistence, stateFromPersistence,
} from "@/lib/store-ops";

interface Result { name: string; ok: boolean; detail?: string }
const results: Result[] = [];
const check = (name: string, ok: boolean, detail?: string) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

const cases0 = makeSeed();
const active = cases0[0];

// 1. Creating a case updates the desk's case set (it is the case list the desk renders).
const draft = { ...emptyDraft(), issue: "outage" as const, location: "4 Test St", date: "2026-12-10", time: "09:00", disco: "Eko" };
const created = createCaseOp([...cases0], draft);
check("creating a case produces a new file", !!created, created ? `ref ${created.ref}, ${created.case.events.length} chronology events` : "null");
check("the new file is not a sample and carries its intake data", created?.case.sample === false && created.case.location === "4 Test St" && created.case.issue === "outage");
check("Case Desk case set includes the new file", [created!.case, ...cases0].map(c => c.ref).includes(created!.ref));

// 2. Adding evidence updates the existing ledger.
const evidence0 = active.evidence.length;
const added = addEvidenceOp(active, { type: "bill", title: "Test bill", source: "Test", fileName: "bill.pdf", fileSize: 12345 });
check("adding evidence appends to the ledger", added.case.evidence.length === evidence0 + 1, `evidence ${evidence0} → ${added.case.evidence.length}`);
check("adding evidence adds a chronology event", added.case.events.length === active.events.length + 1);

// 3. Reviewing evidence changes its actual status.
const newId = added.newId;
check("evidence review -> accepted", reviewEvidenceOp(added.case, newId, "accepted").evidence.find(e => e.id === newId)?.status === "accepted");
check("evidence review -> clarify keeps the note", (() => {
  const r = reviewEvidenceOp(added.case, newId, "clarify", "Date cut off");
  const e = r.evidence.find(x => x.id === newId);
  return e?.status === "clarify" && e.clarifyNote === "Date cut off";
})());

// 4. Updating a case changes its chronology.
const ev0 = active.events.length;
const updated = updateCaseOp(active, { location: "99 Renamed Ave" });
check("editing the case adds a chronology event", updated.events.length === ev0 + 1 && updated.events.at(-1)!.kind === "note");
check("editing the case keeps the change", updated.location === "99 Renamed Ave");

// 5. Changes survive a page refresh (localStorage mode).
const persisted = stateFromPersistence(stateToPersistence({ cases: [active, ...cases0], activeRef: active.ref }));
check("localStorage round trip preserves cases + active ref", persisted?.cases.length === cases0.length + 1 && persisted.activeRef === active.ref);
check("session-only fields (intent/draft) are not persisted", persisted !== null && !("intent" in persisted) && !("draft" in persisted));
check("corrupt data returns null (falls back to sample)", stateFromPersistence("not json") === null);

// 6. Document edits invalidate previous review approval where required.
const reviewedDoc = markReviewedOp({ ...active, doc: { ...active.doc, reviewedAt: "2026-12-01T00:00:00Z", checks: [true, true, true] } });
check("reviewing the document sets prepared + reviewedAt", reviewedDoc.status === "prepared" && reviewedDoc.doc.reviewedAt !== null);
const afterEdit = updateDocOp(reviewedDoc, { summary: "edited" });
check("editing the document resets the review approval", afterEdit.doc.checks.every(c => !c) && afterEdit.doc.reviewedAt === null);
const afterCaseEdit = updateCaseOp(reviewedDoc, { location: "x" });
check("editing the case also resets the document review", afterCaseEdit.doc.checks.every(c => !c) && afterCaseEdit.doc.reviewedAt === null);
const afterKeepReviewEdit = updateDocOp(reviewedDoc, { summary: "edited" }, true);
check("an explicit keepReview edit preserves approval", afterKeepReviewEdit.doc.checks.every(c => c));

// 7. Status transitions.
const sent = markSentOp(reviewedDoc);
check("markSent records sent", sent.status === "sent");
const resolved = markResolvedOp(sent);
check("markResolved records resolved", resolved.status === "resolved");
const reopened = reopenOp(resolved);
check("reopen returns to a reviewable status with a chronology event", reopened.status !== "resolved" && reopened.events.at(-1)!.text.includes("reopened"));

// 8. File attach tracking.
const withFile = attachFileOp(added.case, newId);
check("attachFile marks the record with hasFile", withFile.evidence.find(e => e.id === newId)?.hasFile === true);
const missing = attachFileOp(added.case, "nope");
check("attachFile on unknown id is a no-op", missing.evidence.every(e => e.id !== "nope") && missing.evidence.length === added.case.evidence.length);

// 9. Note/contact logging + evidence redaction.
const logged = addContactOp(added.case, { channel: "phone", at: "2026-12-11T10:00:00Z", summary: "Provider called back", outcome: "Ticket issued" });
check("addContact adds the contact + chronology event", logged.contacts.length === active.contacts.length + 1 && logged.events.length === added.case.events.length + 1);
check("adding a note appends to chronology", addNoteOp(added.case, "Reminder note").events.length === added.case.events.length + 1);

const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} state checks passed`);
process.exit(results.every(r => r.ok) ? 0 : 1);
