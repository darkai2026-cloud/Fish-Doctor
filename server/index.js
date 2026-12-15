import express from "express";

const app = express();
app.use(express.json({ limit: "4mb" }));

// Allow requests from the frontend (same origin on Render, localhost in dev)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const MODEL = "Prism-ML/Ternary-Bonsai-27B";
const BASE  = "https://api.together.ai/v1/chat/completions";

const SYSTEM = `You are a knowledgeable fish-care and pond management assistant for limehealth, a Ghanaian aquaculture app.
Help farmers with: feeding schedules, water quality, disease diagnosis and treatment, pond aeration, stocking density, weather impact on fish, and market prices.
Be concise, practical, and actionable. Use metric units.
Always note when advice requires a veterinarian or water test kit for confirmation.`;

// This model is a reasoning model: its final answer sometimes lives in
// reasoning_content after a chain-of-thought section. Extract the useful part.
function extractAnswer(raw) {
  if (!raw) return "Sorry, I didn't get a response. Please try again.";
  // If the model included an explicit answer section, return that
  const answerMatch = raw.match(/(?:(?:^|\n)(?:Answer|Response|Final Answer)\s*[:：]\s*)([\s\S]+)/i);
  if (answerMatch) return answerMatch[1].trim();
  // Otherwise return the full text — the UI can display it as-is
  return raw.trim();
}

app.post("/api/chat", async (req, res) => {
  const apiKey = process.env.TOGETHER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "TOGETHER_API_KEY not configured" });
  }

  const { messages } = req.body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages array required" });
  }

  // This model does not support the system role — prepend system context
  // into the first user message instead.
  const first = messages[0];
  const withSystem = [
    {
      role: "user",
      content: `[Context: ${SYSTEM}]\n\n${typeof first.content === "string" ? first.content : JSON.stringify(first.content)}`,
    },
    ...messages.slice(1),
  ];

  try {
    const upstream = await fetch(BASE, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(60000),
      body: JSON.stringify({
        model: MODEL,
        messages: withSystem,
        max_tokens: 4096,
        temperature: 0.7,
      }),
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      console.error("Together AI error:", upstream.status, data);
      return res.status(502).json({ error: data?.error?.message ?? "AI error" });
    }

    const text = data.choices?.[0]?.message?.content
      || data.choices?.[0]?.message?.reasoning_content
      || "";
    // Strip the internal thinking process — only return text after the last
    // double newline or "Answer:" marker if the model exposes its chain-of-thought.
    const cleaned = extractAnswer(text);
    return res.json({ text: cleaned });
  } catch (err) {
    console.error("Chat handler error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

app.get("/health", (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT ?? 3001;
app.listen(PORT, () => console.log(`AI backend running on port ${PORT}`));
