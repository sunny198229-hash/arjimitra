"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppFooter } from "./AppFooter";
import { AppHeader } from "./AppHeader";
import { BottomNav } from "./BottomNav";
import { ConsentDialog } from "./ConsentDialog";
import { SpeechProvider } from "./SpeechProvider";
import { ToastProvider } from "./ToastProvider";

/** The screens that end with the footer. Results and open forms keep the whole screen for the work. */
const WITH_FOOTER = new Set(["/", "/understand", "/form", "/letter", "/history", "/login", "/privacy", "/terms"]);

/** What surrounds every screen: the header, the bottom bar on phones, and the voice. */
export function AppShell({ children }: { children: ReactNode }) {
  // Filling a form needs the whole phone. The menu in the header still leads everywhere.
  const path = usePathname();
  const filling = /^\/form\/./.test(path);
  const footer = WITH_FOOTER.has(path);
  return (
    <SpeechProvider>
      <ToastProvider>
        <div data-app className="flex min-h-[100dvh] flex-col">
          <AppHeader />
          <main className={`min-w-0 flex-1 ${footer ? "min-h-[100dvh]" : filling ? "" : "pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"}`}>{children}</main>
          {footer && <AppFooter />}
          {!filling && <BottomNav />}
        </div>
      </ToastProvider>
      <ConsentDialog />
    </SpeechProvider>
  );
}
