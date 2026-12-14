import { createFileRoute } from "@tanstack/react-router";
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { ensureDb } from "@/lib/db.server";

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export const Route = createFileRoute("/api/signup")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: { name?: string; email?: string; password?: string; provider?: "google" | "email" };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        const email = body.email?.trim().toLowerCase();
        const provider = body.provider === "google" ? "google" : "email";
        const name = body.name?.trim() || email?.split("@")[0] || "Fish Keeper";

        if (!email || !email.includes("@")) {
          return Response.json({ error: "Valid email is required" }, { status: 400 });
        }
        if (provider === "email" && (!body.password || body.password.length < 6)) {
          return Response.json({ error: "Password must be at least 6 characters" }, { status: 400 });
        }

        const db = await ensureDb().catch(err => {
          console.error("DB init error:", err);
          return null;
        });

        const id = randomUUID();
        if (!db) {
          return Response.json({
            ok: true,
            persisted: false,
            user: { id, name, email, provider },
          });
        }

        try {
          const passwordHash = body.password ? hashPassword(body.password) : null;
          const result = await db.query<{ id: string; name: string; email: string; provider: string }>(
            `INSERT INTO users (id, name, email, provider, password_hash)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (email) DO UPDATE
               SET name = EXCLUDED.name,
                   provider = EXCLUDED.provider
             RETURNING id, name, email, provider`,
            [id, name, email, provider, passwordHash]
          );
          return Response.json({
            ok: true,
            persisted: true,
            user: result.rows[0],
          });
        } catch (err) {
          console.error("Signup DB error:", err);
          return Response.json({
            ok: true,
            persisted: false,
            user: { id, name, email, provider },
          });
        }
      },
    },
  },
});
