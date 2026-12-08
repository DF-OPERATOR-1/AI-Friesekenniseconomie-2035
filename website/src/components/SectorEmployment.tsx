import { isUsableSbiRecord } from './employmentEligibility';
import type { SectorLabourSelection } from './scenarioLabour';
import { useEffect, useState } from 'react';

type SourceCell = { value: number | null; display: string; status: string };
export type EmploymentRecord = {
  id: string;
  source: string;
  source_code: string;
  original_codes: string[];
  members?: { source_code: string; code: string | null; label: string }[];
  codes: string[];
  label: string;
  grouped: boolean;
  year?: number;
  count?: number | null;
  known_count?: number;
  ages?: Record<string, SourceCell>;
  hours?: Record<string, SourceCell>;
  outflow?: SourceCell;
  lost_hours?: SourceCell;
};
export type EmploymentData = {
  records: EmploymentRecord[];
  hierarchy: { code: string; label: string; parent: string | null; section: string }[];
  sections: Record<string, string>;
};

export function matchesActivity(row: EmploymentRecord, codes: string[]) {
  return codes.some((code) =>
    row.codes.some((source) => source.startsWith(code) || code.startsWith(source)),
  );
}
export function sourceCount(row: EmploymentRecord) {
  if (row.count != null) return row.count.toLocaleString('nl-NL');
  const cells = ['<20', '20-40', '40-65', '65+'].map((age) => row.ages?.[age]);
  if (cells.some((cell) => !cell || (cell.value === null && cell.display !== '<10')))
    return 'Niet beschikbaar';
  const lower = cells.reduce((sum, cell) => sum + (cell!.value ?? 0), 0);
  const hidden = cells.filter((cell) => cell!.value === null).length;
  return hidden
    ? `${lower.toLocaleString('nl-NL')}–${(lower + hidden * 9).toLocaleString('nl-NL')}`
    : lower.toLocaleString('nl-NL');
  return 'Niet beschikbaar';
}
function sectorCode(row: EmploymentRecord) {
  return row.grouped
    ? `Samengevoegde groep, broncode ${row.source_code}`
    : `SBI ${row.codes.join(', ') || row.source_code}`;
}
function sourceCell(cell?: SourceCell) {
  return cell?.value != null
    ? cell.value.toLocaleString('nl-NL', { maximumFractionDigits: 2 })
    : (cell?.display ?? 'Niet beschikbaar');
}
export function AgeDistribution({
  row,
  years,
  onYearChange,
}: {
  row: EmploymentRecord;
  years?: number[];
  onYearChange?: (year: number) => void;
}) {
  const groups = [
    ['<20', 'Jonger dan 20'],
    ['20-40', '20–40 jaar'],
    ['40-65', '40–65 jaar'],
    ['65+', '65 jaar en ouder'],
  ];
  const maximum = Math.max(
    1,
    ...Object.values(row.ages ?? {}).map((cell) => cell.value ?? 0),
  );
  return (
    <figure
      className="education-trend employment-age-chart"
      aria-label={`Leeftijdsverdeling: ${row.label}`}
    >
      <figcaption>Leeftijdsverdeling</figcaption>
      {years?.length && onYearChange ? (
        <label className="education-trend-selector">
          <span>Jaar</span>
          <select
            value={row.year ?? 2025}
            onChange={(event) => onYearChange(Number(event.target.value))}
          >
            {[...years]
              .sort((a, b) => b - a)
              .map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
          </select>
        </label>
      ) : (
        <p className="education-trend-selection">Werkenden in {row.year ?? 2025}</p>
      )}
      <ul aria-label="Aantal werkenden per leeftijdsgroep">
        {groups.map(([key, label]) => {
          const cell = row.ages?.[key];
          return (
            <li key={key}>
              <span className="employment-age-label">{label}</span>
              <span className="employment-age-track" aria-hidden="true">
                {cell?.value != null && (
                  <span
                    className="employment-age-bar"
                    style={{ width: `${(cell.value / maximum) * 100}%` }}
                  />
                )}
              </span>
              <strong>{sourceCell(cell)}</strong>
            </li>
          );
        })}
      </ul>
      <p className="education-trend-note employment-chart-source">
        Bron: eigen berekeningen DataFryslân o.b.v. CBS-microdata
      </p>
    </figure>
  );
}

export function SectorEmployment({
  activities,
  scenario = false,
  onSelectionChange,
}: {
  onSelectionChange?: (selection: SectorLabourSelection) => void;
  activities: { code: string; version: string }[];
  scenario?: boolean;
}) {
  const [data, setData] = useState<EmploymentData | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedSource, setSelectedSource] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/atlas/microcbs_werkgelegenheid.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('Bron niet beschikbaar');
        return response.json();
      })
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  const codes = [
    ...new Set(
      activities.filter((row) => row.version.includes('2008')).map((row) => row.code),
    ),
  ];
  const records =
    data?.records.filter(
      (row) =>
        (row.year === 2025 || row.outflow) &&
        isUsableSbiRecord(row) &&
        matchesActivity(row, codes),
    ) ?? [];
  const stock = records.filter((row) => row.year === 2025);
  const outflow = records.filter((row) => row.outflow);
  const selected = stock.find((row) => row.id === selectedSource) ?? stock[0];
  const selectedOutflow = selected
    ? outflow.find(
        (row) => row.original_codes.join(',') === selected.original_codes.join(','),
      )
    : undefined;
  useEffect(() => {
    onSelectionChange?.({ stock: selected, outflow: selectedOutflow });
  }, [selected, selectedOutflow, onSelectionChange]);
  return (
    <div className="sector-employment occupation-activities-compact">
      <div className="scenario-block-heading">
        <h4>Werkenden bij verwante bedrijfsactiviteiten</h4>
        <span className="scenario-badge">
          Eigen berekeningen DataFryslân o.b.v. CBS-microdata
        </span>
      </div>
      <p>
        Het gaat om mensen die in Fryslân wonen en werken, in alle beroepen binnen de
        gekoppelde bedrijfsactiviteiten. De cijfers laten niet zien hoeveel mensen dit
        specifieke beroep hebben.
      </p>
      {!data && (
        <p role="status">
          {failed
            ? 'De sectorcijfers konden niet worden geladen.'
            : 'Sectorcijfers laden…'}
        </p>
      )}
      {data && !records.length && (
        <p>
          Voor deze koppelingen zijn geen SBI-broncijfers gevonden. Dit betekent niet
          dat het beroep hier niet voorkomt.
        </p>
      )}
      {!!records.length && (
        <>
          <>
            {scenario && !!stock.length && (
              <label className="scenario-field">
                <span>Bekijk bedrijfsactiviteit</span>
                <select
                  value={selected?.id ?? ''}
                  onChange={(event) => setSelectedSource(event.target.value)}
                >
                  {stock.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.label} ({sectorCode(row)})
                    </option>
                  ))}
                </select>
              </label>
            )}
            {scenario && (
              <div className="education-summary-grid">
                <article className="education-summary-card">
                  <h3>Werkenden in de bedrijfsactiviteit</h3>
                  <p className="education-summary-value">
                    {selected ? sourceCount(selected) : 'Niet beschikbaar'}
                  </p>
                  <span>2025, alle beroepen samen</span>
                </article>
                <article className="education-summary-card">
                  <h3>Verwachte uitstroom in 2035</h3>
                  <p className="education-summary-value">
                    {sourceCell(selectedOutflow?.outflow)}
                  </p>
                  <span>2035, alle beroepen samen</span>
                </article>
              </div>
            )}
          </>
          <div className="sector-employment-table">
            <table>
              <caption>
                Aantallen per bedrijfsactiviteit, geen optelsom voor het beroep
              </caption>
              <thead>
                <tr>
                  <th>Bedrijfsactiviteit</th>
                  <th>Werkenden 2025</th>
                  <th>Verwachte uitstroom in 2035</th>
                </tr>
              </thead>
              <tbody>
                {stock.map((row) => {
                  const estimate = outflow.find(
                    (item) =>
                      item.original_codes.join(',') === row.original_codes.join(','),
                  );
                  return (
                    <tr key={row.id}>
                      <th scope="row">
                        {row.label}
                        <small>{sectorCode(row)}</small>
                      </th>
                      <td>{sourceCount(row)}</td>
                      <td>{sourceCell(estimate?.outflow)}</td>
                    </tr>
                  );
                })}
                {outflow
                  .filter(
                    (row) =>
                      !stock.some(
                        (item) =>
                          item.original_codes.join(',') ===
                          row.original_codes.join(','),
                      ),
                  )
                  .map((row) => (
                    <tr key={row.id}>
                      <th scope="row">
                        {row.label}
                        <small>{sectorCode(row)}</small>
                      </th>
                      <td>Geen overeenkomstige bronregel</td>
                      <td>{sourceCell(row.outflow)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="source-caption">
            De uitstroomcijfers geven de verwachte uitstroom in 2035 weer. De
            cumulatieve groei van het aantal personen vanaf basisjaar 2025 is al in deze
            raming verwerkt. Afzonderlijke en gegroepeerde bronregels worden meegenomen.
            Dit zijn sectorcijfers, geen beroepsaantallen.
          </p>
        </>
      )}
    </div>
  );
}

export function EmploymentSourceNote() {
  return (
    <p>
      Aangeleverde microCBS-bestanden: leeftijdsopbouw per SBI (aantallen en uren,
      2018–2025) en verwachte uitstroom in 2035. De uitstroomraming houdt al rekening
      met de cumulatieve groei van het aantal personen vanaf basisjaar 2025 en wordt één
      keer verwerkt. Volgens de toelichting bij de bestanden gaat het om mensen die in
      Fryslân wonen en werken. Alle drie de CSV-bestanden gebruiken SBI 2008.
      Contracturen worden weergegeven in uren. De bedrijfseenheid is nog niet opgegeven.
      Afgeschermde aantallen blijven onbekend. Er is geen gemeten verdeling over
      beroepen beschikbaar. Afzonderlijke en gegroepeerde SBI-bronregels worden
      meegenomen. Cijfers voor een samengevoegde groep worden niet over losse codes
      verdeeld.
    </p>
  );
}
