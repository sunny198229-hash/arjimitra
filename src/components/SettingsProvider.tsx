"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type Settings = { dataSaver: boolean; setDataSaver: (on: boolean) => void };

const KEY = "arjimitra.data-saver";
const SettingsContext = createContext<Settings | null>(null);

/** Choices about this phone. Unlike papers, they are remembered after the tab closes. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [dataSaver, setOn] = useState(false);
  useEffect(() => setOn(localStorage.getItem(KEY) === "on"), []);
  const setDataSaver = useCallback((on: boolean) => {
    localStorage.setItem(KEY, on ? "on" : "off");
    setOn(on);
  }, []);
  const value = useMemo(() => ({ dataSaver, setDataSaver }), [dataSaver, setDataSaver]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const value = useContext(SettingsContext);
  if (!value) throw new Error("useSettings must be used inside SettingsProvider");
  return value;
}
