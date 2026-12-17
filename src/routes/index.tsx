import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Headset, MessageCircle, ShoppingBag, Store, Bell, Home, Settings, Stethoscope, TrendingUp, BookOpen, Sun, Moon, CloudRain, Sunset, X, Calculator, Waves, Play, Pause } from "lucide-react";
import { PageSkeleton } from "@/components/PageSkeleton";
import { forecastSchema, periodAt, rainWithinThreeHours, rainyCode, type Forecast, type Period } from "@/lib/fish-care";
import { loadAuthUser, loadFarmProfile, saveFarmProfile, type FarmProfile } from "@/lib/farm-profile";
import { requestNotificationPermission, scheduleNotifications, loadInbox, markInboxRead, getUnreadCount, fetchAndMergeBroadcasts, startVisibilitySync, ensurePushSubscription, type InboxItem } from "@/hooks/use-notifications";
import { useKokoroTts } from "@/hooks/use-kokoro-tts";
import { getMarketCache, fetchMarketPrices, isCacheStale } from "@/lib/market-cache";
import { getLang, setLang, maybeTranslate, type Lang } from "@/lib/language";
import { prewarmNotifications } from "@/lib/tts-cache";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Fish Doctor" }, { name: "description", content: "Fish Doctor — AI fish care, local weather and feeding reminders." }, { property: "og:title", content: "Fish Doctor" }, { property: "og:description", content: "Fish Doctor — AI fish care and disease detection." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Index,
});
const nav = [{ label: "Summary", Icon: Home, to: "/" }, { label: "AI Chat", Icon: MessageCircle, to: "/chat" }, { label: "Shop", Icon: ShoppingBag, to: "/shop" }, { label: "Sell", Icon: Store, to: "/sell" }, { label: "Settings", Icon: Settings, to: "/settings" }];
const actions = [
  { label: "Fish Health Check",  desc: "Diagnose fish problems",         Icon: Stethoscope, to: "/doctor" },
  { label: "Market Price",       desc: "Live feed & fish prices",        Icon: TrendingUp,  to: "/market" },
  { label: "Feeding Calculator", desc: "Calculate daily feed",           Icon: Calculator,  to: "/feeding-calculator" },
  { label: "Fish Guide",         desc: "Species & care guide",           Icon: BookOpen,    to: "/guide" },
];
const periodTitles: Record<Period, string> = { morning: "Fresh Morning", afternoon: "Sunny Afternoon", sunset: "Golden Sunset", evening: "Peaceful Evening", night: "Quiet Night" };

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
  const [notifGranted, setNotifGranted] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [unread, setUnread] = useState(0);
  const { speak, stop: stopTts, state: ttsState, activeId: ttsId } = useKokoroTts();
  const [lang, setLangState] = useState<Lang>(() => getLang());

  function toggleLang(l: Lang) {
    setLang(l);
    setLangState(l);
    stopTts();
  }
  useEffect(() => {
    const user = loadAuthUser();
    if (!user) {
      void navigate({ to: "/signup", replace: true });
      return;
    }
    const localProf = loadFarmProfile();
    if (localProf?.onboarded && localProf.farmName?.trim()) {
      setFarmProfile(localProf);
      setAuthChecked(true);
      if (localProf.latitude != null && localProf.longitude != null) {
        const point = { latitude: localProf.latitude, longitude: localProf.longitude };
        setCoordinates(point);
        void loadWeather(point);
      }
    }
    fetch(`/api/profile?userId=${encodeURIComponent(user.id)}`)
      .then(r => r.json() as Promise<{ profile?: FarmProfile | null }>)
      .then(data => {
        if (data.profile?.onboarded && data.profile.farmName?.trim()) {
          saveFarmProfile(data.profile);
          setFarmProfile(data.profile);
          setAuthChecked(true);
          if (data.profile.latitude != null && data.profile.longitude != null) {
            const point = { latitude: data.profile.latitude, longitude: data.profile.longitude };
            setCoordinates(point);
            void loadWeather(point);
          }
        } else if (!localProf?.onboarded || !localProf.farmName?.trim()) {
          void navigate({ to: "/onboarding", replace: true });
        }
      })
      .catch(() => {
        if (!localProf?.onboarded || !localProf.farmName?.trim()) {
          void navigate({ to: "/onboarding", replace: true });
        }
      });
  }, [navigate]);
  useEffect(() => { setNow(new Date()); setAuto(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    if ("Notification" in window) setNotifGranted(Notification.permission === "granted");
    // Start visibility + SW background-fetch sync
    startVisibilitySync();
    // Load inbox on mount
    const inbox = loadInbox();
    setInbox(inbox);
    setUnread(getUnreadCount());
    // Fetch any broadcast notifications sent while user was away
    void fetchAndMergeBroadcasts().then(added => {
      if (added > 0) {
        const updated = loadInbox();
        setInbox(updated);
        setUnread(getUnreadCount());
        // Pre-warm audio for any new notifications
        void prewarmNotifications(updated, getLang());
      }
    });
    // Pre-warm audio for existing inbox items in background (translate+TTS cached to IndexedDB)
    void prewarmNotifications(inbox, getLang());
    // Re-register push subscription on every load so DB always has a valid entry
    void ensurePushSubscription();
    // Pre-fetch market prices in background so market page opens instantly
    const farmProf = loadFarmProfile();
    const loc = farmProf?.locationLabel || "Ghana";
    if (isCacheStale()) void fetchMarketPrices(loc).catch(() => {});
  }, []);
  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(tick);
  }, []);

  async function loadWeather(position: { latitude: number; longitude: number }) {
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ latitude: String(position.latitude), longitude: String(position.longitude), current: "temperature_2m,weather_code", hourly: "precipitation_probability,precipitation", daily: "sunrise,sunset", timezone: "auto", timeformat: "unixtime", forecast_days: "2" });
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error("Weather unavailable");
      const weatherData = forecastSchema.parse(await response.json());
      setForecast(weatherData); setNow(new Date());
      scheduleNotifications({
        rainHours: rainWithinThreeHours(weatherData, Date.now() / 1000),
        tempC: weatherData.current.temperature_2m,
      });
      // Refresh unread badge
      setUnread(getUnreadCount());
    } catch { setForecast(null); setError("Weather couldn—t be updated. Please try again. Rain forecasts are unavailable."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!auto) return;
    const clock = window.setInterval(() => setNow(new Date()), 60000);
    const weather = coordinates ? window.setInterval(() => { void loadWeather(coordinates); }, 900000) : undefined;
    return () => { window.clearInterval(clock); if (weather !== undefined) window.clearInterval(weather); };
  }, [auto, coordinates]);
  const seconds = (now?.getTime() ?? 0) / 1000;
  const local = now ? (forecast ? new Date(now.getTime() + forecast.utc_offset_seconds * 1000) : now) : null;
  const hour = local ? (forecast ? local.getUTCHours() : local.getHours()) : 8;
  const period = periodAt(hour, seconds, forecast?.daily.sunset.find(time => Math.abs(time - seconds) < 43200));
  const rainy = forecast ? rainyCode(forecast.current.weather_code) : false;
  // Only alert for rain if precipitation data confirms it (≥70% prob AND ≥1mm) — not just weather code
  const rainHours = forecast ? rainWithinThreeHours(forecast, seconds) : null;
  const rainAlert = rainHours !== null;
  const WeatherIcon = (rainy && rainHours !== null) ? CloudRain : period === "night" ? Moon : period === "sunset" || period === "evening" ? Sunset : Sun;
  const weatherTitle = (rainy && rainHours !== null) ? `Rainy ${period.charAt(0).toUpperCase() + period.slice(1)}` : forecast && forecast.current.weather_code >= 3 ? `Cloudy ${period.charAt(0).toUpperCase() + period.slice(1)}` : periodTitles[period];
  const cardBgImage = farmProfile?.pondImage
    ? farmProfile.pondImage
    : rainy && rainHours !== null
      ? weatherScenes.rainy
      : period === "night"
        ? weatherScenes.night
        : forecast && forecast.current.weather_code >= 3
          ? weatherScenes.cloudy
          : weatherScenes.sunny;

  // Task 4: scroll position restoration
  useEffect(() => {
    const saved = sessionStorage.getItem("summary-scroll");
    if (saved) {
      window.scrollTo({ top: parseInt(saved, 10), behavior: "instant" });
    }
    return () => {
      sessionStorage.setItem("summary-scroll", window.scrollY.toString());
    };
  }, []);

  if (!authChecked) return <PageSkeleton variant="summary" />;

  return (
    <div className="min-h-dvh bg-background font-sans text-foreground">
      <div className="mx-auto min-h-dvh max-w-[420px] bg-linear-to-b from-surface to-background">
        <main className="px-4 pt-5 pb-[calc(90px+env(safe-area-inset-bottom))]">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-3"><img src={farmProfile?.profileImage || "/logo.png"} alt="Profile" width={40} height={40} className="size-10 rounded-full object-cover ring-2 ring-card" /><span className="truncate font-display text-[20px] font-bold tracking-tight text-primary">{farmProfile?.farmName || "Fish Doctor"}</span></div>
            <div className="flex items-center gap-2">
              {/* Language toggle */}
              <div className="flex items-center rounded-full border border-body/15 bg-card p-0.5 text-[11px] font-semibold">
                <button onClick={() => toggleLang("en")} className={`rounded-full px-2.5 py-0.5 transition-colors ${lang === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>EN</button>
                <button onClick={() => toggleLang("twi")} className={`rounded-full px-2.5 py-0.5 transition-colors ${lang === "twi" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>TWI</button>
              </div>
              <button aria-label="Customer service" className="grid size-9 place-items-center rounded-full bg-card/70"><Headset className="size-5" /></button>
              <button
                aria-label="Notifications"
                onClick={() => {
                  setInboxOpen(true);
                  setInbox(loadInbox());
                  markInboxRead();
                  setUnread(0);
                  // Also request permission if not yet granted
                  if ("Notification" in window && Notification.permission === "default") {
                    void requestNotificationPermission().then(g => setNotifGranted(g));
                  }
                }}
                className="relative grid size-9 place-items-center rounded-full bg-card/70"
              >
                <Bell className={`size-5 ${notifGranted ? "text-mind" : ""}`} />
                {unread > 0 && (
                  <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-urgent" />
                )}
              </button>
            </div>
          </header>
          <p className="mt-6 text-center text-sm font-medium">Good {period === "sunset" ? "evening" : period}</p>
          <h1 className="mt-2 whitespace-nowrap text-center font-display text-[clamp(14px,4.6vw,19px)] font-bold leading-tight text-primary">Healthy fish, a thriving pond.</h1>

          <section aria-label="Pond weather" data-period={period} data-rainy={rainy} className={`pond-weather pond-weather--${period} ${rainy ? "pond-weather--rain" : ""} relative isolate mt-5 overflow-hidden rounded-3xl p-5 text-primary-foreground shadow-soft`}>
            <img src={cardBgImage} alt={`${rainy ? "Rainy " : ""}${period} pond scenery`} width={1200} height={675} fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover" />
            <div className="weather-shade absolute inset-0 -z-10" />
            <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-medium">{weatherTitle}</h2></div>
            <p className="mt-1 font-display text-[46px] leading-tight tracking-tight">{forecast ? Math.round(forecast.current.temperature_2m) : "—"}<span className="text-[36px]">°C</span></p>
            <p className="mt-3 max-w-[260px] text-sm leading-relaxed">{
              rainy && rainHours !== null
                ? rainHours === 0 ? "It is raining now. Check pond drainage and watch water quality." : `Rain expected in ${rainHours} ${rainHours === 1 ? "hour" : "hours"}. Prepare your pond drainage.`
                  : forecast && forecast.current.temperature_2m >= 32
                    ? `Temperature is ${Math.round(forecast.current.temperature_2m)}°C — high heat, check pond oxygen levels.`
                    : forecast && forecast.current.temperature_2m <= 18
                      ? `Temperature is ${Math.round(forecast.current.temperature_2m)}°C — reduce feeding in cool water.`
                      : forecast
                        ? period === "night"
                          ? "A calm night. Keep an eye on pond aeration."
                          : "Good conditions. Check appetite and water clarity before feeding."
                        : "Weather data unavailable. Check your location settings."
            }</p>
            
          </section>
          {error && <p role="alert" className="mt-2 text-xs text-urgent">{error}</p>}

          <section aria-label="Pond care reminder" className={`pond-reminder mt-4 rounded-3xl border p-4 shadow-soft ${rainAlert ? "border-warn/25 bg-warn/10" : "border-body/15 bg-[#f5f5e8]"}`}>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{rainAlert ? "Weather alert" : "Pond check"}</p>
              <h2 className="mt-0.5 font-display text-[15px] font-bold leading-snug text-primary">{rainAlert ? rainHours === 0 ? "Rain at your pond" : `Rain in ${rainHours} ${rainHours === 1 ? "hour" : "hours"}` : "A little care, every day"}</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{rainAlert ? "Clear drainage and check water quality after rain." : "Check appetite and water quality before feeding."}</p>
          </section>
          <h2 className="mt-5 font-display text-base font-bold text-primary">Quick Actions</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {actions.map(({ label, desc, Icon, to }) => (
              <Link key={label} to={to} className="flex flex-col gap-2 rounded-2xl border border-body/15 bg-[#f5f5e8] p-4 shadow-soft transition-transform active:scale-[0.97]">
                <Icon className="size-5 text-mind" />
                <div>
                  <p className="text-sm font-semibold text-primary leading-tight">{label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
                </div>
              </Link>
            ))}
          </div>

        </main>
        <nav aria-label="Main navigation" className="fixed bottom-0 left-1/2 z-50 grid w-full max-w-[420px] -translate-x-1/2 grid-cols-5 rounded-t-3xl bg-primary px-2 pt-2.5 pb-[calc(14px+env(safe-area-inset-bottom))]">{nav.map(({ label, Icon, to }) => { const active = label === "Summary"; return <Link key={label} to={to} aria-current={active ? "page" : undefined} className={`flex min-h-10 flex-col items-center justify-center gap-1 text-[10px] ${active ? "text-primary-foreground" : "text-primary-foreground/55"}`}><Icon className="size-5" />{label}</Link>; })}</nav>

        {/* Notification inbox panel */}
        {inboxOpen && (
          <div className="fixed inset-0 z-50 flex flex-col bg-black/40" onClick={() => { setInboxOpen(false); stopTts(); }}>
            <div
              className="mt-auto w-full max-w-[420px] mx-auto max-h-[75dvh] flex flex-col rounded-t-3xl bg-background"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-body/10">
                <h2 className="text-base font-bold text-primary">Notifications</h2>
                <button type="button" onClick={() => { setInboxOpen(false); stopTts(); }} className="grid size-8 place-items-center rounded-full bg-card text-muted-foreground">
                  <X className="size-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto pb-8">
                {inbox.length === 0 ? (
                  <div className="py-16 text-center">
                    <p className="text-sm font-semibold text-primary">No notifications yet</p>
                    <p className="mt-1 text-xs text-muted-foreground">Weather alerts and check-ins will appear here.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-body/10 px-5">
                    {inbox.map(item => (
                      <li key={item.id} className="py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-primary">{item.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{item.body}</p>
                            <p className="text-[10px] text-muted-foreground/60 mt-1">
                              {new Date(item.ts).toLocaleDateString([], { month: "short", day: "numeric" })}
                              {" — "}
                              {new Date(item.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              const text = `${item.title}. ${item.body}`;
                              if (lang === "twi") {
                                // Translate first, then speak the Twi text via Khaya TTS
                                void maybeTranslate(text, lang).then(translated =>
                                  speak(item.id, translated, "twi")
                                );
                              } else {
                                speak(item.id, text, "en");
                              }
                            }}
                            aria-label={ttsId === item.id ? (ttsState === "loading" ? "Loading voice…" : "Stop") : "Read aloud"}
                            className="mt-0.5 shrink-0 grid size-8 place-items-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary/20 active:scale-95"
                          >
                            {ttsId === item.id
                              ? ttsState === "loading"
                                ? <span className="size-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                                : <Pause className="size-3.5" />
                              : <Play className="size-3.5" />
                            }
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
