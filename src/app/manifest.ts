import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Catholic Youth Organisation of Nigeria",
    short_name: "CYON",
    description: "The Catholic Youth Organisation of Nigeria: profiles, groups, news, events, prayer and the rosary for young Catholics in every parish.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#0D7A36",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Pray the rosary", url: "/rosary", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  };
}
