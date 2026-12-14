import { describe, expect, it } from "vitest";
import { carePriority, previewFeedingPlan, periodAt, rainWithinThreeHours, rainyCode, type Forecast } from "@/lib/fish-care";
const now = 100000;
function forecast(time: number[], probabilities: number[], amounts = time.map(() => 0)): Forecast {
  return { utc_offset_seconds: 0, current: { temperature_2m: 29, weather_code: 0, time: now }, hourly: { time, precipitation_probability: probabilities, precipitation: amounts }, daily: { sunrise: [], sunset: [] } };
}
describe("Fish care home rules", () => {
  it("requires fish details before producing a sample feeding plan", () => { expect(previewFeedingPlan("", "adult")).toEqual([]); expect(previewFeedingPlan("tilapia", "")).toEqual([]); });
  it("demonstrates one and two daily feeds instead of one universal schedule", () => { expect(previewFeedingPlan("tilapia", "adult")).toEqual([480]); expect(previewFeedingPlan("tilapia", "juvenile")).toEqual([480, 1020]); });
  it("prioritizes imminent rain over an unconfirmed feeding", () => expect(carePriority(3, 600, [480, 1020], [])).toBe("rain"));
  it("shows due feeding when rain is not expected", () => expect(carePriority(null, 600, [480, 1020], [])).toBe("feed"));
  it("does not remind before feeding time", () => expect(carePriority(null, 400, [480, 1020], [])).toBe("ready"));
  it("clears confirmed feedings but keeps a later due reminder", () => {
    expect(carePriority(null, 600, [480, 1020], [480])).toBe("ready");
    expect(carePriority(null, 1050, [480, 1020], [480])).toBe("feed");
  });
  it("detects rain at the three-hour boundary, not beyond it or in the past", () => {
    expect(rainWithinThreeHours(forecast([now - 100, now + 10800, now + 14400], [90, 60, 90]), now)).toBe(3);
    expect(rainWithinThreeHours(forecast([now - 100, now + 14400], [90, 90]), now)).toBeNull();
  });
  it("also detects forecast precipitation when probability is low", () => expect(rainWithinThreeHours(forecast([now + 7200], [20], [0.3]), now)).toBe(2));
  it("uses distinct time-of-day and sunset presentations", () => {
    expect(periodAt(8, now)).toBe("morning"); expect(periodAt(14, now)).toBe("afternoon");
    expect(periodAt(18, now, now + 100)).toBe("sunset"); expect(periodAt(19, now)).toBe("evening"); expect(periodAt(23, now)).toBe("night");
  });
  it("supports rainy conditions without treating clouds as rain", () => { expect(rainyCode(61)).toBe(true); expect(rainyCode(3)).toBe(false); });
});
