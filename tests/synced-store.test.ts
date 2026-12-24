import { describe, expect, it } from "vitest";
import { demoSessions } from "@/lib/demo-profiles";
import type { Box, SavedSession } from "@/lib/storage/session-store";
import { createSyncedStore, fromRow, toRow, type Remote } from "@/lib/storage/synced-store";

function box(): Box {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

/** An account that can lose its connection. */
function account(start: SavedSession[] = []) {
  const rows = new Map(start.map((s) => [s.id, s]));
  const state = { online: true };
  const check = () => {
    if (!state.online) throw new Error("offline");
  };
  const remote: Remote = {
    list: async () => (check(), [...rows.values()]),
    save: async (sessions) => (check(), sessions.forEach((s) => rows.set(s.id, s))),
    remove: async (ids) => (check(), ids.forEach((id) => rows.delete(id))),
  };
  return { rows, state, remote };
}

const [bank, scam, electricity] = demoSessions("ramesh", 1e12) as [SavedSession, SavedSession, SavedSession];
const [letter] = demoSessions("sunita", 1e12) as [SavedSession];

describe("work in an account", () => {
  it("keeps changes made offline and sends them later", async () => {
    const { rows, state, remote } = account([scam, electricity]);
    const store = createSyncedStore(box(), "u1", remote);
    expect(await store.sync()).toBe(true);
    state.online = false;
    store.save(bank);
    store.remove(scam.id);
    store.rename(electricity.id, "My connection");
    expect(await store.sync()).toBe(false);
    expect(store.list().map((s) => s.id).sort()).toEqual([bank.id, electricity.id].sort());
    expect(rows.has(scam.id)).toBe(true);
    state.online = true;
    expect(await store.sync()).toBe(true);
    expect([...rows.keys()].sort()).toEqual([bank.id, electricity.id].sort());
    expect(rows.get(electricity.id)!.title).toBe("My connection");
  });

  it("takes over work that was added or deleted on another phone", async () => {
    const { rows, remote } = account([bank, scam]);
    const store = createSyncedStore(box(), "u2", remote);
    await store.sync();
    rows.delete(bank.id);
    rows.set(letter.id, letter);
    await store.sync();
    expect(store.list().map((s) => s.id).sort()).toEqual([letter.id, scam.id].sort());
  });

  it("deletes everything in the account too", async () => {
    const { rows, remote } = account([bank, scam]);
    const store = createSyncedStore(box(), "u3", remote);
    await store.sync();
    store.replace([]);
    await store.sync();
    expect(rows.size).toBe(0);
  });

  it.each([bank, scam, letter])("saves and reads $id as a table row unchanged", (session) => {
    expect(fromRow(JSON.parse(JSON.stringify(toRow(session))))).toEqual(JSON.parse(JSON.stringify(session)));
  });

  it("stores form progress in its own columns", () => {
    expect(toRow(bank)).toMatchObject({ mode: "form", status: "started", progress_filled: 5, progress_total: 10 });
  });
});
