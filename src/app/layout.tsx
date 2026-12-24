import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SessionProvider } from "@/components/SessionProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "ArjiMitra",
  description: "Speak in your language. Get help with papers, forms and letters.",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f5c4a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" dir="ltr" suppressHydrationWarning>
      <body>
        <LanguageProvider>
          <SessionProvider>
            <main className="mx-auto min-h-dvh w-full max-w-md px-4 pt-5 pb-10">{children}</main>
          </SessionProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
