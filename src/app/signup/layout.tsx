import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create an account | Parrel",
  description: "Join Parrel to shop, sell and share fashion.",
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
