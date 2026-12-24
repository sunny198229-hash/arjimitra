import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/speak/route";
import { speak } from "@/lib/sarvam/speech";
import { translateFormal } from "@/lib/sarvam/translate";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/sarvam/speech", () => ({ speak: vi.fn(async () => ["x"]) }));
vi.mock("@/lib/sarvam/translate", () => ({ translateFormal: vi.fn(async (text: string) => text) }));

const ask = (body: object) => POST(new Request("http://localhost/api/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

beforeEach(() => void vi.clearAllMocks());

it.each(["😂😂😂", "🔥", "✓ 📄"])("asks nothing of the voice for %s", async (text) => {
  const answer = await ask({ text, language: "ur-IN", speakIn: "hi-IN" });
  expect(await answer.json()).toEqual({ audio: [] });
  expect(speak).not.toHaveBeenCalled();
  expect(translateFormal).not.toHaveBeenCalled();
});

it("speaks words without the pictures beside them", async () => {
  expect(await (await ask({ text: "📄 Your bill 🏦", language: "en-IN" })).json()).toEqual({ audio: ["x"] });
  expect(speak).toHaveBeenCalledWith("Your bill", "en-IN");
});
