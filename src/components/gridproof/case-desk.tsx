"use client";

import { useMemo } from "react";
import { useGrid } from "@/lib/store";
import { EVIDENCE_TYPES, ISSUES, STATUS, completeness, fmtDate, nextAction, relTime } from "@/lib/derive";
import type { Case } from "@/lib/types";
import { Composer } from "./composer";
import { Icon, Kicker, SampleTag, Sticker, StatusPill } from "../ui";

function attention(c: Case): { needs: boolean; reason: string } {
  const comp = completeness(c);
  if (c.status === "resolved" || c.status === "sent") return { needs: false, reason: c.status === "sent" ? "Waiting for the provider to reply" : "Closed by you" };
  if (comp.clarify.length) return { needs: true, reason: `${comp.clarify.length} evidence item${comp.clarify.length > 1 ? "s" : ""} need clarification` };
  if (c.status === "evidence") {
    const m = comp.missing.slice(0, 2).map((t) => EVIDENCE_TYPES[t].label.toLowerCase());
    return { needs: true, reason: m.length ? `Missing ${m.join(", ")}${comp.missing.length > 2 ? ` +${comp.missing.length - 2}` : ""}` : "Evidence awaiting your review" };
  }
  if (c.status === "ready") return { needs: true, reason: "Enough evidence to draft the complaint" };
  return { needs: true, reason: "Reviewed. Send it and record the date" };
}

function Docket({ c, onOpen }: { c: Case; onOpen: () => void }) {
  const comp = completeness(c);
  const a = attention(c);
  const n = nextAction(c);
  return (
    <li>
      <button className="gp-docket" data-tone={STATUS[c.status].tone} onClick={onOpen}>
        <span className="gp-docket__stub">
          <span className="gp-docket__stub-k">CASE</span>
          <span className="gp-mono gp-docket__ref">{c.ref}</span>
          {c.sample && <SampleTag className="gp-sample--sm" />}
        </span>
        <span className="gp-docket__body">
          <span className="gp-docket__type">
            {ISSUES[c.issue].short}
            <i aria-hidden="true">/</i>
            {c.premises === "business" ? "Business" : "Home"}
          </span>
          <span className="gp-docket__loc">{c.location}</span>
          <span className="gp-docket__why">{a.reason}</span>
          <span className="gp-docket__next">
            <b>Next</b> {n.title}
            <Icon name="arrow" size={14} />
          </span>
        </span>
        <span className="gp-docket__side">
          <StatusPill status={c.status} />
          <span className="gp-docket__segs" aria-hidden="true">
            {comp.slots.map((s) => (
              <i key={s.type} className={`gp-meter__seg gp-meter__seg--${s.state}`} />
            ))}
          </span>
          <span className="gp-docket__ev">
            Evidence {comp.filled}/{comp.total} · {c.contacts.length} contact{c.contacts.length === 1 ? "" : "s"}
          </span>
          <span className="gp-mono gp-docket__time">Updated {relTime(c.updatedAt)}</span>
        </span>
      </button>
    </li>
  );
}

