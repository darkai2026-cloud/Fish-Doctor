import { createFileRoute } from "@tanstack/react-router";

function getPublicOrigin(request: Request): string {
  const url = new URL(request.url);
  const rawProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host).split(",")[0]!.trim();
  const proto = rawProto || (host.includes("onrender.com") ? "https" : url.protocol.replace(":", ""));
  return `${proto}://${host}`;
}

export const Route = createFileRoute("/api/auth/google")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const clientId = process.env["GOOGLE_CLIENT_ID"];
        if (!clientId) {
          return Response.redirect(`${getPublicOrigin(request)}/signup?error=google_not_configured`, 302);
        }

        const origin = getPublicOrigin(request);
        const redirectUri = `${origin}/api/auth/google/callback`;

        const params = new URLSearchParams({
          client_id: clientId,
          redirect_uri: redirectUri,
          response_type: "code",
          scope: "openid email profile",
          prompt: "select_account",
        });

        return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`, 302);
      },
    },
  },
});
