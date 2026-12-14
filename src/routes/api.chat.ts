import { createFileRoute } from "@tanstack/react-router";
import { TOGETHER_BASE, TOGETHER_FALLBACK_MODELS, SYSTEM_PROMPT } from "@/lib/together";
import type { FarmProfile } from "@/lib/farm-profile";

type ChatInputMessage = {
  role: "user" | "assistant";
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
};

function buildSystemPrompt(farm?: FarmProfile | null): string {
  if (!farm) return SYSTEM_PROMPT;
  const details: string[] = [];
  if (farm.farmName) details.push(`Farm name: ${farm.farmName}`);
  if (farm.pondCount) details.push(`Number of ponds: ${farm.pondCount}`);
  if (farm.fishStock && farm.fishStock.length > 0) {
    const breakdown = farm.fishStock
      .filter(f => f.species.trim() || f.count.trim())
      .map(f => (f.count.trim() ? `${f.species.trim() || "Fish"}: ${f.count.trim()}` : f.species.trim()))
      .join(", ");
    if (breakdown) details.push(`Fish stock: ${breakdown}`);
  } else {
    if (farm.fishCount) details.push(`Total fish: ${farm.fishCount}`);
    if (farm.fishNames) details.push(`Fish species/names: ${farm.fishNames}`);
  }
  if (farm.restockedAt) details.push(`Last restocked: ${farm.restockedAt}`);
  if (farm.locationLabel) {
    details.push(`Location: ${farm.locationLabel}`);
  } else if (farm.latitude != null && farm.longitude != null) {
    details.push(`Location coordinates: ${farm.latitude.toFixed(2)}, ${farm.longitude.toFixed(2)}`);
  }
  if (details.length === 0) return SYSTEM_PROMPT;
  return `${SYSTEM_PROMPT}\n\nUSER'S FARM PROFILE (tailor your advice to this setup):\n- ${details.join("\n- ")}`;
}

function createSyntheticSseStream(text: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      const payload = JSON.stringify({ choices: [{ delta: { content: text } }] });
      controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });
}

function stripImagesForTextFallback(messages: ChatInputMessage[]): ChatInputMessage[] {
  return messages.map(m => {
    if (typeof m.content === "string") return m;
    const textParts = m.content
      .filter(p => p.type === "text" && p.text)
      .map(p => p.text!)
      .join(" ");
    return { role: m.role, content: textParts || "Please help with my fish pond question." };
  });
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey =
          process.env["TOGETHER_API_KEY"] ??
          (import.meta.env["VITE_TOGETHER_API_KEY"] as string | undefined);

        let messages: ChatInputMessage[] = [];
        let farmProfile: FarmProfile | null = null;
        try {
          const body = (await request.json()) as {
            messages?: ChatInputMessage[];
            farmProfile?: FarmProfile | null;
          };
          messages = Array.isArray(body.messages) ? body.messages : [];
          farmProfile = body.farmProfile ?? null;
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const systemPrompt = buildSystemPrompt(farmProfile);

        const safeMessages = messages.filter(m => {
          if (typeof m.content === "string") return m.content.trim().length > 0;
          if (Array.isArray(m.content)) return m.content.length > 0;
          return false;
        });

        if (safeMessages.length === 0) {
          return Response.json({ error: "Please enter a message before sending." }, { status: 400 });
        }

        if (apiKey) {
          const attempts: Array<{ model: string; maxTokens: number; stripImages: boolean }> = [
            { model: TOGETHER_FALLBACK_MODELS[0]!, maxTokens: 512, stripImages: false },
            { model: TOGETHER_FALLBACK_MODELS[0]!, maxTokens: 256, stripImages: false },
            { model: TOGETHER_FALLBACK_MODELS[0]!, maxTokens: 128, stripImages: false },
            { model: TOGETHER_FALLBACK_MODELS[1]!, maxTokens: 256, stripImages: true },
            { model: TOGETHER_FALLBACK_MODELS[2]!, maxTokens: 256, stripImages: true },
          ];

          for (const { model, maxTokens, stripImages } of attempts) {
            const payloadMessages = stripImages ? stripImagesForTextFallback(safeMessages) : safeMessages;
            try {
              const upstream = await fetch(`${TOGETHER_BASE}/chat/completions`, {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${apiKey}`,
                  "Content-Type": "application/json",
                  Accept: "text/event-stream",
                },
                signal: AbortSignal.timeout(45000),
                body: JSON.stringify({
                  model,
                  messages: [
                    { role: "system", content: systemPrompt },
                    ...payloadMessages,
                  ],
                  stream: true,
                  max_tokens: maxTokens,
                  temperature: 0.7,
                  chat_template_kwargs: { enable_thinking: false },
                }),
              });

              if (upstream.ok && upstream.body) {
                return new Response(upstream.body, {
                  status: 200,
                  headers: {
                    "Content-Type": "text/event-stream; charset=utf-8",
                    "Cache-Control": "no-cache, no-transform",
                    Connection: "keep-alive",
                  },
                });
              }

              console.warn(`Model ${model} (max_tokens=${maxTokens}) returned ${upstream.status}, trying next...`);
            } catch (err) {
              console.warn(`Model ${model} failed:`, err);
            }
          }
        }

        return Response.json(
          {
            error: apiKey
              ? "AI API key has no remaining credits or is temporarily unavailable. Please add credits to TOGETHER_API_KEY in Render."
              : "TOGETHER_API_KEY is not configured on the server.",
          },
          { status: 502 }
        );
      },
    },
  },
});
