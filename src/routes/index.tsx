import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Headset, MessageCircle, ShoppingBag, Store, Bell, ArrowUpRight, Sparkles, Home, Settings, Fish, TrendingUp, Droplets, Utensils, BookOpen, ClipboardList, Sun, Moon, CloudRain, Sunset, MapPin, RefreshCw, Check, TriangleAlert } from "lucide-react";
import avatar from "@/assets/avatar.jpg.asset.json";
import { forecastSchema, periodAt, rainWithinThreeHours, carePriority, previewFeedingPlan, rainyCode, formatFeed, type Forecast, type Period } from "@/lib/fish-care";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "limehealth — Fish Care" }, { name: "description", content: "Your fish-care summary, local weather and feeding reminders." }, { property: "og:title", content: "limehealth — Fish Care" }, { property: "og:description", content: "Weather-aware guidance for healthier fish." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Index,
});
const nav = [{ label: "Summary", Icon: Home, active: true }, { label: "AI Chat", Icon: MessageCircle }, { label: "Shop", Icon: ShoppingBag }, { label: "Sell", Icon: Store }, { label: "Settings", Icon: Settings }];
const actions = [
  { label: "Fish Doctor", Icon: Fish, color: "bg-mind/15 text-mind" },
  { label: "Market Price", Icon: TrendingUp, color: "bg-warn/15 text-warn" },
  { label: "Water Quality", Icon: Droplets, color: "bg-mind/15 text-mind" },
  { label: "Feeding Plan", Icon: Utensils, color: "bg-body/15 text-body" },
  { label: "Pond Records", Icon: ClipboardList, color: "bg-body/15 text-body" },
  { label: "Care Guide", Icon: BookOpen, color: "bg-warn/15 text-warn" },
];
const periodTitles: Record<Period, string> = { morning: "Fresh Morning", afternoon: "Sunny Afternoon", sunset: "Golden Sunset", evening: "Peaceful Evening", night: "Quiet Night" };

