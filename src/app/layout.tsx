import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { LanguageProvider } from "@/components/LanguageProvider";
import { NavHistoryProvider } from "@/components/NavHistoryProvider";
import { OfflineSupport } from "@/components/OfflineSupport";
import { SessionProvider } from "@/components/SessionProvider";
import "./globals.css";

// Only Latin letters are downloaded. The phone's own fonts already cover the Indian scripts.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "ArjiMitra",
  description: "Speak in your language. Get help with papers, forms and letters.",
  manifest: "/manifest.json",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "ArjiMitra", statusBarStyle: "default" },
};

// Screens open at their top, not where the browser left them. Pages arrive in English. For anyone who chose another language, this hides them for the moment it takes to switch.
const BEFORE_PAINT = `try{history.scrollRestoration="manual"}catch(e){}try{var l=localStorage.getItem("arjimitra.language"),d=document.documentElement;if(l&&l!="en-IN"){d.dataset.loading="";if(l=="ur-IN")d.dir="rtl";setTimeout(function(){delete d.dataset.loading},4000)}}catch(e){}`;

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1e2a69" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" dir="ltr" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BEFORE_PAINT }} />
      </head>
      <body>
        <LanguageProvider>
          <SessionProvider>
            <NavHistoryProvider>
              <AppShell>{children}</AppShell>
            </NavHistoryProvider>
          </SessionProvider>
        </LanguageProvider>
        <OfflineSupport />
      </body>
    </html>
  );
}
