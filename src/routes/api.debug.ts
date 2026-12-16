import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/debug")({
  server: {
    handlers: {
      GET: async () => {
        return Response.json({
          ok: true,
          node: process.version,
          env: process.env["NODE_ENV"],
          preset: process.env["NITRO_PRESET"],
          hasDb: !!process.env["DATABASE_URL"],
          hasOpenRouter: !!process.env["OPENROUTER_API_KEY"],
        });
      },
    },
  },
});
