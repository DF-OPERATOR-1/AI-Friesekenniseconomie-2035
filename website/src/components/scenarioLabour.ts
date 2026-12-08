/** Source observations stay immutable; user overrides are stored separately by ISCO. */
export type LabourKey = 'stock' | 'outflow' | 'demand';
export type LabourObservation = {
  value: number;
  source: string;
  referenceYear: number;
  url?: string;
};
export type LabourSources = Record<
  string,
  Partial<Record<LabourKey, LabourObservation>>
>;
export type LabourOverrides = Record<string, Partial<Record<LabourKey, string>>>;
export function resolveLabourValue(
  observation: LabourObservation | undefined,
  override: string | undefined,
) {
  const source =
    observation && Number.isFinite(observation.value) && observation.value >= 0
      ? observation
      : undefined;
  return {
    value: override !== undefined ? override : source ? String(source.value) : '',
    origin:
      override !== undefined
        ? ('user' as const)
        : source
          ? ('data' as const)
          : ('missing' as const),
    source,
  };
}
export function resetLabourValue(
  overrides: LabourOverrides,
  code: string,
  key: LabourKey,
): LabourOverrides {
  const next = { ...overrides[code] };
  delete next[key];
  return { ...overrides, [code]: next };
}

export type SectorLabourSelection = {
  stock?: import('./SectorEmployment').EmploymentRecord;
  outflow?: import('./SectorEmployment').EmploymentRecord;
};
export function sectorLabourEstimate(
  selection: SectorLabourSelection,
  share: number | null,
) {
  if (
    share === null ||
    !Number.isFinite(share) ||
    share < 0 ||
    share > 100 ||
    selection.stock?.year !== 2025
  )
    return null;
  const row = selection.stock;
  const cells = ['<20', '20-40', '40-65', '65+'].map((age) => row.ages?.[age]);
  let stock: { lower: number; upper: number } | null = null;
  if (row.count != null && Number.isFinite(row.count) && row.count >= 0)
    stock = { lower: row.count, upper: row.count };
  else if (
    cells.every((cell) => cell && (cell.value !== null || cell.display === '<10'))
  ) {
    const lower = cells.reduce((sum, cell) => sum + (cell!.value ?? 0), 0);
    stock = {
      lower,
      upper: lower + cells.filter((cell) => cell!.value === null).length * 9,
    };
  }
  const estimate = selection.outflow;
  const samePopulation =
    estimate &&
    [...estimate.original_codes].sort().join(',') ===
      [...row.original_codes].sort().join(',');
  const cell = samePopulation ? estimate.outflow : undefined;
  const outflow =
    cell?.value != null && Number.isFinite(cell.value) && cell.value >= 0
      ? { lower: cell.value, upper: cell.value }
      : cell?.display === '<10'
        ? { lower: 0, upper: 9 }
        : null;
  const allocate = (value: { lower: number; upper: number } | null) =>
    value
      ? { lower: (value.lower * share) / 100, upper: (value.upper * share) / 100 }
      : null;
  return {
    stock: allocate(stock),
    outflow: allocate(outflow),
    demand: allocate(outflow),
  };
}
