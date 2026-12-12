import type {
  Case,
  CaseStatus,
  Channel,
  Evidence,
  EvidenceType,
  IssueType,
  ReviewStatus,
  WorkspaceKind,
} from "./types";

export const DISCOS = [
  "Abuja Electricity Distribution (AEDC)",
  "Aba Power",
  "Benin Electricity (BEDC)",
  "Eko Electricity (EKEDC)",
  "Enugu Electricity (EEDC)",
  "Ibadan Electricity (IBEDC)",
  "Ikeja Electric",
  "Jos Electricity (JED)",
  "Kaduna Electric",
  "Kano Electricity (KEDCO)",
  "Port Harcourt Electricity (PHED)",
  "Yola Electricity (YEDC)",
  "Maiduguri Electricity (MEDC)",
  "Not sure — I will check my bill",
];

export const ISSUES: Record<IssueType, { label: string; short: string }> = {
  outage: { label: "Electricity interruption (no supply)", short: "Interruption" },
  lowvoltage: { label: "Low or unstable voltage", short: "Low voltage" },
  billing: { label: "Billing or vending dispute", short: "Billing dispute" },
  meter: { label: "Meter fault or missing meter", short: "Meter issue" },
  transformer: { label: "Transformer or feeder fault", short: "Transformer fault" },
  disconnection: { label: "Disconnection I dispute", short: "Disconnection" },
  other: { label: "Something else", short: "Other issue" },
};

export const DURATIONS = [
  "Under 4 hours",
  "4 to 12 hours",
  "12 to 24 hours",
  "1 to 3 days",
  "More than 3 days",
  "Ongoing — not restored",
  "Recurring or intermittent",
];

export const CHANNELS: Record<Channel, string> = {
  phone: "Phone call",
  sms: "SMS",
  email: "Email",
  visit: "Office visit",
  app: "Provider app / web",
  social: "Social media",
};

export const OUTCOMES = [
  "No response",
  "Ticket number issued",
  "Promised a technician visit",
  "Told to wait",
  "Redirected elsewhere",
  "Other",
];

export const EVIDENCE_TYPES: Record<
  EvidenceType,
  { label: string; plural: string; glyph: string; hint: string; core: boolean }
> = {
  bill: {
    label: "Electricity bill",
    plural: "Electricity bills",
    glyph: "BILL",
    hint: "A recent bill or vending receipt showing the account or meter number.",
    core: true,
  },
  photo: {
    label: "Incident photograph",
    plural: "Incident photographs",
    glyph: "PHOTO",
    hint: "Meter display, dark premises, damaged equipment, or the faulty transformer.",
    core: true,
  },
  reference: {
    label: "Previous complaint reference",
    plural: "Complaint references",
    glyph: "REF",
    hint: "A ticket number, SMS or email that the provider gave you.",
    core: true,
  },
  comms: {
    label: "Communication record",
    plural: "Communication records",
    glyph: "COMMS",
    hint: "Screenshot of a chat or message thread, call log entry, or email.",
    core: true,
  },
  document: {
    label: "Supporting document",
    plural: "Supporting documents",
    glyph: "DOC",
    hint: "Anything else that explains the problem: receipts, repair quotes, notices.",
    core: false,
  },
};

export const CORE_TYPES: EvidenceType[] = ["bill", "photo", "reference", "comms"];

export const REVIEW: Record<
  ReviewStatus,
  { label: string; short: string; tone: "yellow" | "lime" | "orange" | "mute"; icon: string; blurb: string }
> = {
  awaiting: {
    label: "Awaiting review",
    short: "Awaiting review",
    tone: "yellow",
    icon: "◐",
    blurb: "Added to the file. You have not reviewed it yet.",
  },
  accepted: {
    label: "Accepted into case record",
    short: "In case record",
    tone: "lime",
    icon: "✓",
    blurb: "You reviewed it and placed it in the case record. This is not verification.",
  },
  clarify: {
    label: "Needs clarification",
    short: "Needs clarification",
    tone: "orange",
    icon: "?",
    blurb: "Something is unclear or incomplete. Add a note or replace it.",
  },
  removed: {
    label: "Removed from case",
    short: "Removed",
    tone: "mute",
    icon: "×",
    blurb: "Kept in the vault for history, left out of the case record and documents.",
  },
};

export const STATUS: Record<
  CaseStatus,
  { label: string; tone: "orange" | "yellow" | "lime" | "cobalt" | "cream"; icon: string; order: number }
> = {
  evidence: { label: "Evidence needed", tone: "orange", icon: "!", order: 0 },
  ready: { label: "Ready to draft", tone: "yellow", icon: "◐", order: 1 },
  prepared: { label: "Complaint prepared", tone: "lime", icon: "✓", order: 2 },
  sent: { label: "Sent by you", tone: "cobalt", icon: "→", order: 3 },
  resolved: { label: "Resolved", tone: "cream", icon: "●", order: 4 },
};

