import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log in | Parrel",
  description: "Log in to Parrel to shop, sell and share.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
