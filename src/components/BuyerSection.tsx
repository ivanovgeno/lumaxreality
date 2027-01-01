import { t } from "@/lib/texts";
import { Rich } from "./Rich";
import { places } from "@/lib/listings";
import { BuyerForm, type BuyerDefaults } from "./BuyerForm";

/* "Buďte první": buyers tell what and where. The answers land in Poptávky and in the watchdog list. */
export function BuyerSection({ place, offer, category }: BuyerDefaults) {
  return (
    <section className="section-tight" id="hledam" aria-labelledby="hledam-h">
      <div className="wrap buyer">
        <div className="buyer-text">
          <h2 id="hledam-h">
            <Rich k="buyer.h" />
          </h2>
          <p className="lede">
            <Rich k="buyer.p" />
          </p>
          <p className="buyer-note">{t("buyer.note")}</p>
        </div>
        <BuyerForm key={`${place}${offer}${category}`} defaults={{ place, offer, category }} resorts={places("EG").map((p) => p.name)} />
      </div>
    </section>
  );
}
