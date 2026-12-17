import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/debug")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;

        // Fetch / and capture exact bytes
        let homeStatus = 0;
        let homeBody = "";
        let homeError = "";
        try {
          const r = await fetch(`${origin}/`, { signal: AbortSignal.timeout(10000) });
          homeStatus = r.status;
          homeBody = await r.text();
        } catch (e) {
          homeError = String(e);
        }

        return Response.json({
          node: process.version,
          homeStatus,
          homeBodyLength: homeBody.length,
          homeBodyRaw: homeBody,
          homeError,
        });
      },
    },
  },
});
