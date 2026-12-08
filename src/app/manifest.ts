import type { MetadataRoute } from "next";

// The site as an app on the home screen. Invitations have manifests of their own (i/[slug]/manifest).
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Browsers know an installed app by its id. Without one they take start_url, and changing that
    // later would make the site another app for everyone who installed it.
    id: "/",
    name: "Taran Taran",
    short_name: "Taran",
    description: "Wedding marketplace in Armenia",
    // The proxy sends "/" on to the visitor's language, as it does in the browser.
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
