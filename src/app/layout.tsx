import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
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
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
