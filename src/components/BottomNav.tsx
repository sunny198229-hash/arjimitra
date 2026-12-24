"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClockIcon, FileIcon, FormIcon, HomeIcon, PenIcon } from "./icons";
import { useLanguage } from "./LanguageProvider";
import { useSession } from "./SessionProvider";

const ITEMS = [
  { href: "/", label: "navHome", Icon: HomeIcon },
  { href: "/understand", label: "navPaper", Icon: FileIcon },
  { href: "/form", label: "navForm", Icon: FormIcon },
  { href: "/letter", label: "navLetter", Icon: PenIcon },
  { href: "/history", label: "history", Icon: ClockIcon },
] as const;

/** The main parts of the app, for phones. */
export function BottomNav() {
  const { t } = useLanguage();
  const { update } = useSession();
  const path = usePathname();
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {ITEMS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? "page" : undefined}
          onClick={() => update({ letterStart: null })}
          className="flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-center text-xs leading-tight font-semibold text-muted aria-[current]:text-leaf"
        >
          <Icon />
          <span className="line-clamp-2 max-w-full break-words">{t(label)}</span>
        </Link>
      ))}
    </nav>
  );
}
