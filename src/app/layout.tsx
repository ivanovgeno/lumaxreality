import type { Metadata, Viewport } from "next";
import { Open_Sans } from "next/font/google";
import "./globals.css";

const openSans = Open_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-open-sans",
  display: "swap",
});

const site = process.env.PUBLIC_SITE_URL ?? "https://www.lumaxreality.cz";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "LUMAX Reality — Reality bez stresu.", template: "%s | LUMAX Reality" },
  description:
    "Realitní kancelář LUMAX Reality: prodej a pronájem nemovitostí v Královéhradeckém kraji a v Egyptě (Hurghada, Sahl Hasheesh). Profesionální foto, video a kompletní servis od prvního setkání po předání.",
  openGraph: { type: "website", locale: "cs_CZ", siteName: "LUMAX Reality" },
  icons: { icon: "/brand/icon-tower.png", apple: "/brand/icon-tower.png" },
  ...(process.env.SITE_NOINDEX === "1" ? { robots: { index: false, follow: false } } : {}),
};

export const viewport: Viewport = { themeColor: "#0b0b0b", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" className={openSans.variable}>
      <body>{children}</body>
    </html>
  );
}
