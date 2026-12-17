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
import ConnectionBanner from "@/components/system/ConnectionBanner";
import ViewportSync from "@/components/system/ViewportSync";
import ChatAlerts from "@/components/system/ChatAlerts";
import PresenceBeacon from "@/components/system/PresenceBeacon";
import SeenTracker from "@/components/system/SeenTracker";
import TabRowBehavior from "@/components/system/TabRowBehavior";
import HapticsHost from "@/components/system/HapticsHost";
import PressPrefetch from "@/components/system/PressPrefetch";
import SiteNotice from "@/components/system/SiteNotice";
import EdgeSwipeBack from "@/components/system/EdgeSwipeBack";
import "./globals.css";

// Allows the shell's client hooks to render at request time; pages still keep their state via Cache Components
export const instant = false;

const originOf = (u?: string) => { try { return u ? new URL(u).origin : null; } catch { return null; } };
const API_ORIGIN = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL);
const FILES_ORIGIN = originOf(process.env.R2_PUBLIC_URL);

// iOS shows this picture while the installed app starts, so it should match the first screen instead of a white flash
const SPLASH: [number, number, number, "portrait" | "landscape", string][] = [
  [430, 932, 3, "portrait", "iphone-430x932@3"],
  [393, 852, 3, "portrait", "iphone-393x852@3"],
  [428, 926, 3, "portrait", "iphone-428x926@3"],
  [390, 844, 3, "portrait", "iphone-390x844@3"],
  [375, 812, 3, "portrait", "iphone-375x812@3"],
  [414, 896, 3, "portrait", "iphone-414x896@3"],
  [414, 896, 2, "portrait", "iphone-414x896@2"],
  [375, 667, 2, "portrait", "iphone-375x667@2"],
  [1024, 1366, 2, "portrait", "ipad-1024x1366@2"],
  [820, 1180, 2, "portrait", "ipad-820x1180@2"],
  [810, 1080, 2, "portrait", "ipad-810x1080@2"],
  [744, 1133, 2, "portrait", "ipad-744x1133@2"],
  [1024, 1366, 2, "landscape", "ipad-1024x1366@2-landscape"],
  [820, 1180, 2, "landscape", "ipad-820x1180@2-landscape"],
];

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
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
        {/* Opens the connection to the database and the picture storage early, so the first screen loads sooner on a slow network */}
        {API_ORIGIN && <link rel="preconnect" href={API_ORIGIN} crossOrigin="" />}
        {FILES_ORIGIN && <link rel="preconnect" href={FILES_ORIGIN} crossOrigin="" />}
        {SPLASH.map(([w, h, dpr, orientation, file]) => (
          <link
            key={file}
            rel="apple-touch-startup-image"
            href={`/splash/${file}.png`}
            media={`(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: ${orientation})`}
          />
        ))}
        {/* Applies the saved theme before the first paint, so there is no flash of the wrong colours */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("ui-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.add(d?"dark":"light");r.style.colorScheme=d?"dark":"light";}catch(e){}` }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <StoriesProvider>{children}</StoriesProvider>
          <NavigationState />
          <PwaRegister />
          <EdgeSwipeBack />
          <ScrollLock />
          <ConfirmHost />
          <CartToastHost />
          <ToastHost />
          <ErrorReporter />
          <ReferralClaim />
          <ViewportSync />
          <ConnectionBanner />
          <ChatAlerts />
          <PresenceBeacon />
          <TabRowBehavior />
          <SeenTracker />
          <HapticsHost />
          <PressPrefetch />
          <SiteNotice />
        </ThemeProvider>
      </body>
    </html>
  );
}