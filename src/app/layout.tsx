import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { StoriesProvider } from "@/components/providers/StoriesProvider";
import NavigationState from "@/components/providers/NavigationState";
import PwaRegister from "@/components/providers/PwaRegister";
import ScrollLock from "@/components/providers/ScrollLock";
import ToastHost from "@/components/ui/ToastHost";
import ConfirmHost from "@/components/ui/ConfirmHost";
import CartToastHost from "@/components/ui/CartToastHost";
import ErrorReporter from "@/components/system/ErrorReporter";
import ReferralClaim from "@/components/system/ReferralClaim";
import "./globals.css";

export const metadata: Metadata = {
  title: "Parrel",
  description: "Social Commerce Platform",
  applicationName: "Parrel",
  appleWebApp: { capable: true, title: "Parrel", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/favicon.ico" }, { url: "/icons/parrel-192.png", sizes: "192x192", type: "image/png" }], apple: [{ url: "/icons/parrel-180.png", sizes: "180x180", type: "image/png" }] },
};

// Locks pinch zoom like a native app. Desktop browsers ignore these, so only phones and tablets are affected.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF8F1" },
    { media: "(prefers-color-scheme: dark)", color: "#000017" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before the first paint, so there is no flash of the wrong colours */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("ui-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.add(d?"dark":"light");r.style.colorScheme=d?"dark":"light";}catch(e){}` }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <StoriesProvider>{children}</StoriesProvider>
          <NavigationState />
          <PwaRegister />
          <ScrollLock />
          <ConfirmHost />
          <CartToastHost />
          <ToastHost />
          <ErrorReporter />
          <ReferralClaim />
        </ThemeProvider>
      </body>
    </html>
  );
}