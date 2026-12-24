"use client";

import { useEffect, useRef } from "react";
import { onConsentNeeded } from "@/lib/consent";
import { useLanguage } from "./LanguageProvider";

/** Opens once, the first time a person uses their voice, a photo or a question. */
export function ConsentDialog() {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const waiting = useRef<((agreed: boolean) => void)[]>([]);

  function finish(agreed: boolean) {
    for (const done of waiting.current.splice(0)) done(agreed);
    dialog.current?.close();
  }

  useEffect(
    () =>
      onConsentNeeded(
        () =>
          new Promise((resolve) => {
            waiting.current.push(resolve);
            if (!dialog.current?.open) dialog.current?.showModal();
          }),
      ),
    [],
  );

  return (
    <dialog ref={dialog} data-consent onClose={() => finish(false)} aria-labelledby="consent-title" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-5 text-ink backdrop:bg-ink/60">
      <h2 id="consent-title" className="text-xl font-bold">
        {t("consentTitle")}
      </h2>
      <p className="mt-2 text-lg">{t("consentBody")}</p>
      <button type="button" onClick={() => finish(true)} className="mt-5 min-h-14 w-full rounded-xl bg-leaf px-4 text-lg font-bold text-white active:bg-leaf-dark">
        {t("consentAgree")}
      </button>
      <button type="button" onClick={() => finish(false)} className="mt-2 min-h-12 w-full rounded-xl font-bold text-leaf">
        <span aria-hidden="true" className="inline-block rtl:rotate-180">
          ←
        </span>{" "}
        {t("cancel")}
      </button>
    </dialog>
  );
}
