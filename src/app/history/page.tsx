"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppScreen, ErrorMessage } from "@/components/AppScreen";
import { BottomNav } from "@/components/BottomNav";
import { FileIcon, FormIcon, PenIcon } from "@/components/icons";
import { useLanguage } from "@/components/LanguageProvider";
import { getLanguage, type LanguageCode } from "@/config/languages";
import { DEMO_PROFILES, type DemoProfile } from "@/lib/demo-profiles";
import { formProgress } from "@/lib/form-values";
import { currentAccount, currentProfile, keepsWork, savedWork, setKeepsWork, signOut, syncAccount } from "@/lib/storage/browser-store";
import type { SavedSession } from "@/lib/storage/session-store";

export default function HistoryPage() {
  return <AppScreen>{(language) => <History language={language} />}</AppScreen>;
}

const MODES = {
  paper: { path: "/understand", Icon: FileIcon },
  form: { path: "/form", Icon: FormIcon },
  letter: { path: "/letter", Icon: PenIcon },
};

const LINK = "min-h-12 px-2 font-bold text-leaf underline";

function History({ language }: { language: LanguageCode }) {
  const { t } = useLanguage();
  const [saved, setSaved] = useState<SavedSession[]>([]);
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  const [keep, setKeep] = useState(false);
  const [account, setAccount] = useState(false);
  const [offline, setOffline] = useState(false);
  const [midnight] = useState(() => new Date().setHours(0, 0, 0, 0));
  const [search, setSearch] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  /** The ID of the work about to be deleted, or "all" */
  const [deleting, setDeleting] = useState<string | null>(null);

  function refresh() {
    setSaved(savedWork().list());
    setProfile(currentProfile());
    setKeep(keepsWork());
    setAccount(Boolean(currentAccount()));
    setRenaming(null);
    setDeleting(null);
  }
  useEffect(() => {
    refresh();
    if (currentAccount()) void syncAccount().then(refresh);
  }, []);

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
          {t("back")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="pb-20">
      <h1 className="mt-4 text-2xl font-bold">{t("history")}</h1>
      {profile ? (
        <p className="mt-2">
          {DEMO_PROFILES[profile].name} · {t("profiles")}
        </p>
      ) : account ? (
        <div className="mt-3 rounded-xl border border-line bg-white p-4">
          <p>{t("accountOn")}</p>
          <button
            type="button"
            onClick={async () => {
              setOffline(!(await signOut()));
              refresh();
            }}
            className={LINK}
          >
            {t("signOut")}
          </button>
          <ErrorMessage code={offline ? "offline" : null} />
        </div>
      ) : (
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-line bg-white p-4">
          <input
            id="keep-work"
            type="checkbox"
            checked={keep}
            onChange={(event) => {
              setKeepsWork(event.target.checked);
              refresh();
            }}
            className="mt-1 size-6 shrink-0 accent-leaf"
          />
          <label htmlFor="keep-work">
            <span className="block text-lg font-bold">{t("keepWork")}</span>
            <span className="block text-base text-muted">{t(keep ? "keepOn" : "keepOff")}</span>
          </label>
        </div>
      )}
      <Link href="/login" className={`mt-1 inline-flex items-center ${LINK}`}>
        {t("profiles")}
      </Link>

      {saved.length === 0 ? (
        <p className="mt-6 text-xl">{t("nothingSaved")}</p>
      ) : (
        <>
          <label className="mt-4 block font-semibold">
            {t("searchSaved")}
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className="mt-1 block min-h-12 w-full rounded-xl border-2 border-line bg-white px-3 text-lg" />
          </label>
          {groups.map(
            ({ label, items }) =>
              items.length > 0 && (
                <section key={label} className="mt-6">
                  <h2 className="font-bold text-muted">{label}</h2>
                  <ul className="mt-2 space-y-3">
                    {items.map((session) => {
                      const { path, Icon } = MODES[session.data.mode];
                      return (
                        <li key={session.id} className="rounded-xl border border-line bg-white p-4">
                          <Link href={`${path}/${session.id}`} className="flex items-start gap-3">
                            <span className="text-leaf">
                              <Icon size={28} />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-lg leading-snug font-bold break-words">{session.title}</span>
                              <span className="mt-1 flex flex-wrap items-center gap-x-3 text-base text-muted">
                                <Status session={session} />
                                <span lang={session.language}>{getLanguage(session.language).nativeName}</span>
                                <time dateTime={new Date(session.updatedAt).toISOString()}>{ago(session.updatedAt, language)}</time>
                              </span>
                            </span>
                          </Link>
                          {renaming?.id === session.id ? (
                            <form
                              onSubmit={(event) => {
                                event.preventDefault();
                                savedWork().rename(session.id, renaming.title);
                                refresh();
                              }}
                              className="mt-3 flex gap-2"
                            >
                              <input aria-label={t("rename")} value={renaming.title} maxLength={80} onChange={(event) => setRenaming({ id: session.id, title: event.target.value })} className="min-h-12 min-w-0 flex-1 rounded-lg border-2 border-line px-2" />
                              <button type="submit" className={LINK}>
                                {t("saveName")}
                              </button>
                            </form>
                          ) : deleting === session.id ? (
                            sure(() => {
                              savedWork().remove(session.id);
                              refresh();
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
              refresh();
            })
          ) : (
            <button type="button" onClick={() => setDeleting("all")} className="mt-8 min-h-14 w-full rounded-xl border-2 border-alert bg-white px-3 text-lg font-bold text-alert">
              {t("deleteAll")}
            </button>
          )}
        </>
      )}
      <BottomNav />
    </div>
  );
}

function Status({ session: { data } }: { session: SavedSession }) {
  const { t } = useLanguage();
  if (data.mode === "paper") return data.explanation.scam.length > 0 && <strong className="text-alert">{t("scamFlagged")} ⚠</strong>;
  if (data.mode === "letter") return null;
  const { filled, total, state } = formProgress(data.form.fields, data.values, data.visited);
  return (
    <strong className={state === "complete" ? "text-emerald-800" : "text-amber-800"}>
      <span dir="ltr">
        {filled}/{total}
      </span>{" "}
      {state === "complete" ? "✓" : ""}
    </strong>
  );
}

function ago(time: number, language: LanguageCode): string {
  const minutes = Math.round((time - Date.now()) / 60_000);
  const format = new Intl.RelativeTimeFormat([language, "en-IN"], { numeric: "auto" });
  if (minutes > -60) return format.format(minutes, "minute");
  if (minutes > -24 * 60) return format.format(Math.round(minutes / 60), "hour");
  return format.format(Math.round(minutes / 60 / 24), "day");
}
