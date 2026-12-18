import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Workout DB",
    short_name: "WorkoutDB",
    description: "トレーニング記録アプリ",
    start_url: "/",
    display: "standalone",
    background_color: "#0f0f10",
    theme_color: "#7c5cfc",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
