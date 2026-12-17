import { createFileRoute } from "@tanstack/react-router";

const KHAYA_KEY = "usr__8gOmPGiUCk67GT5pchyofEEQUPPgn-Zi5EEiupcUXg";

export const Route = createFileRoute("/api/translate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let text = "";
        let lang = "eng-twi";
        try {
          const body = (await request.json()) as { text?: string; lang?: string };
          text = (body.text ?? "").trim();
          lang = body.lang ?? "eng-twi";
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }
        if (!text) return Response.json({ error: "text required" }, { status: 400 });

        const res = await fetch("https://api.khaya.ai/translate/v1/translate", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${KHAYA_KEY}`,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ in: text, lang }),
        });

        if (!res.ok) {
          const err = await res.text().catch(() => res.statusText);
          console.error("Khaya translate error", res.status, err.slice(0, 200));
          return Response.json({ error: "Translation unavailable", translated: text }, { status: 200 });
        }

        const raw = await res.json() as unknown;
        // Khaya returns a JSON array: ["translated text"]
        let translated: string;
        if (Array.isArray(raw) && typeof raw[0] === "string") {
          translated = raw[0] as string;
        } else if (raw && typeof (raw as Record<string, unknown>).out === "string") {
          translated = (raw as Record<string, unknown>).out as string;
        } else if (typeof raw === "string") {
          translated = raw;
        } else {
          translated = text; // fallback to original
        }
        return Response.json({ translated });
      },
    },
  },
});
