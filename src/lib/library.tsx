/**
 * GridProof's OpenUI component library.
 *
 * The model generates an OpenUI Lang program against this library; the official
 * React <Renderer> from @openuidev/react-lang renders it. Components read live case
 * data from the shell-owned store (src/lib/store.tsx), so once a program is rendered
 * every control keeps working without another model response.
 *
 * Entry point for `openui generate src/lib/library.tsxx --spec --out src/generated/spec.json`.
 */
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod/v4";
import { Annotation as AnnotationText, Note, WorkspaceFrame } from "@/components/blocks/frame";
import {
  CaseHeader as CaseHeaderView,
  Chronology as ChronologyView,
  ContactLog as ContactLogView,
  DocumentAccess as DocumentAccessView,
  IncidentSummary as IncidentSummaryView,
  NextAction as NextActionView,
} from "@/components/blocks/case-blocks";
import {
  AddEvidence as AddEvidenceView,
  EvidenceChecklist as EvidenceChecklistView,
  EvidenceLedger as EvidenceLedgerView,
} from "@/components/blocks/evidence-blocks";
import {
  Field as FieldView,
  IntakeSheet as IntakeSheetView,
  IntakeStep as IntakeStepView,
  Understood as UnderstoodView,
} from "@/components/blocks/intake-blocks";
import { DocumentStudio as DocumentStudioView, ReviewGate as ReviewGateView } from "@/components/blocks/document-blocks";
import type { EvidenceType } from "@/lib/types";

const evidenceType = z.enum(["bill", "photo", "reference", "comms", "document"]);

/* ---------------------------------- blocks --------------------------------- */

const CaseHeader = defineComponent({
  name: "CaseHeader",
  description: "Docket-style header for the active case: reference, issue, location, status stamp, key dates.",
  props: z.object({}),
  component: () => <CaseHeaderView />,
});

const IncidentSummary = defineComponent({
  name: "IncidentSummary",
  description: "Incident facts for the active case with inline editing.",
  props: z.object({}),
  component: () => <IncidentSummaryView />,
});

const Chronology = defineComponent({
  name: "Chronology",
  description: "Numbered chronological record of the active case. allowAdd=true shows a note composer.",
  props: z.object({ allowAdd: z.boolean().optional() }),
  component: ({ props }) => <ChronologyView allowAdd={props.allowAdd} />,
});

const ContactLog = defineComponent({
  name: "ContactLog",
  description:
    "Previous contact attempts with the provider and a form to log a new one. openComposer opens the form; prefill seeds the summary text.",
  props: z.object({ openComposer: z.boolean().optional(), prefill: z.string().optional() }),
  component: ({ props }) => <ContactLogView openComposer={props.openComposer} prefill={props.prefill} />,
});

const EvidenceChecklist = defineComponent({
  name: "EvidenceChecklist",
  description: "Live evidence checklist with progress meter. Rows update when evidence is added or reviewed.",
  props: z.object({}),
  component: () => <EvidenceChecklistView />,
});

const EvidenceLedger = defineComponent({
  name: "EvidenceLedger",
  description:
    "Evidence list. layout 'ledger' is a compact register; 'vault' adds review-status filters and per-item review actions.",
  props: z.object({ layout: z.enum(["ledger", "vault"]).optional() }),
  component: ({ props }) => <EvidenceLedgerView layout={props.layout} />,
});

const AddEvidence = defineComponent({
  name: "AddEvidence",
  description: "Form to add one evidence item. preset suggests the evidence type most needed.",
  props: z.object({ preset: evidenceType.optional() }),
  component: ({ props }) => <AddEvidenceView preset={props.preset as EvidenceType | undefined} />,
});

const NextAction = defineComponent({
  name: "NextAction",
  description: "Single recommended next step derived from the evidence record, with one button.",
  props: z.object({}),
  component: () => <NextActionView />,
});

const DocumentAccess = defineComponent({
  name: "DocumentAccess",
  description: "Entry card for the complaint document showing review state.",
  props: z.object({}),
  component: () => <DocumentAccessView />,
});

const DocumentStudio = defineComponent({
  name: "DocumentStudio",
  description: "Editable complaint document: recipient, summary, chronology, attempts, evidence references, requested resolution.",
  props: z.object({}),
  component: () => <DocumentStudioView />,
});

const ReviewGate = defineComponent({
  name: "ReviewGate",
  description: "Review checklist and gated export controls for the complaint document.",
  props: z.object({}),
  component: () => <ReviewGateView />,
});

const Note_ = defineComponent({
  name: "Note",
  description: "A short notice. tone is one of info, warning, success.",
  props: z.object({ tone: z.enum(["info", "warning", "success"]), title: z.string(), body: z.string() }),
  component: ({ props }) => <Note tone={props.tone} title={props.title} body={props.body} />,
});

const Annotation_ = defineComponent({
  name: "Annotation",
  description: "A short editorial margin note, used sparingly to explain how a panel works.",
  props: z.object({ text: z.string() }),
  component: ({ props }) => <AnnotationText text={props.text} />,
});

