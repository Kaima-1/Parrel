import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Open your store | Parrel",
  robots: { index: false, follow: false },
};

export default function StoreCreateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
