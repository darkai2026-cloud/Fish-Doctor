import { createFileRoute } from "@tanstack/react-router";
import { ensureDb } from "@/lib/db.server";
import type { FarmProfile } from "@/lib/farm-profile";

export const Route = createFileRoute("/api/profile")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const userId = url.searchParams.get("userId");
        if (!userId) return Response.json({ persisted: false, profile: null });

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ persisted: false, profile: null });

        try {
          const res = await db.query<{
            farm_name: string;
            pond_image: string | null;
            pond_count: string | null;
            fish_count: string | null;
            fish_names: string | null;
            restocked_at: string | null;
            onboarded: boolean;
          }>(
            `SELECT farm_name, pond_image, pond_count, fish_count, fish_names, restocked_at, onboarded
             FROM farm_profiles
             WHERE user_id = $1`,
            [userId]
          );
          const row = res.rows[0];
          if (!row) return Response.json({ persisted: true, profile: null });
          return Response.json({
            persisted: true,
            profile: {
              farmName: row.farm_name,
              pondImage: row.pond_image ?? undefined,
              pondCount: row.pond_count ?? undefined,
              fishCount: row.fish_count ?? undefined,
              fishNames: row.fish_names ?? undefined,
              restockedAt: row.restocked_at ?? undefined,
              onboarded: row.onboarded,
            } satisfies FarmProfile,
          });
        } catch (err) {
          console.error("Load profile DB error:", err);
          return Response.json({ persisted: false, profile: null });
        }
      },

      POST: async ({ request }) => {
        let body: FarmProfile & { userId?: string };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        if (!body.userId) {
          return Response.json({ error: "userId required" }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) {
          return Response.json({ ok: true, persisted: false, profile: body });
        }

        try {
          await db.query(
            `INSERT INTO farm_profiles (user_id, farm_name, pond_image, pond_count, fish_count, fish_names, restocked_at, onboarded, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
             ON CONFLICT (user_id) DO UPDATE
               SET farm_name = EXCLUDED.farm_name,
                   pond_image = EXCLUDED.pond_image,
                   pond_count = EXCLUDED.pond_count,
                   fish_count = EXCLUDED.fish_count,
                   fish_names = EXCLUDED.fish_names,
                   restocked_at = EXCLUDED.restocked_at,
                   onboarded = EXCLUDED.onboarded,
                   updated_at = NOW()`,
            [
              body.userId,
              body.farmName ?? "",
              body.pondImage ?? null,
              body.pondCount ?? null,
              body.fishCount ?? null,
              body.fishNames ?? null,
              body.restockedAt ?? null,
              body.onboarded ?? true,
            ]
          );
          return Response.json({ ok: true, persisted: true, profile: body });
        } catch (err) {
          console.error("Save profile DB error:", err);
          return Response.json({ ok: true, persisted: false, profile: body });
        }
      },
    },
  },
});
