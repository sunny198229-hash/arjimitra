"use client";

import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AppScreen } from "@/components/AppScreen";
import { FormFiller } from "@/components/FormFiller";
import type { FormData, SavedSession } from "@/lib/storage/session-store";
import { savedWork } from "@/lib/storage/browser-store";

export default function FormPage() {
  return (
    <Suspense>
      <AppScreen wide>{(language) => <SavedForm key="form" language={language} />}</AppScreen>
    </Suspense>
  );
}

function SavedForm({ language }: { language: Parameters<typeof FormFiller>[0]["language"] }) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [saved, setSaved] = useState<SavedSession<FormData> | null>(null);

  useEffect(() => {
    const found = savedWork().get(id);
    if (found?.data.mode === "form") setSaved(found as SavedSession<FormData>);
    else router.replace("/form");
  }, [id, router]);

  return saved && <FormFiller saved={saved} language={language} />;
}
