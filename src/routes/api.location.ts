import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/location")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
        const ip = forwarded && !forwarded.startsWith("127.") && forwarded !== "::1" ? forwarded : "";

        // Try ipapi.co first, then ip-api.com
        try {
          const url = ip ? `https://ipapi.co/${ip}/json/` : "https://ipapi.co/json/";
          const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
          if (res.ok) {
            const data = (await res.json()) as {
              latitude?: number;
              longitude?: number;
              city?: string;
              region?: string;
              country_name?: string;
            };
            if (typeof data.latitude === "number" && typeof data.longitude === "number") {
              const label = [data.city, data.country_name || data.region].filter(Boolean).join(", ") || "Your area";
              return Response.json({
                ok: true,
                latitude: data.latitude,
                longitude: data.longitude,
                label,
              });
            }
          }
        } catch {}

        try {
          const url = ip ? `http://ip-api.com/json/${ip}` : "http://ip-api.com/json/";
          const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
          if (res.ok) {
            const data = (await res.json()) as {
              status?: string;
              lat?: number;
              lon?: number;
              city?: string;
              country?: string;
            };
            if (data.status === "success" && typeof data.lat === "number" && typeof data.lon === "number") {
              const label = [data.city, data.country].filter(Boolean).join(", ") || "Your area";
              return Response.json({
                ok: true,
                latitude: data.lat,
                longitude: data.lon,
                label,
              });
            }
          }
        } catch {}

        return Response.json({
          ok: true,
          latitude: 5.6037,
          longitude: -0.187,
          label: "Accra, Ghana",
        });
      },
    },
  },
});
