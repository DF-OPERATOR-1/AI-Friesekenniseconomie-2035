import { RangeInfo, EMPLOYMENT_RANGE_INFO } from './EducationInfo';
import type { EmploymentRecord } from './SectorEmployment';
import type { Interval } from './scenario2035';
import { formatInterval } from './scenario2035';
import { outflowPercentage, sectorOutflowBars } from './sectorTotals';

export function ScenarioEmploymentChart({
  rows,
  allOutflow,
  professionShare,
  total,
  ownOutflow = false,
}: {
  rows: EmploymentRecord[];
  allOutflow: EmploymentRecord[];
  professionShare: number | null;
  total: { stock: Interval | null; outflow: Interval | null } | null;
  ownOutflow?: boolean;
}) {
  const bars = sectorOutflowBars(rows, allOutflow, professionShare);
  const display =
    total && rows.length
      ? [
          {
            key: 'total',
            code: '',
            label: 'Totaal geselecteerd',
            stock: total.stock,
            outflow: total.outflow,
            percentage: outflowPercentage(total.stock, total.outflow),
          },
          ...bars,
        ]
      : bars;
  const maximum = Math.max(1, ...display.map((row) => row.stock?.upper ?? 0));
  const percent = (value: Interval) => {
    const fmt = (n: number) => n.toLocaleString('nl-NL', { maximumFractionDigits: 1 });
    return value.lower === value.upper
      ? `${fmt(value.lower)}%`
      : `${fmt(value.lower)}–${fmt(value.upper)}%`;
  };
  if (professionShare === null) return null;
  return (
    <figure
      className="education-trend scenario-outflow-chart"
      aria-label="Werkenden in 2025 en verwachte uitstroom in 2035"
    >
      <p className="source-caption">
        Verwachte uitstroom als deel van de werkenden in 2025.
      </p>
      <div className="scenario-outflow-legend">
        <span>
          <i className="scenario-outflow-key" />
          Werkenden in 2025
        </span>
        <span>
          <i className="scenario-outflow-key outflow" />
          Verwachte uitstroom in 2035
        </span>
        {display.some(
          (row) =>
            (row.stock && row.stock.lower !== row.stock.upper) ||
            (row.outflow && row.outflow.lower !== row.outflow.upper),
        ) && (
          <span>
            <i className="scenario-outflow-key uncertain" />
            <RangeInfo text={EMPLOYMENT_RANGE_INFO} />
          </span>
        )}
      </div>
      {!rows.length ? (
        <p>Selecteer een bedrijfsactiviteit om de balken te bekijken.</p>
      ) : (
        <ul className="scenario-outflow-bars">
          {display.map((row) => {
            const stock = row.stock;
            const outflow = row.outflow;
            const validOutflow = stock && outflow && outflow.lower <= stock.upper;
            return (
              <li
                key={row.key}
                className={row.key === 'total' ? 'scenario-outflow-total' : ''}
              >
                <div>
                  <strong>{row.label}</strong>
                  {row.code && <small>Broncode {row.code}</small>}
                </div>
                <div
                  className="scenario-outflow-track"
                  role="img"
                  aria-label={`${row.label}: ${formatInterval(stock)} werkenden in 2025; ${formatInterval(outflow)} verwachte uitstroom in 2035${row.percentage ? ` (${percent(row.percentage)})` : ''}`}
                >
                  {stock && stock.upper > 0 && (
                    <div
                      className="scenario-outflow-bar"
                      style={{ width: `${(stock.upper / maximum) * 100}%` }}
                    >
                      {stock.upper > stock.lower && (
                        <span
                          className="scenario-outflow-uncertainty"
                          style={{
                            left: `${(stock.lower / stock.upper) * 100}%`,
                            width: `${((stock.upper - stock.lower) / stock.upper) * 100}%`,
                          }}
                        />
                      )}
                      {validOutflow && (
                        <>
                          <span
                            className="scenario-outflow-portion"
                            style={{
                              width: `${(Math.min(stock.upper, outflow.lower) / stock.upper) * 100}%`,
                            }}
                          />
                          {outflow.upper > outflow.lower && (
                            <span
                              className="scenario-outflow-portion uncertain"
                              style={{
                                left: `${(outflow.lower / stock.upper) * 100}%`,
                                width: `${((Math.min(stock.upper, outflow.upper) - outflow.lower) / stock.upper) * 100}%`,
                              }}
                            />
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
                <div className="scenario-outflow-values">
                  <span>{formatInterval(stock)} werkenden</span>
                  <strong>
                    {outflow
                      ? `${formatInterval(outflow)} uitstroom${row.percentage ? ` (${percent(row.percentage)})` : ''}`
                      : 'Uitstroom niet beschikbaar'}
                  </strong>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {ownOutflow && (
        <p className="source-caption">
          De eigen uitstroomraming staat alleen bij het totaal. We verdelen deze niet
          over de afzonderlijke bedrijfsactiviteiten.
        </p>
      )}
      <p className="chart-source">
        Bron: eigen berekeningen DataFryslân o.b.v. CBS-microdata
        {ownOutflow ? '; aangevuld met eigen uitstroomraming' : ''}
      </p>
    </figure>
  );
}
