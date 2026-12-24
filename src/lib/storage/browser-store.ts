import type { LanguageCode } from "../../config/languages";
import { demoSessions, isDemoProfile, type DemoProfile } from "../demo-profiles";
import { sampleForm, type FormDefinition, type SampleForm } from "../forms";
import { createSessionStore, type SavedData, type SessionStore } from "./session-store";

const KEEP = "arjimitra.keep";
const PROFILE = "arjimitra.profile";

/** Whether a guest asked to keep work on this device. Until then it is forgotten when the tab closes. */
export const keepsWork = () => localStorage.getItem(KEEP) === "yes";

export function currentProfile(): DemoProfile | null {
  const saved = localStorage.getItem(PROFILE);
  return isDemoProfile(saved) ? saved : null;
}

const guestStore = (keep: boolean) => createSessionStore(keep ? localStorage : sessionStorage);

/** Where work is saved now. Demo profiles have their own place, apart from the person's own work. */
export function savedWork(): SessionStore {
  const profile = currentProfile();
  return profile ? createSessionStore(localStorage, profile) : guestStore(keepsWork());
}

/** Moves the guest's work, so that nothing stays behind on the device when they choose private. */
export function setKeepsWork(keep: boolean): boolean {
  const from = guestStore(!keep);
  const to = guestStore(keep);
  if (!to.replace([...from.list(), ...to.list()])) return false;
  from.clear();
  localStorage.setItem(KEEP, keep ? "yes" : "no");
  return true;
}

export function openProfile(profile: DemoProfile | null) {
  if (!profile) return localStorage.removeItem(PROFILE);
  localStorage.setItem(PROFILE, profile);
  createSessionStore(localStorage, profile).seed(demoSessions(profile, Date.now()));
}

export const newId = () => crypto.randomUUID();

export function saveNew(title: string, language: LanguageCode, data: SavedData): string {
  const id = newId();
  savedWork().save({ id, title, language, data });
  return id;
}

/** Saves an empty form, a sample or one read from a photo, and returns its ID. */
export function newForm(source: SampleForm | FormDefinition, language: LanguageCode): string {
  const sample = typeof source === "string" ? source : null;
  const form = typeof source === "string" ? sampleForm(source) : source;
  return saveNew(form.title, language, { mode: "form", form, sample, values: {}, visited: [], step: 1 });
}
