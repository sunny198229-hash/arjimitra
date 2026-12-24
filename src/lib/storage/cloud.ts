import type { SupabaseClient } from "@supabase/supabase-js";
import { fromRow, toRow, type Remote, type SessionRow } from "./synced-store";

// Both are meant to be public. Row level security in supabase/schema.sql protects the data.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Accounts are optional. Without these settings the app keeps everything in the browser. */
export const accountsReady = Boolean(url && key);

let client: Promise<SupabaseClient> | null = null;
/** Loaded only when someone uses an account, so guests never download it. */
const connect = () => (client ??= import("@supabase/supabase-js").then(({ createClient }) => createClient(url!, key!)));

/** The person's ID, or "confirm" when they first have to open a link in their email. */
export async function openAccount(email: string, password: string, create: boolean): Promise<string> {
  const { auth } = await connect();
  const { data, error } = create ? await auth.signUp({ email, password }) : await auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session?.user.id ?? "confirm";
}

export async function closeAccount() {
  await (await connect()).auth.signOut({ scope: "local" });
}

export const remoteWork: Remote = {
  async list() {
    const { data, error } = await (await connect()).from("sessions").select("*").order("updated_at", { ascending: false }).limit(50);
    if (error) throw error;
    return (data as SessionRow[]).map(fromRow);
  },
  async save(sessions) {
    const { error } = await (await connect()).from("sessions").upsert(sessions.map(toRow));
    if (error) throw error;
  },
  async remove(ids) {
    const { error } = await (await connect()).from("sessions").delete().in("id", ids);
    if (error) throw error;
  },
};
