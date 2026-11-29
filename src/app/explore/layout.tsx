import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Explore | Parrel",
  description: "Find products, stores, posts and people on Parrel.",
};

export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return children;
}
