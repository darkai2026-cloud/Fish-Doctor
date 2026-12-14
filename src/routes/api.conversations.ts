import { createFileRoute } from "@tanstack/react-router";
import { ensureDb } from "@/lib/db.server";

type SyncMessage = {
  role: "user" | "ai";
  text: string;
  mediaKind?: "image" | "video";
  ts?: string;
};

type SyncConversation = {
  id: string;
  userId?: string;
  title: string;
  createdAt?: string;
  messages: SyncMessage[];
};

export const Route = createFileRoute("/api/conversations")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const userId = url.searchParams.get("userId") ?? "guest";

        const db = await ensureDb().catch(() => null);
        if (!db) {
          return Response.json({ persisted: false, conversations: [] });
        }

        try {
          const convos = await db.query<{
            id: string;
            title: string;
            created_at: Date;
          }>(
            `SELECT id, title, created_at
             FROM conversations
             WHERE user_id = $1
             ORDER BY updated_at DESC
             LIMIT 50`,
            [userId]
          );

          if (convos.rows.length === 0) {
            return Response.json({ persisted: true, conversations: [] });
          }

          const ids = convos.rows.map(c => c.id);
          const msgs = await db.query<{
            id: string;
            conversation_id: string;
            role: "user" | "ai";
            text: string;
            created_at: Date;
          }>(
            `SELECT id, conversation_id, role, text, created_at
             FROM messages
             WHERE conversation_id = ANY($1::text[])
             ORDER BY id ASC`,
            [ids]
          );

          const byConvo = new Map<string, Array<{ id: number; role: "user" | "ai"; text: string; ts: string }>>();
          for (const m of msgs.rows) {
            const list = byConvo.get(m.conversation_id) ?? [];
            list.push({
              id: Number(m.id),
              role: m.role,
              text: m.text,
              ts: m.created_at.toISOString(),
            });
            byConvo.set(m.conversation_id, list);
          }

          return Response.json({
            persisted: true,
            conversations: convos.rows.map(c => ({
              id: c.id,
              title: c.title,
              createdAt: c.created_at.toISOString(),
              messages: byConvo.get(c.id) ?? [],
            })),
          });
        } catch (err) {
          console.error("Load conversations DB error:", err);
          return Response.json({ persisted: false, conversations: [] });
        }
      },

      POST: async ({ request }) => {
        let body: SyncConversation;
        try {
          body = (await request.json()) as SyncConversation;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        if (!body.id || !Array.isArray(body.messages)) {
          return Response.json({ error: "id and messages required" }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) {
          return Response.json({ ok: true, persisted: false });
        }

        const userId = body.userId || "guest";
        const client = await db.connect();
        try {
          await client.query("BEGIN");
          await client.query(
            `INSERT INTO conversations (id, user_id, title, created_at, updated_at)
             VALUES ($1, $2, $3, COALESCE($4::timestamptz, NOW()), NOW())
             ON CONFLICT (id) DO UPDATE
               SET title = EXCLUDED.title,
                   user_id = EXCLUDED.user_id,
                   updated_at = NOW()`,
            [body.id, userId, body.title || "New conversation", body.createdAt ?? null]
          );

          await client.query(`DELETE FROM messages WHERE conversation_id = $1`, [body.id]);

          for (const m of body.messages) {
            if (!m.text.trim()) continue;
            await client.query(
              `INSERT INTO messages (conversation_id, role, text, media_kind, created_at)
               VALUES ($1, $2, $3, $4, COALESCE($5::timestamptz, NOW()))`,
              [body.id, m.role, m.text, m.mediaKind ?? null, m.ts ?? null]
            );
          }

          await client.query("COMMIT");
          return Response.json({ ok: true, persisted: true });
        } catch (err) {
          await client.query("ROLLBACK").catch(() => {});
          console.error("Save conversation DB error:", err);
          return Response.json({ ok: false, persisted: false }, { status: 500 });
        } finally {
          client.release();
        }
      },

      DELETE: async ({ request }) => {
        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        if (!id) return Response.json({ error: "id required" }, { status: 400 });

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ ok: true, persisted: false });

        try {
          await db.query(`DELETE FROM conversations WHERE id = $1`, [id]);
          return Response.json({ ok: true, persisted: true });
        } catch (err) {
          console.error("Delete conversation DB error:", err);
          return Response.json({ ok: false, persisted: false }, { status: 500 });
        }
      },
    },
  },
});
