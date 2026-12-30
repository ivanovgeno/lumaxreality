import "server-only";
import { getContent } from "./content";
import { CONTACT } from "@/components/site";

/** The office as the web shows it: what is saved in Administrace → Web → Kontakty over the values from the code. */
export function office() {
  const c = getContent("office");
  return {
    ...CONTACT,
    ...c,
    phoneHref: `tel:${c.phone.replace(/[^\d+]/g, "")}`,
    spot: { lat: c.lat, lng: c.lng, exact: true },
    address: `${c.street}, ${c.city}`,
  };
}
