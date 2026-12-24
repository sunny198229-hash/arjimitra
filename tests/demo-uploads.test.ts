import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { DEMO_UPLOADS } from "@/lib/demo-uploads";

const names = [...DEMO_UPLOADS.forms, ...DEMO_UPLOADS.notices];

it("lists every file of the pack", () => {
  expect(readdirSync("demo-uploads").sort()).toEqual(names);
  expect(readdirSync("public/demo-uploads").sort()).toEqual(names);
});

it.each(names)("%s is a small, real file, and the same in both folders", (name) => {
  const file = readFileSync(`demo-uploads/${name}`);
  expect(file.equals(readFileSync(`public/demo-uploads/${name}`))).toBe(true);
  expect(file.length).toBeGreaterThan(20_000);
  expect(file.length).toBeLessThan(500_000);
  expect(file.subarray(0, 4).toString("hex")).toMatch(name.endsWith(".pdf") ? /^25504446$/ : /^ffd8ffe1$/);
});

it("asks for no private number in any form", () => {
  const source = readFileSync("scripts/generate-demo-uploads.ts", "utf8");
  const forms = source.slice(source.indexOf("const FORMS"), source.indexOf("const escape"));
  expect(forms).not.toMatch(/aadha?ar|\bPAN\b|account (no|number)|card (no|number)|\bOTP\b|IFSC|voter|passport n/i);
});
