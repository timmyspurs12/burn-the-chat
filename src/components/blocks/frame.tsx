"use client";

import type { ReactNode } from "react";
import { Icon, Kicker } from "../ui";

export function WorkspaceFrame({
  kind,
  title,
  deck,
  children,
}: {
  kind: string;
  title: string;
  deck: string;
  children: ReactNode;
}) {
  return (
    <div className={`gp-ws gp-ws--${kind}`}>
      <header className="gp-ws__head">
        <Kicker className="gp-ws__kicker">
          <Icon name="desk" size={12} /> Generated workspace · {kind}
        </Kicker>
        <h1 className="gp-ws__title">{title}</h1>
        <p className="gp-ws__deck">{deck}</p>
      </header>
      <div className="gp-ws__grid">{children}</div>
    </div>
  );
}

export function Annotation({ text }: { text: string }) {
  return (
    <aside className="gp-annot">
      <svg width="34" height="22" viewBox="0 0 34 22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M2 4c10-6 22-2 26 12M22 14l6 3 3-6" />
      </svg>
      <p>{text}</p>
    </aside>
  );
}

export function Note({ tone, title, body }: { tone: "info" | "warning" | "success"; title: string; body: string }) {
  return (
    <aside className={`gp-note gp-note--${tone}`} role="note">
      <b>{title}</b>
      <p>{body}</p>
    </aside>
  );
}
