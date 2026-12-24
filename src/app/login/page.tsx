"use client";

import { useRouter } from "next/navigation";
import { AppScreen } from "@/components/AppScreen";
import { Emoji } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { useSession } from "@/components/SessionProvider";
import { useSaved } from "@/components/useSaved";
import { DEMO_PROFILE_IDS, DEMO_PROFILES, type DemoProfile } from "@/lib/demo-profiles";
import { openProfile } from "@/lib/storage/browser-store";

export default function ProfilesPage() {
  return <AppScreen>{() => <Profiles />}</AppScreen>;
}

/** One tap opens a demo profile. */
function Profiles() {
  const { t, chooseLanguage } = useLanguage();
  const { update } = useSession();
  const { profile: current } = useSaved();
  const router = useRouter();

  async function open(profile: DemoProfile | null) {
    openProfile(profile);
    update({ paper: null, letterStart: null });
    if (profile) await chooseLanguage(DEMO_PROFILES[profile].language);
    router.push(profile && profile !== "judge" ? "/history" : "/");
  }

  const card = "min-h-20 w-full rounded-xl border-2 border-line bg-white p-4 text-start shadow-sm hover:border-leaf active:bg-counter aria-pressed:border-marigold aria-pressed:bg-amber-50";
  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">
        <Emoji>👤</Emoji> {t("profiles")}
      </h1>
      <p className="mt-2 text-lg">{t("profilesNote")}</p>
      <ul className="mt-5 space-y-3">
        {DEMO_PROFILE_IDS.map((id) => (
          <li key={id}>
            <button type="button" data-profile={id} aria-pressed={current === id} onClick={() => void open(id)} className={card}>
              <span translate="no" className="block text-xl font-bold text-leaf">{DEMO_PROFILES[id].name}</span>
              <span className="block text-muted">{t(`profile_${id}`)}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" data-profile="guest" aria-pressed={current === null} onClick={() => void open(null)} className={card}>
            <span className="block text-xl font-bold text-leaf">{t("guest")}</span>
            <span className="block text-muted">{t("useAsGuest")}</span>
          </button>
        </li>
      </ul>
      <p className="mt-6 text-base text-muted">{t("savedLocally")}</p>
    </>
  );
}
