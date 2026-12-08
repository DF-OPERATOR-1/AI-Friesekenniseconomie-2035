import { RangeInfo } from './EducationInfo';
import { SCENARIOS, formatInterval } from './scenario2035';
import type {
  Interval,
  MarketResult,
  scenarioAI,
  selectScenarios,
} from './scenario2035';
import {
  isSmallAnnualInflow,
  scenarioBalanceDisplay,
  scenarioResultCopy,
} from './scenarioPresentation';
export function ScenarioResults({
  market,
  inflow,
  outflow,
  ai,
  scenarios,
  reason,
  ownOutflow = false,
}: {
  market: MarketResult | null;
  inflow: Interval | null;
  outflow: Interval | null;
  ai: ReturnType<typeof scenarioAI> | null;
  scenarios: ReturnType<typeof selectScenarios> | null;
  reason: string;
  ownOutflow?: boolean;
}) {
  const main = scenarios?.main;
  const balance = market ? scenarioBalanceDisplay(market) : null;
  const relevant = main ? [main, ...(scenarios?.additional ?? [])] : [];
  return (
    <section
      id="scenario-results"
      className="profile-section scenario-results scenario-result-card"
      aria-live="polite"
      aria-labelledby="scenario-results-heading"
    >
      <p className="eyebrow">Scenario’s richting 2035</p>
      <h2 id="scenario-results-heading">
        Wat betekenen deze ontwikkelingen voor het beroep?
      </h2>
      <p className="scenario-result-intro">
        Dit scenario brengt onderwijs, uitstroom en de invloed van AI samen.
      </p>
      <div className="scenario-result-callout">
        <p>Mogelijk scenario</p>
        <h3 id="scenario-result-title">
          {main?.title ?? (market ? 'Geen eenduidig scenario' : 'Nog niet berekend')}
        </h3>
      </div>
      {!market && <p role="status">{reason}</p>}
      {market && balance && (
        <>
          <dl className="scenario-balance-summary">
            <div className="education-summary-card">
              <dt>Verwachte instroom in 2035</dt>
              <dd>
                {isSmallAnnualInflow(inflow) ? 'minder dan 1' : formatInterval(inflow)}
                <span className="scenario-kpi-range">
                  <RangeInfo range={inflow} />
                </span>
              </dd>
            </div>
            <div className="education-summary-card">
              <dt>Verwachte uitstroom in 2035</dt>
              <dd>
                {formatInterval(outflow)}
                <span className="scenario-kpi-range">
                  <RangeInfo range={outflow} />
                </span>
              </dd>
            </div>
            <div className="education-summary-card">
              <dt>{balance.label}</dt>
              <dd>
                {formatInterval(balance.value)}
                <span className="scenario-kpi-range">
                  <RangeInfo range={balance.value} />
                </span>
              </dd>
            </div>
          </dl>
          {!main && (
            <p>
              De balans is berekend, maar de voorwaarden van de vijf scenario’s leveren
              geen eenduidige indeling op.
            </p>
          )}
        </>
      )}
      {ai &&
        relevant.map((scenario, index) => {
          const copy = scenarioResultCopy(scenario.id, ai);
          return copy ? (
            <article className="scenario-result-action" key={scenario.id}>
              {index > 0 && <h3>Aanvullend: {scenario.title}</h3>}
              <p>{copy.explanation}</p>
              <h3>Mogelijke gevolgen</h3>
              <p>{copy.consequences}</p>
              <h3>Wat kun je doen?</h3>
              <p>{copy.action}</p>
            </article>
          ) : null;
        })}
      <footer className="scenario-result-notes">
        {market && ownOutflow && (
          <p className="scenario-assumption">
            De uitstroom is je eigen raming voor de gekozen SBI-selectie.
          </p>
        )}
        <details className="framework-details scenario-overview">
          <summary>Alle vijf scenario’s en voorwaarden</summary>
          <div className="framework-scroll">
            <table>
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>Wanneer past dit?</th>
                  <th>Bij deze invoer</th>
                </tr>
              </thead>
              <tbody>
                {SCENARIOS.map((scenario) => (
                  <tr key={scenario.id}>
                    <th scope="row">{scenario.title}</th>
                    <td>{scenario.mechanism}</td>
                    <td>
                      {!market
                        ? 'Nog niet berekend'
                        : relevant.some((item) => item.id === scenario.id)
                          ? 'Voorwaarden vervuld'
                          : 'Voorwaarden niet vervuld'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <a
          className="scenario-methodology-link"
          href="#methodologie/methodologie-scenario"
        >
          Bronnen en methodologische toelichting
        </a>
      </footer>
    </section>
  );
}

export function MissingInflowNotice({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <p role="status" className="scenario-result-notice">
      <span className="scenario-notice-icon" aria-hidden="true">
        i
      </span>
      <span>
        Bij {count} {count === 1 ? 'opleiding ontbreken' : 'opleidingen ontbreken'} nog
        instroomgegevens.
      </span>
    </p>
  );
}
