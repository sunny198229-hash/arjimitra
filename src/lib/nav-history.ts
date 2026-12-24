/** The screens visited in this tab, for the Back and Forward buttons. */
export type NavHistory = {
  stack: string[];
  index: number;
  /** The browser has no entry for the next screen, so Forward must open it anew */
  reopen: boolean;
};

export type Move = { kind: "push" } | { kind: "replace" } | { kind: "traverse"; by: number };

export const NO_HISTORY: NavHistory = { stack: [], index: 0, reopen: false };
const LONGEST = 50;

/** The history after the address became `url`. */
export function visit(history: NavHistory, url: string, move: Move): NavHistory {
  const { stack, index, reopen } = history;
  if (stack.length === 0) return { stack: [url], index: 0, reopen: false };
  if (stack[index] === url && move.kind !== "traverse") return history;
  if (move.kind === "replace") return { ...history, stack: stack.with(index, url) };
  if (move.kind === "traverse") {
    const found = [index + move.by, index - 1, index + 1, stack.lastIndexOf(url)].find((i) => stack[i] === url);
    return found === undefined ? { stack: [url], index: 0, reopen: false } : { stack, index: found, reopen: false };
  }
  if (reopen && stack[index + 1] === url) return { stack, index: index + 1, reopen: false };
  const next = [...stack.slice(0, index + 1), url].slice(-LONGEST);
  return { stack: next, index: next.length - 1, reopen: false };
}

/** Someone who arrived on a deep link goes to Home, and Forward brings them back. */
export function homeBefore({ stack, index }: NavHistory): NavHistory {
  const here = stack[index];
  return here ? { stack: ["/", here], index: 0, reopen: true } : NO_HISTORY;
}

export function parseHistory(saved: string | null): NavHistory {
  try {
    const { stack, index, reopen } = JSON.parse(saved ?? "") as NavHistory;
    const valid = Array.isArray(stack) && stack.every((url) => typeof url === "string" && /^\/(?!\/)/.test(url)) && Number.isInteger(index) && index >= 0 && index < stack.length;
    return valid ? { stack, index, reopen: reopen === true } : NO_HISTORY;
  } catch {
    return NO_HISTORY;
  }
}
