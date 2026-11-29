import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing | Parrel",
  description: "Plans and pricing for sellers on Parrel.",
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
