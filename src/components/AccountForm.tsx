"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "@/lib/storage/browser-store";
import { accountsReady } from "@/lib/storage/cloud";
import { useLanguage } from "./LanguageProvider";

const INPUT = "mt-1 block min-h-12 w-full rounded-xl border-2 border-line bg-white px-3 text-lg";

/** Optional email sign-in. Without account settings it says that work stays in this browser. */
export function AccountForm({ onOpen }: { onOpen: () => void }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<"signInFailed" | "confirmEmail" | null>(null);

  if (!accountsReady) return <p className="mt-8 inline-block rounded-full border border-marigold bg-white px-4 py-2 font-semibold">{t("localSync")}</p>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const create = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "create";
    setBusy(true);
    setMessage(null);
    try {
      if (await signIn(String(fields.get("email")), String(fields.get("password")), create)) return onOpen();
      setMessage("confirmEmail");
    } catch {
      setMessage("signInFailed");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="mt-8 border-t border-line pt-5">
      <h2 className="text-xl font-bold">{t("accountTitle")}</h2>
      <p className="mt-1">{t("accountNote")}</p>
      <label className="mt-4 block font-semibold">
        {t("field_email")}
        <input name="email" type="email" required autoComplete="email" dir="ltr" className={INPUT} />
      </label>
      <label className="mt-3 block font-semibold">
        {t("password")}
        <input name="password" type="password" required minLength={8} autoComplete="current-password" dir="ltr" className={INPUT} />
      </label>
      <p role="status" className="mt-3 font-semibold">
        {message && t(message)}
      </p>
      <button type="submit" value="open" disabled={busy} className="mt-2 min-h-14 w-full rounded-xl bg-leaf px-3 text-lg font-bold text-white disabled:bg-line disabled:text-muted">
        {t("signIn")}
      </button>
      <button type="submit" value="create" disabled={busy} className="mt-3 min-h-14 w-full rounded-xl border-2 border-leaf bg-white px-3 text-lg font-bold text-leaf disabled:border-line disabled:text-muted">
        {t("createAccount")}
      </button>
    </form>
  );
}
