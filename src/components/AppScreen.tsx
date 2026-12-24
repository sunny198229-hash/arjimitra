"use client";

import type { ReactNode } from "react";
import type { LanguageCode } from "@/config/languages";
import type { ErrorCode } from "@/lib/errors";
import { useLanguage } from "./LanguageProvider";

type Props = {
  children: (language: LanguageCode) => ReactNode;
  /** The screen sets its own width */
  wide?: boolean;
  /** Shows at once, before the saved language is read. Only for screens that do not speak by themselves. */
  instant?: boolean;
};

/** One screen, in the person's language. */
export function AppScreen({ children, wide, instant }: Props) {
  const { language, ready } = useLanguage();
  if (!ready && !instant) return null;
  return wide ? children(language) : <div className="mx-auto w-full max-w-md px-4 pt-1 pb-10 md:max-w-2xl">{children(language)}</div>;
}

export function ErrorMessage({ code }: { code: ErrorCode | null }) {
  const { t } = useLanguage();
  return (
    <div role="alert">
      {code && code !== "cancelled" && <p className="mt-6 rounded-xl border-2 border-alert bg-white p-4 font-semibold text-alert">{t(`error_${code}`)}</p>}
    </div>
  );
}
