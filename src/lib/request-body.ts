/**
 * Bounded, honest request-body reading for the /api/chat route.
 *
 * The route is public and unauthenticated, so the body it accepts is the one
 * thing between a caller and the server-side key. This module enforces a strict
 * byte budget on the *entire raw body* (not just the `messages` array),
 * regardless of the request's framing:
 *
 *  - declared `content-length` may lie (or be absent under chunked transfer),
 *    so the limit is enforced on the actual bytes read;
 *  - reading stops as soon as the accumulated byte count exceeds `maxBytes`;
 *  - malformed or interrupted streams are handled safely (never throw).
 *
 * Nothing is parsed or forwarded to the model until the bounded read completes.
 */

export interface BoundedBodyResult {
  ok: boolean;
  /** Raw text of the bounded body (only when ok). */
  text?: string;
  /** HTTP status and error message (only when not ok). */
  status?: number;
  error?: string;
}

const HTTP_TOO_LARGE = 413;
const HTTP_BAD_REQUEST = 400;

/**
 * Read at most `maxBytes` from the request body and return them as text.
 *
 * @returns `{ ok: true, text }` for a body within budget, `{ ok: false, status, error }`
 *          for an over-budget or interrupted body, or `{ ok: false, status: 400 }`
 *          when the read fails. Cancelling the stream is safe — the caller must
 *          return immediately and not touch the stream again.
 */
export async function readBoundedBody(req: Request, maxBytes: number): Promise<BoundedBodyResult> {
  if (!req.body) {
    // No stream body at all — let the JSON parser decide this is malformed.
    return { ok: true, text: "" };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  const cancelReader = () => {
    try {
      void reader.cancel().catch(() => {
        /* stream already closed — ignore */
      });
    } catch {
      /* stream already closed — ignore */
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      // Some implementations attach a final value to the done read; process it.
      if (value && value.byteLength > 0) {
        total += value.byteLength;
        if (total > maxBytes) {
          // Stop immediately once the budget is exceeded — do not drain the rest.
          cancelReader();
          return {
            ok: false,
            status: HTTP_TOO_LARGE,
            error: "request body is too large",
          };
        }
        chunks.push(value);
      }
      if (done) break;
    }
  } catch {
    // Interrupted/aborted stream — never leak a raw exception to the caller.
    cancelReader();
    return {
      ok: false,
      status: HTTP_BAD_REQUEST,
      error: "request body could not be read",
    };
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text: string;
  try {
    text = new TextDecoder().decode(out);
  } catch {
    return {
      ok: false,
      status: HTTP_BAD_REQUEST,
      error: "request body could not be decoded",
    };
  }

  return { ok: true, text };
}
