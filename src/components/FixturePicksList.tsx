import { FIXTURE_PICKS, formatFixtureDate } from "@/lib/fixture-picks";

export default function FixturePicksList() {
  return (
    <section className="fixturePicks" aria-labelledby="fixture-picks-title">
      <div className="fixturePicksHeading">
        <div>
          <div className="eyebrow">26 DEC 2026 — 18 JAN 2027</div>
          <h3 id="fixture-picks-title">Upcoming <em>match picks</em></h3>
          <p className="muted">Match-by-match notes and score predictions from the supplied fixture guide.</p>
        </div>
        <span className="fixtureCount">{FIXTURE_PICKS.length} MATCHES</span>
      </div>
      <div className="fixturePicksList">
        {FIXTURE_PICKS.map((match) => (
          <article className="fixturePickRow" key={`${match.date}-${match.home}-${match.away}`}>
            <div className="fixturePickMeta">
              <time dateTime={match.date}>{formatFixtureDate(match.date)}</time>
              <span>{match.league}</span>
            </div>
            <div className="fixturePickMatch">
              <strong>{match.home}</strong>
              <span aria-hidden="true">vs</span>
              <strong>{match.away}</strong>
              <p>{match.analysis}</p>
            </div>
            <div className="fixturePickPrediction">
              <small>PREDICTION</small>
              <strong>{match.prediction}</strong>
            </div>
          </article>
        ))}
      </div>
      <p className="fixtureDisclaimer">
        Predictions are opinions, not guarantees. Fixture dates and kickoff times may change; check official league sources.
      </p>
    </section>
  );
}
