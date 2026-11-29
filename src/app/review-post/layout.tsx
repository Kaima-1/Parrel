import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Share a review post | Parrel",
  robots: { index: false, follow: false },
};

export default function ReviewPostLayout({ children }: { children: React.ReactNode }) {
  return children;
}
