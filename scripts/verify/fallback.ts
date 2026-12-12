// P3 — the deterministic fallback must still compose valid programs.
// Parses every fallback composition the app can emit through the real parser.
import { createParser } from "@openuidev/lang-core";
import { library } from "@/lib/library";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FlatSpec = any;
import { compose, extract, draftFrom } from "@/lib/fallback";
import { makeSeed } from "@/lib/seed";

const parser = createParser((library as unknown as { toJSONSchema(): FlatSpec }).toJSONSchema() as never, "Workspace");
const active = makeSeed()[0];

const scenarios = [
  { utterance: "My shop has had no electricity since yesterday. I contacted the provider twice.", kind: "intake" },
  { utterance: "What evidence am I missing?", kind: "evidence" },
  { utterance: "Help me prepare a formal complaint.", kind: "document" },
  { utterance: "Show me my case.", kind: "case" },
  { utterance: "I just called the provider again.", kind: "update" },
];

let pass = 0;
for (const s of scenarios) {
  const c = compose({ kind: s.kind as "intake" | "evidence" | "document" | "case" | "update", utterance: s.utterance }, active);
  const r = parser.parse(c.program);
  const ok = r.root !== null && (r.meta?.errors?.length ?? 0) === 0;
  console.log(`${ok ? "PASS" : "FAIL"}  ${s.kind.padEnd(8)} fallback program parses`);
  if (!ok) console.error("  ", JSON.stringify(r.meta?.errors?.slice(0, 4), null, 2));
  if (ok) pass++;
}

// The intake draft is seeded from the user's own words.
const x = extract("My shop has had no electricity since yesterday. I contacted the provider twice.");
const draft = draftFrom("My shop has had no electricity since yesterday. I contacted the provider twice.", x);
const intakeOk = x.issue === "outage" && x.attempts === 2 && draft.attempts.length === 2;
console.log(`${intakeOk ? "PASS" : "FAIL"}  intake draft is seeded from the user's words`);
if (intakeOk) pass++;

const total = scenarios.length + 1;
console.log(`\n${pass}/${total} fallback checks passed`);
process.exit(pass === total ? 0 : 1);
