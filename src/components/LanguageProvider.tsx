"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getLanguage, isLanguageCode, langTag, type LanguageCode } from "@/config/languages";
import english from "@/i18n/messages/en-IN.json";

export type MessageKey = keyof typeof english;
type Messages = Record<MessageKey, string>;

type LanguageState = {
  /** English until the saved choice is read */
  language: LanguageCode;
  /** false while the saved choice is being read */
  ready: boolean;
  t: (key: MessageKey) => string;
  chooseLanguage: (code: LanguageCode) => Promise<void>;
};

// Also read by the script in app/layout.tsx.
const STORAGE_KEY = "arjimitra.language";
const LanguageContext = createContext<LanguageState | null>(null);

async function loadMessages(code: LanguageCode): Promise<Messages> {
  if (code === "en-IN") return english;
  // Only the chosen language is downloaded. English fills in if that fails.
  try {
    const loaded = (await import(`@/i18n/messages/${code}.json`)) as { default: Partial<Messages> };
    return { ...english, ...loaded.default };
  } catch {
    return english;
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<LanguageCode>("en-IN");
  const [messages, setMessages] = useState<Messages>(english);
  const [ready, setReady] = useState(false);

  // Two quick changes can finish loading in the wrong order. Only the last one counts.
  const latest = useRef<LanguageCode | null>(null);
  const apply = useCallback(async (code: LanguageCode) => {
    latest.current = code;
    const loaded = await loadMessages(code);
    if (latest.current !== code) return;
    setMessages(loaded);
    setLanguage(code);
    document.documentElement.lang = langTag(code);
    document.documentElement.dir = getLanguage(code).dir;
    delete document.documentElement.dataset.loading;
  }, []);

  const chooseLanguage = useCallback(
    async (code: LanguageCode) => {
      localStorage.setItem(STORAGE_KEY, code);
      await apply(code);
    },
    [apply],
  );

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    (isLanguageCode(saved) ? apply(saved) : Promise.resolve()).finally(() => setReady(true));
  }, [apply]);

  const value = useMemo<LanguageState>(
    () => ({ language, ready, t: (key) => messages[key], chooseLanguage }),
    [language, ready, messages, chooseLanguage],
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageState {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
