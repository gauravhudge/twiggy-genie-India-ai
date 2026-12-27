/* eslint-disable @typescript-eslint/no-explicit-any */
import { requireUser } from "@/backend/lib/auth";
import {
  isAffirmative,
  isAmbiguousRequest,
  isCancelRequest,
  runDeterministicTurn,
} from "@/backend/lib/genieFallback";
import { streamLlmAgentTurn } from "@/backend/lib/genieAgent";
import { clearUserCart } from "@/backend/lib/orderService";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (!user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const messages: { role: "user" | "assistant"; content: string }[] = Array.isArray(body.messages)
    ? body.messages
        .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string")
        .map((m: any) => ({ role: m.role, content: m.content }))
    : [];
  const lastUserText = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const state = body.state || {};

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = async (evt: any) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(evt)}\n\n`));
        } catch {
          closed = true;
        }
      };

      try {
        await send({ type: "start" });

        const useDeterministic = !process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GENIE_DETERMINISTIC === "1";

        if (isAmbiguousRequest(lastUserText) && !(state?.lastConfirmationId && isAffirmative(lastUserText))) {
          await runDeterministicTurn(user, lastUserText, state, send);
        } else if (useDeterministic || isCancelRequest(lastUserText)) {
          await runDeterministicTurn(user, lastUserText, state, send);
        } else {
          await streamLlmAgentTurn(user, messages, state, send);
        }
      } catch (e: any) {
        await send({ type: "text", delta: `\nSomething went wrong: ${String(e?.message || e)}` });
      } finally {
        await send({ type: "done" });
        if (!closed) { try { controller.close(); } catch {} }
      }
    },
    cancel() { closed = true; },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}