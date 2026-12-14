import { createServerFn } from "@tanstack/react-start/server";
import { z } from "zod";
import { TOGETHER_BASE, TOGETHER_MODEL, SYSTEM_PROMPT } from "./together";

const MessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.union([
    z.string(),
    z.array(
      z.union([
        z.object({ type: z.literal("text"), text: z.string() }),
        z.object({
          type: z.literal("image_url"),
          image_url: z.object({ url: z.string() }),
        }),
      ])
    ),
  ]),
});

const InputSchema = z.object({
  messages: z.array(MessageSchema),
});

export const streamChat = createServerFn({ method: "POST" })
  .validator(InputSchema)
  .handler(async ({ data }): Promise<Response> => {
    const apiKey = process.env["TOGETHER_API_KEY"];
    if (!apiKey) {
      return new Response("TOGETHER_API_KEY not configured", { status: 500 });
    }

    const body = JSON.stringify({
      model: TOGETHER_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...data.messages,
      ],
      stream: true,
      max_tokens: 1024,
      temperature: 0.7,
    });

    const upstream = await fetch(`${TOGETHER_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
      },
      body,
    });

    if (!upstream.ok) {
      const err = await upstream.text();
      console.error("Together AI error:", err);
      return new Response(`AI error: ${upstream.status}`, { status: 502 });
    }

    // Pipe the SSE stream straight through to the client
    return new Response(upstream.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
      },
    });
  });
