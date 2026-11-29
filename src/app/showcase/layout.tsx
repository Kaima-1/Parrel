import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Showcase | Parrel",
  description: "Featured stores and products on Parrel.",
};

export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
