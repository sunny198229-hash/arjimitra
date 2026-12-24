import { AppError } from "./errors";

// Change the number when the consent text changes, so people are asked again.
const KEY = "arjimitra.consent.3";

let ask: (() => Promise<boolean>) | null = null;

/** The dialog registers itself here, so that code without a screen can open it. */
export function onConsentNeeded(open: () => Promise<boolean>): () => void {
  ask = open;
  return () => {
    if (ask === open) ask = null;
  };
}

export const hasConsent = () => localStorage.getItem(KEY) === "yes";

/** Asks once, the first time something would leave the phone for Sarvam AI. Stops the action if the person says no. */
export async function requireConsent(): Promise<void> {
  if (hasConsent()) return;
  if (!(await ask?.())) throw new AppError("cancelled");
  localStorage.setItem(KEY, "yes");
}
