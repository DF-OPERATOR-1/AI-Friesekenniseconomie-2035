import { RangeInfo, EMPLOYMENT_RANGE_INFO } from './EducationInfo';
import { useEffect, useState } from 'react';
import type { EmploymentData, EmploymentRecord } from './SectorEmployment';
import { isUsableSbiRecord } from './employmentEligibility';
import { sumSectorRecords, formatSectorTotal } from './sectorTotals';
export type LinkedActivity = { code: string; label: string; explanation: string };
type Measure = 'stock' | 'outflow';
type SourceActivityRow = {
  key: string;
  sourceCode: string;
  sourceCodes: string[];
  label: string;
  codes: string[];
  originalCodes: string[];
  members: NonNullable<EmploymentRecord['members']>;
  grouped: boolean;
  matchedCodes: string[];
  stock: EmploymentRecord[];
  outflow: EmploymentRecord[];
};
const population = (row: EmploymentRecord) => [...row.original_codes].sort().join('|');
const overlaps = (row: EmploymentRecord, code: string) =>
  row.codes.some((source) => source.startsWith(code) || code.startsWith(source));
export function combineOccupationActivityFigures(
  activities: LinkedActivity[],
  records: EmploymentRecord[],
) {
  const unique = [...new Map(activities.map((row) => [row.code, row])).values()];
  const linked = unique.filter(
    (row) =>
      !unique.some(
        (other) => other.code !== row.code && other.code.startsWith(row.code),
      ),
  );
  const rows = new Map<string, SourceActivityRow>();
  const seen = new Set<string>();
  for (const source of records) {
    if (!isUsableSbiRecord(source)) continue;
    const measure: Measure | null = source.outflow
      ? 'outflow'
      : source.year === 2025
        ? 'stock'
        : null;
    const matches = linked.filter((activity) => overlaps(source, activity.code));
    if (!measure || !matches.length || seen.has(`${measure}:${source.id}`)) continue;
    seen.add(`${measure}:${source.id}`);
    // Dezelfde CSV-bronpopulatie mag één rij vormen; een naam of broncode is niet genoeg.
    const key = population(source);
    const row = rows.get(key) ?? {
      key,
      sourceCode: source.source_code,
      sourceCodes: [],
      label: source.label,
      codes: source.codes,
      originalCodes: source.original_codes,
      members: source.members ?? [],
      grouped: source.grouped,
      matchedCodes: matches.map((activity) => activity.code),
      stock: [],
      outflow: [],
    };
    row[measure].push(source);
    if (!row.sourceCodes.includes(source.source_code))
      row.sourceCodes.push(source.source_code);
    row.grouped = row.grouped || source.grouped;
    rows.set(key, row);
  }
  return {
    rows: [...rows.values()].sort(
      (a, b) =>
        a.sourceCode
          .replace('_overig', '~')
          .localeCompare(b.sourceCode.replace('_overig', '~')) ||
        a.key.localeCompare(b.key),
    ),
  };
}
export function activityFigureLabel(
  records: EmploymentRecord[],
  measure: Measure,
  grouped: boolean,
) {
  if (!records.length)
    return grouped ? 'Niet afzonderlijk beschikbaar' : 'Niet beschikbaar';
  if (
    measure === 'outflow' &&
    records.length === 1 &&
    records[0].outflow?.value == null &&
    records[0].outflow?.display === '<10'
  )
    return '<10';
  return formatSectorTotal(sumSectorRecords(records, measure));
}
function ActivityGroupMembers({ group }: { group: SourceActivityRow }) {
  if (!group.members.length) return <span>SBI {group.codes.join(', ')}</span>;
  return (
    <ul className="occupation-activity-members">
      {group.members.map((member) => (
        <li key={member.source_code}>
          {member.label}
          <small>
            SBI {member.code ?? member.source_code}
            {member.code !== member.source_code
              ? ` (broncode ${member.source_code})`
              : ''}
          </small>
        </li>
      ))}
    </ul>
  );
}
export function OccupationActivityFigures({
  activities,
  data,
  loading = false,
  error = false,
}: {
  activities: LinkedActivity[];
  data: EmploymentData | null;
  loading?: boolean;
  error?: boolean;
}) {
  const { rows } = combineOccupationActivityFigures(activities, data?.records ?? []);
  const label = (records: EmploymentRecord[], measure: Measure) =>
    loading ? 'Laden…' : activityFigureLabel(records, measure, false);
  return (
    <>
      <h3>Werkenden in Fryslân</h3>
      <p className="occupation-activity-population">
        De cijfers gaan over mensen die in Fryslân wonen én werken. Ze omvatten alle
        beroepen binnen deze bedrijfsactiviteiten.
      </p>
      {error && (
        <p role="alert">
          De cijfers konden niet worden geladen. Probeer de pagina opnieuw.
        </p>
      )}
      {rows.some((row) =>
        [
          activityFigureLabel(row.stock, 'stock', false),
          activityFigureLabel(row.outflow, 'outflow', false),
        ].some((value) => value.includes('–')),
      ) && (
        <p className="source-caption">
          <RangeInfo text={EMPLOYMENT_RANGE_INFO} />
        </p>
      )}
      <div
        className="occupation-activity-table-scroll"
        role="region"
        aria-label="Bedrijfsactiviteiten en werkenden"
        tabIndex={0}
      >
        <table className="occupation-activity-table">
          <thead>
            <tr>
              <th>Bedrijfsactiviteit</th>
              <th>Werkenden in 2025</th>
              <th>Verwachte uitstroom in 2035</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  <span className="occupation-activity-name" title={row.label}>
                    {row.grouped ? row.label.split(' (')[0] : row.label}
                  </span>
                  <small>
                    Broncode{row.sourceCodes.length > 1 ? 's' : ''}{' '}
                    {row.sourceCodes.join(', ')}
                    {row.grouped ? ' — samengevoegde bronregel' : ''}
                  </small>
                  <small>Aansluiting via SBI {row.matchedCodes.join(', ')}</small>
                  {row.grouped && (
                    <details className="occupation-activity-more-members">
                      <summary>
                        Bijbehorende SBI-codes ({row.originalCodes.length})
                      </summary>
                      <ActivityGroupMembers group={row} />
                      <p>Deze cijfers gelden voor de bronregel als geheel.</p>
                    </details>
                  )}
                </th>
                <td>{label(row.stock, 'stock')}</td>
                <td>{label(row.outflow, 'outflow')}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={3}>
                  {loading
                    ? 'Cijfers laden…'
                    : error
                      ? 'Niet beschikbaar'
                      : 'Voor deze koppelingen zijn geen bronregels gevonden.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="source-caption">
        Bron: eigen berekeningen DataFryslân op basis van CBS-microdata.
      </p>
    </>
  );
}
export function OccupationActivityTable({
  activities,
}: {
  activities: LinkedActivity[];
}) {
  const [data, setData] = useState<EmploymentData | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/atlas/microcbs_werkgelegenheid.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, []);
  return (
    <OccupationActivityFigures
      activities={activities}
      data={data}
      loading={!data && !error}
      error={error}
    />
  );
}
