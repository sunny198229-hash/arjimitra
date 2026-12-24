import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ArjiMitra",
    short_name: "ArjiMitra",
    description: "Speak in your language. Get help with papers, forms and letters.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f7f3",
    theme_color: "#0f5c4a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
