import Link from "next/link";
import { getContent, reelSource } from "@/lib/content";
import { Reels, type ReelItem } from "./Reels";
import { IconArrow, IconExternal, IconStar } from "./icons";

/* Trust blocks filled in by the office (Administrace → Web). Each renders nothing until it has real content. */

export function Stats({ className = "" }: { className?: string }) {
  const stats = getContent("stats").filter((s) => s.value && s.label);
  if (!stats.length) return null;
  return (
    <dl className={`stats tnum ${className}`.trim()}>
      {stats.map((s) => (
        <div key={s.label}>
          <dt>{s.label}</dt>
          <dd>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="stars" aria-label={`${value.toLocaleString("cs-CZ")} z 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <IconStar key={i} data-on={value >= i - 0.25 ? "true" : "false"} />
      ))}
    </span>
  );
}

export function ReviewsSection({ id = "recenze" }: { id?: string }) {
  const r = getContent("reviews");
  const items = r.items.filter((x) => x.author && x.text);
  if (!items.length && !r.rating) return null;
  return (
    <section className="section-tight" aria-labelledby={id}>
      <div className="wrap">
        <div className="section-head">
          <h2 id={id}>Co o nás říkají klienti</h2>
          <span className="rule" aria-hidden="true" />
          {r.url ? (
            <a href={r.url} className="link-arrow" target="_blank" rel="noopener">
              Všechny recenze na Googlu <IconExternal />
            </a>
          ) : null}
        </div>
        {r.rating ? (
          <p className="review-score tnum">
            <strong>{r.rating.toLocaleString("cs-CZ", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>
            <Stars value={r.rating} />
            {r.count ? <span>{r.count} hodnocení na Googlu</span> : <span>hodnocení na Googlu</span>}
          </p>
        ) : null}
        {items.length ? (
          <ul className="reviews">
            {items.map((x, i) => (
              <li key={i}>
                <Stars value={x.rating || 5} />
                <blockquote>{x.text}</blockquote>
                <footer>
                  <strong>{x.author}</strong>
                  {x.date ? <span>{x.date}</span> : null}
                </footer>
              </li>
            ))}
          </ul>
        ) : null}
        {r.url ? <p className="reviews-note">Recenze jsou převzaté doslova z našeho profilu na Googlu. Google ani my neověřujeme, zda je napsali skuteční klienti.</p> : null}
      </div>
    </section>
  );
}

export function reelItems(): ReelItem[] {
  return getContent("reels")
    .map((r) => ({ title: r.title, source: reelSource(r.url) }))
    .filter((r): r is ReelItem => !!r.source);
}

export function ReelsSection({ id = "marketing", more = true }: { id?: string; more?: boolean }) {
  const items = reelItems();
  if (!items.length) return null;
  return (
    <section className="section-tight" aria-labelledby={id}>
      <div className="wrap">
        <div className="section-head">
          <h2 id={id}>Takhle nemovitosti prezentujeme</h2>
          <span className="rule" aria-hidden="true" />
          {more ? (
            <Link href="/jak-prodavame" className="link-arrow">
              Jak prodáváme <IconArrow />
            </Link>
          ) : null}
        </div>
        <p className="lede reels-lede">Natáčí je náš vlastní tým. Stejnou péči dostane i vaše nemovitost.</p>
        <Reels items={items.slice(0, 4)} />
      </div>
    </section>
  );
}
