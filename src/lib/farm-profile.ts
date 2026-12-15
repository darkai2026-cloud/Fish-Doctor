export interface AuthUser {
  id: string;
  name: string;
  email: string;
  provider: "google" | "email";
  createdAt?: string;
}

export interface FishStockEntry {
  species: string;
  count: string;
}

export interface FarmProfile {
  farmName: string;
  profileImage?: string;
  pondImage?: string;
  pondCount?: string;
  fishCount?: string;
  fishNames?: string;
  fishStock?: FishStockEntry[];
  restockedAt?: string;
  latitude?: number;
  longitude?: number;
  locationLabel?: string;
  onboarded: boolean;
}

export const USER_STORAGE_KEY = "fish-doctor-user";
export const FARM_STORAGE_KEY = "fish-doctor-farm";

export function loadAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    return parsed?.id && parsed?.email ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAuthUser(user: AuthUser) {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {}
}

export function loadFarmProfile(): FarmProfile | null {
  try {
    const raw = localStorage.getItem(FARM_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as FarmProfile;
  } catch {
    return null;
  }
}

export function saveFarmProfile(profile: FarmProfile) {
  try {
    localStorage.setItem(FARM_STORAGE_KEY, JSON.stringify(profile));
  } catch {}
}

export function clearSession() {
  try {
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(FARM_STORAGE_KEY);
  } catch {}
}
