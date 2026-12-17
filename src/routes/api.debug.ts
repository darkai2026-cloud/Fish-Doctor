import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/debug")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const errors: string[] = [];

        // Try rendering the root component via SSR directly
        try {
          const url = new URL(request.url);
          // Test what happens when we render /
          const ssrTest = await fetch(`${url.origin}/`, {
            headers: { "x-ssr-test": "1" },
          }).catch(e => ({ status: -1, text: async () => String(e) }));
          const body = await (ssrTest as Response).text().catch(() => "");
          errors.push(`/ response: ${(ssrTest as Response).status} length=${body.length} preview=${body.slice(0, 200)}`);
        } catch (e) {
          errors.push("ssr-test: " + String(e));
        }

        // Check process env
        const info = {
          node: process.version,
          cwd: process.cwd(),
          platform: process.platform,
          env: process.env["NODE_ENV"],
          errors,
        };

        return Response.json(info);
      },
    },
  },
});
