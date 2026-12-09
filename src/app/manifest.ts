import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Parrel",
    short_name: "Parrel",
    description: "Social commerce platform",
    id: "/",
    scope: "/",
    lang: "en-NG",
    orientation: "portrait",
    categories: ["shopping", "social", "lifestyle"],
    start_url: "/",
    shortcuts: [
      { name: "Explore", short_name: "Explore", url: "/explore" },
      { name: "My orders", short_name: "Orders", url: "/orders" },
      { name: "Saved products", short_name: "Saved", url: "/saved" },
      { name: "Create a post", short_name: "Post", url: "/create" },
    ],
    display: "standalone",
    background_color: "#FBF8F1",
    theme_color: "#FBF8F1",
    // Receives links shared from other apps into the create form
    share_target: {
      action: "/create",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
    icons: [
      { src: "/icons/parrel-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/parrel-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/parrel-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
