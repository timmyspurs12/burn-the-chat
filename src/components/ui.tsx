"use client";

import type { CSSProperties, ReactNode } from "react";
import type { CaseStatus, EvidenceType, ReviewStatus } from "@/lib/types";
import { CORE_TYPES, EVIDENCE_TYPES, REVIEW, STATUS, completeness, type SlotState } from "@/lib/derive";
import type { Case } from "@/lib/types";

/* ---------------------------------- icons ---------------------------------- */

const P: Record<string, ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  doc: (
    <>
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v4h4M10 12h5M10 16h5" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.2" />
    </>
  ),
  bill: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  chat: (
    <>
      <path d="M4 5h16v11H10l-4 4v-4H4z" />
    </>
  ),
  ref: (
    <>
      <path d="M9 4L7 20M17 4l-2 16M5 9h15M4 15h15" />
    </>
  ),
  clip: <path d="M8 12l6-6a3 3 0 014 4l-8 8a5 5 0 01-7-7l7-7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </>
  ),
  print: (
    <>
      <path d="M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z" />
    </>
  ),
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  flag: <path d="M6 21V4M6 5h11l-2 4 2 4H6" />,
  folder: <path d="M3 6h7l2 2h9v11H3z" />,
  edit: <path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />,
  desk: (
    <>
      <path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z" />
    </>
  ),
  vault: (
    <>
      <rect x="4" y="5" width="16" height="14" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 9v-2M12 17v-2M9 12H7M17 12h-2" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  trash: <path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />,
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14" />,
  spark: <path d="M12 3v6M12 15v6M3 12h6M15 12h6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.3 9.3q.3-2.1 2.9-2.1 1.9 0 1.9 2.1 0 1.8-2 2.4-.7.3-.7 1.5" />
      <path d="M12 17.2h.01" strokeWidth="2.6" />
    </>
  ),
};

export function Icon({ name, size = 18, className }: { name: keyof typeof P | string; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
    >
      {P[name] ?? P.doc}
    </svg>
  );
}

export const EV_ICON: Record<EvidenceType, string> = {
  bill: "bill",
  photo: "camera",
  reference: "ref",
  comms: "chat",
  document: "doc",
};

/* --------------------------------- identity -------------------------------- */

export function GridMark({ size = 30 }: { size?: number }) {
  // A 3×3 grid in which the "proof" cell is filled and ticked.
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="30" height="30" fill="#F3EFE4" stroke="#0B0B0B" strokeWidth="2" />
      <path d="M11 1v30M21 1v30M1 11h30M1 21h30" stroke="#0B0B0B" strokeWidth="1.4" />
      <rect x="11.7" y="11.7" width="8.6" height="8.6" fill="#C8DC8E" />
      <path d="M13.2 16.2l2.1 2.1 3.7-4" stroke="#0B0B0B" strokeWidth="1.8" fill="none" />
    </svg>
  );
}

export function Sticker({
  children,
  tone = "yellow",
  rotate = -4,
  className = "",
}: {
  children: ReactNode;
  tone?: "yellow" | "lime" | "pink" | "orange";
  rotate?: number;
  className?: string;
}) {
  return (
    <span className={`gp-sticker gp-sticker--${tone} ${className}`} style={{ "--rot": `${rotate}deg` } as CSSProperties}>
      {children}
    </span>
  );
}

export function SampleTag({ className = "" }: { className?: string }) {
  return <span className={`gp-sample ${className}`}>SAMPLE DATA</span>;
}

export function Stamp({ status, rotate = -3 }: { status: CaseStatus; rotate?: number }) {
  const s = STATUS[status];
  return (
    <span className={`gp-stamp gp-stamp--${s.tone}`} style={{ "--rot": `${rotate}deg` } as CSSProperties} role="status">
      <span aria-hidden="true" className="gp-stamp__icon">
        {s.icon}
      </span>
      {s.label}
    </span>
  );
}

export function StatusPill({ status }: { status: CaseStatus }) {
  const s = STATUS[status];
  return (
    <span className={`gp-pill gp-pill--${s.tone}`}>
      <span aria-hidden="true">{s.icon}</span>
      {s.label}
    </span>
  );
}

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  const r = REVIEW[status];
  return (
    <span className={`gp-review gp-review--${status}`} title={r.blurb}>
      <span aria-hidden="true" className="gp-review__ico">
        {r.icon}
      </span>
      {r.label}
    </span>
  );
}

export function Kicker({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`gp-kicker ${className}`}>{children}</p>;
}

export function Panel({
  title,
  kicker,
  action,
  children,
  tone = "cream",
  className = "",
  id,
}: {
  title: string;
  kicker?: string;
  action?: ReactNode;
  children: ReactNode;
  tone?: "cream" | "dark" | "ink";
  className?: string;
  id?: string;
}) {
  return (
    <section className={`gp-panel gp-panel--${tone} ${className}`} aria-labelledby={id ? `${id}-h` : undefined} id={id}>
      <header className="gp-panel__head">
        <div>
          {kicker && <Kicker>{kicker}</Kicker>}
          <h3 id={id ? `${id}-h` : undefined} className="gp-panel__title">
            {title}
          </h3>
        </div>
        {action}
      </header>
      <div className="gp-panel__body">{children}</div>
    </section>
  );
}

/* ------------------------------- evidence meter ---------------------------- */

const SLOT_LABEL: Record<SlotState, string> = {
  accepted: "in case record",
  awaiting: "awaiting review",
  clarify: "needs clarification",
  empty: "missing",
};

export function EvidenceMeter({ c, compact = false }: { c: Case; compact?: boolean }) {
  const comp = completeness(c);
  return (
    <div className="gp-meter" data-compact={compact || undefined}>
      <div className="gp-meter__top">
        <span className="gp-meter__num" aria-live="polite">
          <b key={comp.filled} className="gp-pop">
            {comp.filled}
          </b>
          <span>/{comp.total}</span>
        </span>
        <span className="gp-meter__label">core evidence types on file</span>
      </div>
      <div
        className="gp-meter__bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={comp.total}
        aria-valuenow={comp.filled}
        aria-label={`${comp.filled} of ${comp.total} core evidence types on file`}
      >
        {comp.slots.map((s) => (
          <span key={s.type + s.state} className={`gp-meter__seg gp-meter__seg--${s.state}`} title={`${EVIDENCE_TYPES[s.type].label}: ${SLOT_LABEL[s.state]}`} />
        ))}
      </div>
      {!compact && (
        <ul className="gp-meter__legend" aria-hidden="true">
          <li>
            <i className="gp-meter__seg gp-meter__seg--accepted" /> In case record
          </li>
          <li>
            <i className="gp-meter__seg gp-meter__seg--awaiting" /> Awaiting review
          </li>
          <li>
            <i className="gp-meter__seg gp-meter__seg--clarify" /> Needs clarification
          </li>
          <li>
            <i className="gp-meter__seg gp-meter__seg--empty" /> Missing
          </li>
        </ul>
      )}
    </div>
  );
}

export { CORE_TYPES, SLOT_LABEL };