export const WORKSPACE_LABEL: Record<WorkspaceKind, string> = {
  intake: "Incident intake",
  case: "Case workspace",
  evidence: "Evidence review",
  document: "Document studio",
  update: "Case update",
};

/* ------------------------------ evidence maths ----------------------------- */

export type SlotState = "accepted" | "awaiting" | "clarify" | "empty";

export function liveEvidence(c: Case): Evidence[] {
  return c.evidence.filter((e) => e.status !== "removed");
}

export function slotState(c: Case, type: EvidenceType): SlotState {
  const items = c.evidence.filter((e) => e.type === type && e.status !== "removed");
  if (items.some((e) => e.status === "accepted")) return "accepted";
  if (items.some((e) => e.status === "awaiting")) return "awaiting";
  if (items.some((e) => e.status === "clarify")) return "clarify";
  return "empty";
}

export function completeness(c: Case) {
  const slots = CORE_TYPES.map((t) => ({ type: t, state: slotState(c, t) }));
  const filled = slots.filter((s) => s.state === "accepted" || s.state === "awaiting").length;
  const accepted = slots.filter((s) => s.state === "accepted").length;
  const missing = slots.filter((s) => s.state === "empty").map((s) => s.type);
  const clarify = slots.filter((s) => s.state === "clarify").map((s) => s.type);
  return {
    slots,
    filled,
    accepted,
    total: CORE_TYPES.length,
    pct: Math.round((filled / CORE_TYPES.length) * 100),
    missing,
    clarify,
  };
}

/** Status that follows from the evidence record, unless the user has moved the case on. */
export function autoStatus(c: Case): CaseStatus {
  if (c.status === "sent" || c.status === "resolved" || c.status === "prepared") return c.status;
  return completeness(c).filled >= 3 ? "ready" : "evidence";
}

export interface NextAct {
  title: string;
  why: string;
  cta: string;
  go: WorkspaceKind;
  preset?: EvidenceType;
  tone: "orange" | "yellow" | "lime" | "cobalt";
}

export function nextAction(c: Case): NextAct {
  if (c.status === "resolved")
    return {
      title: "Case closed by you",
      why: "You marked this case resolved. Keep the file in case the problem returns.",
      cta: "Open case file",
      go: "case",
      tone: "lime",
    };
  if (c.status === "sent")
    return {
      title: "Wait for a reply, then log it",
      why: "You recorded sending the complaint. When the provider answers, log the response in the chronology.",
      cta: "Log a contact",
      go: "update",
      tone: "cobalt",
    };
  if (c.status === "prepared")
    return {
      title: "Send the complaint and record the date",
      why: "The document is reviewed. GridProof does not submit it for you. Send it through the channel you choose, then mark it sent.",
      cta: "Open document",
      go: "document",
      tone: "lime",
    };
  const comp = completeness(c);
  const order: EvidenceType[] = ["photo", "bill", "reference", "comms"];
  const gap = order.find((t) => comp.missing.includes(t));
  if (comp.clarify.length) {
    const t = comp.clarify[0];
    return {
      title: `Clarify the ${EVIDENCE_TYPES[t].label.toLowerCase()}`,
      why: "An item was flagged as unclear. Add a clearer copy or a note about what is missing.",
      cta: "Review evidence",
      go: "evidence",
      preset: t,
      tone: "orange",
    };
  }
  if (gap && comp.filled < 3) {
    return {
      title: `Add ${/^[aeiou]/i.test(EVIDENCE_TYPES[gap].label) ? "an" : "a"} ${EVIDENCE_TYPES[gap].label.toLowerCase()}`,
      why: EVIDENCE_TYPES[gap].hint,
      cta: `Add ${EVIDENCE_TYPES[gap].glyph.toLowerCase()}`,
      go: "evidence",
      preset: gap,
      tone: "orange",
    };
  }
  if (gap) {
    return {
      title: "Draft the complaint now, or add one more item first",
      why: `The file has ${comp.filled} of ${comp.total} core evidence types. Missing: ${EVIDENCE_TYPES[gap].label.toLowerCase()}. It will be listed as not provided in the document.`,
      cta: "Prepare complaint",
      go: "document",
      tone: "yellow",
    };
  }
  return {
    title: "Prepare the formal complaint",
    why: "Every core evidence type is on file. Draft, edit and review the complaint document before exporting.",
    cta: "Prepare complaint",
    go: "document",
    tone: "yellow",
  };
}

