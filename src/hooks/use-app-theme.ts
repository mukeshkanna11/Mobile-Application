import { colorScheme, useColorScheme as useNativeWindColorScheme } from 'nativewind';
import { useSyncExternalStore } from 'react';

import { getItem, setItem, StorageKeys } from '@/services/storage';

/* =========================================================
   APP THEME — Light / Dark / System.
   NativeWind's colorScheme drives the palette variables defined in
   tailwind.config.js (and React Native's Appearance on native), so the whole
   app re-themes immediately. The preference is persisted and restored on start.
========================================================= */

export type ThemePreference = 'light' | 'dark' | 'system';

const isPreference = (v: unknown): v is ThemePreference => v === 'light' || v === 'dark' || v === 'system';

let preference: ThemePreference = 'system';
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function apply(next: ThemePreference) {
  preference = next;
  try {
    colorScheme.set(next);
  } catch {
    /* darkMode flag not loaded yet — the resolved scheme falls back to the system */
  }
  listeners.forEach((fn) => fn());
}

/** Restore the saved preference (call once at startup, before first render). */
export async function initAppTheme(): Promise<void> {
  let saved: string | null = null;
  try {
    saved = await getItem(StorageKeys.theme);
  } catch {
    /* storage unavailable — keep System */
  }
  apply(isPreference(saved) ? saved : 'system');
}

export async function setThemePreference(next: ThemePreference): Promise<void> {
  apply(next);
  try {
    await setItem(StorageKeys.theme, next);
  } catch {
    /* applied for this session even if it can't be saved */
  }
}

/* Hex colours used for icons/inline styles that can't come from className */
const DARK_ICON_REMAP: Record<string, string> = {
  '#0f172a': '#f1f5f9',
  '#1e293b': '#e2e8f0',
  '#334155': '#cbd5e1',
  '#475569': '#cbd5e1',
  // status/accent tones used on tinted chips (700/800 → 300 in dark)
  '#047857': '#6ee7b7',
  '#065f46': '#6ee7b7',
  '#be123c': '#fda4af',
  '#9f1239': '#fda4af',
  '#b45309': '#fcd34d',
  '#92400e': '#fcd34d',
  '#4338ca': '#a5b4fc',
  '#3730a3': '#a5b4fc',
};

export function useAppTheme() {
  const pref = useSyncExternalStore(subscribe, () => preference, () => preference);
  const { colorScheme: resolved } = useNativeWindColorScheme();
  const isDark = resolved === 'dark';
  return {
    preference: pref,
    setPreference: setThemePreference,
    isDark,
    /** Dark slate icon colours → light slate in dark mode; anything else unchanged. */
    icon: (hex: string) => (isDark ? DARK_ICON_REMAP[hex.toLowerCase()] ?? hex : hex),
    /** Screen background behind navigator transitions. */
    screenBg: isDark ? '#020617' : '#f8fafc',
    /** Default text colour for inputs without a text class. */
    text: isDark ? '#f1f5f9' : '#0f172a',
  };
}
