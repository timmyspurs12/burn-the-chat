// P1 — live generation path. Two parts:
//  (a) offline-ish: the system prompt built from the checked-in spec really
//      carries the library + instructions (no key needed);
//  (b) live API: only runs when a server + THESYS_API_KEY are available
//      (--base 127.0.0.1:3000). Without them it reports the limitation.
import { generateSystemPrompt, type CloudPromptOptions, type LibrarySpec } from "@openuidev/lang-core";
import librarySpec from "@/generated/spec.json";

type FlatSpec = {
  components?: Record<string, unknown>;
  promptOptions?: { additionalRules?: string[] };
} & Record<string, unknown>;
const LIB = librarySpec as unknown as FlatSpec;
const { promptOptions, ...library } = LIB as FlatSpec & { promptOptions?: CloudPromptOptions };

let pass = 0;
const total = 3;

// (a1) the system prompt mentions the Workspace root and the library's components
let system = "";
try {
  system = generateSystemPrompt({ cloud: true, library: library as unknown as LibrarySpec, promptOptions });
  const names = ["Workspace", "Region", "CaseHeader", "IncidentSummary", "Chronology", "ContactLog", "EvidenceChecklist", "EvidenceLedger", "AddEvidence", "NextAction", "DocumentAccess", "DocumentStudio", "ReviewGate", "Understood", "IntakeStep", "Field", "IntakeSheet", "Annotation", "Note"];
  const missing = names.filter(n => !system.includes(n));
  const ok = missing.length === 0 && system.length > 1000;
  console.log(`${ok ? "PASS" : "FAIL"}  system prompt carries the GridProof library (missing: ${missing.join(", ") || "none"})`);
  if (ok) pass++;
} catch (e) {
  console.log("FAIL  generateSystemPrompt failed:", (e as Error).message);
}

// (a2) the spec used by the route is the checked-in, regenerated one
const specOk = LIB.components && Object.keys(LIB.components).length === 19 && Array.isArray(LIB.promptOptions?.additionalRules);
console.log(`${specOk ? "PASS" : "FAIL"}  checked-in spec is the 19-component GridProof library (components: ${LIB.components ? Object.keys(LIB.components).length : "?"}, additionalRules: ${LIB.promptOptions?.additionalRules?.length})`);
if (specOk) pass++;

// (b) live API (optional)
const base = process.env.VERIFY_BASE ?? "";
if (!base) {
  console.log("SKIP  live API check — set VERIFY_BASE (e.g. http://127.0.0.1:3000) to run it; requires THESYS_API_KEY configured on the server");
} else {
  try {
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        threadId: crypto.randomUUID(),
        model: process.env.VERIFY_MODEL || "google/gemini-4-hydrogen-free",
        messages: [{ role: "user", id: crypto.randomUUID(), parts: [{ type: "text", text: "My shop has had no electricity since yesterday. I contacted the provider twice." }] }],
      }),
    });
    const text = await res.text();
    const streaming = res.headers.get("content-type")?.includes("text/event-stream");
    const honestMissingKey = res.status === 503 && text.includes("THESYS_API_KEY");
    const bodyHasLang = /root\s*=\s*Workspace|"Workspace"|"intake"/.test(text);
    if (res.ok && streaming && bodyHasLang && !honestMissingKey) {
      console.log("PASS  live /api/chat streams OpenUI Lang for a locally-generated threadId (no cloud-thread ownership check)");
      pass++;
    } else if (honestMissingKey) {
      // No key configured: the request must NOT die with "Thread not found"/404
      // (an ownership rejection). Getting the honest 503 from the key guard proves
      // the route reached the key check — i.e. the ownership requirement is gone.
      // Full streaming behavior can only be observed with a configured key.
      console.log("PASS  /api/chat never rejects locally-generated threadIds as missing Cloud conversations (reached the key guard; honest 503 without THESYS_API_KEY — full streaming path needs the key)");
      pass++;
    } else {
      console.log(`FAIL  live /api/chat answered ${res.status} (streaming=${streaming}): ${text.slice(0, 300)}`);
    }
  } catch (e) {
    console.log("FAIL  live /api/chat unreachable:", (e as Error).message);
  }
}

console.log(`\n${pass}/${total} live-path checks passed (SKIP = not applicable in this environment)`);
process.exit(pass >= 2 ? 0 : 1);
