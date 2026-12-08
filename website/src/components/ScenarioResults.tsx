import { RangeInfo } from './EducationInfo';
import { SCENARIOS, formatInterval } from './scenario2035';
import type { MarketResult, scenarioAI, selectScenarios } from './scenario2035';
import { scenarioBalanceDisplay, scenarioResultCopy } from './scenarioPresentation';
export function ScenarioResults({
  market,
  ai,
  scenarios,
  reason,
  ownOutflow = false,
  missingInflowCount = 0,
}: {
  market: MarketResult | null;
  ai: ReturnType<typeof scenarioAI> | null;
  scenarios: ReturnType<typeof selectScenarios> | null;
  reason: string;
  ownOutflow?: boolean;
  missingInflowCount?: number;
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
              <dt>Werkenden beschikbaar in 2035</dt>
              <dd>
                {formatInterval(market.supply)}
                <RangeInfo range={market.supply} />
              </dd>
            </div>
            <div className="education-summary-card">
              <dt>Werkgelegenheid in 2035</dt>
              <dd>
                {formatInterval(
                  market.demandRange ?? { lower: market.demand, upper: market.demand },
                )}
                <RangeInfo range={market.demandRange ?? null} />
              </dd>
            </div>
            <div className="education-summary-card">
              <dt>{balance.label}</dt>
              <dd>
                {formatInterval(balance.value)}
                <RangeInfo range={balance.value} />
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
        {market && (
          <p className="scenario-assumption">
            Rekenvoorbeeld op basis van de gekozen SBI-selectie, het beroepsaandeel en
            de ingestelde jaarlijkse groei. De AI-score is geen voorspelling van
            banenverlies.
            {ownOutflow &&
              ' De uitstroom is je eigen raming voor de gekozen SBI-selectie.'}
          </p>
        )}
        {missingInflowCount > 0 && (
          <p role="status" className="scenario-result-notice">
            <span className="scenario-notice-icon" aria-hidden="true">
              i
            </span>
            <span>
              Bij {missingInflowCount}{' '}
              {missingInflowCount === 1
                ? 'opleiding ontbreken'
                : 'opleidingen ontbreken'}{' '}
              nog instroomgegevens. Dit scenario gebruikt de beschikbare bijdragen uit
              de instroomgrafiek; ontbrekende bijdragen zijn niet berekend.
            </span>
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
