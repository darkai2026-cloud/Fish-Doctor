import { createFileRoute } from "@tanstack/react-router";
import { ensureDb } from "@/lib/db.server";

const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"] ?? "fishdoctor";

function isAuthorized(request: Request): boolean {
  const header = request.headers.get("x-admin-password");
  return header === ADMIN_PASSWORD;
}

export const Route = createFileRoute("/api/admin")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: { password?: string };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }
        if (body.password !== ADMIN_PASSWORD) {
          return Response.json({ error: "Incorrect password" }, { status: 401 });
        }
        return Response.json({ ok: true });
      },

      GET: async ({ request }) => {
        if (!isAuthorized(request)) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) {
          return Response.json({ persisted: false, users: [], total: 0, proCount: 0, freeCount: 0 });
        }

        try {
          const res = await db.query<{
            id: string;
            name: string;
            email: string;
            provider: string;
            is_pro: boolean;
            created_at: Date;
            farm_name: string | null;
          }>(
            `SELECT u.id, u.name, u.email, u.provider, COALESCE(u.is_pro, FALSE) AS is_pro,
                    u.created_at, fp.farm_name
             FROM users u
             LEFT JOIN farm_profiles fp ON fp.user_id = u.id
             ORDER BY u.created_at DESC`
          );

          const users = res.rows.map(r => ({
            id: r.id,
            name: r.name,
            email: r.email,
            provider: r.provider,
            isPro: r.is_pro,
            farmName: r.farm_name ?? "",
            createdAt: r.created_at.toISOString(),
          }));
          const proCount = users.filter(u => u.isPro).length;
          return Response.json({
            persisted: true,
            users,
            total: users.length,
            proCount,
            freeCount: users.length - proCount,
          });
        } catch (err) {
          console.error("Admin list users error:", err);
          return Response.json({ error: "Database error" }, { status: 500 });
        }
      },

      PATCH: async ({ request }) => {
        if (!isAuthorized(request)) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        let body: { userId?: string; isPro?: boolean };
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        if (!body.userId || typeof body.isPro !== "boolean") {
          return Response.json({ error: "userId and isPro required" }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ error: "Database unavailable" }, { status: 503 });

        try {
          await db.query(`UPDATE users SET is_pro = $1 WHERE id = $2`, [body.isPro, body.userId]);
          return Response.json({ ok: true, userId: body.userId, isPro: body.isPro });
        } catch (err) {
          console.error("Admin toggle pro error:", err);
          return Response.json({ error: "Could not update user" }, { status: 500 });
        }
      },

      DELETE: async ({ request }) => {
        if (!isAuthorized(request)) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const url = new URL(request.url);
        const userId = url.searchParams.get("userId");
        if (!userId) {
          return Response.json({ error: "userId required" }, { status: 400 });
        }

        const db = await ensureDb().catch(() => null);
        if (!db) return Response.json({ error: "Database unavailable" }, { status: 503 });

        const client = await db.connect();
        try {
          await client.query("BEGIN");
          await client.query(`DELETE FROM products WHERE seller_id = $1`, [userId]);
          await client.query(`DELETE FROM conversations WHERE user_id = $1`, [userId]);
          await client.query(`DELETE FROM diagnoses WHERE user_id = $1`, [userId]);
          await client.query(`DELETE FROM farm_profiles WHERE user_id = $1`, [userId]);
          await client.query(`DELETE FROM users WHERE id = $1`, [userId]);
          await client.query("COMMIT");
          return Response.json({ ok: true, userId });
        } catch (err) {
          await client.query("ROLLBACK").catch(() => {});
          console.error("Admin delete user error:", err);
          return Response.json({ error: "Could not delete user" }, { status: 500 });
        } finally {
          client.release();
        }
      },
    },
  },
});
