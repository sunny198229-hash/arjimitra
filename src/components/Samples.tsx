"use client";

import Link from "next/link";
import type { SampleNotice } from "@/lib/samples";
import { FileIcon } from "./icons";
import { useLanguage, type MessageKey } from "./LanguageProvider";
import { useSession } from "./SessionProvider";

export const NOTICE_TEXT: Record<SampleNotice, { title: MessageKey; note: MessageKey }> = {
  "scam-electricity": { title: "sampleScam", note: "sampleScamNote" },
  "water-bill": { title: "sampleWater", note: "sampleWaterNote" },
  "bank-kyc": { title: "sampleBank", note: "sampleBankNote" },
};

/** Made-up papers that open in one tap, for anyone who has no paper with them. */
export function Samples() {
  const { t } = useLanguage();
  const { update } = useSession();
  return (
    <section className="mt-10 border-t-2 border-line pt-6">
      <h2 className="text-2xl font-bold">{t("trySample")}</h2>
      <p className="mt-1 text-muted">{t("sampleNote")}</p>
      <ul className="mt-4 space-y-3">
        {Object.entries(NOTICE_TEXT).map(([id, { title, note }]) => (
          <li key={id}>
            <Link href={`/paper?sample=${id}`} onClick={() => update({ paper: null })} className="flex min-h-16 items-center gap-3 rounded-xl border border-line bg-white p-4 shadow-xs hover:border-leaf active:bg-counter">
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
