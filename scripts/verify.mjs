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

const requested = process.argv[2]; // state | fallback | live | security | intake-issue
const componentExtras = [
  "--external:jsdom",
  "--external:react",
  "--external:react-dom",
  "--external:react-dom/client",
  "--external:react/jsx-runtime",
  "--external:react/jsx-dev-runtime",
  "--external:@testing-library/*",
];

const TESTS = {
  state:        { ext: "ts",  extras: [] },
  fallback:     { ext: "ts",  extras: [] },
  live:         { ext: "ts",  extras: [] },
  security:     { ext: "ts",  extras: ["--external:@vercel/*", "--external:@openuidev/*"] },
  // Component-level regression checks. jsdom and React must load natively so
  // the component and the test share one React instance; the security test
  // externalizes @vercel/* and @openuidev/* for the same reason.
  "intake-issue": {
    ext: "tsx",
    extras: componentExtras,
  },
  "onboarding": {
    ext: "tsx",
    extras: componentExtras,
  },
  mobile: {
    ext: "tsx",
    extras: componentExtras,
  },
};
const names = Object.keys(TESTS);
const requestedTests = (requested ? requested.split(",") : names).filter((t) => names.includes(t));
if (requested && requestedTests.length === 0) {
  console.error(`Unknown test "${requested}". Expected: ${names.join(" | ")}`);
  process.exit(2);
}

let failures = 0;
for (const test of requestedTests) {
  const cfg = TESTS[test];
  const out = join(root, ".verify-out", `${test}.mjs`);
  execFileSync(esbuild, [
    join(root, "scripts/verify", `${test}.${cfg.ext}`),
    "--bundle", "--platform=node", "--format=esm", `--outfile=${out}`, ...cfg.extras,
  ], { stdio: ["ignore", "ignore", "inherit"] });
  try {
    execFileSync("node", [out], { stdio: ["ignore", "inherit", "inherit"], cwd: root });
  } catch {
    failures++;
    console.error(`\n== ${test} == FAILED`);
  }
}
process.exit(failures === 0 ? 0 : 1);
