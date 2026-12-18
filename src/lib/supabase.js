import { createClient } from "@supabase/supabase-js";
import "../../config.js";

export const OWNER_ID = "366b259b-dd59-43ac-8b40-caade4a46a63";
const REMEMBER_PREF_KEY = "farmnote_remember_session";

export function getRememberPreference() {
  try {
    return localStorage.getItem(REMEMBER_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

export function setRememberPreference(remember) {
  try {
    if (remember) localStorage.setItem(REMEMBER_PREF_KEY, "1");
    else localStorage.removeItem(REMEMBER_PREF_KEY);
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function createSupabaseClient() {
  const config = window.FARMNOTE_CONFIG;
  if (!config?.url || !config?.publishableKey) return null;

  return createClient(config.url, config.publishableKey, {
    auth: {
      storage: {
        getItem: (key) => localStorage.getItem(key) ?? sessionStorage.getItem(key),
        setItem: (key, value) => {
          const remember = getRememberPreference();
          const storage = remember ? localStorage : sessionStorage;
          const otherStorage = remember ? sessionStorage : localStorage;
          otherStorage.removeItem(key);
          storage.setItem(key, value);
        },
        removeItem: (key) => {
          localStorage.removeItem(key);
          sessionStorage.removeItem(key);
        },
      },
    },
  });
}
