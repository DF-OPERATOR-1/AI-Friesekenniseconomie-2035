import { RangeInfo } from './EducationInfo';
import {
  UncertaintyPattern as EmploymentUncertaintyPattern,
  UncertaintyLegendKey as EmploymentRangeKey,
} from './ChartUncertainty';
import { isUsableSbiRecord } from './employmentEligibility';
import { useEffect, useId, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EmploymentRecord } from './SectorEmployment';
import {
  buildEmploymentTrend,
  buildContractHoursTrend,
  employmentPointLabel,
  employmentSeries,
} from './employmentTrendData';
import type { EmploymentHistory } from './employmentTrendData';
export function EmploymentTrend({
  row,
  title,
  historyData,
  selectedYear,
  measure = 'people',
  hoursMetric = 'total',
}: {
  row: EmploymentRecord;
  title: string;
  historyData?: EmploymentHistory;
  selectedYear?: number;
  measure?: 'people' | 'hours';
  hoursMetric?: 'total' | 'average';
}) {
  const [loadedHistory, setHistory] = useState<EmploymentHistory | null>(null);
  const history = historyData ?? loadedHistory;
  const [failed, setFailed] = useState(false);
  const [series, setSeries] = useState('total');
  const id = useId();
  const patternId = `employment-range-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  useEffect(() => {
    if (historyData) return;
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/atlas/microcbs_werkgelegenheid_trend.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('Trend niet beschikbaar');
        return response.json();
      })
      .then(setHistory)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [historyData]);
  const filteredHistory = history
    ? { ...history, records: history.records.filter(isUsableSbiRecord) }
    : null;
  const points = filteredHistory
    ? measure === 'hours'
      ? buildContractHoursTrend(filteredHistory, row, series, hoursMetric)
      : buildEmploymentTrend(filteredHistory, row, series)
    : [];
  const caption =
    measure === 'people'
      ? 'Ontwikkeling aantal werkenden'
      : hoursMetric === 'average'
        ? 'Ontwikkeling gemiddelde contracturen per persoon'
        : 'Ontwikkeling totale contracturen';
  const unit =
    measure === 'people'
      ? 'werkenden'
      : hoursMetric === 'average'
        ? 'contracturen per persoon'
        : 'contracturen';
  const pointLabel = (point: import('./employmentTrendData').EmploymentTrendPoint) =>
    employmentPointLabel(point, measure === 'hours' ? 1 : undefined);
  const available = points.some((point) => point.value !== null || point.interval);
  return (
    <figure
      className="education-trend employment-trend"
      aria-labelledby={`${id}-caption`}
    >
      <figcaption id={`${id}-caption`}>{caption}</figcaption>
      <label className="education-trend-selector">
        <span>Leeftijdsgroep</span>
        <select value={series} onChange={(event) => setSeries(event.target.value)}>
          {employmentSeries.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      {!history ? (
        <p role={failed ? 'alert' : 'status'}>
          {failed ? 'De trendlijn kon niet worden geladen.' : 'Trendlijn laden…'}
        </p>
      ) : available ? (
        <>
          <ul className="education-trend-legend" aria-label="Legenda">
            {points.some((point) => point.value !== null) && (
              <li>
                <span className="education-trend-exact-key" aria-hidden="true" />
                Exact aantal
              </li>
            )}
            {points.some((point) => point.interval) && (
              <li>
                <EmploymentRangeKey patternId={`${patternId}-legend`} />
                <RangeInfo
                  text={
                    measure === 'hours'
                      ? 'De bandbreedte toont de laagste en hoogste berekenbare contracturen. Afgeschermde aantallen en uren werken in de berekening door.'
                      : 'Een bandbreedte toont het minimum en maximum. Elk afgeschermd aantal ‘<10’ telt mee als 0 tot en met 9.'
                  }
                />
              </li>
            )}
          </ul>
          <div
            className="education-trend-chart"
            role="img"
            aria-label={`${title}. ${employmentSeries.find((option) => option.value === series)?.label}. ${points.map((point) => `${point.year}: ${pointLabel(point)}`).join('; ')}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={points.map((point) => ({
                  ...point,
                  interval:
                    point.interval ??
                    (point.value !== null ? [point.value, point.value] : null),
                }))}
                margin={{ top: 16, right: 24, bottom: 4, left: 4 }}
              >
                <defs>
                  <EmploymentUncertaintyPattern id={patternId} />
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="year"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                />
                <YAxis
                  allowDecimals={measure === 'hours' && hoursMetric === 'average'}
                  domain={[0, 'auto']}
                  tickLine={false}
                  axisLine={false}
                  width={measure === 'hours' ? 80 : 50}
                  tickFormatter={
                    measure === 'hours'
                      ? (value) =>
                          Number(value).toLocaleString('nl-NL', {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })
                      : undefined
                  }
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                />
                <Tooltip
                  content={({ active, payload }) =>
                    active && payload?.[0]?.payload ? (
                      <div className="education-trend-tooltip">
                        <strong>{payload[0].payload.year}</strong>
                        <p>
                          {pointLabel(payload[0].payload)} {unit}
                        </p>
                      </div>
                    ) : null
                  }
                />
                {selectedYear !== undefined && (
                  <ReferenceLine
                    x={selectedYear}
                    stroke="var(--muted)"
                    strokeDasharray="3 3"
                    label={{
                      value: String(selectedYear),
                      position: 'insideTopRight',
                      fill: 'var(--muted)',
                      fontSize: 11,
                    }}
                  />
                )}
                <Area
                  dataKey="interval"
                  type="linear"
                  stroke="var(--teal)"
                  fill={`url(#${patternId})`}
                  fillOpacity={1}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="value"
                  type="linear"
                  stroke="var(--teal)"
                  strokeWidth={2.5}
                  dot={{
                    r: 4,
                    fill: 'var(--teal)',
                    stroke: 'var(--surface)',
                    strokeWidth: 2,
                  }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="education-trend-note employment-chart-source">
            Bron: eigen berekeningen DataFryslân o.b.v. CBS-microdata
          </p>
        </>
      ) : (
        <p>Voor deze selectie zijn geen vergelijkbare jaarcijfers beschikbaar.</p>
      )}
    </figure>
  );
}