/* ---------------------------------- intake --------------------------------- */

const Field = defineComponent({
  name: "Field",
  description:
    "One intake control bound to the incident draft. kind: text, textarea, select, date, time, premises, attempts, evidence. options only for select.",
  props: z.object({
    name: z.string(),
    label: z.string(),
    kind: z.enum(["text", "textarea", "select", "date", "time", "premises", "attempts", "evidence"]),
    hint: z.string().optional(),
    options: z.array(z.string()).optional(),
  }),
  component: ({ props }) => (
    <FieldView fieldKey={props.name} label={props.label} kind={props.kind} hint={props.hint} options={props.options} />
  ),
});

const IntakeStep = defineComponent({
  name: "IntakeStep",
  description: "A numbered intake step that unlocks when previous steps are valid. Contains Field components.",
  props: z.object({ n: z.number(), title: z.string(), hint: z.string(), fields: z.array(Field.ref) }),
  component: ({ props, renderNode }) => (
    <IntakeStepView n={props.n} title={props.title} hint={props.hint}>
      {renderNode(props.fields)}
    </IntakeStepView>
  ),
});

const Understood = defineComponent({
  name: "Understood",
  description: "Shows the user's own words, the facts extracted from them, and what is still needed.",
  props: z.object({ heard: z.string(), found: z.array(z.string()), missing: z.array(z.string()) }),
  component: ({ props }) => <UnderstoodView heard={props.heard} chips={props.found} missing={props.missing} />,
});

const IntakeSheet = defineComponent({
  name: "IntakeSheet",
  description: "Live docket preview of the incident draft with the button that opens the case file.",
  props: z.object({}),
  component: () => <IntakeSheetView />,
});

/* ------------------------------- layout / root ------------------------------ */

const Block = z.union([
  CaseHeader.ref,
  IncidentSummary.ref,
  Chronology.ref,
  ContactLog.ref,
  EvidenceChecklist.ref,
  EvidenceLedger.ref,
  AddEvidence.ref,
  NextAction.ref,
  DocumentAccess.ref,
  DocumentStudio.ref,
  ReviewGate.ref,
  Note_.ref,
  Annotation_.ref,
  IntakeStep.ref,
  Understood.ref,
  IntakeSheet.ref,
]);

const Region = defineComponent({
  name: "Region",
  description:
    "A named region of the workspace grid. slot is one of identity, record, register (case layout) or main, side (two-column layouts).",
  props: z.object({ slot: z.enum(["identity", "record", "register", "main", "side"]), blocks: z.array(Block) }),
  component: ({ props, renderNode }) => (
    <div className={`gp-region gp-region--${props.slot}`} data-slot={props.slot}>
      {renderNode(props.blocks)}
    </div>
  ),
});

const Workspace = defineComponent({
  name: "Workspace",
  description: "Root of every generated workspace. kind selects the grid composition; regions fill it.",
  props: z.object({
    kind: z.enum(["intake", "case", "evidence", "document", "update"]),
    title: z.string(),
    deck: z.string(),
    regions: z.array(Region.ref),
  }),
  component: ({ props, renderNode }) => (
    <WorkspaceFrame kind={props.kind} title={props.title} deck={props.deck}>
      {renderNode(props.regions)}
    </WorkspaceFrame>
  ),
});

export const library = createLibrary({
  root: "Workspace",
  components: [
    Workspace,
    Region,
    CaseHeader,
    IncidentSummary,
    Chronology,
    ContactLog,
    EvidenceChecklist,
    EvidenceLedger,
    AddEvidence,
    NextAction,
    DocumentAccess,
    DocumentStudio,
    ReviewGate,
    Annotation_,
    Note_,
    IntakeStep,
    Field,
    Understood,
    IntakeSheet,
  ],
  componentGroups: [
    {
      name: "Layout",
      components: ["Workspace", "Region"],
      notes: [
        "- Always start with root = Workspace(...).",
        "- Define each Region and block as its own statement, then place them in the root's regions argument.",
      ],
    },
    {
      name: "Case record",
      components: ["CaseHeader", "IncidentSummary", "Chronology", "ContactLog", "NextAction", "DocumentAccess"],
    },
    { name: "Evidence", components: ["EvidenceChecklist", "EvidenceLedger", "AddEvidence"] },
    { name: "Document", components: ["DocumentStudio", "ReviewGate"] },
    { name: "Intake", components: ["Understood", "IntakeStep", "Field", "IntakeSheet"] },
    { name: "Guidance", components: ["Annotation", "Note"] },
  ],
});

