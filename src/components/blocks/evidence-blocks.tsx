"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useGrid } from "@/lib/store";
import {
  CORE_TYPES,
  EVIDENCE_TYPES,
  ISSUES,
  REVIEW,
  completeness,
  fmtDate,
  fmtSize,
  fmtStamp,
  slotState,
} from "@/lib/derive";
import type { Case, Evidence, EvidenceType, ReviewStatus } from "@/lib/types";
import { EV_ICON, EvidenceMeter, Icon, Kicker, Panel, ReviewBadge, SLOT_LABEL, SampleTag } from "../ui";
import { NoCase } from "./case-blocks";
import { saveEvidenceFile, loadEvidenceFile } from "@/lib/files";

const isFresh = (e: Evidence) => Date.now() - new Date(e.addedAt).getTime() < 5000;

/* ------------------------------- add form ---------------------------------- */

export function AddForm({
  c,
  type: fixed,
  onDone,
  autoFocus,
}: {
  c: Case;
  type?: EvidenceType;
  onDone?: () => void;
  autoFocus?: boolean;
}) {
  const { api } = useGrid();
  const [type, setType] = useState<EvidenceType>(fixed ?? "bill");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sample, setSample] = useState(false);
  const [tried, setTried] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [storing, setStoring] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const t = fixed ?? type;
  const invalid = title.trim().length < 3;

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);
  const preview = useMemo(
    () => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const sampleTitle: Record<EvidenceType, string> = {
    bill: "Sample electricity bill (monthly statement)",
    photo: "Sample photograph of the meter display",
    reference: "Sample provider ticket SMS",
    comms: "Sample chat screenshot with provider",
    document: "Sample supporting document",
  };

  const submit = async () => {
    setTried(true);
    setFileError(null);
    if (invalid || storing) return;
    const newId = api.addEvidence(c.ref, {
      type: t,
      title: title.trim(),
      source: file ? `File: ${file.name}` : sample ? "Sample file, not a real document" : "Described by you, no file attached",
      fileName: file?.name ?? (sample ? `sample-${t}.pdf` : undefined),
      fileSize: file?.size,
      sample,
    });
    if (file && newId) {
      setStoring(true);
      try {
        await saveEvidenceFile(newId, file);
        api.attachFile(c.ref, newId);
      } catch {
        setStoring(false);
        // Keep the form open: the record was added but the bytes are NOT stored,
        // so the user must know before closing the form.
        setTitle("");
        setFile(null);
        setTried(false);
        setFileError(
          "The file could not be stored in this browser (storage blocked or full). The record is added as metadata only — the file bytes are not saved.",
        );
        return;
      } finally {
        setStoring(false);
      }
    }
    setTitle("");
    setFile(null);
    setSample(false);
    setTried(false);
    onDone?.();
  };

  return (
    <form
      className="gp-form gp-form--sheet gp-materialize"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {!fixed && (
        <fieldset className="gp-field gp-field--chips">
          <legend>Evidence type</legend>
          <div className="gp-chips" role="radiogroup" aria-label="Evidence type">
            {(Object.keys(EVIDENCE_TYPES) as EvidenceType[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={type === k}
                className="gp-chipbtn"
                data-on={type === k || undefined}
                onClick={() => setType(k)}
              >
                <Icon name={EV_ICON[k]} size={14} /> {EVIDENCE_TYPES[k].label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <label className="gp-field">
        <span>Source or description</span>
        <input
          ref={inputRef}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={EVIDENCE_TYPES[t].hint.split(".")[0]}
          aria-invalid={tried && invalid}
        />
        {tried && invalid && <em className="gp-err">Describe it in a few words so you can recognise it later.</em>}
      </label>
      <div className="gp-filedrop">
        <label className="gp-btn gp-btn--secondary gp-btn--sm gp-filebtn">
          <Icon name="clip" size={14} /> {file ? "Change file" : t === "photo" ? "Take or choose photo" : "Choose file"}
          <input
            type="file"
            accept="image/*,.pdf,.txt"
            capture={t === "photo" ? "environment" : undefined}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f) {
                setSample(false);
                if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
              }
            }}
          />
        </label>
        {file ? (
          <span className="gp-filedrop__name">
            {preview && <img src={preview} alt="" className="gp-filedrop__thumb" />}
            <span className="gp-mono">
              {file.name} · {fmtSize(file.size)}
            </span>
          </span>
        ) : (
          <button
            type="button"
            className="gp-linkbtn"
            onClick={() => {
              setTitle(sampleTitle[t]);
              setSample(true);
            }}
          >
            or use a sample {EVIDENCE_TYPES[t].glyph.toLowerCase()}
          </button>
        )}
      </div>
      <p className="gp-fine">
        {file
          ? "The file is stored in this browser only, linked to incident "
          : "Files stay in this browser"}
        {". Linked to incident "}<span className="gp-mono">{fmtDate(c.incidentDate)}</span>, {ISSUES[c.issue].short.toLowerCase()}.
      </p>
      {fileError && (
        <p className="gp-err" role="alert">
          {fileError}
        </p>
      )}
      <div className="gp-actions">
        <button className="gp-btn gp-btn--primary gp-btn--sm" disabled={storing}>
          <Icon name="plus" size={14} /> {storing ? "Storing…" : "Add to evidence ledger"}
        </button>
        {onDone && (
          <button type="button" className="gp-btn gp-btn--ghost gp-btn--sm" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export function AddEvidence({ preset }: { preset?: EvidenceType | null }) {
  const { active: c } = useGrid();
  if (!c) return <NoCase />;
  return (
    <Panel id="addev" title="Add evidence" kicker="Intake" tone="cream">
      <AddForm c={c} key={`${c.ref}-${preset ?? "any"}`} type={undefined} />
      {preset && (
        <p className="gp-fine gp-hint-preset">
          Suggested next: <b>{EVIDENCE_TYPES[preset].label.toLowerCase()}</b>. {EVIDENCE_TYPES[preset].hint}
        </p>
      )}
    </Panel>
  );
}

/* ------------------------------ file preview ------------------------------- */

function FilePreview({ e }: { e: Evidence }) {
  const [preview, setPreview] = useState<{ url: string; image: boolean; name: string } | "missing" | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!e.hasFile) return;
    let cancelled = false;
    void loadEvidenceFile(e.id).then((file) => {
      if (cancelled) return;
      if (!file) {
        setPreview("missing");
        return;
      }
      const url = URL.createObjectURL(file.blob);
      urlRef.current = url;
      setPreview({ url, image: file.type.startsWith("image/"), name: file.name });
    }).catch(() => {
      if (!cancelled) setPreview("missing");
    });
    return () => {
      cancelled = true;
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    };
  }, [e.id, e.hasFile]);

  if (!e.hasFile) return null;
  if (preview === null) return <p className="gp-fine gp-mono">Loading stored file…</p>;
  if (preview === "missing")
    return (
      <p className="gp-fine">
        File bytes unavailable — storage may have been cleared, or this record predates file storage. Metadata only: {e.fileName ?? "no file"}.
      </p>
    );
  if (preview.image)
    return <img src={preview.url} alt={`Preview of ${preview.name}`} className="gp-filedrop__thumb gp-filedrop__thumb--large" />;
  return (
    <a className="gp-btn gp-btn--secondary gp-btn--sm" href={preview.url} download={preview.name}>
      <Icon name="clip" size={14} /> Download {preview.name}
    </a>
  );
}

/* ------------------------------- checklist --------------------------------- */

export function EvidenceChecklist() {
  const { active: c } = useGrid();
  const [adding, setAdding] = useState<EvidenceType | null>(null);
  if (!c) return <NoCase />;
  const comp = completeness(c);
  return (
    <Panel id="checklist" title="Evidence checklist" kicker="Progress from the record" tone="cream" className="gp-checklist">
      <EvidenceMeter c={c} />
      <ul className="gp-check">
        {CORE_TYPES.map((t) => {
          const st = slotState(c, t);
          const open = adding === t;
          return (
            <li key={t} className={`gp-check__row gp-check__row--${st}`} data-state={st}>
              <div className="gp-check__line">
                <span className={`gp-check__box gp-check__box--${st}`} aria-hidden="true">
                  {st === "accepted" ? "✓" : st === "awaiting" ? "◐" : st === "clarify" ? "?" : ""}
                </span>
                <div className="gp-check__txt">
                  <b>{EVIDENCE_TYPES[t].label}</b>
                  <span className="gp-check__state">{SLOT_LABEL[st]}</span>
                </div>
                {(st === "empty" || st === "clarify") && !open && (
                  <button className="gp-btn gp-btn--secondary gp-btn--xs" onClick={() => setAdding(t)}>
                    <Icon name="plus" size={12} /> Add
                  </button>
                )}
              </div>
              {st === "empty" && !open && <p className="gp-check__hint">{EVIDENCE_TYPES[t].hint}</p>}
              {open && <AddForm c={c} type={t} autoFocus onDone={() => setAdding(null)} />}
            </li>
          );
        })}
      </ul>
      <p className="gp-fine">
        Optional extras (supporting documents) do not count toward the four core types. Completeness describes the file, not the strength of the claim.
        {comp.missing.length === 0 && " Every core type is on file."}
      </p>
    </Panel>
  );
}

/* --------------------------------- ledger ---------------------------------- */

export function EvidenceLedger({ layout }: { layout?: "ledger" | "vault" }) {
  const { active: c } = useGrid();
  if (!c) return <NoCase />;
  return layout === "vault" ? <Vault c={c} /> : <Ledger c={c} />;
}

function LedgerFileLink({ e }: { e: Evidence }) {
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "missing" }
    | { kind: "ready"; url: string; name: string }
  >({ kind: "idle" });

  useEffect(() => {
    if (state.kind !== "ready") return;
    return () => URL.revokeObjectURL(state.url);
  }, [state]);

  const open = async () => {
    if (state.kind !== "idle") return;
    const file = await loadEvidenceFile(e.id);
    if (!file) {
      setState({ kind: "missing" });
      return;
    }
    setState({ kind: "ready", url: URL.createObjectURL(file.blob), name: file.name });
  };

  if (state.kind === "missing") return <span className="gp-fine gp-mono">file bytes unavailable</span>;
  if (state.kind === "ready")
    return (
      <a className="gp-link gp-mono" href={state.url} target="_blank" rel="noreferrer" download={state.name} onClick={(ev) => ev.stopPropagation()}>
        view/download file
      </a>
    );
  return (
    <button type="button" className="gp-link gp-mono" style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }} onClick={(ev) => { ev.stopPropagation(); void open(); }}>
      view file
    </button>
  );
}

function Ledger({ c }: { c: Case }) {
  const rows = [...c.evidence].sort((a, b) => a.id.localeCompare(b.id));
  const live = rows.filter((r) => r.status !== "removed").length;
  return (
    <Panel
      id="ledger"
      title="Evidence ledger"
      kicker="Register"
      action={<span className="gp-mono gp-count">{live} on file</span>}
    >
      {rows.length === 0 ? (
        <div className="gp-empty-slip">
          <p>Nothing on file yet. Add a bill, a photograph or a ticket reference from the checklist.</p>
        </div>
      ) : (
        <ul className="gp-ledger" aria-live="polite">
          {rows.map((e) => (
            <li key={e.id} className={`gp-ledger__row gp-ledger__row--${e.status} ${isFresh(e) ? "gp-drop" : ""}`}>
              <span className="gp-ledger__ico" aria-hidden="true">
                <Icon name={EV_ICON[e.type]} size={16} />
              </span>
              <div className="gp-ledger__main">
                <p className="gp-ledger__id gp-mono">
                  {e.id} <span>· {EVIDENCE_TYPES[e.type].label}</span>
                  {e.sample && <SampleTag className="gp-sample--sm" />}
                </p>
                <p className="gp-ledger__title">{e.title}</p>
                <p className="gp-ledger__src">
                  {e.source} · added {fmtDate(e.addedAt)}
                  {e.hasFile && <> · <LedgerFileLink e={e} /></>}
                </p>
              </div>
              <ReviewBadge status={e.status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ---------------------------------- vault ---------------------------------- */

type Filter = "all" | ReviewStatus;

function Vault({ c }: { c: Case }) {
  const { api } = useGrid();
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const counts = useMemo(() => {
    const m: Record<Filter, number> = { all: c.evidence.length, awaiting: 0, accepted: 0, clarify: 0, removed: 0 };
    c.evidence.forEach((e) => (m[e.status] += 1));
    return m;
  }, [c.evidence]);
  const rows = c.evidence.filter((e) => filter === "all" || e.status === filter).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const tabs: { k: Filter; label: string }[] = [
    { k: "all", label: "All" },
    { k: "awaiting", label: "Awaiting review" },
    { k: "accepted", label: "In case record" },
    { k: "clarify", label: "Needs clarification" },
    { k: "removed", label: "Removed" },
  ];
  return (
    <Panel id="vault" title="Evidence vault" kicker={`${c.ref} · ${c.evidence.length} item${c.evidence.length === 1 ? "" : "s"}`} className="gp-vault">
      <div className="gp-tabs" role="tablist" aria-label="Filter evidence by review status">
        {tabs.map((t) => (
          <button key={t.k} role="tab" aria-selected={filter === t.k} className="gp-tab" onClick={() => setFilter(t.k)}>
            {t.label}
            <span className="gp-mono">{counts[t.k]}</span>
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="gp-empty-slip gp-empty-slip--big">
          <Kicker>{filter === "all" ? "Vault is empty" : "Nothing here"}</Kicker>
          <p>
            {filter === "all"
              ? "Add your first item on the right. A phone photo of the meter or a screenshot of the provider's SMS is a good start."
              : `No items are marked “${REVIEW[filter as ReviewStatus].label.toLowerCase()}”.`}
          </p>
        </div>
      ) : (
        <ul className="gp-slips">
          {rows.map((e) => (
            <Slip key={e.id} e={e} c={c} open={openId === e.id} onToggle={() => setOpenId(openId === e.id ? null : e.id)} api={api} />
          ))}
        </ul>
      )}
      <p className="gp-fine">
        “Accepted into case record” is your own review. GridProof does not check whether a document is genuine, and no provider has confirmed any item here.
      </p>
    </Panel>
  );
}

function Slip({
  e,
  c,
  open,
  onToggle,
  api,
}: {
  e: Evidence;
  c: Case;
  open: boolean;
  onToggle: () => void;
  api: ReturnType<typeof useGrid>["api"];
}) {
  const [note, setNote] = useState(e.clarifyNote ?? "");
  const [clarifying, setClarifying] = useState(false);
  return (
    <li className={`gp-slip gp-slip--${e.status} ${isFresh(e) ? "gp-drop" : ""}`}>
      <button className="gp-slip__head" aria-expanded={open} onClick={onToggle}>
        <span className={`gp-slip__tab gp-slip__tab--${e.type}`} aria-hidden="true">
          <Icon name={EV_ICON[e.type]} size={18} />
          <b>{EVIDENCE_TYPES[e.type].glyph}</b>
        </span>
        <span className="gp-slip__main">
          <span className="gp-slip__id gp-mono">
            {e.id}
            {e.sample && <SampleTag className="gp-sample--sm" />}
          </span>
          <span className="gp-slip__title">{e.title}</span>
          <span className="gp-slip__meta">
            {EVIDENCE_TYPES[e.type].label} · added {fmtDate(e.addedAt)}
          </span>
        </span>
        <ReviewBadge status={e.status} />
        <span className="gp-slip__chev" aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>
      {open && (
        <div className="gp-slip__detail gp-materialize">
          <dl className="gp-facts gp-facts--tight">
            <div>
              <dt>Source</dt>
              <dd>{e.source}</dd>
            </div>
            <div>
              <dt>File</dt>
              <dd className="gp-mono">
                {e.fileName ? `${e.fileName}${e.fileSize ? ` · ${fmtSize(e.fileSize)}` : ""}` : "No file attached"}
              </dd>
            </div>
            {e.hasFile && (
              <div className="gp-slip__file">
                <dt>Stored in this browser</dt>
                <dd>
                  <FilePreview e={e} />
                </dd>
              </div>
            )}
            <div>
              <dt>Associated incident</dt>
              <dd>
                {c.ref} · {ISSUES[c.issue].short}, {fmtDate(c.incidentDate)}
              </dd>
            </div>
            <div>
              <dt>Added</dt>
              <dd className="gp-mono">{fmtStamp(e.addedAt)}</dd>
            </div>
          </dl>
          <p className="gp-slip__blurb">{REVIEW[e.status].blurb}</p>
          {e.status === "clarify" && e.clarifyNote && (
            <p className="gp-slip__note">
              <b>Your note:</b> {e.clarifyNote}
            </p>
          )}
          {clarifying && (
            <label className="gp-field">
              <span>What needs clarifying?</span>
              <input value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="e.g. Date is cut off in the scan" />
            </label>
          )}
          <div className="gp-actions">
            {e.status !== "accepted" && e.status !== "removed" && (
              <button className="gp-btn gp-btn--primary gp-btn--sm" onClick={() => api.reviewEvidence(c.ref, e.id, "accepted")}>
                <Icon name="check" size={14} /> Accept into case record
              </button>
            )}
            {e.status !== "clarify" && e.status !== "removed" && !clarifying && (
              <button className="gp-btn gp-btn--secondary gp-btn--sm" onClick={() => setClarifying(true)}>
                ? Needs clarification
              </button>
            )}
            {clarifying && (
              <button
                className="gp-btn gp-btn--secondary gp-btn--sm"
                disabled={note.trim().length < 3}
                onClick={() => {
                  api.reviewEvidence(c.ref, e.id, "clarify", note.trim());
                  setClarifying(false);
                }}
              >
                Save clarification flag
              </button>
            )}
            {(e.status === "accepted" || e.status === "clarify") && (
              <button className="gp-btn gp-btn--ghost gp-btn--sm" onClick={() => api.reviewEvidence(c.ref, e.id, "awaiting")}>
                Return to awaiting review
              </button>
            )}
            {e.status !== "removed" ? (
              <button className="gp-btn gp-btn--danger gp-btn--sm" onClick={() => api.reviewEvidence(c.ref, e.id, "removed")}>
                <Icon name="trash" size={14} /> Remove from case
              </button>
            ) : (
              <button className="gp-btn gp-btn--secondary gp-btn--sm" onClick={() => api.reviewEvidence(c.ref, e.id, "awaiting")}>
                Restore to awaiting review
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
