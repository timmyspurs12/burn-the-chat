// Reproducible verification runner. Bundles the TypeScript test files with the
// repo's own esbuild and runs them in Node.
//
//   npm run verify          # all checks
//   npm run verify -- state
//   npm run verify -- fallback
//   npm run verify -- live          # SKIP without server + key; see live.ts
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const esbuild = join(root, "node_modules/.bin/esbuild");

const requested = process.argv[2]; // state | fallback | live
const tests = ["state", "fallback", "live", "security"].filter((t) => !requested || t === requested);
if (tests.length === 0) {
  console.error(`Unknown test "${requested}". Expected: state | fallback | live | security`);
  process.exit(2);
}

let failures = 0;
for (const test of tests) {
  const out = join(root, ".verify-out", `${test}.mjs`);
  // The security test exercises the real route, whose dependency tree pulls in
  // CJS packages with dynamic require (e.g. @vercel/oidc via @openuidev/server).
  // Keep those external so Node loads them natively instead of an esm-bundled shim.
  const extras = test === "security" ? ["--external:@vercel/*", "--external:@openuidev/*"] : [];
  execFileSync(esbuild, [
    join(root, "scripts/verify", `${test}.ts`),
    "--bundle", "--platform=node", "--format=esm", `--outfile=${out}`, ...extras,
  ], { stdio: ["ignore", "ignore", "inherit"] });
  try {
    execFileSync("node", [out], { stdio: ["ignore", "inherit", "inherit"], cwd: root });
  } catch {
    failures++;
    console.error(`\n== ${test} == FAILED`);
  }
}
process.exit(failures === 0 ? 0 : 1);
