import { isLanguageCode, type LanguageCode } from "../../config/languages";
import { maskAadhaar } from "../aadhaar";
import type { FormValues } from "../form-values";
import type { FormDefinition } from "../forms";
import type { Letter, Said } from "../letter";
import type { Explanation, PaperAnswer } from "../paper";
import type { SampleNotice } from "../samples";

export type PaperData = { mode: "paper"; /** Where it came from, to explain it again in another language */ source?: { jobId: string } | { sample: SampleNotice }; explanation: Explanation; lines: string[]; partial: boolean; turns: (PaperAnswer & { question: string })[] };
export type FormData = { mode: "form"; form: FormDefinition; sample: string | null; values: FormValues; visited: string[]; step: number };
export type LetterData = { mode: "letter"; paper: string[]; said: Said[]; officeLanguage: LanguageCode; written: { letter: Letter; office: Letter; own: Letter } };
export type SavedData = PaperData | FormData | LetterData;

export type SavedSession<D extends SavedData = SavedData> = { id: string; title: string; language: LanguageCode; updatedAt: number; data: D };

/** The part of the browser's Storage that is used, so tests can pass their own. */
export type Box = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEY = "arjimitra.saved.1";
const MAX_SESSIONS = 50;

/** Anything can be in the browser's storage. One damaged entry must not stop the rest from opening. */
function isWhole(entry: unknown): entry is SavedSession {
  const s = entry as Partial<SavedSession> | null;
  if (!s || typeof s !== "object" || typeof s.id !== "string" || typeof s.title !== "string" || !Number.isFinite(s.updatedAt) || !isLanguageCode(s.language)) return false;
  const data = s.data as Partial<Record<string, never>> | undefined;
  if (!data) return false;
  const { form, values, visited, explanation, lines, turns, written, said, paper } = data as Record<string, any>;
  switch ((data as { mode?: string }).mode) {
    case "form":
      return Array.isArray(form?.fields) && Array.isArray(form.attachments) && Array.isArray(form.byHand) && Boolean(values) && typeof values === "object" && Array.isArray(visited);
    case "paper":
      return Array.isArray(explanation?.scam) && Array.isArray(explanation.wants) && Array.isArray(explanation.next) && Array.isArray(lines) && Array.isArray(turns);
    case "letter":
      return Array.isArray(written?.letter?.body) && Array.isArray(written.office?.body) && Array.isArray(written.own?.body) && Array.isArray(said) && Array.isArray(paper);
    default:
      return false;
  }
}

/** The last safety net: no full Aadhaar number is ever written down, wherever it came from. */
function masked<T>(value: T): T {
  if (typeof value === "string") return maskAadhaar(value) as T;
  if (Array.isArray(value)) return value.map(masked) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, masked(inner)])) as T;
  return value;
}

/** Saves work in one box: session storage forgets it when the tab closes, local storage keeps it on this device. */
export function createSessionStore(box: Box, owner = "guest", now: () => number = Date.now) {
  const key = `${KEY}.${owner}`;

  function list(): SavedSession[] {
    try {
      const saved: unknown = JSON.parse(box.getItem(key) ?? "[]");
      return Array.isArray(saved) ? saved.filter(isWhole).sort((a, b) => b.updatedAt - a.updatedAt) : [];
    } catch {
      return [];
    }
  }

  /** False when the browser refuses, for example because its storage is full. */
  function write(sessions: SavedSession[]): boolean {
    try {
      box.setItem(key, JSON.stringify(sessions.slice(0, MAX_SESSIONS)));
      return true;
    } catch {
      return false;
    }
  }

  return {
    list,
    get: (id: string) => list().find((s) => s.id === id) ?? null,
    save: (session: Omit<SavedSession, "updatedAt">) => write([{ ...session, title: masked(session.title), data: masked(session.data), updatedAt: now() }, ...list().filter((s) => s.id !== session.id)]),
    rename: (id: string, title: string) => write(list().map((s) => (s.id === id && title.trim() ? { ...s, title: masked(title.trim()).slice(0, 80) } : s))),
    remove: (id: string) => write(list().filter((s) => s.id !== id)),
    replace: write,
    clear: () => box.removeItem(key),
    /** Fills an empty box, for the demo profiles. */
    seed: (sessions: SavedSession[]) => (box.getItem(key) === null ? write(sessions) : true),
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
