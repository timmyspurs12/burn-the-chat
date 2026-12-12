"use client";

import { useGrid } from "@/lib/store";
import { Icon } from "../ui";

/**
 * The bottom mobile navigation: five primary actions.
 *
 * Layout rules (see globals.css): 5 equal minmax(0, 1fr) columns, min-width: 0
 * children, ellipsis labels, and touch targets ≥ 44px tall. All five actions
 * and their active states are preserved — the grid columns shrink, the labels
 * truncate, and nothing scrolls horizontally.
 */
export function MobileTabBar({
  sheet,
  onDescribeToggle,
}: {
  sheet: boolean;
  onDescribeToggle: () => void;
}) {
  const { intent, active, api } = useGrid();

  const current = !intent
    ? "desk"
    : intent.kind === "evidence"
      ? "evidence"
      : intent.kind === "document"
        ? "document"
        : intent.kind === "intake"
          ? "intake"
          : "case";

  return (
    <nav className="gp-tabbar" aria-label="Primary mobile">
      <button data-tour="mobile-desk" aria-current={current === "desk" ? "page" : undefined} onClick={() => api.setIntent(null)}>
        <Icon name="desk" size={20} />
        <span className="gp-tabbar__label">Desk</span>
      </button>
      <button
        data-tour="mobile-case"
        aria-current={current === "case" ? "page" : undefined}
        disabled={!active}
        onClick={() =>
          api.setIntent({
            kind: "case",
            utterance: active ? `Open ${active.ref}` : "Case file",
            reason: "Opened from the mobile tab → case workspace.",
          })
        }
      >
        <Icon name="folder" size={20} />
        <span className="gp-tabbar__label">Case</span>
      </button>
      <button
        data-tour="mobile-describe"
        className="gp-tabbar__ask"
        aria-expanded={sheet}
        onClick={onDescribeToggle}
      >
        <span className="gp-tabbar__ask-circle" aria-hidden="true">
          <Icon name={sheet ? "x" : "plus"} size={22} />
        </span>
        <span className="gp-tabbar__label">Describe</span>
      </button>
      <button
        data-tour="mobile-evidence"
        aria-current={current === "evidence" ? "page" : undefined}
        disabled={!active}
        onClick={() =>
          api.setIntent({ kind: "evidence", utterance: "Show me my evidence vault.", reason: "Opened from the mobile tab → evidence review." })
        }
      >
        <Icon name="vault" size={20} />
        <span className="gp-tabbar__label">Evidence</span>
      </button>
      <button
        data-tour="mobile-document"
        aria-current={current === "document" ? "page" : undefined}
        disabled={!active}
        onClick={() =>
          api.setIntent({ kind: "document", utterance: "Help me prepare a formal complaint.", reason: "Opened from the mobile tab → document studio." })
        }
      >
        <Icon name="doc" size={20} />
        <span className="gp-tabbar__label">Document</span>
      </button>
    </nav>
  );
}
