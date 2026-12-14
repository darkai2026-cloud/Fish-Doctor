import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Headset, MessageCircle, ShoppingBag, Store, Bell, Clock, Home, Settings, Fish, TrendingUp, Droplets, Utensils, BookOpen, ClipboardList, Sun, Moon, CloudRain, Sunset, MapPin, RefreshCw, Check, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import avatar from "@/assets/avatar.jpg";
import { forecastSchema, periodAt, rainWithinThreeHours, rainyCode, type Forecast, type Period } from "@/lib/fish-care";
import { loadAuthUser, loadFarmProfile, saveFarmProfile, type FarmProfile } from "@/lib/farm-profile";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Fish Doctor" }, { name: "description", content: "Fish Doctor — AI fish care, local weather and feeding reminders." }, { property: "og:title", content: "Fish Doctor" }, { property: "og:description", content: "Fish Doctor — AI fish care and disease detection." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Index,
});
const nav = [{ label: "Summary", Icon: Home, to: "/" }, { label: "AI Chat", Icon: MessageCircle, to: "/chat" }, { label: "Shop", Icon: ShoppingBag, to: "/shop" }, { label: "Sell", Icon: Store, to: "/sell" }, { label: "Settings", Icon: Settings, to: "/settings" }];
const actions = [
  { label: "Fish Doctor", Icon: Fish, color: "bg-mind/15 text-mind" },
  { label: "Market Price", Icon: TrendingUp, color: "bg-warn/15 text-warn" },
  { label: "Water Quality", Icon: Droplets, color: "bg-mind/15 text-mind" },
  { label: "Feeding Plan", Icon: Utensils, color: "bg-body/15 text-body" },
  { label: "Pond Records", Icon: ClipboardList, color: "bg-body/15 text-body" },
  { label: "Care Guide", Icon: BookOpen, color: "bg-warn/15 text-warn" },
];
const periodTitles: Record<Period, string> = { morning: "Fresh Morning", afternoon: "Sunny Afternoon", sunset: "Golden Sunset", evening: "Peaceful Evening", night: "Quiet Night" };

const TRIAL_HOURS = 24;
const TRIAL_STORAGE_KEY = "limehealth-trial-start";
const UPGRADE_PRICE = "GH₵100";

const weatherScenes = {
  sunny: "/images/pond-sunny.jpg",
  rainy: "/images/pond-rainy.jpg",
  cloudy: "/images/pond-cloudy.jpg",
  night: "/images/pond-night.jpg",
};

