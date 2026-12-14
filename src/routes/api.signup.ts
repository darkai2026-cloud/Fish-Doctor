import { createFileRoute } from "@tanstack/react-router";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { ensureDb } from "@/lib/db.server";

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export const Route = createFileRoute("/api/signup")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: {
          name?: string;
          email?: string;
          password?: string;
          provider?: "google" | "email";
          mode?: "signup" | "signin";
        };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        const email = body.email?.trim().toLowerCase();
        const provider = body.provider === "google" ? "google" : "email";
        const mode = body.mode === "signin" ? "signin" : "signup";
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
            profile: null,
          });
        }

        try {
          if (mode === "signin" && provider === "email") {
            const existing = await db.query<{
              id: string;
              name: string;
              email: string;
              provider: string;
              password_hash: string | null;
            }>(`SELECT id, name, email, provider, password_hash FROM users WHERE email = $1`, [email]);
            const row = existing.rows[0];
            if (!row) {
              return Response.json({ error: "No account found with that email. Please sign up." }, { status: 404 });
            }
            if (!row.password_hash) {
              return Response.json({ error: "This email is linked to Google. Please use Continue with Google." }, { status: 400 });
            }
            if (!verifyPassword(body.password!, row.password_hash)) {
              return Response.json({ error: "Incorrect password." }, { status: 401 });
            }
            const profRes = await db.query(
              `SELECT farm_name, pond_image, pond_count, fish_count, fish_names, fish_stock, restocked_at, latitude, longitude, location_label, onboarded
               FROM farm_profiles WHERE user_id = $1`,
              [row.id]
            );
            const p = profRes.rows[0] as
              | {
                  farm_name: string;
                  pond_image: string | null;
                  pond_count: string | null;
                  fish_count: string | null;
                  fish_names: string | null;
                  fish_stock: Array<{ species: string; count: string }> | null;
                  restocked_at: string | null;
                  latitude: number | null;
                  longitude: number | null;
                  location_label: string | null;
                  onboarded: boolean;
                }
              | undefined;
            return Response.json({
              ok: true,
              persisted: true,
              user: { id: row.id, name: row.name, email: row.email, provider: row.provider },
              profile: p
                ? {
                    farmName: p.farm_name,
                    pondImage: p.pond_image ?? undefined,
                    pondCount: p.pond_count ?? undefined,
                    fishCount: p.fish_count ?? undefined,
                    fishNames: p.fish_names ?? undefined,
                    fishStock: Array.isArray(p.fish_stock) ? p.fish_stock : undefined,
                    restockedAt: p.restocked_at ?? undefined,
                    latitude: p.latitude ?? undefined,
                    longitude: p.longitude ?? undefined,
                    locationLabel: p.location_label ?? undefined,
                    onboarded: p.onboarded,
                  }
                : null,
            });
          }

          const existingUser = await db.query<{ id: string; password_hash: string | null }>(
            `SELECT id, password_hash FROM users WHERE email = $1`,
            [email]
          );
          if (existingUser.rows[0]?.password_hash) {
            return Response.json({ error: "An account with this email already exists. Please sign in." }, { status: 409 });
          }

          const passwordHash = body.password ? hashPassword(body.password) : null;
          const result = await db.query<{ id: string; name: string; email: string; provider: string }>(
            `INSERT INTO users (id, name, email, provider, password_hash)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (email) DO UPDATE
               SET name = COALESCE(NULLIF(EXCLUDED.name, ''), users.name),
                   provider = EXCLUDED.provider,
                   password_hash = COALESCE(EXCLUDED.password_hash, users.password_hash)
             RETURNING id, name, email, provider`,
            [id, name, email, provider, passwordHash]
          );
          const user = result.rows[0]!;
          const profRes = await db.query(
            `SELECT farm_name, pond_image, pond_count, fish_count, fish_names, fish_stock, restocked_at, latitude, longitude, location_label, onboarded
             FROM farm_profiles WHERE user_id = $1`,
            [user.id]
          );
          const p = profRes.rows[0] as
            | {
                farm_name: string;
                pond_image: string | null;
                pond_count: string | null;
                fish_count: string | null;
                fish_names: string | null;
                fish_stock: Array<{ species: string; count: string }> | null;
                restocked_at: string | null;
                latitude: number | null;
                longitude: number | null;
                location_label: string | null;
                onboarded: boolean;
              }
            | undefined;

          return Response.json({
            ok: true,
            persisted: true,
            user,
            profile: p
              ? {
                  farmName: p.farm_name,
                  pondImage: p.pond_image ?? undefined,
                  pondCount: p.pond_count ?? undefined,
                  fishCount: p.fish_count ?? undefined,
                  fishNames: p.fish_names ?? undefined,
                  fishStock: Array.isArray(p.fish_stock) ? p.fish_stock : undefined,
                  restockedAt: p.restocked_at ?? undefined,
                  latitude: p.latitude ?? undefined,
                  longitude: p.longitude ?? undefined,
                  locationLabel: p.location_label ?? undefined,
                  onboarded: p.onboarded,
                }
              : null,
          });
        } catch (err) {
          console.error("Signup DB error:", err);
          return Response.json({
            ok: true,
            persisted: false,
            user: { id, name, email, provider },
            profile: null,
          });
        }
      },
    },
  },
});
