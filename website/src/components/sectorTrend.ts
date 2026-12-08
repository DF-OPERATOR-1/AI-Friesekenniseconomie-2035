import type { EmploymentRecord } from './SectorEmployment';
import type { Interval } from './scenario2035';
import { sumSectorRecords } from './sectorTotals';
export type SectorTrendPoint = { year: number; stock: Interval | null };
const population = (row: EmploymentRecord) => [...row.original_codes].sort().join('|');
export function selectedSectorTrend(
  selected: EmploymentRecord[],
  history: EmploymentRecord[],
): SectorTrendPoint[] {
  const years = [
    ...new Set(
      history.map((row) => row.year).filter((year): year is number => year != null),
    ),
  ].sort();
  return years.map((year) => {
    const rows = selected.map((source) =>
      history.filter(
        (row) => row.year === year && population(row) === population(source),
      ),
    );
    return {
      year,
      stock:
        selected.length && rows.every((matches) => matches.length === 1)
          ? sumSectorRecords(
              rows.map((matches) => matches[0]),
              'stock',
            )
          : null,
    };
  });
}
export function sectorAnnualGrowth(points: SectorTrendPoint[]) {
  const known = points.filter(
    (point): point is { year: number; stock: Interval } => point.stock != null,
  );
  const first = known[0],
    last = known.at(-1);
  if (
    !first ||
    !last ||
    first.year >= last.year ||
    first.stock.lower <= 0 ||
    last.stock.lower <= 0
  )
    return null;
  const years = last.year - first.year;
  const lower = ((last.stock.lower / first.stock.upper) ** (1 / years) - 1) * 100;
  const upper = ((last.stock.upper / first.stock.lower) ** (1 / years) - 1) * 100;
  const value =
    (((last.stock.lower + last.stock.upper) /
      (first.stock.lower + first.stock.upper)) **
      (1 / years) -
      1) *
    100;
  return { value, lower, upper, firstYear: first.year, lastYear: last.year };
}
export function projectedSectorTrend(
  stock: Interval | null,
  growth: number | null,
): SectorTrendPoint[] {
  if (
    !stock ||
    growth == null ||
    !Number.isFinite(growth) ||
    growth < -100 ||
    growth > 100
  )
    return [];
  return Array.from({ length: 11 }, (_, i) => ({
    year: 2025 + i,
    stock: {
      lower: stock.lower * (1 + growth / 100) ** i,
      upper: stock.upper * (1 + growth / 100) ** i,
    },
  }));
}
