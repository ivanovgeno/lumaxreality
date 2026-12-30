/** Numbered steps of a purchase on a country page. */
export function MarketSteps({ title, steps }: { title: string; steps: string[][] }) {
  return (
    <section className="section-tight" aria-labelledby="postup">
      <div className="wrap">
        <div className="section-head">
          <h2 id="postup">{title}</h2>
          <span className="rule" aria-hidden="true" />
        </div>
        <ol className="steps">
          {steps.map(([h, p]) => (
            <li key={h}>
              <h3>{h}</h3>
              <p>{p}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
