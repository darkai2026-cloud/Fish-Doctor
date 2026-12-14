import { createFileRoute } from "@tanstack/react-router";
import { randomUUID } from "node:crypto";
import { ensureDb } from "@/lib/db.server";

function getPublicOrigin(request: Request): string {
  const url = new URL(request.url);
  const rawProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host).split(",")[0]!.trim();
  const proto = rawProto || (host.includes("onrender.com") ? "https" : url.protocol.replace(":", ""));
  return `${proto}://${host}`;
}

export const Route = createFileRoute("/api/auth/google/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = getPublicOrigin(request);
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const oauthError = url.searchParams.get("error");

        if (oauthError || !code) {
          return Response.redirect(`${origin}/signup?error=google_cancelled`, 302);
        }

        const clientId = process.env["GOOGLE_CLIENT_ID"];
        const clientSecret = process.env["GOOGLE_CLIENT_SECRET"];
        if (!clientId || !clientSecret) {
          return Response.redirect(`${origin}/signup?error=google_not_configured`, 302);
        }

        try {
          const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              code,
              client_id: clientId,
              client_secret: clientSecret,
              redirect_uri: `${origin}/api/auth/google/callback`,
              grant_type: "authorization_code",
            }),
          });

          const tokenData = (await tokenRes.json()) as { access_token?: string };
          if (!tokenRes.ok || !tokenData.access_token) {
            console.error("Google token error:", tokenData);
            return Response.redirect(`${origin}/signup?error=google_token_failed`, 302);
          }

          const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          });
          const googleUser = (await userRes.json()) as {
            sub?: string;
            name?: string;
            email?: string;
          };

          if (!googleUser.email) {
            return Response.redirect(`${origin}/signup?error=google_no_email`, 302);
          }

          const email = googleUser.email.toLowerCase();
          const name = googleUser.name?.trim() || email.split("@")[0] || "Fish Keeper";
          let userId = randomUUID();
          let profile: Record<string, unknown> | null = null;

          const db = await ensureDb().catch(() => null);
          if (db) {
            const upserted = await db.query<{ id: string }>(
              `INSERT INTO users (id, name, email, provider)
               VALUES ($1, $2, $3, 'google')
               ON CONFLICT (email) DO UPDATE
                 SET name = COALESCE(NULLIF(EXCLUDED.name, ''), users.name),
                     provider = 'google'
               RETURNING id`,
              [userId, name, email]
            );
            userId = upserted.rows[0]?.id ?? userId;

            const profRes = await db.query<{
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
            }>(
              `SELECT farm_name, pond_image, pond_count, fish_count, fish_names, fish_stock, restocked_at, latitude, longitude, location_label, onboarded
               FROM farm_profiles WHERE user_id = $1`,
              [userId]
            );
            const p = profRes.rows[0];
            if (p) {
              profile = {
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
              };
            }
          }

          const userPayload = JSON.stringify({
            id: userId,
            name,
            email,
            provider: "google",
            createdAt: new Date().toISOString(),
          });
          const profilePayload = profile ? JSON.stringify(profile) : "null";
          const targetPath = profile && (profile["onboarded"] as boolean) ? "/" : "/onboarding";

          const html = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Signing in…</title></head>
  <body>
    <script>
      try {
        localStorage.setItem("fish-doctor-user", ${JSON.stringify(userPayload)});
        var prof = ${profilePayload};
        if (prof) {
          localStorage.setItem("fish-doctor-farm", JSON.stringify(prof));
        } else {
          localStorage.removeItem("fish-doctor-farm");
        }
      } catch (e) {}
      window.location.replace(${JSON.stringify(targetPath)});
    </script>
  </body>
</html>`;

          return new Response(html, {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        } catch (err) {
          console.error("Google callback error:", err);
          return Response.redirect(`${origin}/signup?error=google_failed`, 302);
        }
      },
    },
  },
});
