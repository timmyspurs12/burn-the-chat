import type { Case, CaseEvent, Contact, DocDraft, Evidence } from "./types";
import { autoStatus, docRecipient, evId, isoDay, refFor } from "./derive";

const ago = (days: number, hh = 9, mm = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
};
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

const blankDoc = (c: Pick<Case, "disco">): DocDraft => ({
  recipient: docRecipient({ disco: c.disco } as Case),
  summary: null,
  request: null,
  excluded: [],
  checks: [false, false, false],
  reviewedAt: null,
  exportedAt: null,
});

export function blankDocFor(disco: string): DocDraft {
  return blankDoc({ disco });
}

let n = 0;
const id = (p: string) => `${p}-${++n}-${Math.random().toString(36).slice(2, 6)}`;

export function makeSeed(): Case[] {
  /* ------------------------------ GP-2026-0041 ------------------------------ */
  const c41contacts: Contact[] = [
    {
      id: id("ct"),
      channel: "phone",
      at: ago(1, 9, 15),
      ref: "SAMPLE-TKT-7731",
      summary: "Called customer care to report no supply since early morning.",
      outcome: "Ticket number issued",
    },
    {
      id: id("ct"),
      channel: "app",
      at: hoursAgo(4),
      summary: "Followed up through the provider app. The ticket still shows as open.",
      outcome: "No response",
    },
  ];
  const c41evidence: Evidence[] = [
    {
      id: evId(41, 1),
      type: "reference",
      title: "Provider SMS acknowledging ticket SAMPLE-TKT-7731",
      source: "Screenshot of SMS from provider (sample)",
      addedAt: ago(1, 9, 40),
      status: "accepted",
      fileName: "sample-ticket-sms.png",
      sample: true,
    },
  ];
  const c41events: CaseEvent[] = [
    { id: id("ev"), at: ago(1, 6, 30), kind: "incident", text: "Supply to the premises is lost. No scheduled outage notice received." },
    { id: id("ev"), at: ago(1, 9, 15), kind: "contact", text: "Contact 1 · Phone call. Ticket SAMPLE-TKT-7731 issued." },
    { id: id("ev"), at: ago(1, 9, 40), kind: "evidence", text: "EV-0041-01 added: Provider SMS acknowledging the ticket." },
    { id: id("ev"), at: hoursAgo(4), kind: "contact", text: "Contact 2 · Provider app follow-up. No response." },
  ];
  const c41: Case = {
    ref: refFor(41),
    seq: 41,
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
    extras: [{ label: "Who is affected", value: "Only my shop. Neighbouring units on the same street have supply." }],
    status: "evidence",
    createdAt: ago(1, 9, 5),
    updatedAt: hoursAgo(4),
    contacts: c41contacts,
    evidence: c41evidence,
    events: c41events,
    doc: blankDoc({ disco: "Eko Electricity (EKEDC)" }),
  };

  /* ------------------------------ GP-2026-0038 ------------------------------ */
  const c38: Case = {
    ref: refFor(38),
    seq: 38,
    sample: true,
    issue: "lowvoltage",
    premises: "home",
    location: "Sample residence, Abuja",
    disco: "Abuja Electricity Distribution (AEDC)",
    incidentDate: isoDay(-6),
    startTime: "19:00",
    duration: "Recurring or intermittent",
    description:
      "Voltage drops every evening and the refrigerator compressor keeps tripping. The voltage on the wall meter reads well under normal for several hours at a time.",
    extras: [{ label: "Appliance affected", value: "Refrigerator and ceiling fans" }],
    status: "evidence",
    createdAt: ago(6, 20, 10),
    updatedAt: ago(2, 14, 30),
    contacts: [
      { id: id("ct"), channel: "phone", at: ago(5, 8, 5), ref: "SAMPLE-AB-2210", summary: "Reported low voltage to customer care.", outcome: "Ticket number issued" },
      { id: id("ct"), channel: "visit", at: ago(4, 11, 0), summary: "Visited the district office. Told the feeder is under review.", outcome: "Told to wait" },
      { id: id("ct"), channel: "sms", at: ago(3, 17, 45), summary: "Sent an SMS quoting the ticket number.", outcome: "No response" },
    ],
    evidence: [
      { id: evId(38, 1), type: "bill", title: "March vending receipt with meter number", source: "Photo of printed receipt (sample)", addedAt: ago(5, 8, 30), status: "accepted", fileName: "sample-receipt.jpg", sample: true },
      { id: evId(38, 2), type: "photo", title: "Wall voltmeter showing a low reading at 20:10", source: "Phone photo (sample)", addedAt: ago(4, 20, 15), status: "accepted", fileName: "sample-voltmeter.jpg", sample: true },
      { id: evId(38, 3), type: "reference", title: "Ticket SAMPLE-AB-2210 confirmation", source: "SMS screenshot (sample)", addedAt: ago(5, 8, 20), status: "accepted", fileName: "sample-ticket.png", sample: true },
      { id: evId(38, 4), type: "photo", title: "Duplicate voltmeter photo", source: "Phone photo (sample)", addedAt: ago(4, 20, 20), status: "removed", fileName: "sample-voltmeter-2.jpg", sample: true },
      { id: evId(38, 5), type: "comms", title: "SMS thread with district office", source: "Screenshot (sample)", addedAt: ago(2, 14, 30), status: "awaiting", fileName: "sample-sms-thread.png", sample: true },
    ],
    events: [
      { id: id("ev"), at: ago(6, 19, 0), kind: "incident", text: "Evening voltage drop begins. Recurs nightly." },
      { id: id("ev"), at: ago(5, 8, 5), kind: "contact", text: "Contact 1 · Phone call. Ticket SAMPLE-AB-2210 issued." },
      { id: id("ev"), at: ago(4, 11, 0), kind: "contact", text: "Contact 2 · District office visit. Told to wait." },
      { id: id("ev"), at: ago(3, 17, 45), kind: "contact", text: "Contact 3 · SMS quoting the ticket. No response." },
      { id: id("ev"), at: ago(2, 14, 30), kind: "evidence", text: "EV-0038-05 added: SMS thread with district office." },
    ],
    doc: blankDoc({ disco: "Abuja Electricity Distribution (AEDC)" }),
  };
  c38.status = autoStatus(c38);

  /* ------------------------------ GP-2026-0033 ------------------------------ */
  const c33: Case = {
    ref: refFor(33),
    seq: 33,
    sample: true,
    issue: "billing",
    premises: "business",
    location: "Sample provisions shop, Ibadan",
    disco: "Ibadan Electricity (IBEDC)",
    incidentDate: isoDay(-19),
    startTime: "",
    duration: "Recurring or intermittent",
    description:
      "The estimated bill for last month is more than three times what the shop normally pays. The meter has been working and token purchases were up to date.",
    extras: [{ label: "Amount in dispute", value: "Sample figure — ₦000,000" }],
    status: "sent",
    createdAt: ago(19, 12, 0),
    updatedAt: ago(5, 10, 0),
    contacts: [
      { id: id("ct"), channel: "email", at: ago(14, 10, 0), summary: "Emailed billing to ask for the meter readings used.", outcome: "No response" },
    ],
    evidence: [
      { id: evId(33, 1), type: "bill", title: "Disputed monthly bill", source: "Scan of printed bill (sample)", addedAt: ago(18, 12, 30), status: "clarify", clarifyNote: "The billing month is cut off at the top of the scan.", fileName: "sample-bill-scan.pdf", sample: true },
      { id: evId(33, 2), type: "comms", title: "Email to billing department", source: "Email export (sample)", addedAt: ago(14, 10, 5), status: "accepted", fileName: "sample-email.pdf", sample: true },
    ],
    events: [
      { id: id("ev"), at: ago(19, 12, 0), kind: "incident", text: "Disputed estimated bill received." },
      { id: id("ev"), at: ago(14, 10, 0), kind: "contact", text: "Contact 1 · Email to billing. No response." },
      { id: id("ev"), at: ago(5, 10, 0), kind: "document", text: "Complaint marked as sent by you." },
    ],
    doc: { ...blankDoc({ disco: "Ibadan Electricity (IBEDC)" }), checks: [true, true, true], reviewedAt: ago(5, 9, 40), exportedAt: ago(5, 9, 50) },
  };

  return [c41, c38, c33];
}
