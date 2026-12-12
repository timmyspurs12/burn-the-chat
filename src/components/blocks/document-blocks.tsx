"use client";

import { useState } from "react";
import { useGrid } from "@/lib/store";
import {
  CHANNELS,
  EVIDENCE_TYPES,
  ISSUES,
  autoRequest,
  autoSummary,
  completeness,
  docChecklist,
  docEvidence,
  docPlainText,
  fmtDate,
  fmtStamp,
} from "@/lib/derive";
import type { Case } from "@/lib/types";
import { EV_ICON, Icon, Kicker, Panel, SampleTag } from "../ui";
import { NoCase } from "./case-blocks";

function Section({
  n,
  title,
  tag,
  tagTone,
  children,
}: {
  n: number;
  title: string;
  tag: string;
  tagTone: "from" | "edit" | "edited";
  children: React.ReactNode;
}) {
  return (
    <section className="gp-docsec">
      <header className="gp-docsec__head">
        <span className="gp-mono gp-docsec__n">{n}</span>
        <h4>{title}</h4>
        <span className={`gp-docsec__tag gp-docsec__tag--${tagTone}`}>{tag}</span>
      </header>
      {children}
    </section>
  );
}

export function DocumentStudio() {
  const { active: c, api } = useGrid();
  if (!c) return <NoCase />;
  const comp = completeness(c);
  const chrono = [...c.events].filter((e) => e.kind !== "document" && e.kind !== "case").sort((a, b) => a.at.localeCompare(b.at));
  const ev = docEvidence(c);
  const summaryEdited = c.doc.summary !== null;
  const requestEdited = c.doc.request !== null;
  const reviewed = !!c.doc.reviewedAt;
  return (
    <article className="gp-doc" aria-label="Complaint document">
      <div className="gp-doc__toolbar">
        <span className={`gp-docstate gp-docstate--${reviewed ? "reviewed" : "draft"}`} role="status">
          {reviewed ? "✓ REVIEWED" : "◐ DRAFT · NOT REVIEWED"}
        </span>
        <span className="gp-fine">Editing any section returns the document to draft.</span>
      </div>
      <div className="gp-doc__sheet gp-doc-sheet">
        {c.sample && <div className="gp-doc__watermark" aria-hidden="true">SAMPLE DATA</div>}
        <header className="gp-doc__head">
          <div>
            <Kicker>Formal complaint · {ISSUES[c.issue].short}</Kicker>
            <h2 className="gp-doc__title">Complaint about {ISSUES[c.issue].label.toLowerCase()}</h2>
          </div>
          <dl className="gp-doc__ids">
            <div>
              <dt>Case reference</dt>
              <dd className="gp-mono">{c.ref}</dd>
            </div>
            <div>
              <dt>Date prepared</dt>
              <dd className="gp-mono">{fmtDate(new Date().toISOString())}</dd>
            </div>
          </dl>
        </header>

        <label className="gp-doc__to">
          <span className="gp-mono">TO</span>
          <input
            value={c.doc.recipient}
            onChange={(e) => api.updateDoc(c.ref, { recipient: e.target.value })}
            aria-label="Recipient"
          />
          <em>Editable recipient</em>
        </label>

        <Section n={1} title="Incident summary" tag={summaryEdited ? "Edited by you" : "Auto-drafted from record"} tagTone={summaryEdited ? "edited" : "edit"}>
          <textarea
            className="gp-doc__ta"
            rows={6}
            aria-label="Incident summary"
            value={c.doc.summary ?? autoSummary(c)}
            onChange={(e) => api.updateDoc(c.ref, { summary: e.target.value })}
          />
          {summaryEdited && (
            <button className="gp-linkbtn" onClick={() => api.updateDoc(c.ref, { summary: null })}>
              Restore auto-draft
            </button>
          )}
        </Section>

        <Section n={2} title="Chronology" tag="From case record" tagTone="from">
          <ol className="gp-doc__list">
            {chrono.map((e, i) => (
              <li key={e.id}>
                <span className="gp-mono">{i + 1}.</span>
                <span className="gp-mono gp-doc__when">{fmtStamp(e.at)}</span>
                <span>{e.text}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section n={3} title="Previous complaint attempts" tag="From case record" tagTone="from">
          {c.contacts.length === 0 ? (
            <p className="gp-doc__none">No previous attempts recorded.</p>
          ) : (
            <ol className="gp-doc__list">
              {c.contacts.map((k, i) => (
                <li key={k.id}>
                  <span className="gp-mono">{i + 1}.</span>
                  <span className="gp-mono gp-doc__when">{fmtDate(k.at)}</span>
                  <span>
                    {CHANNELS[k.channel]}
                    {k.ref ? ` (ref ${k.ref})` : ""}: {k.summary} <i>Outcome: {k.outcome}.</i>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Section>

        <Section n={4} title="Evidence references" tag="Choose what to list" tagTone="edit">
          <ul className="gp-doc__ev">
            {c.evidence
              .filter((e) => e.status !== "removed")
              .map((e) => {
                const on = !c.doc.excluded.includes(e.id);
                return (
                  <li key={e.id} data-off={!on || undefined}>
                    <label>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() =>
                          api.updateDoc(c.ref, {
                            excluded: on ? [...c.doc.excluded, e.id] : c.doc.excluded.filter((x) => x !== e.id),
                          })
                        }
                      />
                      <Icon name={EV_ICON[e.type]} size={14} />
                      <span className="gp-mono">{e.id}</span>
                      <span>
                        {EVIDENCE_TYPES[e.type].label}: {e.title}
                      </span>
                      {e.status !== "accepted" && <em className="gp-doc__ev-flag">{e.status === "awaiting" ? "not yet reviewed by you" : "needs clarification"}</em>}
                    </label>
                  </li>
                );
              })}
            {comp.missing.map((t) => (
              <li key={t} className="gp-doc__missing">
                <Icon name="x" size={14} /> Not provided: {EVIDENCE_TYPES[t].label.toLowerCase()}
              </li>
            ))}
          </ul>
          {ev.length === 0 && <p className="gp-doc__none">No evidence is listed in this document.</p>}
        </Section>

        <Section n={5} title="Resolution requested" tag={requestEdited ? "Edited by you" : "Auto-drafted"} tagTone={requestEdited ? "edited" : "edit"}>
          <textarea
            className="gp-doc__ta"
            rows={4}
            aria-label="Requested resolution"
            value={c.doc.request ?? autoRequest(c)}
            onChange={(e) => api.updateDoc(c.ref, { request: e.target.value })}
          />
          {requestEdited && (
            <button className="gp-linkbtn" onClick={() => api.updateDoc(c.ref, { request: null })}>
              Restore auto-draft
            </button>
          )}
        </Section>

        <footer className="gp-doc__foot">
          <p>Prepared with GridProof. The complainant is responsible for the accuracy of this document. GridProof has not sent it to anyone.</p>
          {c.sample && <SampleTag />}
        </footer>
      </div>
    </article>
  );
}

/* ------------------------------- review gate ------------------------------- */

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function ReviewGate() {
  const { active: c, api } = useGrid();
  const [copied, setCopied] = useState(false);
  if (!c) return <NoCase />;
  return <Gate c={c} api={api} copied={copied} setCopied={setCopied} />;
}

function Gate({
  c,
  api,
  copied,
  setCopied,
}: {
  c: Case;
  api: ReturnType<typeof useGrid>["api"];
  copied: boolean;
  setCopied: (v: boolean) => void;
}) {
  const checks = docChecklist(c);
  const allChecked = c.doc.checks.every(Boolean);
  const reviewed = !!c.doc.reviewedAt;
  const step = c.status === "sent" ? 3 : reviewed ? 2 : allChecked ? 1 : 0;
  const steps = ["Draft", "Checked", "Reviewed", "Sent by you"];
  return (
    <Panel id="gate" title="Review before export" kicker="Review state" tone="dark" className="gp-gate">
      <ol className="gp-gate__steps" aria-label="Document review state">
        {steps.map((s, i) => (
          <li key={s} data-done={i < step || undefined} data-now={i === step || undefined} aria-current={i === step ? "step" : undefined}>
            <span aria-hidden="true">{i < step ? "✓" : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <fieldset className="gp-gate__checks">
        <legend>Confirm each statement</legend>
        {checks.map((t, i) => (
          <label key={i} className="gp-checkrow">
            <input type="checkbox" checked={c.doc.checks[i]} onChange={(e) => api.setDocCheck(c.ref, i, e.target.checked)} />
            <span className="gp-checkrow__box" aria-hidden="true" />
            <span>{t}</span>
          </label>
        ))}
      </fieldset>
      {!reviewed ? (
        <button className="gp-btn gp-btn--primary gp-btn--block" disabled={!allChecked} onClick={() => api.markReviewed(c.ref)}>
          <Icon name="check" size={16} /> Mark document as reviewed
        </button>
      ) : (
        <p className="gp-gate__ok">
          ✓ Reviewed by you · <span className="gp-mono">{fmtStamp(c.doc.reviewedAt!)}</span>
        </p>
      )}

      <div className="gp-gate__export" data-locked={!reviewed || undefined}>
        <p className="gp-kicker">
          {reviewed ? <Icon name="check" size={12} /> : <Icon name="lock" size={12} />} Export
        </p>
        {!reviewed && <p className="gp-fine gp-fine--light">Export unlocks after you confirm all three statements and mark the document reviewed.</p>}
        <div className="gp-actions">
          <button
            className="gp-btn gp-btn--secondary gp-btn--sm"
            disabled={!reviewed}
            onClick={() => {
              download(`${c.ref}-complaint.txt`, docPlainText(c));
              api.markExported(c.ref, "text file");
            }}
          >
            <Icon name="download" size={14} /> Download .txt
          </button>
          <button
            className="gp-btn gp-btn--secondary gp-btn--sm"
            disabled={!reviewed}
            onClick={() => {
              api.markExported(c.ref, "print or PDF");
              setTimeout(() => window.print(), 50);
            }}
          >
            <Icon name="print" size={14} /> Print / PDF
          </button>
          <button
            className="gp-btn gp-btn--secondary gp-btn--sm"
            disabled={!reviewed}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(docPlainText(c));
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
                api.markExported(c.ref, "copied text");
              } catch {
                /* clipboard unavailable */
              }
            }}
          >
            {copied ? "✓ Copied" : "Copy text"}
          </button>
        </div>
        {c.doc.exportedAt && <p className="gp-fine gp-fine--light">Last exported {fmtStamp(c.doc.exportedAt)}.</p>}
      </div>

      {reviewed && c.status !== "sent" && c.status !== "resolved" && (
        <div className="gp-gate__send">
          <p className="gp-fine gp-fine--light">
            GridProof does not submit complaints to your provider or any regulator. Send the exported document yourself, then record it here.
          </p>
          <button className="gp-btn gp-btn--ghost-light gp-btn--sm" onClick={() => api.markSent(c.ref)}>
            I sent it myself
          </button>
        </div>
      )}
      {c.status === "sent" && <p className="gp-gate__ok">→ You recorded this complaint as sent.</p>}
    </Panel>
  );
}

