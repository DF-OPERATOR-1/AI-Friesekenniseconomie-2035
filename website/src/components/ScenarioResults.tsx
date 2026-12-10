import { RangeInfo, EMPLOYMENT_RANGE_INFO, BALANCE_RANGE_INFO } from './EducationInfo';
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
  annualGrowth = null,
  ai,
  scenarios,
  reason,
  ownOutflow = false,
}: {
  market: MarketResult | null;
  inflow: Interval | null;
  outflow: Interval | null;
  annualGrowth?: number | null;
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
                  <RangeInfo range={outflow} text={EMPLOYMENT_RANGE_INFO} />
                </span>
              </dd>
            </div>
            <div className="education-summary-card">
              <dt>{balance.label}</dt>
              <dd>
                {isSmallAnnualInflow(balance.value)
                  ? 'minder dan 1'
                  : formatInterval(balance.value)}
                <span className="scenario-kpi-range">
                  <RangeInfo range={balance.value} text={BALANCE_RANGE_INFO} />
                </span>
              </dd>
            </div>
          </dl>
          <ScenarioCalculation
            market={market}
            inflow={inflow}
            outflow={outflow}
            annualGrowth={annualGrowth}
          />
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
      </footer>
    </section>
  );
}

export function ScenarioCalculation({
  market,
  inflow,
  outflow,
  annualGrowth = null,
}: {
  market: MarketResult;
  inflow: Interval | null;
  outflow: Interval | null;
  annualGrowth?: number | null;
}) {
  const change = market.demandChangeRange;
  const stock = market.stockRange;
  if (!change || !stock || !inflow || !outflow) return null;
  const balance = scenarioBalanceDisplay(market);
  const shortage = balance.label === 'Mogelijk tekort';
  const surplus = balance.label === 'Mogelijk overschot';
  const shrinking = change.lower < 0;
  const magnitude = shrinking ? { lower: -change.upper, upper: -change.lower } : change;
  const changeLabel = shrinking
    ? 'Minder benodigde werkenden'
    : 'Extra benodigde werkenden';
  const terms = shortage
    ? [
        { label: 'Uitstroom tot 2035', value: outflow, sign: '+' },
        { label: changeLabel, value: magnitude, sign: shrinking ? '−' : '+' },
        { label: 'Instroom tot 2035', value: inflow, sign: '−' },
      ]
    : [
        { label: 'Instroom tot 2035', value: inflow, sign: '+' },
        { label: 'Uitstroom tot 2035', value: outflow, sign: '−' },
        { label: changeLabel, value: magnitude, sign: shrinking ? '+' : '−' },
      ];
  return (
    <div className="scenario-calculation">
      <h3>
        {shortage
          ? 'Hoe ontstaat dit tekort?'
          : surplus
            ? 'Hoe ontstaat dit overschot?'
            : 'Hoe ontstaat deze balans?'}
      </h3>
      <p>
        {magnitude.upper === 0
          ? 'Bij gelijkblijvende werkgelegenheid zijn richting 2035 geen extra werkenden nodig.'
          : `Door de verwachte ${shrinking ? 'afname' : 'groei'} zijn richting 2035 naar schatting ${formatInterval(magnitude)} ${shrinking ? 'minder' : 'extra'} werkenden nodig.`}
      </p>
      <div className="scenario-calculation-scroll">
        <table aria-label="Opbouw van de arbeidsmarktbalans in personen">
          <tbody>
            {terms.map((term) => (
              <tr key={term.label}>
                <th scope="row">{term.label}</th>
                <td>
                  <span className="scenario-calculation-sign">
                    {term.value.upper === 0 ? '' : term.sign}
                  </span>
                  {formatInterval(term.value)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{balance.label}</th>
              <td>
                {isSmallAnnualInflow(balance.value)
                  ? 'minder dan 1'
                  : formatInterval(balance.value)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="scenario-calculation-note">De getoonde aantallen zijn afgerond.</p>
      <details className="scenario-calculation-details">
        <summary>Meer over de berekening</summary>
        <div className="scenario-calculation-detail-body">
          <dl className="scenario-calculation-facts">
            <div>
              <dt>Werkenden in 2025</dt>
              <dd>{formatInterval(stock)}</dd>
            </div>
            <div>
              <dt>Benodigde werkenden in 2035</dt>
              <dd>
                {formatInterval(
                  market.demandRange ?? { lower: market.demand, upper: market.demand },
                )}
              </dd>
            </div>
            {annualGrowth !== null && (
              <div>
                <dt>{annualGrowth < 0 ? 'Jaarlijkse afname' : 'Jaarlijkse groei'}</dt>
                <dd>
                  {Math.abs(annualGrowth).toLocaleString('nl-NL', {
                    maximumFractionDigits: 3,
                  })}
                  %
                </dd>
              </div>
            )}
          </dl>
          <p>
            De jaarlijkse groei of afname wordt samengesteld over tien jaar. Instroom en
            uitstroom zijn cumulatieve aantallen. De berekening gebruikt ongeronde
            waarden.
            {!shortage &&
              !surplus &&
              ' Een negatief saldo betekent minder aanbod dan vraag; een positief saldo meer aanbod dan vraag.'}
          </p>
        </div>
      </details>
    </div>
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
