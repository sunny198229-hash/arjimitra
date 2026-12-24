import type { LanguageCode } from "../../config/languages";
import { demoSessions, isDemoProfile, type DemoProfile } from "../demo-profiles";
import { sampleForm, type FormDefinition, type SampleForm } from "../forms";
import { createSessionStore, type Box, type SavedData, type SessionStore } from "./session-store";

const KEEP = "arjimitra.keep";
const PROFILE = "arjimitra.profile";
/** Sent when saved work or the profile changes, so that the menu can follow. */
export const SAVED_EVENT = "arjimitra:saved";

const tell = () => window.dispatchEvent(new Event(SAVED_EVENT));

function watched(box: Storage): Box {
  return {
    getItem: (key) => box.getItem(key),
    setItem: (key, value) => {
      box.setItem(key, value);
      tell();
    },
    removeItem: (key) => {
      box.removeItem(key);
      tell();
    },
  };
}

/** Whether a guest's work stays on this device. They can turn this off on a shared phone. */
export const keepsWork = () => localStorage.getItem(KEEP) !== "no";

export function currentProfile(): DemoProfile | null {
  const saved = localStorage.getItem(PROFILE);
  return isDemoProfile(saved) ? saved : null;
}

const guestStore = (keep: boolean) => createSessionStore(watched(keep ? localStorage : sessionStorage));

/** Where work is saved now. Demo profiles have their own place, apart from the person's own work. */
export function savedWork(): SessionStore {
  const profile = currentProfile();
  return profile ? createSessionStore(watched(localStorage), profile) : guestStore(keepsWork());
}

/** Moves the guest's work, so that nothing stays behind on the device when they choose private. */
export function setKeepsWork(keep: boolean): boolean {
  if (keep === keepsWork()) return true;
  const from = guestStore(!keep);
  const to = guestStore(keep);
  if (!to.replace([...from.list(), ...to.list()])) return false;
  from.clear();
  localStorage.setItem(KEEP, keep ? "yes" : "no");
  tell();
  return true;
}

export function openProfile(profile: DemoProfile | null) {
  if (profile) {
    localStorage.setItem(PROFILE, profile);
    createSessionStore(localStorage, profile).seed(demoSessions(profile, Date.now()));
  } else localStorage.removeItem(PROFILE);
  tell();
}

export function saveNew(title: string, language: LanguageCode, data: SavedData): string {
  const id = crypto.randomUUID();
  savedWork().save({ id, title, language, data });
  return id;
}

/** Saves an empty form, a sample or one read from a photo, and returns its ID. */
export function newForm(source: SampleForm | FormDefinition, language: LanguageCode): string {
  const sample = typeof source === "string" ? source : null;
  const form = typeof source === "string" ? sampleForm(source) : source;
  return saveNew(form.title, language, { mode: "form", form, sample, values: {}, visited: [], step: 1 });
}
