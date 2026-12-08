import { RangeInfo } from './EducationInfo';
import { useId, useState } from 'react';
import { UncertaintyPattern } from './ChartUncertainty';
import { contractHoursPoint } from './employmentTrendData';
import type { EmploymentRecord } from './SectorEmployment';
export function buildHoursBars(row: EmploymentRecord, metric: 'average' | 'total') {
  return [
    ['<20', 'Jonger dan 20'],
    ['20-40', '20–40 jaar'],
    ['40-65', '40–65 jaar'],
    ['65+', '65 jaar en ouder'],
  ].map(([key, label]) => {
    const hours = row.hours?.[key];
    const point = contractHoursPoint(row, key, metric);
    const value = point.value;
    const digits = 1;
    const format = (number: number) =>
      number.toLocaleString('nl-NL', {
        minimumFractionDigits: 1,
        maximumFractionDigits: digits,
      });
    return {
      key,
      label,
      value,
      interval: point.interval,
      display:
        value !== null
          ? value.toLocaleString('nl-NL', {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })
          : metric === 'total' && hours?.display === '<10'
            ? '<10'
            : point.interval
              ? `${format(Math.floor(point.interval[0] * 10 ** digits) / 10 ** digits)}–${format(Math.ceil(point.interval[1] * 10 ** digits) / 10 ** digits)}`
              : '—',
    };
  });
}
export function EmploymentHours({
  row,
  metric: controlledMetric,
  onMetricChange,
}: {
  row: EmploymentRecord;
  metric?: 'average' | 'total';
  onMetricChange?: (value: 'average' | 'total') => void;
}) {
  const [ownMetric, setOwnMetric] = useState<'average' | 'total'>('average');
  const metric = controlledMetric ?? ownMetric;
  const setMetric = onMetricChange ?? setOwnMetric;
  const id = `hours-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const bars = buildHoursBars(row, metric);
  const maximum = Math.max(
    1,
    ...bars.map((bar) => bar.value ?? bar.interval?.[1] ?? 0),
  );
  return (
    <figure
      className="education-trend employment-age-chart employment-hours-chart"
      aria-label={`Contracturen per leeftijdsgroep: ${row.label}`}
    >
      <figcaption>
        {metric === 'average'
          ? 'Gemiddelde contracturen per persoon'
          : 'Totale contracturen'}
      </figcaption>
      <p className="education-trend-selection">{row.year}</p>
      <label className="education-trend-selector">
        <span>Weergave</span>
        <select
          value={metric}
          onChange={(event) => setMetric(event.target.value as 'average' | 'total')}
        >
          <option value="average">Gemiddeld per persoon</option>
          <option value="total">Totaal contracturen</option>
        </select>
      </label>
      {bars.some((bar) => bar.interval && bar.interval[0] !== bar.interval[1]) && (
        <p className="source-caption">
          <RangeInfo text="De bandbreedte toont de laagste en hoogste berekenbare contracturen. Voor een gemiddelde werken ook afgeschermde aantallen werkenden hierin door." />
        </p>
      )}
      <ul aria-label="Contracturen per leeftijdsgroep">
        {bars.map((bar) => (
          <li key={bar.key}>
            <span>{bar.label}</span>
            <span className="employment-age-track" aria-hidden="true">
              {bar.interval && (
                <svg width="100%" height="32" aria-hidden="true">
                  <defs>
                    <UncertaintyPattern
                      id={`${id}-${bar.key.replace(/[^0-9]/g, '')}`}
                    />
                  </defs>
                  <rect
                    x={`${(bar.interval[0] / maximum) * 100}%`}
                    width={`${((bar.interval[1] - bar.interval[0]) / maximum) * 100}%`}
                    height="32"
                    fill={`url(#${id}-${bar.key.replace(/[^0-9]/g, '')})`}
                    stroke="var(--teal)"
                  />
                </svg>
              )}
              {bar.value !== null && (
                <span
                  className="employment-age-bar"
                  style={{ width: `${(bar.value / maximum) * 100}%` }}
                />
              )}
            </span>
            <strong
              title={
                bar.value === null && !bar.interval
                  ? 'Geen berekenbare waarde'
                  : undefined
              }
            >
              {bar.display}
            </strong>
          </li>
        ))}
      </ul>
      <p className="education-trend-note">
        {metric === 'average'
          ? 'Contracturen gedeeld door het aantal werkenden in dezelfde leeftijdsgroep. Een streepje betekent dat geen gemiddelde kan worden berekend.'
          : 'Opgetelde contracturen per leeftijdsgroep.'}
      </p>
    </figure>
  );
}
