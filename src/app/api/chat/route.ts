import librarySpec from "@/generated/spec.json";
import { createOpenAI } from "@ai-sdk/openai";
import { generateSystemPrompt } from "@openuidev/lang-core";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";

import { requiredEnv } from "@/lib/env";
import { resolveRequestedModel } from "@/lib/models";
import { appTools } from "@/lib/tools";

// The generated spec carries the library and its prompt options; generateSystemPrompt takes them separately.
const { promptOptions, ...library } = librarySpec;

export const runtime = "nodejs";

// The key is read lazily per request, not at module load — so the app builds and
// renders without a key, and the failure surfaces as an honest 503 the UI labels
// as "model path unavailable" (deterministic fallback), never as a build break.
export async function POST(req: Request) {
  let openai;
  try {
    const apiKey = requiredEnv("THESYS_API_KEY");
    openai = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey });
  } catch {
    return Response.json({ error: { message: "THESYS_API_KEY is not configured on this server." } }, { status: 503 });
  }

  const {
    messages,
    model: requestedModel,
  } = (await req.json()) as {
    messages?: UIMessage[];
    // Accepted for compatibility with the UI client, never used for authority.
    threadId?: string;
    model?: unknown;
  };

  if (!Array.isArray(messages) || messages.length === 0) {
    return badRequest("messages must be a non-empty UIMessage[]");
  }

  // Note: the client-supplied threadId is NOT treated as an authorization credential.
  // This app keeps conversations in-memory (no OpenUI Cloud storage plane), so no
  // server-side conversation exists to own — the full message history in each request
  // is what the model sees, and is preserved as-is by the client.

  const model = resolveRequestedModel(requestedModel);
  if (!model) {
    return badRequest("model is not available in this agent");
  }

  const modelMessages = await convertToModelMessages(messages);
  const question = modelMessages.at(-1);
  if (question?.role !== "user") {
    return badRequest("messages must end with a user message");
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

function badRequest(message: string): Response {
  return Response.json({ error: { message } }, { status: 400 });
}