export const promptOptions = {
  preamble:
    "You generate the task workspace for GridProof, a workbench for electricity-supply complaints in Nigeria. " +
    "The stable shell (case register, navigation, case switching) is owned by the app and is never part of your program. " +
    "Your root must always be Workspace(...); it renders a full-width workspace with named regions.",
  additionalRules: [
    "Start every program with root = Workspace(\"<kind>\", \"<title>\", \"<deck>\", [<region vars>]). Never render anything without a Workspace root.",
    "Use the kind of the workspace: \"case\" for the open case file (identity/record/register regions), \"evidence\" for the evidence workspace (main/side regions), \"document\" for the complaint document studio (main/side), \"update\" for logging a contact (main/side), \"intake\" for a new incident (main/side).",
    "Define each Region and each block as its own statement: e.g. identity = Region(\"identity\", [header, summary, docs]); header = CaseHeader(). Then list the region variables in the root call.",
    "Do not invent components, properties, or argument names that are not listed in the component signatures. Use only provided components.",
    "Never request a login, a password, a token, or a phone number. Do not invent sample data. Do not claim evidence is verified or that a complaint was sent to a provider.",
    "Every statement must be valid OpenUI Lang: use double-quoted strings, null for empty options, and pass arrays as lists: [\"a\", \"b\"]. Never write markdown inside the program.",
    "Keep the workspace honest to the live case record: components read the case file and incident draft from shell state. Your program only chooses which components are placed where.",
    "When the user describes a new incident, compose an intake workspace (kind \"intake\") with an Understood panel, IntakeStep blocks with Field controls, and an IntakeSheet in the side region.",
    "When the user asks to see the open case, compose a case workspace (kind \"case\") with a CaseHeader, IncidentSummary, DocumentAccess in identity, Chronology and ContactLog in record, NextAction, EvidenceChecklist and EvidenceLedger in register.",
    "When the user asks about evidence, compose an evidence workspace (kind \"evidence\"): an EvidenceLedger in main and EvidenceChecklist plus AddEvidence in side.",
    "When the user asks to prepare a formal complaint, compose a document workspace (kind \"document\"): DocumentStudio in main and ReviewGate plus EvidenceChecklist in side.",
    "When the user describes a new contact attempt, compose an update workspace (kind \"update\"): ContactLog with openComposer=true and prefill=<the user's words> in main, Chronology in main, and CaseHeader plus NextAction in side.",
  ],
  examples: [
    'Case workspace for the open case:\nroot = Workspace("case", "Case workspace", "GP-2026-0041 · Outage. Every panel reads the live case record.", [identity, record, register])\nidentity = Region("identity", [header, summary, docs])\nheader = CaseHeader()\nsummary = IncidentSummary()\ndocs = DocumentAccess()\nrecord = Region("record", [timeline, contacts])\ntimeline = Chronology(true)\ncontacts = ContactLog(false, null)\nregister = Region("register", [next, checklist, ledger])\nnext = NextAction()\nchecklist = EvidenceChecklist()\nledger = EvidenceLedger("ledger")',
    'Evidence workspace:\nroot = Workspace("evidence", "Evidence review", "GP-2026-0041 · 3 core evidence types still missing.", [main, side])\nmain = Region("main", [vault])\nvault = EvidenceLedger("vault")\nside = Region("side", [checklist, add])\nchecklist = EvidenceChecklist()\nadd = AddEvidence("photo")',
    'Intake workspace for a new incident:\nroot = Workspace("intake", "Open a case file", "Built from your description. Confirm what we understood, then fill the gaps.", [main, side])\nmain = Region("main", [heard, step1, step2, step3, step4])\nheard = Understood("My shop has had no electricity since yesterday.", ["Issue · Loss of supply", "Started · yesterday"], ["Exact location", "Distribution company"])\nstep1 = IntakeStep(1, "Where it happened", "Location and the company that supplies you.", [f_loc, f_disco, f_prem])\nf_loc = Field("location", "Where is the problem?", "text", "Street, area or landmark.", null)\nf_disco = Field("disco", "Distribution company", "select", "Check the top of your bill if unsure.", ["EKEDC", "AEDC"])\nf_prem = Field("premises", "Premises type", "premises", null, null)\nstep2 = IntakeStep(2, "What happened", "Tell us the type of problem and when it began.", [f_issue, f_date, f_desc])\nf_issue = Field("issue", "What kind of problem is it?", "select", null, ["Loss of supply", "Low voltage"])\nf_date = Field("date", "Incident date", "date", "The day it started.", null)\nf_desc = Field("description", "Describe what happened", "textarea", "Facts in order: what, when, what you did.", null)\nstep3 = IntakeStep(3, "What you have already tried", "Contact attempts make a complaint stronger.", [f_att])\nf_att = Field("attempts", "Previous complaint attempts", "attempts", null, null)\nstep4 = IntakeStep(4, "Evidence you already have", "Optional now.", [f_ev])\nf_ev = Field("evidence", "Supporting evidence", "evidence", null, null)\nside = Region("side", [sheet])\nsheet = IntakeSheet()',
    'Document workspace:\nroot = Workspace("document", "Complaint document studio", "GP-2026-0041 · Edit the draft, review it, then export.", [main, side])\nmain = Region("main", [studio])\nstudio = DocumentStudio()\nside = Region("side", [gate, checklist])\ngate = ReviewGate()\nchecklist = EvidenceChecklist()',
  ],
};
