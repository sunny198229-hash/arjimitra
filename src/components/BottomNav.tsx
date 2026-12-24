"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isOpen } from "./AppMenu";
import { ClockIcon, FileIcon, FormIcon, HomeIcon, PenIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSession } from "./SessionProvider";

const ITEMS = [
  { href: "/", label: "navHome", Icon: HomeIcon },
  { href: "/understand", label: "navPaper", Icon: FileIcon },
  { href: "/form", label: "navForm", Icon: FormIcon },
  { href: "/letter", label: "navLetter", Icon: PenIcon },
  { href: "/history", label: "navSaved", Icon: ClockIcon },
] as const;

/** The main parts of the app, for phones. */
export function BottomNav() {
  const { t } = useLanguage();
  const { update } = useSession();
  const path = usePathname();
  return (
    <nav data-bottom-nav className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid h-16 grid-cols-5">
        {ITEMS.map(({ href, label, Icon }) => (
          <li key={href} className="min-w-0">
            <Link
              href={href}
              aria-current={isOpen(href, path) ? "page" : undefined}
              onClick={() => update({ letterStart: null })}
              className="flex h-full flex-col items-center justify-center gap-0.5 px-0.5 text-center text-xs leading-tight font-semibold text-muted aria-[current]:text-leaf"
            >
              <Icon />
              <span className="max-w-full truncate">{t(label)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
