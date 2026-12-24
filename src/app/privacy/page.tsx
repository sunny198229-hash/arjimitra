import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy - ArjiMitra" };

export default function Page() {
  return <LegalPage page="privacy" />;
}
