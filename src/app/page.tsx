"use client";

import { AppScreen } from "@/components/AppScreen";
import { Home } from "@/components/Home";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useLanguage } from "@/components/LanguageProvider";

/** The home screen. The first visit starts with choosing a language. */
export default function HomePage() {
  const { language, ready } = useLanguage();
  if (!ready) return null;
  if (!language) return <LanguagePicker />;
  return <AppScreen>{(chosen) => <Home language={chosen} />}</AppScreen>;
}