export function CaseDesk() {
  const { cases, api } = useGrid();

  const open = (c: Case) => {
    api.setActive(c.ref);
    api.setIntent({ kind: "case", utterance: `Open ${c.ref}`, reason: `Opened ${c.ref} from the Case Desk → case workspace.` });
  };

  const { needs, filed, feed } = useMemo(() => {
    const sorted = [...cases].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const needs = sorted.filter((c) => attention(c).needs);
    const filed = sorted.filter((c) => !attention(c).needs);
    const feed = cases
      .flatMap((c) => c.events.map((e) => ({ ...e, ref: c.ref, sample: c.sample })))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 7);
    return { needs, filed, feed };
  }, [cases]);

  const hasSample = cases.some((c) => c.sample);
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="gp-desk">
      <section className="gp-desk__hero" aria-labelledby="desk-h">
        <div className="gp-desk__blob" aria-hidden="true" />
        <div className="gp-desk__dots" aria-hidden="true" />
        <p className="gp-kicker gp-desk__date">
          Case Desk <span className="gp-mono">· {today}</span>
        </p>
        <h1 id="desk-h" className="gp-desk__h">
          Turn an outage into
          <br />
          <span className="gp-desk__mark">a case file.</span>
        </h1>
        <p className="gp-desk__lede">
          Say what happened in your own words. GridProof builds the exact workspace the job needs: intake, evidence review, or a complaint ready to check and send.
        </p>
        <div className="gp-desk__composer" data-tour="composer-hero">
          <Composer variant="hero" />
          <span className="gp-desk__note" aria-hidden="true">
            start here
            <svg width="46" height="38" viewBox="0 0 46 38" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M4 6C20 3 38 12 40 32M40 32l-8-6M40 32l5-9" />
            </svg>
          </span>
        </div>
      </section>

      {cases.length === 0 ? (
        <EmptyDesk onSample={api.loadSample} onNew={() => api.setIntent({ kind: "intake", utterance: "I want to report a new electricity problem.", reason: "Started a new complaint → incident-intake workspace." })} />
      ) : (
        <div className="gp-desk__cols">
          <section className="gp-register" data-tour="register" aria-labelledby="reg-h">
            <header className="gp-register__head">
              <div>
                <Kicker>Case register</Kicker>
                <h2 id="reg-h" className="gp-register__title">
                  {cases.length} file{cases.length === 1 ? "" : "s"} <span>· {needs.length} need{needs.length === 1 ? "s" : ""} you</span>
                </h2>
              </div>
              {hasSample && (
                <Sticker tone="yellow" rotate={3}>
                  Includes SAMPLE DATA
                </Sticker>
              )}
            </header>

            {needs.length > 0 && (
              <>
                <h3 className="gp-register__group gp-register__group--hot" data-tour="needs">
                  <span aria-hidden="true">!</span> Needs your attention
                </h3>
                <ul className="gp-register__list">
                  {needs.map((c) => (
                    <Docket key={c.ref} c={c} onOpen={() => open(c)} />
                  ))}
                </ul>
              </>
            )}
            {filed.length > 0 && (
              <>
                <h3 className="gp-register__group">On file, waiting or closed</h3>
                <ul className="gp-register__list">
                  {filed.map((c) => (
                    <Docket key={c.ref} c={c} onOpen={() => open(c)} />
                  ))}
                </ul>
              </>
            )}
          </section>

          <aside className="gp-ledger-side" data-tour="recent" aria-labelledby="recent-h">
            <Kicker>Recently updated</Kicker>
            <h2 id="recent-h" className="gp-register__title gp-register__title--sm">
              Latest entries
            </h2>
            <ol className="gp-feed">
              {feed.map((e) => (
                <li key={e.id}>
                  <button
                    onClick={() => {
                      const c = cases.find((x) => x.ref === e.ref);
                      if (c) open(c);
                    }}
                  >
                    <span className="gp-mono gp-feed__time">{relTime(e.at)}</span>
                    <span className="gp-mono gp-feed__ref">
                      {e.ref}
                      {e.sample ? " · SAMPLE" : ""}
                    </span>
                    <span className="gp-feed__text">{e.text}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="gp-deskfoot">
              <p>
                <b>What GridProof does not do.</b> It does not connect to your provider, monitor outages, submit complaints, or verify evidence. It organises what <em>you</em> provide.
              </p>
              <div className="gp-actions">
                <button className="gp-linkbtn" onClick={api.loadSample}>
                  Reset sample cases
                </button>
                <button className="gp-linkbtn" onClick={() => window.confirm("Remove all cases from this browser?") && api.clearAll()}>
                  Clear desk
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
      {cases.length > 0 && (
        <p className="gp-fine gp-desk__fine">
          {fmtDate(new Date().toISOString())} · Data is stored only in this browser. Cases marked SAMPLE DATA are demonstrations.
        </p>
      )}
    </div>
  );
}

function EmptyDesk({ onSample, onNew }: { onSample: () => void; onNew: () => void }) {
  return (
    <section className="gp-empty" aria-labelledby="empty-h">
      <div className="gp-empty__folder" aria-hidden="true">
        <div className="gp-empty__tab">CASE FILE</div>
        <p className="gp-mono">GP-2026-0001</p>
        <span className="gp-empty__line" />
        <span className="gp-empty__line" />
        <span className="gp-empty__line gp-empty__line--short" />
        <Sticker tone="lime" rotate={-6} className="gp-empty__sticker">
          EMPTY
        </Sticker>
      </div>
      <div className="gp-empty__copy">
        <Kicker>Your desk is clear</Kicker>
        <h2 id="empty-h">No case files yet.</h2>
        <p>A good complaint is a good record. In three moves you will have one.</p>
        <ol className="gp-empty__steps">
          <li>
            <span className="gp-mono">01</span>
            <b>Describe it.</b> One sentence is enough. We pull out the dates, the issue and your earlier calls.
          </li>
          <li>
            <span className="gp-mono">02</span>
            <b>Back it up.</b> Add the bill, a photo, the ticket SMS. Each item gets an ID and a review status.
          </li>
          <li>
            <span className="gp-mono">03</span>
            <b>Prepare it.</b> Review a complaint drafted from your own record, then export it.
          </li>
        </ol>
        <div className="gp-actions">
          <button className="gp-btn gp-btn--primary" onClick={onNew}>
            <Icon name="plus" size={16} /> Start a complaint
          </button>
          <button className="gp-btn gp-btn--ghost" onClick={onSample}>
            Load sample cases
          </button>
        </div>
      </div>
    </section>
  );
}
