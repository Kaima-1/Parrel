import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Parrel",
    short_name: "Parrel",
    description: "Social commerce platform",
    start_url: "/",
    display: "standalone",
    background_color: "#5a001e",
    theme_color: "#5a001e",
    icons: [
      { src: "/icons/parrel-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/parrel-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/parrel-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
