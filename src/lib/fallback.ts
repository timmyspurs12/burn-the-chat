// DETERMINISTIC DEMO FALLBACK — not a live model.
//
// When the GridProof model-generation path (POST /api/chat → OpenUI Gateway → OpenUI Lang)
// is unavailable or fails, this module provides a clearly-labelled deterministic
// composer: it reads the user's words, decides which workspace the task needs, extracts
// what it can, and emits a real OpenUI Lang program that the same <Renderer /> parses
// and renders. It is NOT a substitute for the model: the live path is always preferred,
// and the UI states loudly when this fallback is in use.

import type { Case, EvidenceType, Intent, IntakeDraft, IssueType, WorkspaceKind, Premises } from "./types";
import { emptyDraft } from "./types";
import { DISCOS, ISSUES, completeness, isoDay, fmtDate, CHANNELS } from "./derive";

const q = (s: string) => JSON.stringify(s);
const list = (ids: string[]) => `[${ids.join(", ")}]`;

/* --------------------------------- routing --------------------------------- */

export interface Routed {
  kind: WorkspaceKind;
  reason: string;
}

export function route(text: string, active: Case | null): Routed {
  const t = text.toLowerCase();
  const has = (re: RegExp) => re.test(t);

  const wantsDoc = has(/\b(formal|letter|escalat|petition)\b|prepare (a |the |my )?(formal |written )?complaint|(write|draft|generate|compose) .*(complaint|letter|document)|complaint (document|letter)/);
  const wantsEvidence = has(/\bevidence\b|\bproof\b|what (do i|am i) (need|missing)|\bmissing\b|\bupload\b|\battach\b|\bvault\b|add (a |my |the )?(photo|picture|bill|receipt|screenshot)/);
  const wantsUpdate = has(/\bfollow(ed)?[ -]?up\b|called (them |again)|contacted (them )?again|they (said|promised|replied|called|told)|technician|\blog (a |my )?(call|contact)|\bupdate\b|\bjust (called|spoke|rang)/);
  const wantsCase = has(/\b(show|open|status|summary|where am i|timeline|chronolog|my case|case file|case workspace)\b/);
  const problem = has(/electric|power|light|nepa|supply|voltage|meter|\bbill|transformer|outage|blackout|disconnect|token|vend|tariff/);

  const needCase = (k: WorkspaceKind, why: string): Routed =>
    active
      ? { kind: k, reason: why }
      : { kind: "intake", reason: "You asked for a case task, but no case file is open yet. Starting with incident intake." };

  if (wantsDoc) return needCase("document", "Asked to prepare a formal complaint → document-preparation workspace.");
  if (wantsEvidence) return needCase("evidence", "Asked about evidence → evidence-review workspace.");
  if (wantsUpdate && active && !has(/since (yesterday|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/))
    return { kind: "update", reason: "Described new contact with the provider → case-update workspace." };
  if (wantsCase && active) return { kind: "case", reason: "Asked to see the case → case workspace." };
  if (problem || !active)
    return { kind: "intake", reason: "Described a new electricity problem → incident-intake workspace." };
  return { kind: "case", reason: "No specific task detected → showing the open case file." };
}

/* ------------------------------- extraction -------------------------------- */

const NUM: Record<string, number> = { once: 1, one: 1, twice: 2, two: 2, thrice: 3, three: 3, four: 4, five: 5 };
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const CITIES = [
  "Lagos", "Abuja", "Ibadan", "Port Harcourt", "Kano", "Kaduna", "Enugu", "Benin", "Jos", "Yola", "Maiduguri", "Aba",
  "Ikeja", "Lekki", "Surulere", "Yaba", "Ikorodu", "Ajah", "Maryland", "Victoria Island", "Gwarinpa", "Wuse", "Garki",
  "Onitsha", "Owerri", "Warri", "Abeokuta", "Ilorin", "Akure", "Osogbo",
];

export interface Extracted {
  issue?: IssueType;
  date?: string;
  dateWords?: string;
  attempts?: number;
  city?: string;
  premises?: Premises;
  ongoing?: boolean;
}

export function extract(text: string): Extracted {
  const t = text.toLowerCase();
  const out: Extracted = {};

  if (/low voltage|voltage|dim|fluctuat|surge|flicker|trip/.test(t)) out.issue = "lowvoltage";
  else if (/disconnect/.test(t)) out.issue = "disconnection";
  else if (/transformer|feeder/.test(t)) out.issue = "transformer";
  else if (/\bmeter\b/.test(t) && !/no (light|power|electric)/.test(t)) out.issue = "meter";
  else if (/\bbill|estimated|overcharg|tariff|billing|vend|token/.test(t)) out.issue = "billing";
  else if (/no (electricity|light|power|supply|nepa)|blackout|outage|without (power|light|electricity)|power cut|no nepa|lights? (are |is )?(off|out|gone)/.test(t))
    out.issue = "outage";
  else if (/electric|power|light|nepa/.test(t)) out.issue = "outage";

  if (/\byesterday\b/.test(t)) {
    out.date = isoDay(-1);
    out.dateWords = "yesterday";
  } else if (/\btoday\b|this morning|tonight|this evening/.test(t)) {
    out.date = isoDay(0);
    out.dateWords = "today";
  } else if (/last night/.test(t)) {
    out.date = isoDay(-1);
    out.dateWords = "last night";
  } else if (/last week/.test(t)) {
    out.date = isoDay(-7);
    out.dateWords = "last week";
  } else {
    const ago = t.match(/(\d+|one|two|three|four|five|six|seven)\s+days?(\s+ago)?/);
    const dayName = DAYS.find((d) => new RegExp(`\\b${d}\\b`).test(t));
    if (ago && /ago|since|for/.test(t)) {
      const nn = isNaN(Number(ago[1])) ? ({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 } as Record<string, number>)[ago[1]] : Number(ago[1]);
      out.date = isoDay(-nn);
      out.dateWords = `${nn} days ago`;
    } else if (dayName) {
      const diff = (new Date().getDay() - DAYS.indexOf(dayName) + 7) % 7;
      out.date = isoDay(-diff);
      out.dateWords = dayName;
    }
  }

  if (/contact|call|report|complain|rang|phoned|texted|emailed|visited|told them|reached/.test(t)) {
    const m = t.match(/\b(once|twice|thrice)\b|\b(\d+|one|two|three|four|five)\s*(?:times|x)\b/);
    if (m) {
      const w = m[1] ?? m[2];
      out.attempts = NUM[w] ?? Number(w);
    }
  }

  const city = CITIES.find((c) => new RegExp(`\\b${c}\\b`, "i").test(text));
  if (city) out.city = city;

  if (/\b(shop|store|business|office|salon|restaurant|factory|market|kiosk|warehouse|bakery|pharmacy|clinic)\b/.test(t)) out.premises = "business";
  else if (/\b(home|house|flat|apartment|family|bungalow|estate|residence)\b/.test(t)) out.premises = "home";

  if (/since|still|not (been )?restored|ongoing|no (electricity|light|power)/.test(t)) out.ongoing = true;
  return out;
}

export function draftFrom(text: string, x: Extracted): IntakeDraft {
  const d = emptyDraft();
  d.heard = text;
  d.description = text.trim();
  if (x.issue) d.issue = x.issue;
  if (x.date) d.date = x.date;
  if (x.premises) d.premises = x.premises;
  if (x.city) d.location = ""; // city is only a hint; exact location comes from the user
  if (x.ongoing && x.issue === "outage") d.duration = "Ongoing — not restored";
  if (x.attempts) {
    d.attemptsAnswer = "some";
    d.attempts = Array.from({ length: x.attempts }, () => ({
      channel: "phone" as const,
      date: "",
      ref: "",
      summary: "",
    }));
  }
  return d;
}

/* -------------------------------- programs --------------------------------- */

export interface Composed {
  program: string;
  draft?: IntakeDraft;
  kind: WorkspaceKind;
}

export function compose(intent: Pick<Intent, "kind" | "utterance">, active: Case | null): Composed {
  switch (intent.kind) {
    case "intake":
      return composeIntake(intent.utterance);
    case "case":
      return { kind: "case", program: caseProgram(active) };
    case "evidence":
      return { kind: "evidence", program: evidenceProgram(active, intent.utterance) };
    case "document":
      return { kind: "document", program: documentProgram(active) };
    case "update":
      return { kind: "update", program: updateProgram(active, intent.utterance) };
  }
}

function caseProgram(c: Case | null): string {
  const deck = c
    ? `${c.ref} · ${ISSUES[c.issue].short}${c.sample ? " · SAMPLE DATA" : ""}. Every panel reads the live case record.`
    : "No case selected.";
  return [
    `root = Workspace("case", "Case workspace", ${q(deck)}, [identity, record, register])`,
    `identity = Region("identity", [header, summary, docs])`,
    `header = CaseHeader()`,
    `summary = IncidentSummary()`,
    `docs = DocumentAccess()`,
    `record = Region("record", [timeline, contacts])`,
    `timeline = Chronology(true)`,
    `contacts = ContactLog(false, null)`,
    `register = Region("register", [next, checklist, ledger])`,
    `next = NextAction()`,
    `checklist = EvidenceChecklist()`,
    `ledger = EvidenceLedger("ledger")`,
  ].join("\n");
}

function evidenceProgram(c: Case | null, text: string): string {
  const t = text.toLowerCase();
  const named: EvidenceType | null = /photo|picture|image/.test(t)
    ? "photo"
    : /\bbill|receipt|token/.test(t)
      ? "bill"
      : /screenshot|chat|message|sms|email|whatsapp/.test(t)
        ? "comms"
        : /ticket|reference/.test(t)
          ? "reference"
          : null;
  const gap = c ? completeness(c).missing[0] : null;
  const preset = named ?? gap ?? null;
  const missingTxt = c
    ? completeness(c).missing.length
      ? `${completeness(c).missing.length} core evidence type${completeness(c).missing.length > 1 ? "s" : ""} still missing.`
      : "All core evidence types are on file."
    : "";
  return [
    `root = Workspace("evidence", "Evidence review", ${q(`${c?.ref ?? ""} · ${missingTxt} Add, review and sort items without leaving this screen.`)}, [main, side])`,
    `main = Region("main", [tip, vault])`,
    `tip = Annotation("Accepting an item means YOU reviewed it and placed it in the case record. GridProof does not verify authenticity.")`,
    `vault = EvidenceLedger("vault")`,
    `side = Region("side", [checklist, add])`,
    `checklist = EvidenceChecklist()`,
    `add = AddEvidence(${preset ? q(preset) : "null"})`,
  ].join("\n");
}

function documentProgram(c: Case | null): string {
  return [
    `root = Workspace("document", "Complaint document studio", ${q(`${c?.ref ?? ""} · Edit the draft, review it, then export. Export unlocks only after review.`)}, [main, side])`,
    `main = Region("main", [studio])`,
    `studio = DocumentStudio()`,
    `side = Region("side", [gate, checklist])`,
    `gate = ReviewGate()`,
    `checklist = EvidenceChecklist()`,
  ].join("\n");
}

function updateProgram(c: Case | null, text: string): string {
  return [
    `root = Workspace("update", "Case update", ${q(`${c?.ref ?? ""} · Log what just happened. The chronology and document update in place.`)}, [main, side])`,
    `main = Region("main", [contacts, timeline])`,
    `contacts = ContactLog(true, ${q(text.trim())})`,
    `timeline = Chronology(true)`,
    `side = Region("side", [header, next])`,
    `header = CaseHeader()`,
    `next = NextAction()`,
  ].join("\n");
}

function composeIntake(text: string): Composed {
  const x = extract(text);
  const draft = draftFrom(text, x);

  const chips: string[] = [];
  const missing: string[] = [];
  if (x.issue) chips.push(`Issue · ${ISSUES[x.issue].short}`);
  else missing.push("Type of issue");
  if (x.date) chips.push(`Started · ${x.dateWords} (${fmtDate(x.date)})`);
  else missing.push("Incident date");
  if (x.attempts) chips.push(`Previous contacts · ${x.attempts}`);
  if (x.premises) chips.push(`Premises · ${x.premises === "business" ? "Business" : "Home"}`);
  else missing.push("Home or business");
  if (x.city) chips.push(`Area · ${x.city} (city only)`);
  missing.push("Exact location", "Distribution company");
  if (!x.attempts) missing.push("Previous complaint attempts");
  missing.push("Evidence on hand");

  const issue = x.issue ?? "outage";
  const business = x.premises === "business";

  const s1: string[] = [
    `f_loc = Field("location", "Where is the problem?", "text", ${q(x.city ? `You mentioned ${x.city}. Add the street, area or landmark.` : "Street, area or landmark. Be specific.")}, null)`,
    `f_disco = Field("disco", "Distribution company", "select", "Check the top of your bill if unsure.", ${list(DISCOS.map(q))})`,
    `f_prem = Field("premises", "Premises type", "premises", null, null)`,
  ];
  const s1ids = ["f_loc", "f_disco", "f_prem"];
  if (business || issue === "billing" || issue === "meter") {
    s1.push(`f_meter = Field("meterno", "Meter or account number", "text", "Optional. It is printed on your bill or token receipt.", null)`);
    s1ids.push("f_meter");
  }

  const s2: string[] = [
    `f_issue = Field("issue", "What kind of problem is it?", "select", null, ${list(Object.values(ISSUES).map((i) => q(i.label)))})`,
    `f_date = Field("date", "Incident date", "date", "The day it started. It cannot be in the future.", null)`,
    `f_time = Field("time", "Approximate start time", "time", "Optional. A best guess is fine.", null)`,
    `f_dur = Field("duration", "How long has it lasted?", "select", null, ${list(["Under 4 hours", "4 to 12 hours", "12 to 24 hours", "1 to 3 days", "More than 3 days", "Ongoing — not restored", "Recurring or intermittent"].map(q))})`,
  ];
  const s2ids = ["f_issue", "f_date", "f_time", "f_dur"];
  if (issue === "outage") {
    s2.push(`f_x = Field("scope", "Who is affected?", "select", "Helps show whether this is a local fault.", ${list(["Only my premises", "Neighbours also have no supply", "The whole street or area", "I do not know"].map(q))})`);
    s2ids.push("f_x");
  } else if (issue === "lowvoltage" || issue === "transformer") {
    s2.push(`f_x = Field("damage", "Appliances or stock affected", "text", "Optional. Name what tripped, failed or was damaged.", null)`);
    s2ids.push("f_x");
  } else if (issue === "billing") {
    s2.push(`f_x = Field("amount", "Amount in dispute", "text", "Optional. Quote the figure on the bill.", null)`);
    s2ids.push("f_x");
  }
  s2.push(`f_desc = Field("description", "Describe what happened", "textarea", "Facts in order: what, when, what you did. Minimum 15 characters.", null)`);
  s2ids.push("f_desc");

  const lines = [
    `root = Workspace("intake", "Open a case file", ${q("Built from your description. Confirm what we understood, then fill the gaps. Nothing is saved as a case until you open the file.")}, [main, side])`,
    `main = Region("main", [heard, step1, step2, step3, step4])`,
    `heard = Understood(${q(text.trim())}, ${list(chips.map(q))}, ${list(missing.map(q))})`,
    `step1 = IntakeStep(1, "Where it happened", "Location and the company that supplies you.", ${list(s1ids)})`,
    ...s1,
    `step2 = IntakeStep(2, "What happened", ${q(x.issue ? "We guessed the issue type from your words. Change it if wrong." : "Tell us the type of problem and when it began.")}, ${list(s2ids)})`,
    ...s2,
    `step3 = IntakeStep(3, "What you have already tried", ${q(x.attempts ? `You said you contacted the provider ${x.attempts} time${x.attempts > 1 ? "s" : ""}. Add the date and how, even roughly.` : "Contact attempts make a complaint stronger. Record them, or say none yet.")}, [f_att])`,
    `f_att = Field("attempts", "Previous complaint attempts", "attempts", null, ${list(Object.values(CHANNELS).map(q))})`,
    `step4 = IntakeStep(4, "Evidence you already have", "Optional now. You can add evidence after the file is open.", [f_ev])`,
    `f_ev = Field("evidence", "Supporting evidence", "evidence", null, null)`,
    `side = Region("side", [sheet, tip])`,
    `sheet = IntakeSheet()`,
    `tip = Annotation("This sheet is your docket preview. It fills in as you answer. No AI reply needed.")`,
  ];
  return { kind: "intake", program: lines.join("\n"), draft };
}

export const SUGGESTIONS = [
  "My shop has had no electricity since yesterday. I contacted the provider twice.",
  "What evidence am I missing?",
  "Help me prepare a formal complaint.",
];
