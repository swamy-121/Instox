import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN || "https://instox-7sqv9m.freebuff.site"),
  // Relative canonical: each page resolves to its own absolute URL.
  alternates: { canonical: "./" },
  title: {
    default: "INSTOX | Indian Stock Market Analytics & Pulse Screener",
    template: "%s | INSTOX",
  },
  description:
    "Explore Indian market analytics, stock screening and research tools in one responsive platform. Sandbox build with fixture data.",
  applicationName: "INSTOX",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "INSTOX | Indian Stock Market Analytics & Pulse Screener",
    description: "Market analytics, stock screening and research tools in one responsive platform.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#087d43",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
