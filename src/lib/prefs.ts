import { AppSettings, UserProfile } from "@/domain/types";

/** User preferences live in localStorage; structured records live in IndexedDB. */

const PROFILE_KEY = "ee.profile.v1";
const SETTINGS_KEY = "ee.settings.v1";
const DRAFT_PREFIX = "ee.draft.";

function read<T>(key: string, parse: (v: unknown) => T, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? parse(JSON.parse(raw)) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable (private mode). The app still works for the session.
  }
}

export const defaultProfile = (): UserProfile => UserProfile.parse({});
export const defaultSettings = (): AppSettings => AppSettings.parse({});

export function loadProfile(): UserProfile {
  return read(PROFILE_KEY, (v) => UserProfile.parse(v), defaultProfile());
}
export function saveProfile(p: UserProfile) {
  write(PROFILE_KEY, UserProfile.parse(p));
}
export function loadSettings(): AppSettings {
  return read(SETTINGS_KEY, (v) => AppSettings.parse(v), defaultSettings());
}
export function saveSettings(s: AppSettings) {
  write(SETTINGS_KEY, AppSettings.parse(s));
}

/** Unsent response drafts, so typing is never lost to a refresh or crash. */
export function saveDraft(key: string, text: string) {
  try {
    if (text) window.localStorage.setItem(DRAFT_PREFIX + key, text);
    else window.localStorage.removeItem(DRAFT_PREFIX + key);
  } catch {
    /* ignore */
  }
}
export function loadDraft(key: string): string {
  try {
    return window.localStorage.getItem(DRAFT_PREFIX + key) ?? "";
  } catch {
    return "";
  }
}

export function clearAllPrefs() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k?.startsWith("ee.")) keys.push(k);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
