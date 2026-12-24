"use client";

import { useParams } from "next/navigation";
import { AppScreen } from "@/components/AppScreen";
import { UnderstandPaper } from "@/components/UnderstandPaper";

export default function SavedPage() {
  const { id } = useParams<{ id: string }>();
  return <AppScreen>{(language) => <UnderstandPaper key={id} savedId={id} language={language} />}</AppScreen>;
}
