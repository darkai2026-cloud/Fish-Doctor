/**
 * usage-limits.ts
 * Per-user usage counters for free-plan restrictions.
 */

import { loadFarmProfile } from "@/lib/farm-profile";

function getUserId(): string {
  try {
    const raw = localStorage.getItem("fish-doctor-user");
    if (!raw) return "guest";
    const parsed = JSON.parse(raw) as { id?: string };
    return parsed?.id ?? "guest";
  } catch {
    return "guest";
  }
}

export const CHAT_LIMIT     = 3;
export const DIAGNOSE_LIMIT = 1;
export const CALC_LIMIT     = 3;

function storageKey(type: "chat" | "diagnose" | "calc"): string {
  const uid = getUserId();
  return `fd-usage-${type}:${uid}`;
}

export function getUsage(key: string): number {
  try {
    return Number(localStorage.getItem(key) ?? "0");
  } catch {
    return 0;
  }
}

export function incrementUsage(key: string): number {
  try {
    const next = getUsage(key) + 1;
    localStorage.setItem(key, String(next));
    return next;
  } catch {
    return 0;
  }
}

export function resetUsage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {}
}

function isPro(): boolean {
  try {
    const profile = loadFarmProfile();
    return (profile as (typeof profile & { plan?: string }))?.plan === "pro";
  } catch {
    return false;
  }
}

export function isAtLimit(type: "chat" | "diagnose" | "calc"): boolean {
  if (isPro()) return false;
  const key = storageKey(type);
  const usage = getUsage(key);
  if (type === "chat")     return usage >= CHAT_LIMIT;
  if (type === "diagnose") return usage >= DIAGNOSE_LIMIT;
  if (type === "calc")     return usage >= CALC_LIMIT;
  return false;
}

export function incrementFeatureUsage(type: "chat" | "diagnose" | "calc"): number {
  return incrementUsage(storageKey(type));
}
