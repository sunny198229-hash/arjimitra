"use client";

import { Suspense } from "react";
import { AppScreen } from "@/components/AppScreen";
import { WriteLetter } from "@/components/WriteLetter";

export default function Page() {
  return (
    <Suspense>
      <AppScreen>{(language) => <WriteLetter language={language} />}</AppScreen>
    </Suspense>
  );
}
