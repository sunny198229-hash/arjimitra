"use client";

import { useEffect } from "react";

/** Lets saved work open without a connection. Off during development, where files change all the time. */
export function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
