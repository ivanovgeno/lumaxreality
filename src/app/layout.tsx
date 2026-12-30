import type { Metadata, Viewport } from "next";
import { Montserrat, Playfair_Display } from "next/font/google";
import { DEFAULT_TITLE, siteUrl } from "@/lib/seo";
import "./globals.css";

// brand manual: Playfair Display for headings, Montserrat for everything else (Cinzel only inside the logo)
const montserrat = Montserrat({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
});
const playfair = Playfair_Display({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: DEFAULT_TITLE, template: "%s | LUMAX Reality" },
  description:
    "Realitní kancelář LUMAX Reality: prodej a pronájem nemovitostí v Královéhradeckém kraji a v Egyptě (Hurghada, Sahl Hasheesh). Profesionální foto, video a kompletní servis od prvního setkání po předání.",
  openGraph: { type: "website", locale: "cs_CZ", siteName: "LUMAX Reality" },
  applicationName: "LUMAX Reality",
  formatDetection: { telephone: false, email: false, address: false },
  ...(process.env.SITE_NOINDEX === "1" ? { robots: { index: false, follow: false } } : { robots: { index: true, follow: true, "max-image-preview": "large" } }),
};

export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs" data-scroll-behavior="smooth" className={`${montserrat.variable} ${playfair.variable}`}>
      <body>{children}</body>
    </html>
  );
}
