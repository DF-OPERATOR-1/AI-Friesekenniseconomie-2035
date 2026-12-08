import type { EmploymentRecord } from './SectorEmployment';
export type EmploymentHistoryRow = EmploymentRecord;
export type EmploymentHistory = { years: number[]; records: EmploymentHistoryRow[] };
export type EmploymentTrendPoint = {
  year: number;
  value: number | null;
  interval: [number, number] | null;
};
export const employmentSeries = [
  { value: 'total', label: 'Alle leeftijden' },
  { value: '<20', label: 'Jonger dan 20' },
  { value: '20-40', label: '20–40 jaar' },
  { value: '40-65', label: '40–65 jaar' },
  { value: '65+', label: '65 jaar en ouder' },
];
export function buildEmploymentTrend(
  history: EmploymentHistory,
  selected: Pick<EmploymentRecord, 'original_codes'>,
  series = 'total',
): EmploymentTrendPoint[] {
  const identity = (codes: string[]) => [...codes].sort().join(',');
  const key = identity(selected.original_codes);
  return [...history.years]
    .sort((a, b) => a - b)
    .map((year) => {
      const candidates = history.records.filter(
        (row) => row.year === year && identity(row.original_codes) === key,
      );
      const row = candidates.length === 1 ? candidates[0] : undefined;
      const point: EmploymentTrendPoint = { year, value: null, interval: null };
      if (!row) return point;
      if (series === 'total' && row.count != null)
        return { ...point, value: row.count };
      const cells =
        series === 'total'
          ? ['<20', '20-40', '40-65', '65+'].map((age) => row.ages?.[age])
          : [row.ages?.[series]];
      if (
        cells.some((cell) => !cell || (cell.value === null && cell.display !== '<10'))
      )
        return point;
      const lower = cells.reduce((sum, cell) => sum + (cell!.value ?? 0), 0);
      const hidden = cells.filter((cell) => cell!.value === null).length;
      return hidden
        ? { ...point, interval: [lower, lower + hidden * 9] }
        : { ...point, value: lower };
    });
}
export function formatContractHours(value: number) {
  return value.toLocaleString('nl-NL', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}
export function employmentPointLabel(point: EmploymentTrendPoint, decimals?: number) {
  const format = (value: number) =>
    decimals === undefined
      ? value.toLocaleString('nl-NL')
      : value.toLocaleString('nl-NL', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        });
  if (point.value !== null) return format(point.value);
  if (point.interval)
    return point.interval
      .map((value, index) =>
        format(
          decimals === undefined
            ? value
            : (index === 0
                ? Math.floor(value * 10 ** decimals)
                : Math.ceil(value * 10 ** decimals)) /
                10 ** decimals,
        ),
      )
      .join('–');
  return 'Niet beschikbaar';
}

function aggregateHours(row: EmploymentRecord, series: string) {
  const cells = (series === 'total' ? ['<20', '20-40', '40-65', '65+'] : [series]).map(
    (key) => row.hours?.[key],
  );
  if (cells.some((cell) => !cell || (cell.value === null && cell.display !== '<10')))
    return { value: null, interval: null };
  const lower = cells.reduce((sum, cell) => sum + (cell!.value ?? 0), 0),
    hidden = cells.filter((cell) => cell!.value === null).length;
  return hidden
    ? { value: null, interval: [lower, lower + hidden * 9] as [number, number] }
    : { value: lower, interval: null };
}
export function contractHoursPoint(
  row: EmploymentRecord,
  series: string,
  metric: 'total' | 'average',
): EmploymentTrendPoint {
  const year = row.year ?? 0;
  const hours = aggregateHours(row, series);
  if (metric === 'total') return { year, ...hours };
  const people = buildEmploymentTrend(
    {
      years: [year],
      records: [{ ...row, year, original_codes: row.original_codes ?? [] }],
    },
    { original_codes: row.original_codes ?? [] },
    series,
  )[0];
  const numerator = hours.value !== null ? [hours.value, hours.value] : hours.interval;
  const denominator =
    people.value !== null ? [people.value, people.value] : people.interval;
  if (!numerator || !denominator || denominator[0] <= 0)
    return { year, value: null, interval: null };
  const lower = numerator[0] / denominator[1],
    upper = numerator[1] / denominator[0];
  return lower === upper
    ? { year, value: lower, interval: null }
    : { year, value: null, interval: [lower, upper] };
}
export function buildContractHoursTrend(
  history: EmploymentHistory,
  selected: Pick<EmploymentRecord, 'original_codes'>,
  series = 'total',
  metric: 'total' | 'average' = 'total',
): EmploymentTrendPoint[] {
  const identity = (codes: string[]) => [...codes].sort().join(',');
  return [...history.years]
    .sort((a, b) => a - b)
    .map((year) => {
      const rows = history.records.filter(
        (row) =>
          row.year === year &&
          identity(row.original_codes) === identity(selected.original_codes),
      );
      return rows.length === 1
        ? contractHoursPoint(rows[0], series, metric)
        : { year, value: null, interval: null };
    });
}