function Index() {
  const [now, setNow] = useState<Date | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [auto, setAuto] = useState(false);
  const [preview, setPreview] = useState("");
  const [species, setSpecies] = useState("");
  const [stage, setStage] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const schedule = previewFeedingPlan(species, stage);
  const [fed, setFed] = useState<string[]>([]);
  useEffect(() => { setNow(new Date()); setAuto(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);

  async function loadWeather(position: { latitude: number; longitude: number }) {
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ latitude: String(position.latitude), longitude: String(position.longitude), current: "temperature_2m,weather_code", hourly: "precipitation_probability,precipitation", daily: "sunrise,sunset", timezone: "auto", timeformat: "unixtime", forecast_days: "2" });
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error("Weather unavailable");
      setForecast(forecastSchema.parse(await response.json())); setNow(new Date()); setPreview("");
    } catch { setForecast(null); setError("Weather couldn’t be updated. Please try again. Rain forecasts are unavailable."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!auto) return;
    const clock = window.setInterval(() => setNow(new Date()), 60000);
    const weather = coordinates ? window.setInterval(() => { void loadWeather(coordinates); }, 900000) : undefined;
    return () => { window.clearInterval(clock); if (weather !== undefined) window.clearInterval(weather); };
  }, [auto, coordinates]);
  function useLocation() {
    if (!navigator.geolocation) { setError("Location is unavailable in this browser."); return; }
    setBusy(true); setError("");
    navigator.geolocation.getCurrentPosition(position => {
      const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      setCoordinates(point); void loadWeather(point);
    }, () => { setBusy(false); setError("Location wasn’t shared. Allow location access and try again."); }, { timeout: 10000, maximumAge: 300000 });
  }
  const seconds = (now?.getTime() ?? 0) / 1000;
  const local = now ? (forecast ? new Date(now.getTime() + forecast.utc_offset_seconds * 1000) : now) : null;
  const hour = local ? (forecast ? local.getUTCHours() : local.getHours()) : 8;
  const minutes = hour * 60 + (local ? (forecast ? local.getUTCMinutes() : local.getMinutes()) : 0);
  const day = local ? (forecast ? local.toISOString().slice(0, 10) : `${local.getFullYear()}-${local.getMonth()}-${local.getDate()}`) : "";
  const confirmed = schedule.filter(time => fed.includes(`${day}-${time}`));
  const previewPeriod = preview.replace("rain-", "") as Period;
  const period = preview ? previewPeriod : periodAt(hour, seconds, forecast?.daily.sunset.find(time => Math.abs(time - seconds) < 43200));
  const rainy = preview ? preview.startsWith("rain-") : forecast ? rainyCode(forecast.current.weather_code) : false;
  const rainHours = preview ? (rainy ? 2 : null) : forecast ? rainWithinThreeHours(forecast, seconds) ?? (rainy ? 0 : null) : null;
  const priority = carePriority(rainHours, minutes, schedule, confirmed);
  const WeatherIcon = rainy ? CloudRain : period === "night" ? Moon : period === "sunset" || period === "evening" ? Sunset : Sun;
  const next = [...schedule].sort((a, b) => a - b).find(time => time > minutes);
  const weatherTitle = rainy ? `Rainy ${period.charAt(0).toUpperCase() + period.slice(1)}` : forecast && forecast.current.weather_code > 1 && !preview ? `Cloudy ${period.charAt(0).toUpperCase() + period.slice(1)}` : periodTitles[period];
  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
        <main className="px-4 pt-5 pb-[calc(90px+env(safe-area-inset-bottom))]">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-3"><img src={avatar.url} alt="Profile" width={40} height={40} className="size-10 rounded-full object-cover ring-2 ring-card" /><span className="font-display text-[22px] font-bold tracking-tight text-primary">lime<span className="font-medium">health</span></span></div>
            <div className="flex gap-2"><button aria-label="Customer service" className="grid size-9 place-items-center rounded-full bg-card/70"><Headset className="size-5" /></button><button aria-label="Notifications" className="grid size-9 place-items-center rounded-full bg-card/70"><Bell className="size-5" /></button></div>
          </header>
          <p className="mt-6 text-center text-sm font-medium">Good {period === "sunset" ? "evening" : period} {period === "night" ? "🌙" : "☀️"}</p>
          <h1 className="mt-2 text-center font-display text-[25px] font-bold leading-tight text-primary">Healthy fish,<br />a thriving pond.</h1>

          <section aria-label="Pond weather" data-period={period} data-rainy={rainy} className={`pond-weather pond-weather--${period} ${rainy ? "pond-weather--rain" : ""} relative isolate mt-5 overflow-hidden rounded-3xl p-5 text-primary-foreground shadow-soft`}>
            <div className="weather-shade absolute inset-0 -z-10" />
            <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-medium">{weatherTitle}</h2><WeatherIcon className="size-6" /></div>
            <p className="mt-1 font-display text-[46px] leading-tight tracking-tight">{preview ? "29" : forecast ? Math.round(forecast.current.temperature_2m) : "—"}<span className="text-[36px]">°C</span></p>
            <p className="mt-3 max-w-[260px] text-sm leading-relaxed">{rainy ? "Rainy conditions. Check pond drainage and water quality." : period === "night" ? "A calm night. Keep an eye on pond aeration." : "A little care today. Healthier fish tomorrow."}</p>
            <p className="mt-3 text-[10px] font-medium">{preview ? "Sample weather · preview only" : forecast ? `Live forecast · updated ${new Date(forecast.current.time * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC` : "Local time · connect weather for a forecast"}</p>
          </section>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
            <button disabled={busy} onClick={coordinates ? () => void loadWeather(coordinates) : useLocation} className="flex items-center gap-1.5 rounded-full bg-card/70 px-3 py-2 font-semibold text-primary disabled:opacity-50">{coordinates ? <RefreshCw className="size-3.5" /> : <MapPin className="size-3.5" />}{busy ? "Connecting weather…" : coordinates ? "Refresh weather" : "Use my location"}</button>
            {now && <button onClick={() => setAuto(value => !value)} className="px-2 py-2 text-muted-foreground">{auto ? "Pause updates" : "Resume updates"}</button>}
          </div>
          {!coordinates && <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">Share your coordinates with Open-Meteo to see your local forecast.</p>}
          {error && <p role="alert" className="mt-2 text-xs text-urgent">{error}</p>}

          <section aria-label="Pond care reminder" className="mt-4 rounded-3xl bg-card p-4 shadow-soft">
            <div className="flex items-center gap-2"><span className={`grid size-8 shrink-0 place-items-center rounded-full ${priority === "rain" ? "bg-warn/15 text-warn" : "bg-body/15 text-body"}`}>{priority === "rain" ? <TriangleAlert className="size-4" /> : priority === "feed" ? <Utensils className="size-4" /> : <Check className="size-4" />}</span><div><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{preview ? "Sample pond alert" : priority === "rain" ? "Weather alert" : "Your pond today"}</p><h2 className="font-display text-base font-bold text-primary">{priority === "rain" ? rainHours === 0 ? "Rain at your pond" : `Rain expected in ${rainHours} ${rainHours === 1 ? "hour" : "hours"}` : priority === "feed" ? "It’s time to feed your fish" : schedule.length ? "You’re on track" : "Let’s plan your fish’s feeding"}</h2></div></div>
            <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">{priority === "rain" ? "Secure suitable pond covers without blocking airflow. Clear drainage and check water quality after the rain." : priority === "feed" ? "Your scheduled feeding hasn’t been marked yet. Check appetite and water conditions before feeding." : !schedule.length ? "Add your fish species and growth stage to preview a tailored feeding plan. Feeding needs are not the same for every fish." : next !== undefined ? `Your next feeding is at ${formatFeed(next)}. Check your fish and keep the pond in good condition.` : "Today’s scheduled feedings are complete. Your next feeding is tomorrow."}</p>
            {!forecast && !preview && <p className="mt-2 text-[10px] text-muted-foreground">Rain alerts are unavailable until weather is connected.</p>}
            {!schedule.length && priority !== "rain" && <button onClick={() => setProfileOpen(true)} className="mt-3 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Add fish details</button>}
            {schedule.length > 0 && <p className="mt-2 text-[10px] text-muted-foreground">Sample feeding plan · not AI advice</p>}
            {priority === "feed" && <button onClick={() => setFed(values => [...values, ...schedule.filter(time => time <= minutes).map(time => `${day}-${time}`)])} className="mt-3 flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"><Check className="size-3.5" />I’ve fed my fish</button>}
            <div className="mt-3 flex items-center gap-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground"><Utensils className="size-3.5" /><span>{schedule.length ? schedule.map(formatFeed).join(" · ") : "Fish details needed"}</span><span className="ml-auto">{confirmed.length}/{schedule.length} fed</span></div>
          </section>

          <section className="mt-3 flex items-start justify-between rounded-3xl bg-card p-4 shadow-soft"><div><h2 className="flex items-center gap-2 font-display text-base font-bold text-primary"><Sparkles className="size-4 text-warn" />Pond Care Tip</h2><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Observe your fish before feeding. Uneaten feed can reduce water quality.</p></div></section>
          <h2 className="mt-5 font-display text-base font-bold text-primary">Quick Actions</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">{actions.map(({ label, Icon, color }) => <button key={label} onClick={label === "Feeding Plan" ? () => setProfileOpen(true) : undefined} className="rounded-2xl bg-card p-3 text-left shadow-soft"><span className={`grid size-8 place-items-center rounded-full ${color}`}><Icon className="size-4" /></span><p className="mt-4 text-[12px] font-medium leading-snug">{label}</p></button>)}</div>
          <details open={profileOpen} onToggle={event => setProfileOpen(event.currentTarget.open)} className="mt-5 text-xs text-muted-foreground">
            <summary className="cursor-pointer py-2">Fish details & smart feeding preview</summary>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <label>Fish species<select aria-label="Fish species" value={species} onChange={event => { setSpecies(event.target.value); setFed([]); }} className="mt-1 block w-full rounded-xl border border-border bg-card p-2 text-primary"><option value="">Choose species</option><option value="tilapia">Tilapia</option><option value="catfish">Catfish</option></select></label>
              <label>Growth stage<select aria-label="Growth stage" value={stage} onChange={event => { setStage(event.target.value); setFed([]); }} className="mt-1 block w-full rounded-xl border border-border bg-card p-2 text-primary"><option value="">Choose stage</option><option value="juvenile">Growing fish</option><option value="adult">Adult fish</option></select></label>
            </div>
            <p className="mt-3 text-xs font-semibold text-primary">{schedule.length ? `Preview plan: ${schedule.length === 1 ? "once" : "twice"} a day · ${schedule.map(formatFeed).join(" & ")}` : "Tell us about your fish to preview a plan."}</p>
            <p className="mt-2 text-[10px] leading-relaxed">Illustrative frontend flow, not a real AI recommendation. A live feeding advisor will need fish size, feed type, pond conditions and appetite before recommending frequency or quantities. Details and confirmations reset on reload.</p>
          </details>
          <details className="mt-2 text-xs text-muted-foreground"><summary className="cursor-pointer py-2">Preview weather conditions</summary><label className="mt-2 block">Preview weather<select aria-label="Preview weather" value={preview} onChange={event => setPreview(event.target.value)} className="mt-1 block w-full rounded-xl border border-border bg-card p-2 text-primary"><option value="">Use local time / live weather</option>{(["morning", "afternoon", "sunset", "evening", "night"] as Period[]).map(value => <option key={value} value={value}>{periodTitles[value]}</option>)}{(["morning", "afternoon", "evening", "night"] as Period[]).map(value => <option key={`rain-${value}`} value={`rain-${value}`}>Rainy {value}</option>)}</select></label></details>
          <p className="mt-3 text-center text-[10px] text-muted-foreground">Weather by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">Open-Meteo</a> · Forecasts may change</p>
        </main>
        <nav aria-label="Main navigation" className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[420px] -translate-x-1/2 grid-cols-5 rounded-t-3xl bg-primary px-2 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]">{nav.map(({ label, Icon, active }) => <button key={label} aria-current={active ? "page" : undefined} className={`flex min-h-10 flex-col items-center justify-center gap-1 text-[10px] ${active ? "text-primary-foreground" : "text-primary-foreground/55"}`}><Icon className="size-5" />{label}</button>)}</nav>
      </div>
    </div>
  );
}
