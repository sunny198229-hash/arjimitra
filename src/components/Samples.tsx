"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SAMPLE_FORM_IDS, type SampleForm } from "@/lib/forms";
import type { SampleNotice } from "@/lib/samples";
import { newForm } from "@/lib/storage/browser-store";
import { Emoji } from "./icons";
import { useLanguage, type MessageKey } from "./LanguageProvider";

export const NOTICE_TEXT: Record<SampleNotice, { title: MessageKey; note: MessageKey; emoji: string }> = {
  "water-bill": { title: "sampleWater", note: "sampleWaterNote", emoji: "💧" },
  "scam-electricity": { title: "sampleScam", note: "sampleScamNote", emoji: "🚨" },
  "bank-kyc": { title: "sampleBank", note: "sampleBankNote", emoji: "🏛️" },
};
const FORM_EMOJI: Record<SampleForm, string> = { bank: "🏦", scholarship: "🎓", electricity: "⚡" };

const CARD = "h-full w-full rounded-xl border border-line bg-white shadow-sm hover:border-marigold active:bg-counter";

/** Made-up papers that open in one tap, for anyone who has no paper with them. Below the person's own paper on every screen. */
export function Samples({ title, forms, notices }: { title: MessageKey; forms?: boolean; notices?: boolean }) {
  const { t, language } = useLanguage();
  const router = useRouter();
  return (
    <section data-samples className="mt-10 border-t-2 border-line pt-6">
      <h2 className="text-xl font-bold">
        <Emoji>✨</Emoji> {t(title)}
      </h2>
      <p className="mt-1 text-base text-muted">{t("sampleNote")}</p>
      {forms && (
        <ul className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {SAMPLE_FORM_IDS.map((id) => (
            <li key={id}>
              {/* A real link, so that a tap also counts before the page is ready. */}
              <Link
                href={`/form?sample=${id}`}
                data-sample={id}
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                  event.preventDefault();
                  router.push(`/form/${newForm(id, language)}`);
                }}
                className={`flex min-h-28 flex-col items-center gap-1 px-1 py-2 pt-3 text-center text-sm min-[390px]:px-2 min-[390px]:text-base leading-snug font-bold break-words ${CARD}`}
              >
                <span aria-hidden="true" className="text-3xl leading-tight">
                  {FORM_EMOJI[id]}
                </span>
                {t(`form_${id}`)}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {notices && (
        <ul className="mt-3 grid gap-3">
          {Object.entries(NOTICE_TEXT).map(([id, { title: name, note, emoji }]) => (
            <li key={id}>
              <Link href={`/understand?sample=${id}`} data-sample-notice={id} className={`flex min-h-16 items-center gap-3 p-4 ${CARD}`}>
                <span aria-hidden="true" className="text-3xl leading-tight">
                  {emoji}
                </span>
                <span className="min-w-0">
                  <span className="block text-lg leading-snug font-bold">{t(name)}</span>
                  <span className="block text-base text-muted">{t(note)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
