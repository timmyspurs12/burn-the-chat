/**
 * Request validation for the public /api/chat route.
 *
 * The route is unauthenticated by design (public demo), so the body it
 * accepts is the one thing between a caller and the server-side key. This
 * module validates the parsed shape. The raw byte budget is enforced before
 * parsing, on the *entire* stream — `messages` is bounded by the same cap as
 * every other top-level property, and never alone.
 *
 *  - no system-role history (the system prompt is the server's, not the caller's);
 *  - only the part shapes this app can produce — tool invocations included,
 *    file/document/data parts excluded (a text-only complaint workbench);
 *  - a bounded history (message count) and a user-final message.
 *
 * It never reads or modifies the Authorization header — there is no auth.
 * For a multi-tenant or revenue-bearing deployment this is NOT a substitute
 * for authentication; see README §Security.
 */
import type { UIMessage } from "ai";

/** Strict byte budget for the entire raw request body (enforced at the stream). */
export const MAX_BODY_BYTES = 128 * 1024;
/** Upper bound on history length (user + assistant turns). */
export const MAX_MESSAGES = 40;

export interface ChatBodyValue {
  messages: UIMessage[];
  model: unknown;
}

export type ChatBodyResult =
  | { ok: true; value: ChatBodyValue }
  | { ok: false; status: 400 | 413; error: string };

/** Allowed part types: text/reasoning/steps/sources + this app's tool invocations. */
const ALLOWED_PART_TYPE = (type: unknown): boolean => {
  if (typeof type !== "string") return false;
  if (type === "text" || type === "reasoning" || type === "step-start" || type === "source-url" || type === "dynamic-tool") {
    return true;
  }
  return type.startsWith("tool-"); // e.g. tool-getWeather, tool-search
};

const ALLOWED_ROLES = new Set(["user", "assistant"]);

/** Validate the parsed request body. Returns a 400/413-ready result. */
export function validateChatBody(raw: unknown): ChatBodyResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return fail(400, "request body must be a JSON object");
  }
  const { messages, model } = raw as Record<string, unknown>;

  if (!Array.isArray(messages) || messages.length === 0) {
    return fail(400, "messages must be a non-empty UIMessage[]");
  }
  if (messages.length > MAX_MESSAGES) {
    return fail(400, `messages must contain at most ${MAX_MESSAGES} entries`);
  }

  for (let i = 0; i < messages.length; i++) {
    const m = messages[i] as UIMessage | null | undefined;
    if (typeof m !== "object" || m === null) return fail(400, `message ${i} is not an object`);
    if (!ALLOWED_ROLES.has(m.role as string)) {
      return fail(400, "only 'user' and 'assistant' message roles are accepted");
    }
    if (!Array.isArray(m.parts)) return fail(400, `message ${i} parts must be an array`);
    for (const part of m.parts) {
      if (typeof part !== "object" || part === null || !("type" in part)) {
        return fail(400, `message ${i} has a malformed part`);
      }
      if (!ALLOWED_PART_TYPE((part as { type?: unknown }).type)) {
        return fail(400, "only text, reasoning and tool-invocation parts are accepted");
      }
    }
  }

  const last = messages[messages.length - 1] as UIMessage;
  if (last.role !== "user") {
    return fail(400, "messages must end with a user message");
  }

  // No per-message content cap here: the byte budget on the raw body is
  // enforced upstream, before any parsing, and covers the whole request —
  // every property, not just `messages`. Only the shape is validated here.
  return { ok: true, value: { messages: messages as UIMessage[], model } };
}

function fail(status: 400 | 413, error: string): ChatBodyResult {
  return { ok: false, status, error };
}
