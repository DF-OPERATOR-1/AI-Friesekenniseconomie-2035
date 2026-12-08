import type { EmploymentRecord } from './SectorEmployment';
/** Uitsluitend afzonderlijk gerapporteerde SBI-codes; nationale 'overige'-klassen blijven geldig. */
export function isIndividualSbiRecord(row: EmploymentRecord) {
  return (
    !row.grouped &&
    !row.source_code.includes('_overig') &&
    row.original_codes.length === 1 &&
    row.codes.length === 1 &&
    /^\d{2,5}$/.test(row.codes[0])
  );
}

/** Gebruik ook expliciete bronaggregaten, zonder hun waarden over groepsleden te verdelen. */
export function isUsableSbiRecord(row: EmploymentRecord) {
  return (
    row.original_codes.length > 0 &&
    row.codes.length > 0 &&
    row.codes.every((code) => /^\d{2,5}$/.test(code))
  );
}
