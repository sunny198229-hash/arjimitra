"use client";

import { Suspense } from "react";
import { AppScreen } from "@/components/AppScreen";
import { UnderstandPaper } from "@/components/UnderstandPaper";

export default function Page() {
  return (
    <Suspense>
      <AppScreen>{(language) => <UnderstandPaper language={language} />}</AppScreen>
    </Suspense>
  );
}