/* --------------------------------- format ---------------------------------- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

export function fmtDate(iso: string): string {
  const d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
  if (isNaN(d.getTime())) return "—";
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fmtStamp(iso: string): string {
  return `${fmtDate(iso)} · ${fmtTime(iso)}`;
}
export function relTime(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "yesterday";
  if (d < 14) return `${d} days ago`;
  return fmtDate(iso);
}
export function isoDay(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function fmtSize(n?: number): string {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
export const refFor = (seq: number) => `GP-2026-${String(seq).padStart(4, "0")}`;
export const evId = (seq: number, n: number) => `EV-${String(seq).padStart(4, "0")}-${pad(n)}`;

/* ------------------------------ document text ------------------------------ */

export function autoSummary(c: Case): string {
  const issue = ISSUES[c.issue].short.toLowerCase();
  const when = `${fmtDate(c.incidentDate)}${c.startTime ? ` at about ${c.startTime}` : ""}`;
  const dur = c.duration ? ` The problem has lasted: ${c.duration.toLowerCase()}.` : "";
  const place = c.premises === "business" ? "business premises" : "residence";
  const extras = c.extras.length ? ` ${c.extras.map((x) => `${x.label}: ${x.value}.`).join(" ")}` : "";
  return `I am writing about an unresolved ${issue} affecting my ${place} at ${c.location}, which began on ${when}.${dur} ${c.description.trim()}${extras}`.replace(/\s+/g, " ");
}

export function autoRequest(c: Case): string {
  switch (c.issue) {
    case "billing":
      return "Please review the disputed charges against my meter readings and vending records, correct the account where it is wrong, and confirm the outcome to me in writing.";
    case "meter":
      return "Please inspect, repair or replace the meter, confirm a date for the visit, and confirm in writing how my account will be treated in the meantime.";
    case "lowvoltage":
      return "Please send a technician to investigate the voltage at my premises, tell me the cause, and confirm in writing when it will be corrected.";
    case "disconnection":
      return "Please confirm the reason for the disconnection, restore supply if it was made in error, and confirm the outcome to me in writing.";
    default:
      return "Please restore supply to my premises, tell me the cause and the expected restoration time, and confirm the outcome to me in writing with a reference number for this complaint.";
  }
}

export function docRecipient(c: Case): string {
  return c.disco && !c.disco.startsWith("Not sure")
    ? `The Customer Care / Complaints Unit, ${c.disco}`
    : "The Customer Care / Complaints Unit, my electricity distribution company";
}

export function docEvidence(c: Case): Evidence[] {
  return c.evidence.filter((e) => e.status !== "removed" && !c.doc.excluded.includes(e.id));
}

export function docChecklist(c: Case) {
  const evCount = docEvidence(c).length;
  return [
    "I have read the whole document.",
    "The dates, places and names match my own records.",
    evCount
      ? `I will attach the ${evCount} evidence item${evCount > 1 ? "s" : ""} listed, or have them ready.`
      : "I understand that no evidence is listed in this document.",
  ];
}

export function docPlainText(c: Case): string {
  const L: string[] = [];
  const sorted = [...c.events]
    .filter((e) => e.kind !== "document" && e.kind !== "case")
    .sort((a, b) => a.at.localeCompare(b.at));
  L.push(`COMPLAINT — ${ISSUES[c.issue].label.toUpperCase()}`);
  L.push(`Case reference: ${c.ref}`);
  if (c.sample) L.push("*** SAMPLE DATA — NOT A REAL COMPLAINT ***");
  L.push("");
  L.push(`To: ${c.doc.recipient}`);
  L.push(`Date prepared: ${fmtDate(new Date().toISOString())}`);
  L.push("");
  L.push("1. INCIDENT SUMMARY");
  L.push(c.doc.summary ?? autoSummary(c));
  L.push("");
  L.push("2. CHRONOLOGY");
  sorted.forEach((e, i) => L.push(`  ${i + 1}. ${fmtStamp(e.at)} — ${e.text}`));
  L.push("");
  L.push("3. PREVIOUS COMPLAINT ATTEMPTS");
  if (!c.contacts.length) L.push("  None recorded.");
  c.contacts.forEach((k, i) =>
    L.push(
      `  ${i + 1}. ${fmtDate(k.at)} — ${CHANNELS[k.channel]}${k.ref ? ` (ref ${k.ref})` : ""}: ${k.summary} Outcome: ${k.outcome}.`,
    ),
  );
  L.push("");
  L.push("4. EVIDENCE REFERENCES");
  const ev = docEvidence(c);
  if (!ev.length) L.push("  No evidence is listed with this complaint.");
  ev.forEach((e) => L.push(`  ${e.id} — ${EVIDENCE_TYPES[e.type].label}: ${e.title} (added ${fmtDate(e.addedAt)})`));
  L.push("");
  L.push("5. RESOLUTION REQUESTED");
  L.push(c.doc.request ?? autoRequest(c));
  L.push("");
  L.push("Prepared with GridProof. The complainant is responsible for the accuracy of this document.");
  return L.join("\n");
}
