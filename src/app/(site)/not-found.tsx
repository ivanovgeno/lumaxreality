import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap">
      <div className="empty" style={{ margin: "var(--s-8) 0 var(--s-9)" }}>
        <h2>Tahle stránka tu není</h2>
        <p>Nemovitost už mohla být prodaná, nebo se v adrese objevil překlep.</p>
        <Link href="/nabidka" className="btn btn-gold">
          Zobrazit aktuální nabídku
        </Link>
      </div>
    </div>
  );
}
