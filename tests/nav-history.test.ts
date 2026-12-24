import { describe, expect, it } from "vitest";
import { homeBefore, NO_HISTORY, parseHistory, visit, type NavHistory } from "@/lib/nav-history";

const push = { kind: "push" } as const;
const walk = (...urls: string[]) => urls.reduce<NavHistory>((history, url) => visit(history, url, push), NO_HISTORY);

describe("visited screens", () => {
  it("adds a new screen and drops the ones ahead", () => {
    const back = visit(walk("/", "/form", "/letter"), "/form", { kind: "traverse", by: -1 });
    expect(back).toEqual({ stack: ["/", "/form", "/letter"], index: 1, reopen: false });
    expect(visit(back, "/history", push).stack).toEqual(["/", "/form", "/history"]);
  });

  it("tells back from forward when the same screen is on both sides", () => {
    const middle = visit(walk("/", "/form", "/"), "/form", { kind: "traverse", by: -1 });
    expect(visit(middle, "/", { kind: "traverse", by: 1 }).index).toBe(2);
    expect(visit(middle, "/", { kind: "traverse", by: -1 }).index).toBe(0);
  });

  it("does not count a reload or a changed address as a new screen", () => {
    const history = walk("/", "/understand");
    expect(visit(history, "/understand", push)).toBe(history);
    expect(visit(history, "/understand/1", { kind: "replace" }).stack).toEqual(["/", "/understand/1"]);
  });

  it("puts Home before a deep link, and Forward brings the deep link back", () => {
    const home = visit(homeBefore(walk("/form/demo")), "/", { kind: "replace" });
    expect(home).toEqual({ stack: ["/", "/form/demo"], index: 0, reopen: true });
    expect(visit(home, "/form/demo", push)).toEqual({ stack: ["/", "/form/demo"], index: 1, reopen: false });
    expect(visit(home, "/letter", push).stack).toEqual(["/", "/letter"]);
  });

  it("stays short, and starts again after an unknown jump", () => {
    expect(walk(...Array.from({ length: 80 }, (_, i) => `/form/${i}`)).stack).toHaveLength(50);
    expect(visit(walk("/", "/form"), "/letter", { kind: "traverse", by: -4 })).toEqual({ stack: ["/letter"], index: 0, reopen: false });
  });

  it.each([null, "", "{", "null", "[]", '{"stack":["/"],"index":4}', '{"stack":["//evil.example"],"index":0}', '{"stack":[1],"index":0}'])("ignores damaged data %s", (saved) => {
    expect(parseHistory(saved)).toEqual(NO_HISTORY);
  });
});
