"use client";

import { useEffect, useState } from "react";
import type { DemoProfile } from "@/lib/demo-profiles";
import { currentProfile, keepsWork, SAVED_EVENT, savedWork } from "@/lib/storage/browser-store";
import type { SavedSession } from "@/lib/storage/session-store";

type Saved = { profile: DemoProfile | null; sessions: SavedSession[]; keep: boolean; ready: boolean };

/** The saved work and the open profile, kept up to date while the page is open, also from other tabs. */
export function useSaved(): Saved {
  const [saved, setSaved] = useState<Saved>({ profile: null, sessions: [], keep: true, ready: false });
  useEffect(() => {
    const read = () => setSaved({ profile: currentProfile(), sessions: savedWork().list(), keep: keepsWork(), ready: true });
    read();
    window.addEventListener(SAVED_EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(SAVED_EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  return saved;
}
