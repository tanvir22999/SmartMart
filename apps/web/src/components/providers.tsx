"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { api, ApiError, refreshSession, signOut, type User } from "@/lib/api";
import { bn } from "@/lib/i18n/bn";
import { en, type Messages } from "@/lib/i18n/en";

type Lang = "bn" | "en";
type AppContext = {
  lang: Lang;
  t: Messages;
  toggleLang: () => void;
  /** undefined while the session is being checked. */
  user: User | null | undefined;
  setUser: (user: User | null) => void;
  logout: () => Promise<void>;
  errorText: (error: unknown) => string;
};

const Context = createContext<AppContext | null>(null);
const LANG_KEY = "smartmart-lang";
let memoryLang: Lang = "bn";
const listeners = new Set<() => void>();

function readLang(): Lang {
  try {
    return window.localStorage.getItem(LANG_KEY) === "en" ? "en" : "bn";
  } catch {
    return memoryLang;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, readLang, () => "bn" as Lang);
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const t = lang === "en" ? en : bn;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!(await refreshSession())) return active && setUser(null);
        const me = await api<{ user: User }>("/auth/me");
        if (active) setUser(me.user);
      } catch {
        if (active) setUser(null);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const toggleLang = () => {
    memoryLang = lang === "bn" ? "en" : "bn";
    try {
      window.localStorage.setItem(LANG_KEY, memoryLang);
    } catch {
      // Storage may be unavailable; the choice then lasts for this visit.
    }
    listeners.forEach((listener) => listener());
  };

  const logout = async () => {
    await signOut();
    setUser(null);
  };

  const errorText = useCallback(
    (error: unknown) => {
      if (!(error instanceof ApiError)) return t.errorGeneric;
      if (error.status === 0) return t.errorNetwork;
      if (error.status === 429) return t.errorWait;
      if (error.status === 409) return t.errorExists;
      if (error.status === 400) return t.errorInput;
      if (error.status === 401) {
        return error.message.includes("verify")
          ? t.errorUnverified
          : t.errorCredentials;
      }
      return t.errorGeneric;
    },
    [t],
  );

  return (
    <Context
      value={{ lang, t, toggleLang, user, setUser, logout, errorText }}
    >
      {children}
    </Context>
  );
}

export function useApp() {
  const context = useContext(Context);
  if (!context) throw new Error("useApp must be used inside Providers");
  return context;
}
