"use client";

import { useParams } from "next/navigation";
import { AppScreen } from "@/components/AppScreen";
import { WriteLetter } from "@/components/WriteLetter";

export default function SavedPage() {
  const { id } = useParams<{ id: string }>();
  return <AppScreen>{(language) => <WriteLetter key={id} savedId={id} language={language} />}</AppScreen>;
}
