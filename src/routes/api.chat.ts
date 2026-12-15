import { createFileRoute } from "@tanstack/react-router";
import { OPENROUTER_BASE, VISION_MODEL, TEXT_MODELS, SYSTEM_PROMPT } from "@/lib/together";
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
  if (farm.locationLabel) details.push(`Location: ${farm.locationLabel}`);
  if (details.length === 0) return SYSTEM_PROMPT;
  return `${SYSTEM_PROMPT}\n\nUSER'S FARM PROFILE (tailor your advice to this setup):\n- ${details.join("\n- ")}`;
}

function hasImages(messages: ChatInputMessage[]): boolean {
  return messages.some(m =>
    Array.isArray(m.content) && m.content.some(p => p.type === "image_url")
  );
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
          process.env["OPENROUTER_API_KEY"] ??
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

        if (!apiKey) {
          return Response.json(
            { error: "OPENROUTER_API_KEY is not configured on the server." },
            { status: 502 }
          );
        }

        const withImages = hasImages(safeMessages);

        // Build attempt list: vision model first if images present, then text fallbacks
        const attempts: Array<{ model: string; stripImages: boolean }> = withImages
          ? [
              { model: VISION_MODEL, stripImages: false },
              { model: VISION_MODEL, stripImages: false }, // retry once
              { model: TEXT_MODELS[0]!, stripImages: true },
              { model: TEXT_MODELS[1]!, stripImages: true },
            ]
          : [
              { model: TEXT_MODELS[0]!, stripImages: false },
              { model: TEXT_MODELS[0]!, stripImages: false }, // retry once
              { model: TEXT_MODELS[1]!, stripImages: false },
              { model: TEXT_MODELS[2]!, stripImages: false },
            ];

        for (const { model, stripImages } of attempts) {
          const payloadMessages = stripImages
            ? stripImagesForTextFallback(safeMessages)
            : safeMessages;
          try {
            const upstream = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "https://fish-doctor.onrender.com",
                "X-Title": "Fish Doctor",
                Accept: "text/event-stream",
              },
              signal: AbortSignal.timeout(90000),
              body: JSON.stringify({
                model,
                messages: [
                  { role: "system", content: systemPrompt },
                  ...payloadMessages,
                ],
                stream: true,
                max_tokens: 2000,
                temperature: 0.7,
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

            const errText = await upstream.text().catch(() => upstream.statusText);
            console.warn(`Model ${model} returned ${upstream.status}: ${errText.slice(0, 200)}`);
          } catch (err) {
            console.warn(`Model ${model} failed:`, err);
          }
        }

        return Response.json(
          { error: "AI is temporarily unavailable. Please try again in a moment." },
          { status: 502 }
        );
      },
    },
  },
});
