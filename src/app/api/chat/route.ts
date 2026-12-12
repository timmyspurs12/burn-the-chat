import librarySpec from "@/generated/spec.json";
import { createOpenAI } from "@ai-sdk/openai";
import { generateSystemPrompt } from "@openuidev/lang-core";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
} from "ai";

import { requiredEnv } from "@/lib/env";
import { resolveRequestedModel } from "@/lib/models";
import { appTools } from "@/lib/tools";
import { validateChatBody, MAX_BODY_BYTES } from "@/lib/chat-request";
import { readBoundedBody } from "@/lib/request-body";
import { clientIp, RateLimiter } from "@/lib/rate-limit";

// The generated spec carries the library and its prompt options; generateSystemPrompt takes them separately.
const { promptOptions, ...library } = librarySpec;

export const runtime = "nodejs";

const intEnv = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isInteger(n) && n >= 1 ? n : fallback;
};

// Demo-grade abuse protection for a public endpoint (see lib/rate-limit.ts for
// what this is and what it is NOT — per-instance, not a security boundary).
const limiter = new RateLimiter({
  perIpRequests: intEnv("GRIDPROOF_RATE_LIMIT_PER_IP", 20),
  globalRequests: intEnv("GRIDPROOF_RATE_LIMIT_GLOBAL", 120),
});

export async function POST(req: Request) {
  // Demo-grade rate limit (per-IP + global). Runs before any other work so a
  // flood is rejected cheaply. In-memory, per instance — see lib/rate-limit.ts.
  const gate = limiter.check(clientIp(req));
  if (!gate.ok) {
    return jsonError(429, "Too many requests. Please wait a moment and try again.", {
      "Retry-After": String(gate.retryAfterSeconds),
    });
  }

  // Strict byte limit on the raw body (not just `messages`): read the stream
  // with a hard cap and stop as soon as the actual byte count exceeds it —
  // including chunked requests with no Content-Length. The declared-length
  // header cannot be trusted (absent or dishonest) and is never the only guard.
  const body = await readBoundedBody(req, MAX_BODY_BYTES);
  if (!body.ok) {
    return jsonError(body.status!, `${body.error} (max ${MAX_BODY_BYTES} bytes)`);
  }

  // Parse JSON only after the bounded read completes. Malformed JSON and
  // interrupted streams are handled here and in readBoundedBody — never thrown.
  let raw: unknown;
  try {
    raw = JSON.parse(body.text!);
  } catch {
    return jsonError(400, "Request body must be valid JSON");
  }

  // Shape + cost bounds (system roles, file/data parts, count/size, user-final).
  const validated = validateChatBody(raw);
  if (!validated.ok) return jsonError(validated.status, validated.error);

  // Note: the client-supplied threadId is NOT treated as an authorization credential.
  // This app keeps conversations in-memory (no OpenUI Cloud storage plane), so no
  // server-side conversation exists to own — the full message history in each request
  // is what the model sees, and is preserved as-is by the client.

  const model = resolveRequestedModel(validated.value.model);
  if (!model) return jsonError(400, "model is not available in this agent");

  // The key is read lazily per request, not at module load — so the app builds and
  // renders without a key, and the failure surfaces as an honest 503 the UI labels
  // as "model path unavailable" (deterministic fallback), never as a build break.
  let openai;
  try {
    const apiKey = requiredEnv("THESYS_API_KEY");
    openai = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey });
  } catch {
    return jsonError(503, "THESYS_API_KEY is not configured on this server.");
  }

  let modelMessages;
  try {
    modelMessages = await convertToModelMessages(validated.value.messages);
  } catch {
    return jsonError(400, "messages could not be converted for the model");
  }

  const result = streamText({
    model: openai.chat(model),
    system: generateSystemPrompt({ cloud: true, library, promptOptions }),
    messages: modelMessages,
    tools: appTools,
    stopWhen: stepCountIs(5),
    reasoning: "low",
    abortSignal: req.signal,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}

function jsonError(status: number, message: string, headers?: Record<string, string>): Response {
  return Response.json({ error: { message } }, { status, headers });
}
