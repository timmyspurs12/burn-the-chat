// GridProof domain model. Everything here is user-entered or SAMPLE data.
// Nothing here is verified by a provider or regulator.

export type EvidenceType = "bill" | "photo" | "reference" | "comms" | "document";
export type ReviewStatus = "awaiting" | "accepted" | "clarify" | "removed";
export type CaseStatus = "evidence" | "ready" | "prepared" | "sent" | "resolved";
export type IssueType =
  | "outage"
  | "lowvoltage"
  | "billing"
  | "meter"
  | "transformer"
  | "disconnection"
  | "other";
export type Channel = "phone" | "sms" | "email" | "visit" | "app" | "social";
export type Premises = "business" | "home";
export type EventKind = "incident" | "contact" | "evidence" | "case" | "document" | "note";

export interface Evidence {
  id: string;
  type: EvidenceType;
  title: string;
  source: string;
  addedAt: string; // ISO
  status: ReviewStatus;
  fileName?: string;
  fileSize?: number;
  /** True when the file bytes are held in this browser's IndexedDB (see lib/files.ts). */
  hasFile?: boolean;
  clarifyNote?: string;
  sample?: boolean;
}

export interface Contact {
  id: string;
  channel: Channel;
  at: string; // ISO
  ref?: string;
  summary: string;
  outcome: string;
}

export interface CaseEvent {
  id: string;
  at: string; // ISO
  kind: EventKind;
  text: string;
}

export interface DocDraft {
  recipient: string;
  summary: string | null; // null = auto-drafted from the case record
  request: string | null;
  excluded: string[]; // evidence ids left out of the document
  checks: [boolean, boolean, boolean];
  reviewedAt: string | null;
  exportedAt: string | null;
}

export interface Case {
  ref: string; // GP-2026-0041
  seq: number;
  sample: boolean;
  issue: IssueType;
  premises: Premises;
  location: string;
  disco: string;
  incidentDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM or ""
  duration: string;
  description: string;
  extras: { label: string; value: string }[];
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  contacts: Contact[];
  evidence: Evidence[];
  events: CaseEvent[];
  doc: DocDraft;
}

export interface DraftAttempt {
  channel: Channel;
  date: string;
  ref: string;
  summary: string;
}
export interface DraftEvidence {
  type: EvidenceType;
  title: string;
  fileName?: string;
  fileSize?: number;
}
export interface IntakeDraft {
  heard: string;
  location: string;
  disco: string;
  premises: Premises | "";
  issue: IssueType | "";
  date: string;
  time: string;
  duration: string;
  description: string;
  extra: Record<string, string>;
  attemptsAnswer: "" | "none" | "some";
  attempts: DraftAttempt[];
  evidence: DraftEvidence[];
}

export const emptyDraft = (): IntakeDraft => ({
  heard: "",
  location: "",
  disco: "",
  premises: "",
  issue: "",
  date: "",
  time: "",
  duration: "",
  description: "",
  extra: {},
  attemptsAnswer: "",
  attempts: [],
  evidence: [],
});

export type WorkspaceKind = "intake" | "case" | "evidence" | "document" | "update";

export interface Intent {
  kind: WorkspaceKind;
  utterance: string; // what the user typed (or nav label)
  reason: string; // why the composer chose this workspace
  nonce: number;
}
