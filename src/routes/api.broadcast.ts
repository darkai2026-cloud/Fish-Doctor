import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "node:crypto";
import { ensureDb } from "@/lib/db.server";

const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"] ?? "fishdoctor";

export interface BroadcastNotification {
  id: string;
  title: string;
  body: string;
  url: string;
  createdAt: string;
}

export const Route = createFileRoute("/api/broadcast")({
  server: {
    handlers: {
      // GET — fetch recent broadcasts (for user inbox sync)
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const since = Number(url.searchParams.get("since") ?? "0");

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ notifications: [] });

        try {
          const res = await db.query<{
            id: string;
            title: string;
            body: string;
            url: string;
            created_at: Date;
          }>(
            `SELECT id, title, body, url, created_at
             FROM broadcast_notifications
             WHERE EXTRACT(EPOCH FROM created_at) * 1000 > $1
             ORDER BY created_at DESC
             LIMIT 20`,
            [since]
          );
          const notifications: BroadcastNotification[] = res.rows.map(r => ({
            id: r.id,
            title: r.title,
            body: r.body,
            url: r.url,
            createdAt: r.created_at.toISOString(),
          }));
          return Response.json({ notifications });
        } catch (err) {
          console.error("Fetch broadcasts error:", err);
          return Response.json({ notifications: [] });
        }
      },

      // POST — admin sends a broadcast
      POST: async ({ request }) => {
        const pw = request.headers.get("x-admin-password");
        if (pw !== ADMIN_PASSWORD) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        let body: { title?: string; message?: string; url?: string };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        const title = body.title?.trim();
        const msg   = body.message?.trim();
        if (!title || !msg) {
          return Response.json({ error: "title and message required" }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ error: "Database unavailable" }, { status: 503 });

        try {
          const id = randomUUID();
          await db.query(
            `INSERT INTO broadcast_notifications (id, title, body, url) VALUES ($1, $2, $3, $4)`,
            [id, title, msg, body.url?.trim() || "/"]
          );
          return Response.json({ ok: true, id });
        } catch (err) {
          console.error("Send broadcast error:", err);
          return Response.json({ error: "Could not send." }, { status: 500 });
        }
      },

      // DELETE — admin removes a past broadcast
      DELETE: async ({ request }) => {
        const pw = request.headers.get("x-admin-password");
        if (pw !== ADMIN_PASSWORD) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        if (!id) return Response.json({ error: "id required" }, { status: 400 });

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ error: "Database unavailable" }, { status: 503 });

        try {
          await db.query(`DELETE FROM broadcast_notifications WHERE id = $1`, [id]);
          return Response.json({ ok: true });
        } catch (err) {
          console.error("Delete broadcast error:", err);
          return Response.json({ error: "Could not delete." }, { status: 500 });
        }
      },
    },
  },
});
