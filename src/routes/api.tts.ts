import { createFileRoute } from "@tanstack/react-router";
import { OPENROUTER_BASE } from "@/lib/together";

const ABENA_KEY = "sk_4633d92142a34a77a0341e914b205cb1";
// const KHAYA_KEY = "usr__8gOmPGiUCk67GT5pchyofEEQUPPgn-Zi5EEiupcUXg"; // kept for reference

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

        // ── TWI: Abena AI — native female Twi voice ───────────────────────
        if (lang === "twi") {
          // Khaya TTS (commented out, replaced by Abena AI):
          // const khaya = await fetch("https://api.khaya.ai/tts/v1/synthesize", { ... });

          const abena = await fetch("https://abena.mobobi.com/playground/api/v1/tts/synthesize/", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${ABENA_KEY}`,
              "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(60000),
            body: JSON.stringify({
              text: text.slice(0, 500),
              voice: "abena_twi_medium", // LOCKED: always abena_twi_medium — do not change
              speed: 1.0,
            }),
          });

          if (abena.ok) {
            const data = (await abena.json()) as {
              status?: string;
              audio_base64?: string;
              message?: string;
            };
            if (data.status === "success" && data.audio_base64) {
              // Decode base64 WAV and return as audio stream
              const wavBytes = Buffer.from(data.audio_base64, "base64");
              return new Response(wavBytes, {
                status: 200,
                headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
              });
            }
            console.error("Abena TTS error:", data.message ?? JSON.stringify(data).slice(0, 200));
          } else {
            const errText = await abena.text().catch(() => abena.statusText);
            console.error("Abena TTS HTTP error", abena.status, errText.slice(0, 200));
          }
          // Fall through to English TTS if Abena fails
        }

        // ── English: Fish Audio S3 Pro via OpenRouter ─────────────────────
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
