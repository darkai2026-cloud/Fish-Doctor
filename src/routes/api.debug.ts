import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/debug")({
  server: {
    handlers: {
      GET: async () => {
        // Try to do what SSR does — import and run the React render path
        const errors: string[] = [];

        // Test 1: Can we import farm-profile?
        try {
          await import("@/lib/farm-profile");
        } catch (e) {
          errors.push("farm-profile: " + String(e));
        }

        // Test 2: Can we import use-notifications?
        try {
          await import("@/hooks/use-notifications");
        } catch (e) {
          errors.push("use-notifications: " + String(e));
        }

        // Test 3: Can we import market-cache?
        try {
          await import("@/lib/market-cache");
        } catch (e) {
          errors.push("market-cache: " + String(e));
        }

        // Test 4: Can we import together (AI)?
        try {
          await import("@/lib/together");
        } catch (e) {
          errors.push("together: " + String(e));
        }

        // Test 5: Can we import db.server?
        try {
          await import("@/lib/db.server");
        } catch (e) {
          errors.push("db.server: " + String(e));
        }

        return Response.json({
          ok: errors.length === 0,
          node: process.version,
          errors,
        });
      },
    },
  },
});
