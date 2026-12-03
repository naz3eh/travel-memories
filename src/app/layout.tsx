import type { Metadata } from "next";
import "./globals.css";
import { PassportProvider } from "@/lib/passport-store";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Toaster } from "@/components/ui/sonner";
import { THEME_BOOTSTRAP } from "@/lib/time-theme";
import { PALETTE_STYLES } from "@/lib/palettes";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Travel Memories — Create memories. Collect stamps.",
  description:
    "Your public travel passport: real immigration stamps, interactive 3D globe, memories, flights, and Traveller Class.",
  icons: {
    icon: "/assets/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        <style dangerouslySetInnerHTML={{ __html: PALETTE_STYLES }} />
        <link rel="preload" href="/fonts/fraunces.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/wordmark.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen antialiased flex flex-col">
        <PassportProvider>
          <SiteHeader />
          <div className="flex-1">{children}</div>
          <SiteFooter />
          <Toaster />
        </PassportProvider>
      </body>
    </html>
  );
}
