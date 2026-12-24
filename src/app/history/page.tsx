"use client";

import Link from "next/link";
import { useState } from "react";
import { AppScreen } from "@/components/AppScreen";
import { Emoji } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { SAVED_KINDS, SavedStatus } from "@/components/SavedItem";
import { useSaved } from "@/components/useSaved";
import { getLanguage, langTag, type LanguageCode } from "@/config/languages";
import { DEMO_PROFILES } from "@/lib/demo-profiles";
import { savedWork, setKeepsWork } from "@/lib/storage/browser-store";

export default function HistoryPage() {
  return <AppScreen>{(language) => <History language={language} />}</AppScreen>;
}

const LINK = "min-h-12 px-2 font-bold text-leaf underline";

function History({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const { sessions: saved, profile, keep, ready } = useSaved();
  const [midnight] = useState(() => new Date().setHours(0, 0, 0, 0));
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  /** The ID of the work about to be deleted, or "all" */
  const [deleting, setDeleting] = useState<string | null>(null);

  const found = saved.filter((s) => s.title.toLowerCase().includes(search.trim().toLowerCase()));
  const groups = [
    { label: t("today"), items: found.filter((s) => s.updatedAt >= midnight) },
    { label: t("earlier"), items: found.filter((s) => s.updatedAt < midnight) },
  ];

  const sure = (onYes: () => void) => (
    <div role="alert" className="mt-3 rounded-lg border-2 border-alert p-3">
      <p className="font-semibold">{t("deleteSure")}</p>
      <div className="mt-2 flex gap-3">
        <button type="button" onClick={onYes} className="min-h-12 rounded-lg bg-alert px-4 font-bold text-white">
          {t("deleteSaved")}
        </button>
        <button type="button" onClick={() => setDeleting(null)} className={LINK}>
          {t("cancel")}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <h1 className="mt-4 text-2xl font-bold">
        <Emoji>💾</Emoji> {t("history")}
      </h1>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 rounded-xl border border-line bg-white px-4 py-2">
        <p data-active-profile>
          {t("activeProfile")}: <strong translate="no">{profile ? DEMO_PROFILES[profile].name : t("guest")}</strong>
        </p>
        <Link href="/login" className={`inline-flex items-center ${LINK}`}>
          {t("switchProfile")}
        </Link>
      </div>
      {profile ? (
        <p className="mt-3 text-base text-muted">{t("savedLocally")}</p>
      ) : (
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-line bg-white p-4">
          <input id="keep-work" type="checkbox" checked={keep} onChange={(event) => setKeepsWork(event.target.checked)} className="mt-1 size-6 shrink-0 accent-leaf" />
          <label htmlFor="keep-work">
            <span className="block text-lg font-bold">{t("keepWork")}</span>
            <span className="block text-base text-muted">{t(keep ? "keepOn" : "keepOff")}</span>
          </label>
        </div>
      )}

      {!ready ? null : saved.length === 0 ? (
        <p className="mt-6 text-xl">{t("nothingSaved")}</p>
      ) : (
        <>
          <label className="mt-4 block font-semibold">
            {t("searchSaved")}
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className="mt-1 block min-h-12 w-full rounded-xl border-2 border-stone-400 bg-white px-3 text-lg" />
          </label>
          {groups.map(
            ({ label, items }) =>
              items.length > 0 && (
                <section key={label} className="mt-6">
                  <h2 className="font-bold text-muted">{label}</h2>
                  <ul className="mt-2 space-y-3">
                    {items.map((session) => {
                      const { path, Icon } = SAVED_KINDS[session.data.mode];
                      return (
                        <li key={session.id} className="rounded-xl border border-line bg-white p-4">
                          <Link href={`${path}/${session.id}`} className="flex items-start gap-3">
                            <span className="text-leaf">
                              <Icon size={28} />
                            </span>
                            <span className="min-w-0">
                              <span translate="no" className="block text-lg leading-snug font-bold break-words">{session.title}</span>
                              <span className="mt-1 flex flex-wrap items-center gap-x-3 text-base text-muted">
                                <SavedStatus session={session} />
                                <span lang={langTag(session.language)}>{getLanguage(session.language).nativeName}</span>
                                <time dateTime={new Date(session.updatedAt).toISOString()}>{ago(session.updatedAt, language)}</time>
                              </span>
                            </span>
                          </Link>
                          {renaming?.id === session.id ? (
                            <form
                              onSubmit={(event) => {
                                event.preventDefault();
                                savedWork().rename(session.id, renaming.title);
                                setRenaming(null);
                              }}
                              className="mt-3 flex flex-wrap items-center gap-2"
                            >
                              <input
                                aria-label={t("rename")}
                                value={renaming.title}
                                maxLength={80}
                                ref={focusOnce}
                                onChange={(event) => setRenaming({ id: session.id, title: event.target.value })}
                                onKeyDown={(event) => event.key === "Escape" && setRenaming(null)}
                                className="min-h-12 w-full min-w-0 rounded-lg border-2 border-stone-400 px-2 sm:w-auto sm:flex-1"
                              />
                              <button type="submit" className={LINK}>
                                {t("saveName")}
                              </button>
                              <button type="button" onClick={() => setRenaming(null)} className={LINK}>
                                {t("cancel")}
                              </button>
                            </form>
                          ) : deleting === session.id ? (
                            sure(() => {
                              savedWork().remove(session.id);
                              setDeleting(null);
                            })
                          ) : (
                            <div className="mt-1 flex flex-wrap gap-x-2">
                              <Link href={`${path}/${session.id}`} className={`inline-flex items-center ${LINK}`}>
                                {t("openSaved")}
                              </Link>
                              <button type="button" onClick={() => setRenaming({ id: session.id, title: session.title })} className={LINK}>
                                {t("rename")}
                              </button>
                              <button type="button" onClick={() => setDeleting(session.id)} className={LINK}>
                                {t("deleteSaved")}
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ),
          )}
          {deleting === "all" ? (
            sure(() => {
              savedWork().replace([]);
              setDeleting(null);
            })
          ) : (
            <button type="button" onClick={() => setDeleting("all")} className="mt-8 min-h-14 w-full rounded-xl border-2 border-alert bg-white px-3 text-lg font-bold text-alert">
              {t("deleteAll")}
            </button>
          )}
        </>
      )}
    </>
  );
}

/** Opens the keyboard when renaming starts. */
const focusOnce = (input: HTMLInputElement | null) => input?.focus();

/** Chrome does not know how these two languages say it. */
const AGO: Partial<Record<LanguageCode, Record<"minute" | "hour" | "day", string>>> = {
  "od-IN": { minute: "{n} ମିନିଟ୍ ପୂର୍ବେ", hour: "{n} ଘଣ୍ଟା ପୂର୍ବେ", day: "{n} ଦିନ ପୂର୍ବେ" },
  "as-IN": { minute: "{n} মিনিট আগতে", hour: "{n} ঘণ্টা আগতে", day: "{n} দিন আগতে" },
};

function ago(time: number, language: LanguageCode): string {
  const minutes = Math.round((time - Date.now()) / 60_000);
  const own = AGO[language];
  if (own) {
    const unit = minutes > -60 ? "minute" : minutes > -24 * 60 ? "hour" : "day";
    return own[unit].replace("{n}", String(Math.abs(Math.round(minutes / { minute: 1, hour: 60, day: 1440 }[unit]))));
  }
  const format = new Intl.RelativeTimeFormat([langTag(language), "en-IN"], { numeric: "auto" });
  if (minutes > -60) return format.format(minutes, "minute");
  if (minutes > -24 * 60) return format.format(Math.round(minutes / 60), "hour");
  return format.format(Math.round(minutes / 60 / 24), "day");
}
