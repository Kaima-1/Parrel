import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { StoriesProvider } from "@/components/providers/StoriesProvider";
import NavigationState from "@/components/providers/NavigationState";
import PwaRegister from "@/components/providers/PwaRegister";
import ScrollLock from "@/components/providers/ScrollLock";
import "./globals.css";

export const metadata: Metadata = {
  title: "Parrel",
  description: "Social Commerce Platform",
  applicationName: "Parrel",
  appleWebApp: { capable: true, title: "Parrel", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

// Locks pinch zoom like a native app. Desktop browsers ignore these, so only phones and tablets are affected.
export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <StoriesProvider>{children}</StoriesProvider>
          <NavigationState />
          <PwaRegister />
          <ScrollLock />
        </ThemeProvider>
      </body>
    </html>
  );
}