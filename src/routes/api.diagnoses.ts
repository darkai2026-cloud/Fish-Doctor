import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "node:crypto";
import { ensureDb } from "@/lib/db.server";

export interface DiagnosisItem {
  id: string;
  userId: string;
  notes: string;
  hasImage: boolean;
  result: string;
  createdAt: string;
}

export const Route = createFileRoute("/api/diagnoses")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const userId = url.searchParams.get("userId");
        if (!userId) return Response.json({ diagnoses: [] });

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ diagnoses: [] });

        try {
          const res = await db.query<{
            id: string;
            user_id: string;
            notes: string;
            has_image: boolean;
            result: string;
            created_at: Date;
          }>(
            `SELECT id, user_id, notes, has_image, result, created_at
             FROM diagnoses
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 50`,
            [userId]
          );
          const diagnoses: DiagnosisItem[] = res.rows.map(r => ({
            id: r.id,
            userId: r.user_id,
            notes: r.notes,
            hasImage: r.has_image,
            result: r.result,
            createdAt: r.created_at.toISOString(),
          }));
          return Response.json({ diagnoses });
        } catch (err) {
          console.error("Load diagnoses error:", err);
          return Response.json({ diagnoses: [] }, { status: 500 });
        }
      },

      POST: async ({ request }) => {
        let body: { userId?: string; notes?: string; hasImage?: boolean; result?: string };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        const { userId, notes = "", hasImage = false, result = "" } = body;
        if (!userId || !result) {
          return Response.json({ error: "userId and result required" }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ error: "Database unavailable" }, { status: 503 });

        try {
          const id = randomUUID();
          await db.query(
            `INSERT INTO diagnoses (id, user_id, notes, has_image, result)
             VALUES ($1, $2, $3, $4, $5)`,
            [id, userId, notes, hasImage, result]
          );
          const item: DiagnosisItem = {
            id, userId, notes, hasImage, result,
            createdAt: new Date().toISOString(),
          };
          return Response.json({ ok: true, diagnosis: item });
        } catch (err) {
          console.error("Save diagnosis error:", err);
          return Response.json({ error: "Could not save diagnosis." }, { status: 500 });
        }
      },

      DELETE: async ({ request }) => {
        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        const userId = url.searchParams.get("userId");
        if (!id || !userId) {
          return Response.json({ error: "id and userId required" }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ error: "Database unavailable" }, { status: 503 });

        try {
          await db.query(
            `DELETE FROM diagnoses WHERE id = $1 AND user_id = $2`,
            [id, userId]
          );
          return Response.json({ ok: true });
        } catch (err) {
          console.error("Delete diagnosis error:", err);
          return Response.json({ error: "Could not delete." }, { status: 500 });
        }
      },
    },
  },
});
