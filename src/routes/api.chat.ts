import { createFileRoute } from "@tanstack/react-router";
import { TOGETHER_BASE, TOGETHER_MODEL, SYSTEM_PROMPT } from "@/lib/together";

type ChatInputMessage = {
  role: "user" | "assistant";
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
};

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey =
          process.env["TOGETHER_API_KEY"] ??
          (import.meta.env["VITE_TOGETHER_API_KEY"] as string | undefined);
        if (!apiKey) {
          return Response.json({ error: "TOGETHER_API_KEY not configured" }, { status: 500 });
        }

        let messages: ChatInputMessage[] = [];
        try {
          const body = (await request.json()) as { messages?: ChatInputMessage[] };
          messages = Array.isArray(body.messages) ? body.messages : [];
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const safeMessages = messages.filter(m => {
          if (typeof m.content === "string") return m.content.trim().length > 0;
          if (Array.isArray(m.content)) return m.content.length > 0;
          return false;
        });

        if (safeMessages.length === 0) {
          return Response.json({ error: "Please enter a message before sending." }, { status: 400 });
        }

        const upstream = await fetch(`${TOGETHER_BASE}/chat/completions`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          signal: AbortSignal.timeout(60000),
          body: JSON.stringify({
            model: TOGETHER_MODEL,
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              ...safeMessages,
            ],
            stream: true,
            max_tokens: 2048,
            temperature: 0.7,
            chat_template_kwargs: { enable_thinking: false },
          }),
        });

        if (!upstream.ok || !upstream.body) {
          const err = await upstream.text().catch(() => upstream.statusText);
          return Response.json(
            { error: `AI service returned ${upstream.status}: ${err.slice(0, 200)}` },
            { status: 502 }
          );
        }

        return new Response(upstream.body, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
          },
        });
      },
    },
  },
});
