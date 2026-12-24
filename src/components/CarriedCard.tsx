"use client";

import type { Carried } from "@/lib/carried";
import { Emoji } from "./icons";
import { useLanguage, type MessageKey } from "./LanguageProvider";

const LABELS: Record<keyof Carried, MessageKey> = { sender: "whoSent", issue: "aboutPaper", reference: "referenceNumber", amount: "amount", lastDate: "lastDate" };

/** Shows what the letter already knows from the paper, so nobody wonders whether to say it again. */
export function CarriedCard({ facts, onClear }: { facts: Carried; onClear?: () => void }) {
  const { t } = useLanguage();
  return (
    <section data-carried className="mt-2 rounded-xl border-2 border-amber-500 bg-amber-50 p-4">
      <h2 className="text-lg font-bold">
        <Emoji>✨</Emoji> {t("carriedTitle")}
      </h2>
      <dl className="mt-2 space-y-2 text-base">
        {(Object.keys(LABELS) as (keyof Carried)[]).map(
          (name) =>
            facts[name] && (
              <div key={name} data-fact={name}>
                <dt className="text-sm font-semibold text-muted">{t(LABELS[name])}</dt>
                <dd dir="auto" translate="no" className="font-semibold break-words">
                  {facts[name]}
                </dd>
              </div>
            ),
        )}
      </dl>
      {onClear && (
        <button type="button" onClick={onClear} className="mt-2 min-h-11 font-bold text-leaf underline">
          {t("carriedClear")}
        </button>
      )}
    </section>
  );
}
