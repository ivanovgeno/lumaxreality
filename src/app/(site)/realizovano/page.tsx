import type { Metadata } from "next";
import Link from "next/link";
import { findListings } from "@/lib/listings";
import { formatPrice, mainArea } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Realizováno", description: "Nemovitosti, které jsme prodali nebo pronajali." };

const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
const when = (iso: string | null) => (iso ? `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : "—");

export default function Realizovano() {
  const done = findListings({ statuses: ["sold"] });
  // the date column shows only once the office has filled in real dates
  const dated = done.some((l) => l.closed_at);
  return (
    <div className="wrap">
      <header className="page-head">
        <nav className="crumbs" aria-label="Drobečková navigace">
          <Link href="/">Úvod</Link> <span aria-hidden="true">/</span> <span>Realizováno</span>
        </nav>
        <h1>Realizované obchody</h1>
        <p className="lede">Nemovitosti, které už mají nové majitele nebo nájemníky.</p>
      </header>
      <div className="section" style={{ paddingTop: "var(--s-5)" }}>
        <table className="done-table tnum">
          <thead>
            <tr>
              <th scope="col">Nemovitost</th>
              <th scope="col">Lokalita</th>
              <th scope="col">Plocha</th>
              <th scope="col">Obchod</th>
              {dated ? <th scope="col">Kdy</th> : null}
              <th scope="col" className="r">
                Cena
              </th>
            </tr>
          </thead>
          <tbody>
            {done.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link href={`/nemovitost/${l.slug}`}>{l.title}</Link>
                </td>
                <td>{l.city}</td>
                <td>{mainArea(l) ?? "—"}</td>
                <td>{l.offer === "rent" ? "Pronajato" : "Prodáno"}</td>
                {dated ? <td>{when(l.closed_at)}</td> : null}
                <td className="r">{formatPrice(l)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="cta-row">
          <Link href="/chci-prodat" className="btn btn-gold">
            Chci prodat také
          </Link>
        </div>
      </div>
    </div>
  );
}
