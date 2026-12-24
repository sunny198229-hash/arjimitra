"use client";

import { useRouter } from "next/navigation";
import { AppScreen } from "@/components/AppScreen";
import { FormUpload } from "@/components/FormUpload";
import { FormIcon } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { ListenButton } from "@/components/ListenButton";
import type { LanguageCode } from "@/config/languages";
import { SAMPLE_FORM_IDS } from "@/lib/forms";
import { newForm } from "@/lib/storage/browser-store";

export default function FormsPage() {
  return <AppScreen>{(language) => <ChooseForm language={language} />}</AppScreen>;
}

function ChooseForm({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const router = useRouter();

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">{t("formTitle")}</h1>
      <p className="mt-2 text-xl">{t("formIntro")}</p>
      <div className="mt-4">
        <ListenButton text={t("formIntro")} />
      </div>
      <ul className="mt-6 space-y-3">
        {SAMPLE_FORM_IDS.map((id) => (
          <li key={id}>
            <button type="button" onClick={() => router.push(`/form/${newForm(id, language)}`)} className="flex min-h-20 w-full items-center gap-4 rounded-xl border-2 border-leaf bg-white px-5 text-start text-xl font-bold text-leaf active:bg-counter">
              <FormIcon size={34} />
              {t(`form_${id}`)}
            </button>
          </li>
        ))}
      </ul>
      <FormUpload language={language} onForm={(form) => router.push(`/form/${newForm(form, language)}`)} />
      <p className="mt-5 rounded-xl border-2 border-marigold bg-white p-4 text-lg">{t("formDemoNote")}</p>
    </>
  );
}
