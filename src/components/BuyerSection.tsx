import { places } from "@/lib/listings";
import { BuyerForm, type BuyerDefaults } from "./BuyerForm";

/* "Buďte první": buyers tell what and where. The answers land in Poptávky and in the watchdog list. */
export function BuyerSection({ place, offer, category }: BuyerDefaults) {
  return (
    <section className="section-tight" id="hledam" aria-labelledby="hledam-h">
      <div className="wrap buyer">
        <div className="buyer-text">
          <h2 id="hledam-h">
            Buďte první. <em>Řekněte nám, co hledáte.</em>
          </h2>
          <p className="lede">Napište co a kde. Jakmile taková nemovitost přibude do nabídky, dáme vám vědět e-mailem.</p>
          <p className="buyer-note">Je to zdarma a k ničemu vás to nezavazuje.</p>
        </div>
        <BuyerForm key={`${place}${offer}${category}`} defaults={{ place, offer, category }} resorts={places("EG").map((p) => p.name)} />
      </div>
    </section>
  );
}
