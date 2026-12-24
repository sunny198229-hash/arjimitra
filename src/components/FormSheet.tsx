"use client";

import { useEffect, useRef } from "react";
import { getLanguage, langTag, type LanguageCode } from "@/config/languages";
import type { FormField, FormProgress, FormValues } from "@/lib/form-values";
import type { FormDefinition } from "@/lib/forms";
import { CheckIcon, PenIcon } from "./icons";
import { PendingBadge } from "./PendingBadge";
import { useLanguage, type MessageKey } from "./LanguageProvider";

/** The papers our own samples ask for. Other forms show theirs only in the words of the form. */
const ATTACH_TEXT: Record<string, MessageKey> = {
  "One recent photograph": "attach_photo",
  "Copy of one proof of identity": "attach_identity",
  "Copy of one proof of address": "attach_address",
  "Copy of the last mark sheet": "attach_marks",
  "Copy of the college admission receipt": "attach_admission",
  "Income certificate of the family": "attach_income",
  "Copy of the property tax receipt or rent agreement": "attach_property",
  "Consent letter from the owner, if you are a tenant": "attach_consent",
};

type Props = {
  form: FormDefinition;
  subtitle: string;
  labelOf: (field: FormField) => string;
  values: FormValues;
  progress: FormProgress;
  /** Every question was asked, so anything still empty is said plainly */
  atEnd: boolean;
  active: string | null;
  /** The field that was just confirmed. `turn` changes each time, so the highlight plays again. */
  flash: { id: string; turn: number } | null;
  language: LanguageCode;
  onEdit: (index: number) => void;
};

/** The form as it will look on paper, in the office's words and the person's own. */
export function FormSheet({ form, subtitle, labelOf, values, progress, atEnd, active, flash, language, onEdit }: Props) {
  const { t } = useLanguage();
  const cells = useRef(new Map<string, HTMLElement>());
  const { dir } = getLanguage(language);
  const own = { lang: langTag(language), dir, translate: "yes" as const };

  useEffect(() => {
    if (!flash) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    cells.current.get(flash.id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  }, [flash]);

  return (
    <article data-paper translate="no" lang="en" dir="ltr" className="relative mx-auto max-w-2xl rounded-xl border border-line bg-white p-4 text-base text-ink shadow-sm sm:p-8">
      <header className="border-b-2 border-leaf pb-4 text-center">
        <p {...own} className="text-sm font-bold tracking-widest text-amber-700 uppercase">
          {t("applicationForm")}
        </p>
        <h2 className="mt-1 text-xl font-bold text-leaf sm:text-2xl">{form.title}</h2>
        {language !== "en-IN" && subtitle && (
          <p {...own} className="text-lg text-muted">
            {subtitle}
          </p>
        )}
        <p className="mt-1">{form.office}</p>
      </header>
      {progress.state === "complete" && (
        <p {...own} data-stamp className="stamp mx-auto mt-5 w-fit rounded-md border-4 border-emerald-700 px-3 py-0.5 text-lg font-black tracking-wide text-emerald-700 uppercase">
          {t("filledStamp")} ✓
        </p>
      )}
      {progress.pending.length > 0 && (atEnd || progress.state === "pending") && (
        <div {...own} className="no-print mt-5 flex justify-center">
          <PendingBadge progress={progress} onFill={() => onEdit(form.fields.indexOf(progress.pending[0]!))} />
        </div>
      )}
      <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {form.fields.map((field, index) => {
          const value = values[field.id];
          const flashing = flash?.id === field.id;
          return (
            <li key={field.id} className={field.kind === "text" ? "sm:col-span-2" : undefined}>
              <button
                key={flashing ? flash.turn : "still"}
                ref={(node) => {
                  if (node) cells.current.set(field.id, node);
                }}
                type="button"
                data-field={field.id}
                onClick={() => onEdit(index)}
                className={`block min-h-20 w-full rounded-lg border p-3 text-start ${active === field.id ? "border-amber-400 bg-amber-50" : "border-stone-300"} ${flashing ? "field-flash" : ""}`}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{field.label}</span>
                    {language !== "en-IN" && (
                      <span {...own} data-own-label className="mt-0.5 block text-xs leading-snug break-words text-stone-600 rtl:leading-relaxed">
                        {labelOf(field)}
                      </span>
                    )}
                  </span>
                  <span lang={langTag(language)} className="no-print shrink-0 rounded-full bg-counter p-1.5 text-leaf">
                    <PenIcon size={16} />
                    <span className="sr-only">{t("tapToEdit")}</span>
                  </span>
                </span>
                <span className="mt-1 flex min-h-7 items-center gap-2 border-b border-dotted border-stone-500 text-lg font-bold break-words">
                  {value && <span className={`min-w-0 break-words ${flashing ? "ink-settle" : ""}`}>{value}</span>}
                  {value && (
                    <span className={`shrink-0 text-emerald-700 ${flashing ? "ink-settle" : ""}`}>
                      <CheckIcon size={20} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {form.byHand.length > 0 && (
        <section className="mt-6">
          <h3 {...own} className="font-bold text-leaf">
            {t("writeByHand")}
          </h3>
          <ul className="mt-2 space-y-1">
            {form.byHand.map((label) => (
              <li key={label}>{label}: ____________</li>
            ))}
          </ul>
        </section>
      )}
      {form.attachments.length > 0 && (
        <section className="mt-6">
          <h3 {...own} className="font-bold text-leaf">
            {t("attachPapers")}
          </h3>
          <ul className="mt-2 space-y-1">
            {form.attachments.map((paper) => (
              <li key={paper} className="flex gap-2">
                <span aria-hidden="true">☐</span>
                <span className="min-w-0">
                  {paper}
                  {language !== "en-IN" && ATTACH_TEXT[paper] && (
                    <span {...own} className="block text-xs leading-snug text-muted rtl:leading-relaxed">
                      {t(ATTACH_TEXT[paper])}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <footer {...own} className="mt-10 flex flex-wrap justify-between gap-6">
        <span>{t("dateLine")}: ____________</span>
        <span>{t("signatureLine")}: ____________</span>
      </footer>
    </article>
  );
}
