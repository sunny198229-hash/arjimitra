"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { homeBefore, NO_HISTORY, parseHistory, visit, type Move, type NavHistory } from "@/lib/nav-history";

type NavButtons = { canBack: boolean; canForward: boolean; back: () => void; forward: () => void };
type NavigationApi = EventTarget & { currentEntry: { index: number } | null };

const NavContext = createContext<NavButtons | null>(null);
const KEY = "arjimitra.nav";
const PLACE_KEY = "arjimitra.nav-place";

/** The person moved through the browser's history. Noted here, before the router's own listener draws the new screen. */
let popped = false;
if (typeof window !== "undefined") window.addEventListener("popstate", () => (popped = true));

const navigationApi = () => (window as Window & { navigation?: NavigationApi }).navigation;
const read = (key: string) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Without storage the buttons still work until the next full load.
  }
};

/** Remembers the visited screens, so that Back and Forward are on exactly when they lead somewhere. */
export function NavHistoryProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [history, setHistory] = useState<NavHistory>(NO_HISTORY);
  const latest = useRef(history);
  /** Which way our own buttons are going, for browsers that do not tell */
  const goingRef = useRef(0);

  const keep = useCallback((next: NavHistory) => {
    latest.current = next;
    write(KEY, JSON.stringify(next));
    setHistory(next);
  }, []);
  const onVisit = useCallback((url: string, move: Move, saved: boolean) => keep(visit(saved ? parseHistory(read(KEY)) : latest.current, url, move)), [keep]);

  const value = useMemo<NavButtons>(() => {
    const canBack = history.index > 0 || path !== "/";
    const canForward = history.index < history.stack.length - 1;
    return {
      canBack,
      canForward,
      back() {
        if (history.index > 0) {
          goingRef.current = -1;
          router.back();
        } else if (path !== "/") {
          keep(homeBefore(history));
          router.replace("/");
        }
      },
      forward() {
        if (!canForward) return;
        goingRef.current = 1;
        if (history.reopen) router.push(history.stack[history.index + 1]!);
        else router.forward();
      },
    };
  }, [history, path, router, keep]);

  return (
    <NavContext.Provider value={value}>
      <Suspense>
        <Tracker goingRef={goingRef} onVisit={onVisit} />
      </Suspense>
      {children}
    </NavContext.Provider>
  );
}

export function useNavHistory(): NavButtons {
  const value = useContext(NavContext);
  if (!value) throw new Error("useNavHistory must be used inside NavHistoryProvider");
  return value;
}

function Tracker({ goingRef, onVisit }: { goingRef: { current: number }; onVisit: (url: string, move: Move, saved: boolean) => void }) {
  const path = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  // A sample is a screen of its own, though its address differs only after the question mark.
  const screen = `${path}#${params.get("sample") ?? ""}`;
  const opened = useRef(screen);
  const url = query ? `${path}?${query}` : path;
  const move = useRef<Move | null>(null);
  const first = useRef(true);
  const shown = useRef(url);

  useEffect(() => {
    const here = () => location.pathname + location.search;
    const steps = () => {
      const place = navigationApi()?.currentEntry?.index;
      return place === undefined ? goingRef.current : place - Number(read(PLACE_KEY) ?? place);
    };
    const onEntry = (event: Event) => {
      const { navigationType } = event as Event & { navigationType?: string };
      if (navigationType === "push") move.current = { kind: "push" };
      if (navigationType === "traverse") move.current = { kind: "traverse", by: steps() };
      // The router also rewrites the entry of the screen that is already open.
      if (navigationType === "replace" && here() !== shown.current) move.current ??= { kind: "replace" };
    };
    // A page the browser kept in memory comes back without loading.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) onVisit(here(), { kind: "traverse", by: steps() }, true);
    };
    const navigation = navigationApi();
    window.addEventListener("pageshow", onShow);
    navigation?.addEventListener("currententrychange", onEntry);
    return () => {
      window.removeEventListener("pageshow", onShow);
      navigation?.removeEventListener("currententrychange", onEntry);
    };
  }, [goingRef, onVisit]);

  useEffect(() => {
    const load = first.current;
    first.current = false;
    shown.current = url;
    const place = navigationApi()?.currentEntry?.index;
    if (load) {
      const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      const by = place === undefined ? goingRef.current : place - Number(read(PLACE_KEY) ?? place);
      onVisit(url, entry?.type === "back_forward" ? { kind: "traverse", by } : { kind: "push" }, true);
    } else {
      onVisit(url, move.current ?? (popped ? { kind: "traverse", by: goingRef.current } : { kind: "push" }), false);
    }
    move.current = null;
    popped = false;
    goingRef.current = 0;
    if (place !== undefined) write(PLACE_KEY, String(place));
  }, [url, goingRef, onVisit]);

  // Every screen starts at its top, below the header. A link to a part of a page goes to that part.
  // The first one is at its top already, and may have been scrolled before this code was ready.
  useEffect(() => {
    if (opened.current === screen) return;
    opened.current = screen;
    if (!location.hash) window.scrollTo(0, 0);
  }, [screen]);

  return null;
}
