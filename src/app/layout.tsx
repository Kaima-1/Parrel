import type { Metadata } from "next";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { StoriesProvider } from "@/components/providers/StoriesProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "StyleSphere",
  description: "Social Commerce Platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <StoriesProvider>{children}</StoriesProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}