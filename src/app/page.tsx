"use client";

import { AppScreen } from "@/components/AppScreen";
import { Home } from "@/components/Home";

export default function HomePage() {
  return <AppScreen instant>{(language) => <Home language={language} />}</AppScreen>;
}
