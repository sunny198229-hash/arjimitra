"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

  // The browser's own Back button changes the screen too.
  useEffect(() => setOpen(false), [path]);

  // While the panel is open, only the panel can be scrolled, reached or read out.
  useEffect(() => {
    if (!open) return;
    const page = document.querySelector("[data-app]");
    const opener = button.current;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.body.style.overflow = "hidden";
    page?.setAttribute("inert", "");
    panel.current?.focus();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      page?.removeAttribute("inert");
      window.removeEventListener("keydown", onKey);
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <>
      <button ref={button} type="button" aria-label={t("openMenu")} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={className}>
        <MenuIcon />
      </button>
      {open && createPortal(menu(), document.body)}
    </>
  );

  // Drawn directly in the page body, so that no scrolled or sticky parent can cut it.
  function menu() {
    return (
      <div className="no-print fixed inset-0 z-50">
        <button type="button" data-backdrop aria-hidden="true" tabIndex={-1} onClick={close} className="absolute inset-0 size-full cursor-default bg-black/40" />
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-label={t("openMenu")}
          tabIndex={-1}
          className="menu-panel fixed top-0 bottom-0 left-0 h-[100dvh] w-72 max-w-[85vw] overflow-y-auto bg-white text-ink shadow-2xl outline-none rtl:right-0 rtl:left-auto"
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
                            <span translate="no" className="block truncate" dir="auto">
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
            <div className="mt-auto pt-6">
              <p className="px-3 text-sm text-muted">{t("savedLocally")}</p>
              <div className="mt-1 flex flex-wrap text-base text-leaf">
                <Link href="/privacy" onClick={close} className="flex min-h-11 items-center px-3 underline underline-offset-4">
                  {t("privacyShort")}
                </Link>
                <Link href="/terms" onClick={close} className="flex min-h-11 items-center px-3 underline underline-offset-4">
                  {t("termsShort")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
