"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { AppScreen } from "@/components/AppScreen";
import { FormUpload } from "@/components/FormUpload";
import { Emoji } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ListenButton } from "@/components/ListenButton";
import { Samples } from "@/components/Samples";
import type { LanguageCode } from "@/config/languages";
import { SAMPLE_FORM_IDS } from "@/lib/forms";
import { newForm } from "@/lib/storage/browser-store";

export default function FormsPage() {
  return (
    <Suspense>
      <AppScreen>{(language) => <ChooseForm language={language} />}</AppScreen>
    </Suspense>
  );
}

function ChooseForm({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const router = useRouter();
  const wanted = useSearchParams().get("sample");
  const sample = SAMPLE_FORM_IDS.find((id) => id === wanted);

  // A link such as /form?sample=bank opens that form at once, and only once.
  const opened = useRef(false);
  useEffect(() => {
    if (!sample || opened.current) return;
    opened.current = true;
    router.replace(`/form/${newForm(sample, language)}`);
  }, [sample, language, router]);
  if (sample) return null;

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">
        <Emoji>📝</Emoji> {t("formTitle")}
      </h1>
      <FormUpload language={language} onForm={(form) => router.push(`/form/${newForm(form, language)}`)} />
      <div className="mt-4">
        <ListenButton text={`${t("ownForm")}\n${t("ownFormNote")}`} />
      </div>
      <p className="mt-4 rounded-xl border border-amber-500 bg-amber-50 p-3 text-base text-amber-700">{t("formDemoNote")}</p>
      <Samples title="orSampleForm" forms />
    </>
  );
}
