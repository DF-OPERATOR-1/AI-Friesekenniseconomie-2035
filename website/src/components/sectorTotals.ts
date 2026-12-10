import { isUsableSbiRecord } from './employmentEligibility';
import type { EmploymentRecord } from './SectorEmployment';
import type { Interval } from './scenario2035';
export function sectorRecordRange(
  row: EmploymentRecord,
  measure: 'stock' | 'outflow',
): Interval | null {
  if (measure === 'outflow') {
    const cell = row.outflow;
    return cell?.value != null
      ? { lower: cell.value, upper: cell.value }
      : cell?.display === '<10'
        ? { lower: 0, upper: 9 }
        : null;
  }
  if (row.count != null) return { lower: row.count, upper: row.count };
  const cells = ['<20', '20-40', '40-65', '65+'].map((key) => row.ages?.[key]);
  if (cells.some((cell) => !cell || (cell.value === null && cell.display !== '<10')))
    return null;
  const lower = cells.reduce((sum, cell) => sum + (cell!.value ?? 0), 0);
  return {
    lower,
    upper: lower + 9 * cells.filter((cell) => cell!.value === null).length,
  };
}
export function sumSectorRecords(
  rows: EmploymentRecord[],
  measure: 'stock' | 'outflow',
): Interval | null {
  const seen = new Set<string>();
  let lower = 0,
    upper = 0;
  for (const row of rows) {
    if (!row.original_codes.length || row.original_codes.some((code) => seen.has(code)))
      return null;
    row.original_codes.forEach((code) => seen.add(code));
    const range = sectorRecordRange(row, measure);
    if (!range) return null;
    lower += range.lower;
    upper += range.upper;
  }
  return { lower, upper };
}
export function selectedSectorTotals(
  stock: EmploymentRecord[],
  allOutflow: EmploymentRecord[],
) {
  const codes = new Set(stock.flatMap((row) => row.original_codes));
  const outflow = allOutflow.filter(
    (row) =>
      row.original_codes.length && row.original_codes.every((code) => codes.has(code)),
  );
  const covered = new Set(outflow.flatMap((row) => row.original_codes));
  return {
    stock: sumSectorRecords(stock, 'stock'),
    outflow: [...codes].every((code) => covered.has(code))
      ? sumSectorRecords(outflow, 'outflow')
      : null,
  };
}

/** Keep only complete, comparable source populations, including shared outflow groups. */
export function matchingScenarioSectorGroups(
  stock: EmploymentRecord[],
  allOutflow: EmploymentRecord[],
) {
  const usableOutflow = allOutflow.filter(
    (row) => row.original_codes.length && sectorRecordRange(row, 'outflow') !== null,
  );
  let rows = stock.filter(
    (row) => row.original_codes.length && sectorRecordRange(row, 'stock') !== null,
  );
  // Removing an incomplete stock group can also invalidate a shared outflow group.
  while (rows.length) {
    const codes = new Set(rows.flatMap((row) => row.original_codes));
    const matching = usableOutflow.filter((row) =>
      row.original_codes.every((code) => codes.has(code)),
    );
    const covered = new Set(matching.flatMap((row) => row.original_codes));
    const complete = rows.filter((row) =>
      row.original_codes.every((code) => covered.has(code)),
    );
    if (complete.length === rows.length) break;
    rows = complete;
  }
  const codes = new Set(rows.flatMap((row) => row.original_codes));
  const matching = usableOutflow.filter((row) =>
    row.original_codes.every((code) => codes.has(code)),
  );
  // Rows covered by one outflow aggregate must be selected or excluded together.
  const remaining = new Set(rows);
  const groups: EmploymentRecord[][] = [];
  for (const row of rows) {
    if (!remaining.delete(row)) continue;
    const group = [row];
    const members = new Set(row.original_codes);
    let changed = true;
    while (changed) {
      changed = false;
      for (const outflow of matching) {
        if (outflow.original_codes.some((code) => members.has(code)))
          for (const code of outflow.original_codes)
            if (!members.has(code)) {
              members.add(code);
              changed = true;
            }
      }
      for (const candidate of remaining)
        if (candidate.original_codes.some((code) => members.has(code))) {
          remaining.delete(candidate);
          group.push(candidate);
          candidate.original_codes.forEach((code) => members.add(code));
          changed = true;
        }
    }
    groups.push(group);
  }
  return { rows, groups, excludedCount: stock.length - rows.length };
}

export function formatSectorTotal(value: Interval | null) {
  if (!value) return 'Niet beschikbaar';
  const format = (number: number) =>
    number.toLocaleString('nl-NL', { maximumFractionDigits: 0 });
  return value.lower === value.upper
    ? format(value.lower)
    : `${format(Math.floor(value.lower))}–${format(Math.ceil(value.upper))}`;
}

