'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Favourite and recently used tools, kept in this browser only (localStorage) - no account needed.
 */

const FAV_KEY = 'alltools:favourites';
const RECENT_KEY = 'alltools:recent';
const CHANGE_EVENT = 'alltools:user-tools';
export const MAX_FAVOURITES = 50;
export const MAX_RECENT = 12;

export interface UserTools {
  favourites: string[];
  recent: string[];
}

const EMPTY: UserTools = { favourites: [], recent: [] };

function readList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeList(key: string, list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // storage full or blocked (private mode): favourites simply are not saved
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// useSyncExternalStore needs a stable snapshot object between changes
let cache: { raw: string; value: UserTools } | null = null;
function snapshot(): UserTools {
  let raw = '';
  try {
    raw = `${localStorage.getItem(FAV_KEY)}|${localStorage.getItem(RECENT_KEY)}`;
  } catch {
    return EMPTY;
  }
  if (cache?.raw !== raw) cache = { raw, value: { favourites: readList(FAV_KEY), recent: readList(RECENT_KEY) } };
  return cache.value;
}

function subscribe(onChange: () => void) {
  // "storage" fires for changes made in other tabs; our own event covers this tab
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** Adds a tool to the front of the recently used list */
export function recordRecent(slug: string) {
  writeList(RECENT_KEY, [slug, ...readList(RECENT_KEY).filter((s) => s !== slug)].slice(0, MAX_RECENT));
}

export function useUserTools() {
  const state = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const toggleFavourite = useCallback((slug: string) => {
    const list = readList(FAV_KEY);
    writeList(FAV_KEY, list.includes(slug) ? list.filter((s) => s !== slug) : [slug, ...list].slice(0, MAX_FAVOURITES));
  }, []);
  const clearRecent = useCallback(() => writeList(RECENT_KEY, []), []);
  return { ...state, isFavourite: (slug: string) => state.favourites.includes(slug), toggleFavourite, clearRecent };
}
