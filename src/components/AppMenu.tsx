"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ClockIcon, CloseIcon, FileIcon, FormIcon, HomeIcon, MenuIcon, PenIcon, PersonIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { SAVED_KINDS, SavedStatus } from "./SavedItem";
import { useSession } from "./SessionProvider";
import { useSaved } from "./useSaved";

const LINKS = [
  { href: "/", label: "navHome", Icon: HomeIcon },
  { href: "/understand", label: "paperTitle", Icon: FileIcon },
  { href: "/form", label: "formTitle", Icon: FormIcon },
  { href: "/letter", label: "writeLetter", Icon: PenIcon },
  { href: "/history", label: "history", Icon: ClockIcon },
  { href: "/login", label: "profiles", Icon: PersonIcon },
] as const;

export const isOpen = (href: string, path: string) => path === href || (href !== "/" && path.startsWith(`${href}/`));

/** The menu button and the panel that slides over the page. */
export function AppMenu({ className }: { className: string }) {
  const { t } = useLanguage();
  const { update } = useSession();
  const { sessions } = useSaved();
  const path = usePathname();
  const panel = useRef<HTMLDialogElement>(null);
  const close = () => panel.current?.close();

  // A tap beside the panel closes it. The button inside and Escape do too.
  useEffect(() => {
    const node = panel.current;
    const tap = (event: MouseEvent) => event.target === node && node?.close();
    node?.addEventListener("click", tap);
    return () => node?.removeEventListener("click", tap);
  }, []);

  return (
    <>
      <button type="button" aria-label={t("openMenu")} aria-haspopup="dialog" onClick={() => panel.current?.showModal()} className={className}>
        <MenuIcon />
      </button>
      <dialog
        ref={panel}
        aria-label={t("openMenu")}
        className="menu-panel my-0 ms-0 me-auto h-dvh max-h-none w-[min(20rem,86vw)] max-w-none overflow-y-auto bg-white p-0 text-ink backdrop:bg-ink/60"
      >
        <div className="flex min-h-full flex-col p-3">
          <div className="flex items-center justify-between">
            <span className="px-3 text-xl font-bold text-leaf">ArjiMitra</span>
            <button type="button" aria-label={t("closeMenu")} onClick={close} className="flex size-12 items-center justify-center rounded-full text-leaf active:bg-counter">
              <CloseIcon />
            </button>
          </div>
          <nav className="mt-2">
            <ul className="space-y-1">
              {LINKS.map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isOpen(href, path) ? "page" : undefined}
                    onClick={() => {
                      update({ letterStart: null });
                      close();
                    }}
                    className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-counter aria-[current]:bg-leaf aria-[current]:text-white"
                  >
                    <Icon />
                    <span className="min-w-0 flex-1">{t(label)}</span>
                    {href === "/history" && sessions.length > 0 && (
                      <span data-saved-count className="rounded-full bg-marigold px-2 text-sm font-bold text-ink tabular-nums">
                        {sessions.length}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {sessions.length > 0 && (
            <section className="mt-5 border-t border-line pt-4">
              <h2 className="px-3 text-sm font-bold text-muted">{t("recentWork")}</h2>
              <ul className="mt-1">
                {sessions.slice(0, 3).map((session) => {
                  const { path: base, Icon } = SAVED_KINDS[session.data.mode];
                  return (
                    <li key={session.id}>
                      <Link href={`${base}/${session.id}`} onClick={close} className="flex min-h-12 items-center gap-3 rounded-xl px-3 py-1 text-base hover:bg-counter">
                        <span className="text-leaf">
                          <Icon size={20} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate" dir="auto">
                            {session.title}
                          </span>
                          <span className="block text-sm leading-tight">
                            <SavedStatus session={session} />
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <p className="mt-auto px-3 pt-6 text-sm text-muted">{t("savedLocally")}</p>
        </div>
      </dialog>
    </>
  );
}
