"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SAMPLE_FORM_IDS } from "@/lib/forms";
import type { SampleNotice } from "@/lib/samples";
import { newForm } from "@/lib/storage/browser-store";
import { FileIcon, FormIcon } from "./icons";
import { useLanguage, type MessageKey } from "./LanguageProvider";
import { useSession } from "./SessionProvider";

export const NOTICE_TEXT: Record<SampleNotice, { title: MessageKey; note: MessageKey }> = {
  "scam-electricity": { title: "sampleScam", note: "sampleScamNote" },
  "water-bill": { title: "sampleWater", note: "sampleWaterNote" },
  "bank-kyc": { title: "sampleBank", note: "sampleBankNote" },
};

/** Made-up papers that open in one tap, for anyone who has no paper with them. */
export function Samples() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const { update } = useSession();
  return (
    <section className="mt-10 border-t-2 border-line pt-6">
      <h2 className="text-2xl font-bold">{t("trySample")}</h2>
      <p className="mt-1 text-muted">{t("sampleNote")}</p>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {SAMPLE_FORM_IDS.map((id) => (
          <li key={id}>
            <button
              type="button"
              data-sample={id}
              onClick={() => language && router.push(`/form/${newForm(id, language)}`)}
              className="flex h-full min-h-28 w-full flex-col items-center gap-2 rounded-xl border border-line bg-white p-2 text-center text-base leading-snug font-bold break-words shadow-xs hover:border-leaf active:bg-counter"
            >
              <span className="text-leaf">
                <FormIcon size={28} />
              </span>
              {t(`form_${id}`)}
            </button>
          </li>
        ))}
      </ul>
      <ul className="mt-3 space-y-3">
        {Object.entries(NOTICE_TEXT).map(([id, { title, note }]) => (
          <li key={id}>
            <Link href={`/understand?sample=${id}`} onClick={() => update({ paper: null })} className="flex min-h-16 items-center gap-3 rounded-xl border border-line bg-white p-4 shadow-xs hover:border-leaf active:bg-counter">
              <span className="text-leaf">
                <FileIcon size={28} />
              </span>
              <span className="min-w-0">
                <span className="block text-lg leading-snug font-bold">{t(title)}</span>
                <span className="block text-base text-muted">{t(note)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
