// Safe recording mode for AI browser walkthroughs.
//
// GridProof renders an opt-in, URL-gated recording mode:
//
//   https://gridproof-eosin.vercel.app/?recording=1
//
// …used by automated recording tools (e.g. ViralDub) that capture the app
// without the first-visit welcome modal or the guided tour, which a browser
// agent cannot dismiss.
//
// Recording mode is purely a presentation gate over the onboarding overlay:
// it NEVER writes onboarding state, never resets or overwrites
// "gridproof.onboarding.v1", never touches case/draft/evidence state
// ("gridproof.v1"), never loads or clears sample data, and keeps the normal
// Case Desk, navigation and workspaces fully functional. The default visitor
// experience is unchanged.

/**
 * True only when the URL carries `recording=1`. Anything else — the parameter
 * absent, `recording=0`, `recording=true`, etc. — resolves to false, so the
 * onboarding experience is identical to the default visitor experience.
 */
export function isRecordingMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search ?? "");
    return params.get("recording") === "1";
  } catch {
    return false;
  }
}
