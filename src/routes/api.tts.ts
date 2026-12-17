import { createFileRoute } from "@tanstack/react-router";
import { OPENROUTER_BASE } from "@/lib/together";

export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey =
          process.env["OPENROUTER_API_KEY"] ??
          process.env["TOGETHER_API_KEY"] ??
          (import.meta.env["VITE_TOGETHER_API_KEY"] as string | undefined);

        if (!apiKey) {
          return Response.json({ error: "API key not configured" }, { status: 502 });
        }

        let text = "";
        try {
          const body = (await request.json()) as { text?: string };
          text = (body.text ?? "").trim();
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        if (!text) {
          return Response.json({ error: "text is required" }, { status: 400 });
        }

        // Truncate to 500 chars to keep latency and cost low
        const input = text.slice(0, 500);

        const upstream = await fetch(`${OPENROUTER_BASE}/audio/speech`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://fish-doctor.onrender.com",
            "X-Title": "Fish Doctor",
          },
          signal: AbortSignal.timeout(30000),
          body: JSON.stringify({
            model: "hexgrad/kokoro-82m",
            input,
            voice: "af_heart",
            response_format: "mp3",
            speed: 1,
          }),
        });

        if (!upstream.ok) {
          const err = await upstream.text().catch(() => upstream.statusText);
          console.error("TTS upstream error", upstream.status, err.slice(0, 200));
          return Response.json({ error: "TTS unavailable. Please try again." }, { status: 502 });
        }

        // Stream the raw mp3 bytes back to the client
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
