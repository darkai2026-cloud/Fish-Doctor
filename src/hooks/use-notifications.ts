/**
 * useNotifications
 * Manages push/local notification permission and schedules:
 *  1. Weather alerts (rain coming in ≤3 hours)
 *  2. Chat follow-up (once if the user had an AI chat and hasn't opened the app in >2 hours)
 *  3. Daily check-in (once per day, at a reasonable hour)
 */

const STORAGE_KEYS = {
  lastWeatherNotif: "fd-notif-weather",
  lastChatNotif:    "fd-notif-chat",
  lastDailyNotif:   "fd-notif-daily",
  lastChatActive:   "fd-chat-active",   // set by chat page when user sends a message
  permissionAsked:  "fd-notif-asked",
};

function getStored(key: string): number {
  return Number(localStorage.getItem(key) ?? "0");
}
function setStored(key: string): void {
  localStorage.setItem(key, String(Date.now()));
}

function sendLocal(title: string, body: string, tag: string, url = "/") {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready.then(reg => {
    if (reg.active) {
      reg.active.postMessage({ type: "SHOW_NOTIFICATION", title, body, tag, url });
    }
  });
}

export function markChatActive() {
  try { localStorage.setItem(STORAGE_KEYS.lastChatActive, String(Date.now())); } catch {}
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const result = await Notification.requestPermission();
  return result === "granted";
}

interface WeatherInfo {
  rainHours: number | null; // null = no rain, 0 = raining now, N = in N hours
  tempC: number | null;
}

export function scheduleNotifications(weather: WeatherInfo) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const now = Date.now();

  // 1. Weather alert — max once per 3 hours
  const lastWeather = getStored(STORAGE_KEYS.lastWeatherNotif);
  const weatherCooldown = 3 * 60 * 60 * 1000;
  if (now - lastWeather > weatherCooldown) {
    if (weather.rainHours !== null && weather.rainHours <= 2) {
      const msg = weather.rainHours === 0
        ? "It's raining now — check your pond drainage! 🌧️"
        : `Rain in ${weather.rainHours} hour${weather.rainHours === 1 ? "" : "s"} — prep your drainage now 🌧️`;
      sendLocal("Rain Alert", msg, "rain-alert", "/");
      setStored(STORAGE_KEYS.lastWeatherNotif);
    } else if (weather.tempC !== null && weather.tempC >= 33) {
      sendLocal("Hot day alert", `It's ${Math.round(weather.tempC)}°C — check your pond oxygen levels 🌡️`, "heat-alert", "/");
      setStored(STORAGE_KEYS.lastWeatherNotif);
    }
  }

  // 2. Chat follow-up — if user had a chat session >2h ago but <24h ago, send once
  const lastChat = getStored(STORAGE_KEYS.lastChatActive);
  const lastChatNotif = getStored(STORAGE_KEYS.lastChatNotif);
  const twoHours = 2 * 60 * 60 * 1000;
  const oneDay   = 24 * 60 * 60 * 1000;
  if (
    lastChat > 0 &&
    now - lastChat > twoHours &&
    now - lastChat < oneDay &&
    now - lastChatNotif > oneDay
  ) {
    const followUps = [
      "Hey, how did it go? Did your fish improve? 🐟",
      "Just checking — how are your fish doing after our chat? 🐠",
      "Did those steps work out? Let me know if you need more help 👋",
    ];
    const msg = followUps[Math.floor(Math.random() * followUps.length)]!;
    sendLocal("Fish Doctor", msg, "chat-followup", "/chat");
    setStored(STORAGE_KEYS.lastChatNotif);
  }

  // 3. Daily check-in — once per day, only between 7am-9am local time
  const lastDaily = getStored(STORAGE_KEYS.lastDailyNotif);
  const hour = new Date().getHours();
  if (now - lastDaily > oneDay && hour >= 7 && hour < 9) {
    const greetings = [
      "Good morning! Time to check on your fish 🌅",
      "Morning! How's the pond looking today? 🌊",
      "Start your day right — a quick pond check goes a long way 🐟",
    ];
    const msg = greetings[Math.floor(Math.random() * greetings.length)]!;
    sendLocal("Good Morning", msg, "daily-checkin", "/");
    setStored(STORAGE_KEYS.lastDailyNotif);
  }
}
