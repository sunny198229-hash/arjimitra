import { SarvamAIError, SarvamAITimeoutError } from "sarvamai";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { callSarvam } from "@/lib/sarvam/call";
import { speak } from "@/lib/sarvam/speech";
import { parseStructured } from "@/lib/sarvam/structured";
import { createRateLimiter } from "@/lib/rate-limit";

const failure = (statusCode?: number, code?: string) =>
  new SarvamAIError({ message: "x", statusCode, body: { error: { code, request_id: "req-1", message: "secret text" } } });
const noSleep = async () => {};

let logs: string[];
beforeEach(() => {
  logs = [];
  vi.spyOn(console, "info").mockImplementation((line) => void logs.push(String(line)));
});

describe("callSarvam", () => {
  it.each([
    [402, "insufficient_quota_error", "no_credit"],
    [401, "authentication_error", "service"],
    [403, "invalid_api_key_error", "service"],
    [400, "invalid_request_error", "service"],
    [429, "seat_budget_exhausted_error", "no_credit"],
  ])("does not retry %i %s", async (status, code, expected) => {
    const run = vi.fn().mockRejectedValue(failure(status, code));
    await expect(callSarvam("t", 1, run, noSleep)).rejects.toMatchObject({ code: expected });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it.each([
    [429, "busy"],
    [503, "busy"],
    [500, "service"],
    [undefined, "service"],
  ])("tries %s three times, then gives up", async (status, expected) => {
    const run = vi.fn().mockRejectedValue(failure(status));
    await expect(callSarvam("t", 1, run, noSleep)).rejects.toMatchObject({ code: expected });
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("recovers when a retry works", async () => {
    const run = vi.fn().mockRejectedValueOnce(failure(503)).mockResolvedValue({ request_id: "ok-1" });
    await expect(callSarvam("t", 1, run, noSleep)).resolves.toEqual({ request_id: "ok-1" });
  });

  it("reports a timeout without retrying", async () => {
    const run = vi.fn().mockRejectedValue(new SarvamAITimeoutError("slow"));
    await expect(callSarvam("t", 1, run, noSleep)).rejects.toMatchObject({ code: "timeout" });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("logs the request ID but not the error text", async () => {
    await callSarvam("t", 1, vi.fn().mockRejectedValue(failure(400)), noSleep).catch(() => {});
    expect(logs.join()).toContain("req-1");
    expect(logs.join()).not.toContain("secret text");
  });
});

describe("speak", () => {
  it.each(["as-IN", "ur-IN"] as const)("refuses %s instead of switching language", async (code) => {
    await expect(speak("text", code)).rejects.toMatchObject({ code: "speech_unavailable" });
  });
});

describe("parseStructured", () => {
  const schema = z.object({ reply: z.string().min(1) });
  it("accepts valid JSON, with or without a code fence", () => {
    expect(parseStructured(schema, '{"reply":"नमस्ते"}')).toEqual({ reply: "नमस्ते" });
    expect(parseStructured(schema, '```json\n{"reply":"hi"}\n```')).toEqual({ reply: "hi" });
  });
  it.each([null, "", "not json", "{}", '{"reply":""}', '{"reply":5}', '{"reply":"cut o'])("rejects %s", (content) => {
    expect(parseStructured(schema, content)).toBeNull();
  });
});

describe("rate limiter", () => {
  it("limits each visitor separately and resets after a minute", () => {
    let time = 0;
    const allow = createRateLimiter(2, () => time);
    expect([allow("a"), allow("a"), allow("a"), allow("b")]).toEqual([true, true, false, true]);
    time = 60_001;
    expect(allow("a")).toBe(true);
  });
});
