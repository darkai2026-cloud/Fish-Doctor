import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "node:crypto";
import { ensureDb } from "@/lib/db.server";

export const Route = createFileRoute("/api/push-subscribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: { userId?: string; endpoint?: string; p256dh?: string; auth?: string; oldEndpoint?: string };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }
        const { userId, endpoint, p256dh, auth, oldEndpoint } = body;
        if (!userId || !endpoint || !p256dh || !auth) {
          return Response.json({ error: "userId, endpoint, p256dh and auth required" }, { status: 400 });
        }
        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ ok: true }); // non-fatal if DB unavailable
        try {
          let resolvedUserId = userId;
          if (oldEndpoint) {
            const prev = await db.query<{ user_id: string }>(
              `DELETE FROM push_subscriptions WHERE endpoint = $1 RETURNING user_id`,
              [oldEndpoint]
            );
            if (prev.rows[0]?.user_id) {
              resolvedUserId = prev.rows[0].user_id;
            }
          }
          await db.query(
            `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (endpoint) DO UPDATE SET user_id = $2, p256dh = $4, auth = $5`,
            [randomUUID(), resolvedUserId, endpoint, p256dh, auth]
          );
        } catch (err) {
          console.error("Save push subscription error:", err);
        }
        return Response.json({ ok: true });
      },
      DELETE: async ({ request }) => {
        let body: { endpoint?: string };
        try { body = (await request.json()) as typeof body; } catch { body = {}; }
        const { endpoint } = body;
        if (!endpoint) return Response.json({ ok: true });
        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ ok: true });
        try {
          await db.query(`DELETE FROM push_subscriptions WHERE endpoint = $1`, [endpoint]);
        } catch {}
        return Response.json({ ok: true });
      },
    },
  },
});
