"use client";

import { useGrid } from "@/lib/store";
import { STATUS } from "@/lib/derive";
import { MODEL_OPTIONS } from "@/lib/models";
import { Icon, GridMark } from "../ui";
import { ONBOARDING_HELP_EVENT } from "./onboarding";
import type { WorkspaceKind } from "@/lib/types";

type Tab = { id: string; label: string; icon: string; kind: WorkspaceKind | null; needsCase: boolean };
const TABS: Tab[] = [
  { id: "desk", label: "Case Desk", icon: "desk", kind: null, needsCase: false },
  { id: "case", label: "Case file", icon: "folder", kind: "case", needsCase: true },
  { id: "evidence", label: "Evidence vault", icon: "vault", kind: "evidence", needsCase: true },
  { id: "document", label: "Document", icon: "doc", kind: "document", needsCase: true },
];

export function TopBar({
  model,
  onModelChange,
}: {
  model: string;
  onModelChange: (m: string) => void;
}) {
  const { intent, active, cases, api } = useGrid();

  const current = !intent
    ? "desk"
    : intent.kind === "evidence"
      ? "evidence"
      : intent.kind === "document"
        ? "document"
        : intent.kind === "intake"
          ? "intake"
          : "case";

  const open = (t: Tab) => {
    if (!t.kind) return api.setIntent(null);
    api.setIntent({ kind: t.kind, utterance: t.label, reason: `Opened “${t.label}” from navigation. Workspace composed from the active case record.` });
  };

  return (
    <header className="gp-top">
      <button className="gp-brand" onClick={() => api.setIntent(null)} aria-label="GridProof — go to Case Desk">
        <GridMark />
        <span className="gp-brand__word">
          GRID<b>PROOF</b>
        </span>
      </button>

      <nav className="gp-tabs-nav" aria-label="Primary">
        {TABS.map((t) => {
          const disabled = t.needsCase && !active;
          return (
            <button
              key={t.id}
              className="gp-navtab"
              data-tour={t.id}
              aria-label={t.label}
              title={disabled ? "Open a case first" : t.label}
              aria-current={current === t.id ? "page" : undefined}
              disabled={disabled}
              onClick={() => open(t)}
            >
              <Icon name={t.icon} size={16} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="gp-top__right">
        <div className="gp-top__selectors">
          {cases.length > 0 && (
            <label className="gp-casechip" data-tone={active ? STATUS[active.status].tone : undefined} data-tour="active-case">
              <span className="gp-casechip__k">Active case</span>
              <select
                value={active?.ref ?? ""}
                onChange={(e) => {
                  const ref = e.target.value || null;
                  if (ref) {
                    api.setActive(ref);
                    api.setIntent({ kind: "case", utterance: `Open ${ref}`, reason: `Switched the active case to ${ref} → case workspace.` });
                  } else {
                    api.setActive(null);
                  }
                }}
                aria-label="Active case"
              >
                {cases.map((c) => (
                  <option key={c.ref} value={c.ref}>
                    {c.ref}
                    {c.sample ? " · sample" : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="gp-modelchip" title="Model used for generation">
            <span className="gp-sr">Model</span>
            <select value={model} onChange={(e) => onModelChange(e.target.value)} aria-label="Model used for generation">
              {MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.group === "Included" ? " — included" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="gp-top__actions">
          <button
            type="button"
            className="gp-topbtn"
            aria-label="Help — How GridProof works"
            title="Help — How GridProof works"
            onClick={() => window.dispatchEvent(new CustomEvent(ONBOARDING_HELP_EVENT))}
          >
            <Icon name="help" size={17} />
            <span className="gp-topbtn__t">Help</span>
          </button>
          <button
            type="button"
            className="gp-btn gp-btn--lime gp-btn--sm gp-newbtn"
            data-tour="new-complaint"
            aria-label="New complaint"
            aria-current={current === "intake" ? "page" : undefined}
            onClick={() => api.setIntent({ kind: "intake", utterance: "I want to report a new electricity problem.", reason: "Started a new complaint from the New Complaint button → incident-intake workspace." })}
          >
            <Icon name="plus" size={16} /> <span>New complaint</span>
          </button>
        </div>
      </div>
    </header>
  );
}
