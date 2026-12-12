"use client";

import { useEffect, useRef, useState } from "react";
import { useThread } from "@openuidev/react-headless";
import { route, SUGGESTIONS } from "@/lib/fallback";
import { useGrid } from "@/lib/store";
import { Icon } from "../ui";

export function Composer({ variant, onSent }: { variant: "hero" | "dock"; onSent?: () => void }) {
  const { api, active } = useGrid();
  const isRunning = useThread((s) => s.isRunning);
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, variant === "hero" ? 180 : 120) + "px";
  }, [text, variant]);

  const send = (value: string) => {
    const v = value.trim();
    if (!v || isRunning) return;
    // route() only decides the shell metadata (current tab, fallback composition).
    // The LIVE path ignores it: the words go to the model, which selects the
    // components and regions — see the system prompt in src/lib/library.tsx.
    const r = route(v, active);
    api.setIntent({ kind: r.kind, utterance: v, reason: r.reason });
    setText("");
    onSent?.();
  };

  return (
    <div className={`gp-composer gp-composer--${variant}`}>
      <form
        className="gp-composer__box"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <label htmlFor={`composer-${variant}`} className="gp-sr">
          Describe your electricity problem or ask for a task
        </label>
        <textarea
          id={`composer-${variant}`}
          ref={ref}
          rows={1}
          value={text}
          placeholder={variant === "hero" ? "Describe your electricity problem…" : "Describe a problem, or ask: “What evidence am I missing?”"}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
        />
        <button className="gp-btn gp-btn--primary gp-composer__send" data-loading={isRunning || undefined} disabled={!text.trim() || isRunning} aria-label="Build workspace">
          <span className="gp-composer__send-t">{isRunning ? "Building…" : "Build workspace"}</span>
          <Icon name="arrow" size={16} />
        </button>
      </form>
      {variant === "hero" && (
        <ul className="gp-composer__sugg" aria-label="Example requests">
          {SUGGESTIONS.map((s) => (
            <li key={s}>
              <button className="gp-sugg" disabled={isRunning} onClick={() => send(s)}>
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
