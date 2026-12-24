"use client";

import { formProgress } from "@/lib/form-values";
import type { SavedSession } from "@/lib/storage/session-store";
import { FileIcon, FormIcon, PenIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";

export const SAVED_KINDS = {
  paper: { path: "/understand", Icon: FileIcon },
  form: { path: "/form", Icon: FormIcon },
  letter: { path: "/letter", Icon: PenIcon },
};

/** How far a form is, or that a paper has scam signs. */
export function SavedStatus({ session: { data } }: { session: SavedSession }) {
  const { t } = useLanguage();
  if (data.mode === "paper") return data.explanation.scam.length > 0 && <strong className="text-alert">⚠ {t("scamFlagged")}</strong>;
  if (data.mode === "letter") return null;
  const { filled, total, state } = formProgress(data.form.fields, data.values, data.visited);
  return (
    <strong className={state === "complete" ? "text-emerald-800" : "text-amber-800"}>
      <span dir="ltr">
        {filled}/{total}
      </span>
      {state === "complete" && " ✓"}
    </strong>
  );
}
