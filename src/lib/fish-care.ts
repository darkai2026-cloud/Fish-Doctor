import { z } from "zod";

export const forecastSchema = z.object({
  utc_offset_seconds: z.number(),
  current: z.object({ temperature_2m: z.number(), weather_code: z.number(), time: z.number() }),
  hourly: z.object({ time: z.array(z.number()), precipitation_probability: z.array(z.number()), precipitation: z.array(z.number()) }),
  daily: z.object({ sunrise: z.array(z.number()), sunset: z.array(z.number()) }),
});
export type Forecast = z.infer<typeof forecastSchema>;
export type Period = "morning" | "afternoon" | "sunset" | "evening" | "night";
export function periodAt(hour: number, now: number, sunset?: number): Period {
  if (sunset !== undefined && Math.abs(now - sunset) <= 2700) return "sunset";
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  if (hour >= 18 && hour < 20) return "evening";
  return "night";
}
export function rainWithinThreeHours(forecast: Forecast, now: number) {
  // Only alert if probability ≥ 70% AND precipitation ≥ 1mm — avoids false positives
  const index = forecast.hourly.time.findIndex(
    (time, i) =>
      time >= now &&
      time <= now + 10800 &&
      (forecast.hourly.precipitation_probability[i] ?? 0) >= 70 &&
      (forecast.hourly.precipitation[i] ?? 0) >= 1.0
  );
  if (index < 0) return null;
  return Math.max(1, Math.ceil(((forecast.hourly.time[index] ?? now) - now) / 3600));
}
export function carePriority(rainHours: number | null, minutes: number, schedule: number[], confirmed: number[]) {
  if (rainHours !== null) return "rain";
  if (schedule.some(time => time <= minutes && !confirmed.includes(time))) return "feed";
  return "ready";
}
export function rainyCode(code: number) { return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95; }
export function formatFeed(minutes: number) {
  const h = Math.floor(minutes / 60);
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

// Illustrative frontend plan only; not an aquaculture recommendation or AI result.
export function previewFeedingPlan(species: string, stage: string): number[] {
  if (!species || !stage) return [];
  return stage === "adult" ? [480] : [480, 1020];
}
