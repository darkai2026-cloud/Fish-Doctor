import { createFileRoute } from "@tanstack/react-router";
import { OPENROUTER_BASE } from "@/lib/together";

const KHAYA_KEY = "usr__8gOmPGiUCk67GT5pchyofEEQUPPgn-Zi5EEiupcUXg";

export const Route = createFileRoute("/api/tts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let text = "";
        let lang = "en";
        try {
          const body = (await request.json()) as { text?: string; lang?: string };
          text = (body.text ?? "").trim();
          lang = body.lang ?? "en";
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        if (!text) return Response.json({ error: "text is required" }, { status: 400 });

        // ── TWI: use Khaya TTS ────────────────────────────────────────────
        if (lang === "twi") {
          const khaya = await fetch("https://api.khaya.ai/tts/v1/synthesize", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${KHAYA_KEY}`,
              "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(30000),
            body: JSON.stringify({ text: text.slice(0, 500), language: "twi", speaker: "female" }),
          });
          if (khaya.ok && khaya.body) {
            const ct = khaya.headers.get("Content-Type") ?? "audio/wav";
            return new Response(khaya.body, {
              status: 200,
              headers: { "Content-Type": ct, "Cache-Control": "no-store" },
            });
          }
          const errText = await khaya.text().catch(() => khaya.statusText);
          console.error("Khaya TTS error", khaya.status, errText.slice(0, 200));
          // Fall through to English TTS with the translated text
        }

        // ── English (or TWI fallback): Fish Audio S3 Pro via OpenRouter ──
        const apiKey =
          process.env["OPENROUTER_API_KEY"] ??
          process.env["TOGETHER_API_KEY"] ??
          (import.meta.env["VITE_TOGETHER_API_KEY"] as string | undefined);

        if (!apiKey) return Response.json({ error: "API key not configured" }, { status: 502 });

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
            model: "fish-audio/s3-pro:free",
            input: text.slice(0, 500),
            response_format: "mp3",
            speed: 1,
          }),
        });

        if (!upstream.ok) {
          const err = await upstream.text().catch(() => upstream.statusText);
          console.error("TTS upstream error", upstream.status, err.slice(0, 200));
          return Response.json({ error: "TTS unavailable." }, { status: 502 });
        }

        return new Response(upstream.body, {
          status: 200,
          headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
        });
      },
    },
  },
});
