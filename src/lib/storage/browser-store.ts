import type { LanguageCode } from "../../config/languages";
import { sampleForm, type FormDefinition, type SampleForm } from "../forms";
import { createSessionStore, type SessionStore } from "./session-store";

/** The store for this browser. Until someone chooses otherwise, work is forgotten when the tab closes. */
export function savedWork(): SessionStore {
  return createSessionStore(sessionStorage);
}

export const newId = () => crypto.randomUUID();

/** Saves an empty form, a sample or one read from a photo, and returns its ID. */
export function newForm(source: SampleForm | FormDefinition, language: LanguageCode): string {
  const id = newId();
  const sample = typeof source === "string" ? source : null;
  const form = typeof source === "string" ? sampleForm(source) : source;
  savedWork().save({ id, title: form.title, language, data: { mode: "form", form, sample, values: {}, visited: [], step: 1 } });
  return id;
}
