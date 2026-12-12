// In-memory tour sample case.
//
// When a first-time user starts the guided tour with no case files, the tour
// must still demonstrate all five steps without creating, overwriting or
// persisting anything. This module builds a clearly-labelled sample case that
// lives only for the tour session — it is never written to localStorage or
// IndexedDB and is removed the moment the tour exits. It is not the seed
// loader: the word "sample" in the label is literal and honest.

import type { Case, CaseEvent, Contact, DocDraft, Evidence } from "./types";
import { docRecipient, isoDay, refFor, evId } from "./derive";

const ago = (days: number, hh = 9, mm = 0): string => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
};
const hoursAgo = (h: number): string => new Date(Date.now() - h * 3600_000).toISOString();

const TOUR_REF_SEQ = 9000;

export const TOUR_SAMPLE_REF = refFor(TOUR_REF_SEQ); // GP-2026-9000

export function tourSampleCase(): Case {
  const doc: DocDraft = {
    recipient: docRecipient({ disco: "Eko Electricity (EKEDC)" } as Case),
    summary: null,
    request: null,
    excluded: [],
    checks: [true, false, false],
    reviewedAt: null,
    exportedAt: null,
  };

  const contacts: Contact[] = [
    {
      id: "t1-c1",
      channel: "phone",
      at: ago(1, 9, 15),
      ref: "SAMPLE-TKT-7731",
      summary: "Called customer care to report no supply since early morning.",
      outcome: "Ticket number issued",
    },
    {
      id: "t1-c2",
      channel: "app",
      at: hoursAgo(4),
      summary: "Followed up through the provider app. The ticket still shows as open.",
      outcome: "No response",
    },
  ];

  const evidence: Evidence[] = [
    {
      id: evId(TOUR_REF_SEQ, 1),
      type: "reference",
      title: "Provider SMS acknowledging ticket SAMPLE-TKT-7731",
      source: "Screenshot of SMS from provider (sample)",
      addedAt: ago(1, 9, 40),
      status: "accepted",
      fileName: "sample-ticket-sms.png",
      sample: true,
    },
    {
      id: evId(TOUR_REF_SEQ, 2),
      type: "bill",
      title: "Meter receipt showing estimated bill",
      source: "Photo of printed receipt (sample)",
      addedAt: ago(1, 10, 5),
      status: "accepted",
      fileName: "sample-receipt.jpg",
      sample: true,
    },
    {
      id: evId(TOUR_REF_SEQ, 3),
      type: "photo",
      title: "Phone photo of the unlit office doorway",
      source: "Phone photo (sample)",
      addedAt: hoursAgo(4),
      status: "awaiting",
      fileName: "sample-doorway.jpg",
      sample: true,
    },
  ];

  const events: CaseEvent[] = [
    { id: "t1-e1", at: ago(1, 6, 30), kind: "incident", text: "Supply loss reported by visitor. No scheduled outage notice received." },
    { id: "t1-e2", at: ago(1, 9, 15), kind: "contact", text: "Contact 1 · Phone call. Ticket SAMPLE-TKT-7731 issued." },
    { id: "t1-e3", at: ago(1, 10, 5), kind: "evidence", text: `EV-${TOUR_REF_SEQ}-02 added: Meter receipt showing estimated bill.` },
    { id: "t1-e4", at: hoursAgo(4), kind: "contact", text: "Contact 2 · Provider app follow-up. No response." },
  ];

  return {
    ref: TOUR_SAMPLE_REF,
    seq: TOUR_REF_SEQ,
    sample: true,
    issue: "outage",
    premises: "business",
    location: "Sample business premises, Lagos",
    disco: "Eko Electricity (EKEDC)",
    incidentDate: isoDay(-1),
    startTime: "06:30",
    duration: "Ongoing — not restored",
    description:
      "No electricity at the shop since yesterday morning. Refrigeration stock is at risk and trading has stopped. I contacted the provider twice and nobody has visited.",
    extras: [{ label: "Who is affected", value: "Only the shop. Neighbouring units on the same street have supply." }],
    status: "evidence",
    createdAt: ago(1, 9, 5),
    updatedAt: hoursAgo(4),
    contacts,
    evidence,
    events,
    doc,
  };
}