export type SectorTotalsState = ReturnType<typeof selectedSectorTotals> & {
  ready: boolean;
  selectedCount: number;
  annualGrowth?: number | null;
  estimatedOutflow?: boolean;
};
export function allocateSectorTotals(
  totals: ReturnType<typeof selectedSectorTotals> | null,
  share: number | null,
) {
  if (!totals || share === null || !Number.isFinite(share) || share < 0 || share > 100)
    return null;
  const scale = (value: Interval | null) =>
    value
      ? { lower: (value.lower * share) / 100, upper: (value.upper * share) / 100 }
      : null;
  return { stock: scale(totals.stock), outflow: scale(totals.outflow) };
}

/** Alleen ontbrekende broncijfers aanvullen; gebruikersinvoer blijft een scenario. */
export function completeScenarioSectorTotals(
  totals: ReturnType<typeof selectedSectorTotals>,
  estimates: { outflow?: string },
) {
  const estimate = (input: string | undefined): Interval | null => {
    if (!input?.trim()) return null;
    const normalized = input.trim().replace(/\s/g, '').replace(',', '.');
    if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
    const value = Number(normalized);
    return Number.isFinite(value) && Number.isSafeInteger(Math.ceil(value))
      ? { lower: value, upper: value }
      : null;
  };
  return {
    stock: totals.stock,
    outflow: totals.outflow ?? estimate(estimates.outflow),
  };
}

export function outflowPercentage(stock: Interval | null, outflow: Interval | null) {
  if (!stock || !outflow || stock.upper <= 0 || outflow.lower > stock.upper)
    return null;
  return {
    lower: Math.min(100, (100 * outflow.lower) / stock.upper),
    upper: stock.lower > 0 ? Math.min(100, (100 * outflow.upper) / stock.lower) : 100,
  };
}
export function sectorOutflowBars(
  rows: EmploymentRecord[],
  outflow: EmploymentRecord[],
  share: number | null,
) {
  return rows.map((row) => {
    const totals = allocateSectorTotals(selectedSectorTotals([row], outflow), share);
    return {
      key: row.id,
      code: row.source_code,
      label: row.grouped ? row.label.split(' (')[0] : row.label,
      stock: totals?.stock ?? null,
      outflow: totals?.outflow ?? null,
      percentage: outflowPercentage(totals?.stock ?? null, totals?.outflow ?? null),
    };
  });
}

/** Een groei-aanpassing verandert de raming voor 2035, niet de bronstand van 2025. */
export function scenarioStockKpi(stock: Interval | null, annualGrowth: string) {
  if (annualGrowth === '') return { label: 'Werkenden in 2025', value: stock };
  const growth = Number(annualGrowth.trim().replace(',', '.'));
  const label = 'Geraamde werkenden in 2035';
  if (
    !stock ||
    !annualGrowth.trim() ||
    !Number.isFinite(growth) ||
    growth < -100 ||
    growth > 100
  )
    return { label, value: null };
  const factor = (1 + growth / 100) ** 10;
  const value = { lower: stock.lower * factor, upper: stock.upper * factor };
  return {
    label,
    value: [value.lower, value.upper].every((n) => Number.isSafeInteger(Math.ceil(n)))
      ? value
      : null,
  };
}

/** Gebruik dezelfde bronregels voor de beroepskeuze en de SBI-selectie. */
export function scenarioSectorSourceRows(
  activities: { code: string; version: string }[],
  records: EmploymentRecord[],
) {
  const codes = activities
    .filter((row) => row.version.includes('2008'))
    .map((row) => row.code);
  return {
    stock: records.filter(
      (row) =>
        row.year === 2025 &&
        isUsableSbiRecord(row) &&
        codes.some((code) =>
          row.codes.some(
            (source) => source.startsWith(code) || code.startsWith(source),
          ),
        ),
    ),
    outflow: records.filter((row) => row.outflow && isUsableSbiRecord(row)),
  };
}

export function knownScenarioEmploymentSources(
  activities: { code: string; version: string }[],
  records: EmploymentRecord[],
) {
  const rows = scenarioSectorSourceRows(activities, records);
  if (!rows.stock.length) return false;
  const totals = selectedSectorTotals(rows.stock, rows.outflow);
  // Een bronbandbreedte en een werkelijk gerapporteerde nul blijven bruikbaar.
  return (
    totals.stock !== null &&
    totals.outflow !== null &&
    totals.outflow.lower <= totals.stock.upper
  );
}
