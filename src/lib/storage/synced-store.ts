import { formProgress } from "../form-values";
import { createSessionStore, type Box, type SavedSession, type SessionStore } from "./session-store";

/** The part of an online account that is used, so tests can pass their own. */
export type Remote = {
  list: () => Promise<SavedSession[]>;
  save: (sessions: SavedSession[]) => Promise<void>;
  remove: (ids: string[]) => Promise<void>;
};

// One at a time, so that an older copy never lands after a newer one.
let queue: Promise<unknown> = Promise.resolve();

/** Work in an account: used from this device at once, and sent to the account when there is a connection. */
export function createSyncedStore(box: Box, owner: string, remote: Remote): SessionStore & { sync: () => Promise<boolean> } {
  const local = createSessionStore(box, owner);
  const key = `arjimitra.unsent.${owner}`;
  const unsent = (): string[] => JSON.parse(box.getItem(key) ?? "[]") as string[];
  const setUnsent = (ids: string[]) => box.setItem(key, JSON.stringify([...new Set(ids)]));

  /** Sends what changed here. Whatever fails is kept for the next time. */
  async function send() {
    const ids = unsent();
    if (ids.length === 0) return;
    const sessions = local.list().filter((s) => ids.includes(s.id));
    const deleted = ids.filter((id) => !sessions.some((s) => s.id === id));
    if (sessions.length) await remote.save(sessions);
    if (deleted.length) await remote.remove(deleted);
    // Anything changed while sending has to go again.
    setUnsent(unsent().filter((id) => !ids.includes(id) || local.get(id)?.updatedAt !== sessions.find((s) => s.id === id)?.updatedAt));
  }

  const run = (work: () => Promise<void>) => {
    const done = queue.then(work).then(
      () => true,
      () => false,
    );
    queue = done;
    return done;
  };

  function changed(ids: string[], saved: boolean): boolean {
    if (saved) {
      setUnsent([...unsent(), ...ids]);
      void run(send);
    }
    return saved;
  }

  return {
    ...local,
    save: (session) => changed([session.id], local.save(session)),
    rename: (id, title) => changed([id], local.rename(id, title)),
    remove: (id) => changed([id], local.remove(id)),
    replace: (sessions) => changed([...local.list(), ...sessions].map((s) => s.id), local.replace(sessions)),
    clear: () => {
      local.clear();
      box.removeItem(key);
    },
    /** Sends changes, then takes over what the account holds. False without a connection. */
    sync: () =>
      run(async () => {
        await send();
        const online = await remote.list();
        const waiting = unsent();
        local.replace([...local.list().filter((s) => waiting.includes(s.id)), ...online.filter((s) => !waiting.includes(s.id))]);
      }),
  };
}

/** One row of the `sessions` table in supabase/schema.sql. */
export type SessionRow = {
  id: string;
  mode: string;
  title: string;
  language: string;
  status: "started" | "pending" | "complete";
  progress_filled: number;
  progress_total: number;
  messages_json: unknown;
  form_state_json: unknown;
  analysis_json: unknown;
  letter_json: unknown;
  updated_at: string;
};

export function toRow({ id, title, language, updatedAt, data }: SavedSession): SessionRow {
  const progress = data.mode === "form" ? formProgress(data.form.fields, data.values, data.visited) : null;
  const row = {
    id,
    mode: data.mode,
    title,
    language,
    status: progress?.state ?? ("complete" as const),
    progress_filled: progress?.filled ?? 0,
    progress_total: progress?.total ?? 0,
    messages_json: null,
    form_state_json: null,
    analysis_json: null,
    letter_json: null,
    updated_at: new Date(updatedAt).toISOString(),
  };
  if (data.mode === "form") return { ...row, form_state_json: data };
  if (data.mode === "letter") return { ...row, letter_json: data };
  const { turns, ...analysis } = data;
  return { ...row, analysis_json: analysis, messages_json: turns };
}

export function fromRow(row: SessionRow): SavedSession {
  const data = row.mode === "form" ? row.form_state_json : row.mode === "letter" ? row.letter_json : { ...(row.analysis_json as object), turns: row.messages_json ?? [] };
  return { id: row.id, title: row.title, language: row.language as SavedSession["language"], updatedAt: Date.parse(row.updated_at), data: data as SavedSession["data"] };
}
