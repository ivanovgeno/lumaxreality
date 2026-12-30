import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BackToTop } from "@/components/BackToTop";
import { Measure, RememberSource } from "@/components/Measure";
import { getContent } from "@/lib/content";
import { office } from "@/lib/office";
import { measures } from "@/lib/tracking";

export const dynamic = "force-dynamic"; // the measuring set in the admin applies at once, on every page

/** Domain ownership for the Google, Meta and Seznam consoles. */
export function generateMetadata(): Metadata {
  const t = getContent("tracking");
  const other = {
    ...(t.verifyMeta ? { "facebook-domain-verification": t.verifyMeta } : {}),
    ...(t.verifySeznam ? { "seznam-wmt": t.verifySeznam } : {}),
  };
  return { verification: { google: t.verifyGoogle || undefined, other: Object.keys(other).length ? other : undefined } };
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const tracking = getContent("tracking");
  const { phone, phoneHref } = office();
  const on = measures(tracking);
  return (
    <>
      <RememberSource />
      <Header phone={phone} phoneHref={phoneHref} />
      <main id="obsah">{children}</main>
      <Footer cookies={on} />
      <BackToTop />
      {on ? <Measure config={tracking} /> : null}
    </>
  );
}
