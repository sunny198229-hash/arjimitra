import { describe, expect, it } from "vitest";
import { DEMO_PROFILE_IDS, demoSessions } from "@/lib/demo-profiles";
import { formProgress } from "@/lib/form-values";
import { sampleForm } from "@/lib/forms";
import { numbersSupported } from "@/lib/paper";
import { createSessionStore, type Box, type SavedSession } from "@/lib/storage/session-store";

function box(): Box & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const session = (id: string): Omit<SavedSession, "updatedAt"> => ({ id, title: `Title ${id}`, language: "en-IN", data: { mode: "form", form: sampleForm("bank"), sample: "bank", values: { name: "A" }, visited: ["name"], step: 2 } });

describe("session store", () => {
  it("saves, resumes, renames and deletes, newest first", () => {
    let time = 1;
    const store = createSessionStore(box(), "guest", () => time++);
    store.save(session("a"));
    store.save(session("b"));
    store.save({ ...session("a"), title: "Changed" });
    expect(store.list().map((s) => [s.id, s.title])).toEqual([["a", "Changed"], ["b", "Title b"]]);
    expect(store.get("a")!.data).toMatchObject({ values: { name: "A" }, step: 2 });
    store.rename("b", "  My form ");
    store.rename("a", "   ");
    expect(store.list().map((s) => s.title)).toEqual(["Changed", "My form"]);
    store.remove("a");
    expect(store.get("a")).toBeNull();
    store.clear();
    expect(store.list()).toEqual([]);
  });

  it("keeps owners apart and survives damaged data", () => {
    const shared = box();
    createSessionStore(shared, "ramesh").save(session("a"));
    expect(createSessionStore(shared, "sunita").list()).toEqual([]);
    shared.data.set("arjimitra.saved.1.guest", "{broken");
    expect(createSessionStore(shared).list()).toEqual([]);
  });

  it("says when the browser refuses to save", () => {
    const full: Box = { getItem: () => null, removeItem: () => {}, setItem: () => { throw new Error("full"); } };
    expect(createSessionStore(full).save(session("a"))).toBe(false);
  });

  it("does not bring back demo work that was deleted", () => {
    const store = createSessionStore(box(), "ramesh");
    store.seed(demoSessions("ramesh", 1e12));
    store.remove("demo-scam");
    store.seed(demoSessions("ramesh", 1e12));
    expect(store.list()).toHaveLength(2);
  });
});

describe("demo profiles", () => {
  it("hold 3, 2 and 0 pieces of work", () => {
    expect(DEMO_PROFILE_IDS.map((id) => demoSessions(id, 1e12).length)).toEqual([3, 2, 0]);
  });

  it("have one complete form and one at 5 of 10", () => {
    const progress = demoSessions("ramesh", 1e12).flatMap(({ data }) => (data.mode === "form" ? [formProgress(data.form.fields, data.values, data.visited)] : []));
    expect(progress.map((p) => [p.filled, p.total, p.state])).toEqual([[5, 10, "started"], [9, 9, "complete"]]);
  });

  it("quote lines that are really in the paper, with the same numbers", () => {
    for (const { data } of DEMO_PROFILE_IDS.flatMap((id) => demoSessions(id, 1e12))) {
      if (data.mode !== "paper") continue;
      const { sender, lastDate, amount, wants, scam } = data.explanation;
      for (const fact of [sender, lastDate, amount, ...wants]) {
        expect(data.lines).toContain(fact!.source);
        expect(numbersSupported(fact!.text, fact!.source)).toBe(true);
      }
      for (const { source } of scam) expect(data.lines).toContain(source);
    }
  });
});