function Index() {
  const navigate = useNavigate();
  const [farmProfile, setFarmProfile] = useState<FarmProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [auto, setAuto] = useState(false);
  const [trialStart, setTrialStart] = useState<number | null>(null);
  const [trialNow, setTrialNow] = useState(0);
  useEffect(() => {
    const user = loadAuthUser();
    if (!user) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    const localProf = loadFarmProfile();
    if (localProf?.onboarded) {
      setFarmProfile(localProf);
      setAuthChecked(true);
    } else {
      fetch(`/api/profile?userId=${encodeURIComponent(user.id)}`)
        .then(r => r.json() as Promise<{ profile?: FarmProfile | null }>)
        .then(data => {
          if (data.profile?.onboarded) {
            saveFarmProfile(data.profile);
            setFarmProfile(data.profile);
            setAuthChecked(true);
          } else {
            void navigate({ to: "/onboarding", replace: true });
          }
        })
        .catch(() => {
          void navigate({ to: "/onboarding", replace: true });
        });
    }
  }, [navigate]);
  useEffect(() => { setNow(new Date()); setAuto(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    const stored = Number(window.localStorage.getItem(TRIAL_STORAGE_KEY));
    const start = Number.isFinite(stored) && stored > 0 ? stored : Date.now();
    if (start !== stored) window.localStorage.setItem(TRIAL_STORAGE_KEY, String(start));
    setTrialStart(start);
    setTrialNow(Date.now());
  }, []);
  useEffect(() => {
    const tick = window.setInterval(() => setTrialNow(Date.now()), 30000);
    return () => window.clearInterval(tick);
  }, []);

  async function loadWeather(position: { latitude: number; longitude: number }) {
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ latitude: String(position.latitude), longitude: String(position.longitude), current: "temperature_2m,weather_code", hourly: "precipitation_probability,precipitation", daily: "sunrise,sunset", timezone: "auto", timeformat: "unixtime", forecast_days: "2" });
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error("Weather unavailable");
      setForecast(forecastSchema.parse(await response.json())); setNow(new Date());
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
  const trialEndsAt = trialStart === null ? null : trialStart + TRIAL_HOURS * 3_600_000;
  const trialRemaining = trialEndsAt === null ? null : Math.max(0, trialEndsAt - (trialNow || Date.now()));
  const trialExpired = trialRemaining !== null && trialRemaining <= 0;
  const trialTitle = trialExpired ? "Free access ended" : `${trialRemaining === null ? TRIAL_HOURS : Math.max(1, Math.ceil(trialRemaining / 3_600_000))}h free access`;
  const trialBadge = trialRemaining === null ? "Starting…" : trialExpired ? "Expired" : trialRemaining >= 3_600_000 ? `${Math.floor(trialRemaining / 3_600_000)}h ${Math.floor((trialRemaining % 3_600_000) / 60_000)}m remaining` : `${Math.max(1, Math.ceil(trialRemaining / 60_000))}m remaining`;
  const trialSubtext = trialExpired ? "Upgrade to keep your feeding plans and pond tools." : "Trial active · Unlock full features";
  const local = now ? (forecast ? new Date(now.getTime() + forecast.utc_offset_seconds * 1000) : now) : null;
  const hour = local ? (forecast ? local.getUTCHours() : local.getHours()) : 8;
  const period = periodAt(hour, seconds, forecast?.daily.sunset.find(time => Math.abs(time - seconds) < 43200));
  const rainy = forecast ? rainyCode(forecast.current.weather_code) : false;
  const rainHours = forecast ? rainWithinThreeHours(forecast, seconds) ?? (rainy ? 0 : null) : null;
  const rainAlert = rainHours !== null;
  const WeatherIcon = rainy ? CloudRain : period === "night" ? Moon : period === "sunset" || period === "evening" ? Sunset : Sun;
  const weatherTitle = rainy ? `Rainy ${period.charAt(0).toUpperCase() + period.slice(1)}` : forecast && forecast.current.weather_code > 1 ? `Cloudy ${period.charAt(0).toUpperCase() + period.slice(1)}` : periodTitles[period];
  const cardBgImage = farmProfile?.pondImage
    ? farmProfile.pondImage
    : rainy
      ? weatherScenes.rainy
      : period === "night"
        ? weatherScenes.night
        : forecast && forecast.current.weather_code > 1
          ? weatherScenes.cloudy
          : weatherScenes.sunny;
  const brandTitle = farmProfile?.farmName?.trim() || "Fish Doctor";

  if (!authChecked) return null;

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
        <main className="px-4 pt-5 pb-[calc(90px+env(safe-area-inset-bottom))]">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-3"><img src={avatar} alt="Profile" width={40} height={40} className="size-10 rounded-full object-cover ring-2 ring-card" /><span className="truncate font-display text-[20px] font-bold tracking-tight text-primary">{brandTitle}</span></div>
            <div className="flex gap-2"><button aria-label="Customer service" className="grid size-9 place-items-center rounded-full bg-card/70"><Headset className="size-5" /></button><button aria-label="Notifications" className="grid size-9 place-items-center rounded-full bg-card/70"><Bell className="size-5" /></button></div>
          </header>
          <p className="mt-6 text-center text-sm font-medium">Good {period === "sunset" ? "evening" : period} {period === "night" ? "🌙" : "☀️"}</p>
          <h1 className="mt-2 whitespace-nowrap text-center font-display text-[clamp(14px,4.6vw,19px)] font-bold leading-tight text-primary">Healthy fish, a thriving pond.</h1>

          <section aria-label="Pond weather" data-period={period} data-rainy={rainy} className={`pond-weather pond-weather--${period} ${rainy ? "pond-weather--rain" : ""} relative isolate mt-5 overflow-hidden rounded-3xl p-5 text-primary-foreground shadow-soft`}>
            <img src={cardBgImage} alt={`${rainy ? "Rainy " : ""}${period} pond scenery`} width={1200} height={675} fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover" />
            <div className="weather-shade absolute inset-0 -z-10" />
            <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-medium">{weatherTitle}</h2><WeatherIcon className="size-6" /></div>
            <p className="mt-1 font-display text-[46px] leading-tight tracking-tight">{forecast ? Math.round(forecast.current.temperature_2m) : "—"}<span className="text-[36px]">°C</span></p>
            <p className="mt-3 max-w-[260px] text-sm leading-relaxed">{rainy ? "Rainy conditions. Check pond drainage and water quality." : period === "night" ? "A calm night. Keep an eye on pond aeration." : "A little care today. Healthier fish tomorrow."}</p>
            <p className="mt-3 text-[10px] font-medium">{forecast ? `Live forecast · updated ${new Date(forecast.current.time * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC` : "Local time · connect weather for a forecast"}</p>
          </section>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
            <button disabled={busy} onClick={coordinates ? () => void loadWeather(coordinates) : useLocation} className="flex items-center gap-1.5 rounded-full bg-card/70 px-3 py-2 font-semibold text-primary disabled:opacity-50">{coordinates ? <RefreshCw className="size-3.5" /> : <MapPin className="size-3.5" />}{busy ? "Connecting weather…" : coordinates ? "Refresh weather" : "Use my location"}</button>
            {now && <button onClick={() => setAuto(value => !value)} className="px-2 py-2 text-muted-foreground">{auto ? "Pause updates" : "Resume updates"}</button>}
          </div>
          {!coordinates && <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">Share your coordinates with Open-Meteo to see your local forecast.</p>}
          {error && <p role="alert" className="mt-2 text-xs text-urgent">{error}</p>}

          <section aria-label="Pond care reminder" className={`pond-reminder mt-4 rounded-3xl border p-4 shadow-soft ${rainAlert ? "border-warn/25 bg-warn/10" : "border-body/15 bg-card"}`}>
            <div className="flex items-center gap-3">
              <span className={`grid size-10 shrink-0 place-items-center rounded-2xl ${rainAlert ? "bg-warn/15 text-warn" : "bg-body/10 text-body"}`}>
                {rainAlert ? <TriangleAlert className="size-5" /> : <Fish className="size-5" />}
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{rainAlert ? "Weather alert" : "Pond check"}</p>
                <h2 className="mt-0.5 font-display text-[15px] font-bold leading-snug text-primary">{rainAlert ? rainHours === 0 ? "Rain at your pond" : `Rain in ${rainHours} ${rainHours === 1 ? "hour" : "hours"}` : "A little care, every day"}</h2>
              </div>
              {!rainAlert && <Check className="ml-auto size-4 shrink-0 text-body" />}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{rainAlert ? "Clear drainage and check water quality after rain." : "Check appetite and water quality before feeding."}</p>
          </section>

          <section aria-label="Free trial upgrade" className="mt-3 rounded-3xl border border-body/15 bg-card p-4 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-mind/15 text-mind"><Clock className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2 className="font-display text-[15px] font-bold leading-tight text-primary">{trialTitle}</h2>
                  <span className="rounded-full bg-body/10 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-body">{trialBadge}</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{trialSubtext}</p>
              </div>
              <button onClick={() => toast("Checkout isn’t connected yet — upgrade will be available soon.")} className="shrink-0 rounded-full bg-primary px-4 py-2.5 text-[12px] font-semibold text-primary-foreground transition-transform hover:scale-[1.03] active:scale-95">Upgrade {UPGRADE_PRICE}</button>
            </div>
          </section>
          <h2 className="mt-5 font-display text-base font-bold text-primary">Quick Actions</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">{actions.map(({ label, Icon, color }) => <button key={label} className="rounded-2xl bg-card p-3 text-left shadow-soft"><span className={`grid size-8 place-items-center rounded-full ${color}`}><Icon className="size-4" /></span><p className="mt-4 text-[12px] font-medium leading-snug">{label}</p></button>)}</div>

        </main>
        <nav aria-label="Main navigation" className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[420px] -translate-x-1/2 grid-cols-5 rounded-t-3xl bg-primary px-2 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]">{nav.map(({ label, Icon, to }) => { const active = label === "Summary"; return <Link key={label} to={to} aria-current={active ? "page" : undefined} className={`flex min-h-10 flex-col items-center justify-center gap-1 text-[10px] ${active ? "text-primary-foreground" : "text-primary-foreground/55"}`}><Icon className="size-5" />{label}</Link>; })}</nav>
      </div>
    </div>
  );
}
