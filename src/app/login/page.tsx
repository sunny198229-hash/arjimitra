"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AccountForm } from "@/components/AccountForm";
import { useLanguage } from "@/components/LanguageProvider";
import { useSession } from "@/components/SessionProvider";
import { DEMO_PROFILE_IDS, DEMO_PROFILES, type DemoProfile } from "@/lib/demo-profiles";
import { openProfile } from "@/lib/storage/browser-store";

/** One tap opens a demo profile. This works before a language is chosen. */
export default function ProfilesPage() {
  const { t, chooseLanguage } = useLanguage();
  const { update } = useSession();
  const router = useRouter();

  async function open(profile: DemoProfile | null) {
    openProfile(profile);
    update({ paper: null, letterStart: null });
    if (profile) await chooseLanguage(DEMO_PROFILES[profile].language);
    router.push(profile && profile !== "judge" ? "/history" : "/");
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 pt-5 pb-10">
      <Link href="/" className="inline-flex min-h-12 items-center gap-2 font-bold text-leaf">
        <span aria-hidden="true" className="inline-block rtl:rotate-180">
          ←
        </span>
        ArjiMitra
      </Link>
      <h1 className="mt-3 text-2xl font-bold">{t("profiles")}</h1>
      <p className="mt-2 text-lg">{t("profilesNote")}</p>
      <ul className="mt-5 space-y-3">
        {DEMO_PROFILE_IDS.map((id) => (
          <li key={id}>
            <button type="button" data-profile={id} onClick={() => void open(id)} className="min-h-20 w-full rounded-xl border-2 border-leaf bg-white p-4 text-start active:bg-counter">
              <span className="block text-xl font-bold text-leaf">{DEMO_PROFILES[id].name}</span>
              <span className="block text-muted">{DEMO_PROFILES[id].place}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => void open(null)} className="mt-5 min-h-14 w-full font-bold text-leaf underline">
        {t("useAsGuest")}
      </button>
      <AccountForm
        onOpen={() => {
          update({ paper: null, letterStart: null });
          router.push("/history");
        }}
      />
    </div>
  );
}
