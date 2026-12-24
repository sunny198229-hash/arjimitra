"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { LanguageCode } from "@/config/languages";
import type { ExplainedPaper } from "@/lib/browser-api";
import type { Carried } from "@/lib/carried";
import type { Said } from "@/lib/letter";
import type { PaperAnswer } from "@/lib/paper";
import type { PaperData } from "@/lib/storage/session-store";

export type PaperTurn = PaperAnswer & { question: string };

type Session = {
  /** The last explained paper and the questions asked about it */
  paper: { id: string; source?: PaperData["source"]; result: ExplainedPaper; language: LanguageCode; turns: PaperTurn[] } | null;
  /** What a new letter can start from, so nobody has to say it twice */
  letterStart: { paper: string[]; said: Said[]; carried?: Carried } | null;
};

type SessionState = Session & { update: (change: Partial<Session>) => void };

const SessionContext = createContext<SessionState | null>(null);

/** Shares facts between screens, in memory. What should survive a reload is saved separately. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ paper: null, letterStart: null });
  const update = useCallback((change: Partial<Session>) => setSession((now) => ({ ...now, ...change })), []);
  const value = useMemo(() => ({ ...session, update }), [session, update]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
