import { createServerFn } from "@tanstack/react-start";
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

export const chatComplete = createServerFn({ method: "POST" })
  .validator(InputSchema)
  .handler(async ({ data }): Promise<string> => {
    const apiKey = process.env["TOGETHER_API_KEY"] ?? (import.meta.env["VITE_TOGETHER_API_KEY"] as string | undefined);
    if (!apiKey) throw new Error("TOGETHER_API_KEY not configured");

    // Sanitize: drop any messages with empty or whitespace-only content
    const safeMessages = data.messages.filter(m => {
      if (typeof m.content === "string") return m.content.trim().length > 0;
      if (Array.isArray(m.content)) return m.content.length > 0;
      return false;
    });
    if (safeMessages.length === 0) {
      throw new Error("Please enter a message before sending.");
    }

    const body = JSON.stringify({
      model: TOGETHER_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...safeMessages,
      ],
      stream: true,
      max_tokens: 4096,
      temperature: 0.7,
    });

    const upstream = await fetch(`${TOGETHER_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      signal: AbortSignal.timeout(60000),
      body,
    });

    if (!upstream.ok) {
      const err = await upstream.text();
      console.error("Together AI error:", upstream.status, err);
      throw new Error(`AI service returned ${upstream.status}: ${err.slice(0, 200)}`);
    }

    // Read SSE stream on the server, accumulate tokens, return full text
    const reader = upstream.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6).trim();
        if (data === "[DONE]") break;
        try {
          const chunk = JSON.parse(data) as {
            choices: Array<{ delta: { content?: string } }>;
          };
          fullText += chunk.choices[0]?.delta?.content ?? "";
        } catch { /* skip malformed */ }
      }
    }

    return fullText || "Sorry, I didn't get a response. Please try again.";
  });
