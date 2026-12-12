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
import { oversizedBody, validateChatBody, MAX_BODY_BYTES } from "@/lib/chat-request";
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
  // Cheap pre-parse guard: reject requests whose declared body is over budget
  // before we parse anything. Chunked requests without a content-length are
  // bounded by the post-parse total-content check in validateChatBody.
  const tooBig = oversizedBody(req.headers.get("content-length"));
  if (tooBig) return jsonError(413, `${tooBig} (max ${MAX_BODY_BYTES} bytes)`);

  // Demo-grade rate limit (per-IP + global). Runs before any other work so a
  // flood is rejected cheaply. In-memory, per instance — see lib/rate-limit.ts.
  const gate = limiter.check(clientIp(req));
  if (!gate.ok) {
    return jsonError(429, "Too many requests. Please wait a moment and try again.", {
      "Retry-After": String(gate.retryAfterSeconds),
    });
  }

  let raw: unknown;
  try {
    raw = await req.json();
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
