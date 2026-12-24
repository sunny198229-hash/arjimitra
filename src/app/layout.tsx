import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/LanguageProvider";
import { OfflineSupport } from "@/components/OfflineSupport";
import { SessionProvider } from "@/components/SessionProvider";
import { SettingsProvider } from "@/components/SettingsProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "ArjiMitra",
  description: "Speak in your language. Get help with papers, forms and letters.",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "ArjiMitra", statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1e2a69" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" dir="ltr" suppressHydrationWarning>
      <body>
        <LanguageProvider>
          <SessionProvider>
            <SettingsProvider>
              <main className="min-h-dvh">{children}</main>
            </SettingsProvider>
          </SessionProvider>
        </LanguageProvider>
        <OfflineSupport />
      </body>
    </html>
  );
}
