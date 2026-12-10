import { EducationInfo, EMPLOYMENT_RANGE_INFO } from './EducationInfo';
import { RelatedSearch, normalizeSearch } from './RelatedSearch';
import {
  buildEmploymentSearchIndex,
  searchEmploymentOccupations,
  employmentVisibleCodes,
} from './employmentSearch';
import {
  EmploymentOccupations,
  linkedEmploymentOccupations,
} from './EmploymentOccupations';
import type { OccupationProfile } from '../atlas/model';
import { EmploymentHours } from './EmploymentHours';
import { isUsableSbiRecord } from './employmentEligibility';
import type { EmploymentHistory } from './employmentTrendData';
import {
  Fragment,
  lazy,
  Suspense,
  useEffect,
  useState,
  useMemo,
  useDeferredValue,
  memo,
} from 'react';
const EmploymentTrend = lazy(() =>
  import('./EmploymentTrend').then((module) => ({ default: module.EmploymentTrend })),
);
import { AgeDistribution, sourceCount } from './SectorEmployment';
import type { EmploymentData, EmploymentRecord } from './SectorEmployment';

export function employmentAnchor(row: EmploymentRecord) {
  return row.grouped
    ? row.source_code.split('_')[0]
    : (row.codes[0] ?? row.source_code);
}
export function sortEmploymentRows(rows: EmploymentRecord[]) {
  return [...rows].sort((a, b) => {
    // Een restgroep hoort onder haar eigen ouder, na de benoemde kinderen.
    const key = (row: EmploymentRecord) =>
      `${employmentAnchor(row)}${row.grouped ? '~' : ''}`;
    return key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0;
  });
}
export function activityName(
  row: EmploymentRecord,
  hierarchy: EmploymentData['hierarchy'],
) {
  if (!row.grouped) return row.label;
  const parent = hierarchy.find((item) => item.code === employmentAnchor(row));
  return parent
    ? `Overige activiteiten binnen ${parent.label}`
    : row.label.split(' (')[0];
}
export function membershipLabel(
  member: NonNullable<EmploymentRecord['members']>[number],
) {
  return `${member.code ? `SBI ${member.code}` : 'Code onbekend'} ${member.label}${member.code !== member.source_code ? ` (broncode ${member.source_code})` : ''}`;
}
export function employmentHierarchyEntries(
  rows: EmploymentRecord[],
  hierarchy: EmploymentData['hierarchy'],
) {
  const entries: (
    | { kind: 'group'; code: string; label: string; depth: number }
    | { kind: 'activity'; row: EmploymentRecord; depth: number }
  )[] = [];
  const opened = new Set<string>();
  for (const row of sortEmploymentRows(rows)) {
    const anchor = employmentAnchor(row);
    const parents = hierarchy
      .filter(
        (item) =>
          item.code.length > 2 &&
          anchor.startsWith(item.code) &&
          (item.code.length < anchor.length || (row.grouped && item.code === anchor)),
      )
      .sort((a, b) => a.code.length - b.code.length);
    for (const parent of parents) {
      if (opened.has(parent.code)) continue;
      opened.add(parent.code);
      entries.push({
        kind: 'group',
        code: parent.code,
        label: parent.label,
        depth: parent.code.length - 2,
      });
    }
    entries.push({
      kind: 'activity',
      row,
      depth: Math.max(1, anchor.length - 2 + (row.grouped ? 1 : 0)),
    });
  }
  return entries;
}
export function resolveEmploymentRecord(records: EmploymentRecord[], code: string) {
  const exact = records.find((row) => row.source_code === code);
  if (exact) return exact;
  const matches = records.filter(
    (row) =>
      row.members?.some((member) => member.code === code) ||
      (!row.grouped && row.codes.includes(code)),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
export function employmentCatalogueEntries(
  records: EmploymentRecord[],
  hierarchy: EmploymentData['hierarchy'],
  outflowRecords: EmploymentRecord[] = [],
  excludedRecords: EmploymentRecord[] = [],
) {
  const parents = new Set(hierarchy.map((item) => item.parent));
  const excludedMemberCodes = new Set(
    excludedRecords
      .filter((row) => row.grouped)
      .flatMap((row) => row.members?.map((member) => member.code) ?? []),
  );
  return [...hierarchy]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((item) => {
      const own = resolveEmploymentRecord(records, item.code);
      const projected = own
        ? undefined
        : resolveEmploymentRecord(outflowRecords, item.code);
      const target = own ?? projected;
      return {
        ...item,
        depth: item.code.length - 2,
        isParent: parents.has(item.code),
        targetCode: target?.source_code,
        targetMeasure: projected ? ('outflow' as const) : ('stock' as const),
        grouped: target?.grouped ?? false,
        mergedOnly: !target && excludedMemberCodes.has(item.code),
      };
    });
}
export function employmentSourceCatalogue(
  rows: ReturnType<typeof employmentCatalogueEntries>,
) {
  const available = rows.filter((row) => row.targetCode);
  return rows.filter((row) =>
    available.some((source) => source.code.startsWith(row.code)),
  );
}
export function employmentSectorGroups(
  rows: ReturnType<typeof employmentCatalogueEntries>,
  sections: Record<string, string>,
) {
  const letters = [...new Set(rows.map((row) => row.section))].sort();
  return letters.map((letter) => {
    const sectorRows = rows.filter((row) => row.section === letter);
    const codes = [...new Set(sectorRows.map((row) => row.code.slice(0, 2)))].sort();
    return {
      code: letter,
      label: sections[letter],
      divisions: codes.map((code) => ({
        code,
        label: sectorRows.find((row) => row.code === code)?.label ?? code,
        rows: sectorRows.filter((row) => row.code.startsWith(code)),
      })),
    };
  });
}
export type EmploymentFilters = {
  year: number;
  sector: string;
  division: string;
  query: string;
  measure?: 'outflow';
};
export function readEmploymentRoute(route: string) {
  const [path, search = ''] = route.split('?');
  const params = new URLSearchParams(search);
  const requestedYear = params.get('jaar') ?? '2025';
  const year = /^(201[89]|202[0-5])$/.test(requestedYear)
    ? Number(requestedYear)
    : 2025;
  const match = /^#werkgelegenheid\/sbi\/(\d{2,5}(?:_overig)?)$/.exec(path);
  return {
    detail: path !== '#werkgelegenheid',
    ...(params.get('bron') === 'uitstroom' ? { measure: 'outflow' as const } : {}),
    code: match?.[1] ?? null,
    year,
    sector: /^[A-U]$/.test(params.get('sector') ?? '') ? params.get('sector')! : '',
    division: /^\d{2}$/.test(params.get('bedrijfstak') ?? '')
      ? params.get('bedrijfstak')!
      : '',
    query: params.get('zoek') ?? '',
  };
}
function employmentQuery(filters: EmploymentFilters) {
  const params = new URLSearchParams({ jaar: String(filters.year) });
  if (filters.sector) params.set('sector', filters.sector);
  if (filters.division) params.set('bedrijfstak', filters.division);
  if (filters.query) params.set('zoek', filters.query);
  if (filters.measure === 'outflow') params.set('bron', 'uitstroom');
  return params.toString();
}
export function employmentDetailHref(code: string, filters: EmploymentFilters) {
  return `#werkgelegenheid/sbi/${encodeURIComponent(code)}?${employmentQuery(filters)}`;
}
export function employmentOverviewHref(filters: EmploymentFilters) {
  return `#werkgelegenheid?${employmentQuery({ ...filters, measure: undefined })}`;
}
export function Employment({
  route = '#werkgelegenheid',
  profiles = [],
  profilesLoading = false,
  profilesError = false,
}: {
  route?: string;
  profiles?: OccupationProfile[];
  profilesLoading?: boolean;
  profilesError?: boolean;
} = {}) {
  const parsed = readEmploymentRoute(route);
  const [data, setData] = useState<EmploymentData | null>(null);
  const [failed, setFailed] = useState(false);
  const [section, setSection] = useState(parsed.sector);
  const [division, setDivision] = useState(parsed.division);
  const [query, setQuery] = useState(parsed.query);
  const searchQuery = useDeferredValue(query);
  const [hoursMetric, setHoursMetric] = useState<'average' | 'total'>('average');
  const [closedSectors, setClosedSectors] = useState<Record<string, boolean>>({});
  const [closedDivisions, setClosedDivisions] = useState<Record<string, boolean>>({});
  useEffect(() => {
    setClosedSectors((current) => (Object.keys(current).length ? {} : current));
    setClosedDivisions((current) => (Object.keys(current).length ? {} : current));
  }, [searchQuery, section, division]);
  const [year, setYear] = useState(parsed.year);
  const filters = useMemo(
    () => ({
      year,
      sector: section,
      division,
      query: searchQuery,
      measure: parsed.measure,
    }),
    [year, section, division, searchQuery, parsed.measure],
  );
  useEffect(() => {
    setSection(parsed.sector);
    setDivision(parsed.division);
    setQuery(parsed.query);
    setYear(parsed.year);
  }, [route]);
  useEffect(() => {
    if (!parsed.detail)
      window.history.replaceState(
        window.history.state,
        '',
        employmentOverviewHref(filters),
      );
  }, [section, division, searchQuery, year, parsed.detail]);
  const [history, setHistory] = useState<EmploymentHistory | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(
      ['microcbs_werkgelegenheid.json', 'microcbs_werkgelegenheid_trend.json'].map(
        async (file) => {
          const response = await fetch(
            `${import.meta.env.BASE_URL}data/atlas/${file}`,
            { signal: controller.signal },
          );
          if (!response.ok) throw new Error('Bron niet beschikbaar');
          return response.json();
        },
      ),
    )
      .then(([current, trend]) => {
        setData(current);
        setHistory(trend);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  const hierarchy = data?.hierarchy ?? [];
  const stock = useMemo(
    () =>
      sortEmploymentRows(
        history?.records.filter((row) => row.year === year && isUsableSbiRecord(row)) ??
          [],
      ),
    [history, year],
  );
  const outflowRecords = useMemo(
    () => data?.records.filter((row) => row.outflow && isUsableSbiRecord(row)) ?? [],
    [data],
  );
  const catalogue = useMemo(
    () =>
      employmentCatalogueEntries(
        stock,
        data?.hierarchy ?? [],
        outflowRecords,
        data?.records ?? [],
      ),
    [stock, outflowRecords, data],
  );
  const displayedCatalogue = useMemo(
    () => employmentSourceCatalogue(catalogue),
    [catalogue],
  );
  const eligible = useMemo(
    () =>
      displayedCatalogue.filter(
        (row) =>
          (!section || row.section === section) &&
          (!division || row.code.startsWith(division)),
      ),
    [displayedCatalogue, section, division],
  );
  const searchIndex = useMemo(
    () =>
      buildEmploymentSearchIndex(
        profiles,
        displayedCatalogue.filter((row) => row.targetCode).map((row) => row.code),
      ),
    [profiles, displayedCatalogue],
  );
  const searchText = useMemo(
    () =>
      new Map(
        displayedCatalogue.map((row) => [
          row.code,
          normalizeSearch(`${row.code} ${row.label} ${row.targetCode ?? ''}`),
        ]),
      ),
    [displayedCatalogue],
  );
  const occupationLabels = useMemo(
    () => searchEmploymentOccupations(searchIndex, searchQuery),
    [searchIndex, searchQuery],
  );
  const matches = useMemo(() => {
    const search = normalizeSearch(searchQuery.trim());
    // Een bekende ISCO-code verwijst naar het beroep, ook als dezelfde cijfers
    // toevallig een andere bedrijfsactiviteit in de SBI-indeling aanduiden.
    const isOccupationCode =
      /^\d{4}$/.test(search) &&
      profiles.some((profile) => profile.isco_code === search);
    return search
      ? eligible.filter(
          (row) =>
            Boolean(occupationLabels.get(row.code)?.length) ||
            (!isOccupationCode && searchText.get(row.code)!.includes(search)),
        )
      : eligible;
  }, [eligible, searchQuery, occupationLabels, searchText, profiles]);
  const rows = useMemo(() => {
    if (matches === eligible) return eligible;
    const visible = employmentVisibleCodes(
      eligible.map((row) => row.code),
      matches.map((row) => row.code),
    );
    return eligible.filter((row) => visible.has(row.code));
  }, [eligible, matches]);
  const suppliedCount = rows.filter((row) => row.targetCode).length;
  const sectorGroups = useMemo(
    () => employmentSectorGroups(rows, data?.sections ?? {}),
    [rows, data],
  );
  const suggestions = useMemo(() => {
    const result = new Map<string, { href: string; title: string; context: string }>();
    for (const row of matches) {
      if (!row.targetCode) continue;
      const href = employmentDetailHref(row.targetCode, {
        ...filters,
        measure: row.targetMeasure === 'outflow' ? 'outflow' : undefined,
      });
      result.set(href, {
        href,
        title: `${row.code} ${row.label}`,
        context: occupationLabels.get(row.code)?.length
          ? `Inhoudelijke aansluiting: ${occupationLabels.get(row.code)!.slice(0, 2).join(', ')}`
          : 'Bekijk de cijfers voor deze bedrijfsactiviteit',
      });
      if (result.size === 6) break;
    }
    return [...result.values()];
  }, [matches, filters, occupationLabels]);
  const selected =
    parsed.detail && parsed.code
      ? (resolveEmploymentRecord(
          parsed.measure === 'outflow' ? outflowRecords : stock,
          parsed.code,
        ) ?? resolveEmploymentRecord(outflowRecords, parsed.code))
      : undefined;
  const requested = hierarchy.find((item) => item.code === parsed.code);
  const samePopulation = (left: EmploymentRecord, right: EmploymentRecord) =>
    [...left.original_codes].sort().join(',') ===
    [...right.original_codes].sort().join(',');
  const workerRow = selected?.outflow
    ? stock.find((row) => samePopulation(row, selected))
    : selected;
  const estimate = selected?.outflow
    ? selected
    : selected
      ? outflowRecords.find((row) => samePopulation(row, selected))
      : undefined;
  const divisions = hierarchy.filter(
    (item) => item.code.length === 2 && (!section || item.section === section),
  );
  const path = selected
    ? hierarchy
        .filter((item) => employmentAnchor(selected).startsWith(item.code))
        .sort((a, b) => a.code.length - b.code.length)
    : [];
  const occupationMatches = useMemo(
    () => (selected ? linkedEmploymentOccupations(profiles, selected.codes) : []),
    [profiles, selected?.codes.join(',')],
  );
  if (parsed.detail) {
    if (!data || !selected)
      return (
        <section className="container section employment-page employment-detail">
          <a className="profile-back" href={employmentOverviewHref(filters)}>
            Terug naar alle bedrijfsactiviteiten
          </a>
          {!data ? (
            <p role={failed ? 'alert' : 'status'}>
              {failed
                ? 'De werkgelegenheidsgegevens konden niet worden geladen.'
                : 'Werkgelegenheidsgegevens laden…'}
            </p>
          ) : (
            <>
              <h1 className="overview-page-title">
                {requested
                  ? `${requested.code} ${requested.label}`
                  : 'Bedrijfsactiviteit niet gevonden'}
              </h1>
              <p>
                Voor deze SBI-code is in het gekozen jaar geen expliciete koppeling in
                de aangeleverde bronregels beschikbaar.
              </p>
            </>
          )}
        </section>
      );
    const availableYears = [
      ...new Set([
        year,
        ...(history?.records
          .filter(
            (row) =>
              isUsableSbiRecord(row) &&
              (selected.outflow
                ? samePopulation(row, selected)
                : row.source_code === selected.source_code),
          )
          .map((row) => row.year!) ?? []),
      ]),
    ].sort((a, b) => b - a);
    const changeYear = (value: number) => {
      setYear(value);
      window.history.replaceState(
        window.history.state,
        '',
        employmentDetailHref(selected.source_code, { ...filters, year: value }),
      );
    };
    return (
      <div className="occupation-profile education-detail employment-page employment-detail">
        <section className="profile-header">
          <div className="container">
            <a className="profile-back" href={employmentOverviewHref(filters)}>
              Terug naar alle bedrijfsactiviteiten
            </a>
            <div className="education-header-meta">
              <p className="eyebrow">
                SBI {employmentAnchor(selected)}
                {selected.grouped ? ' overig' : ''}
              </p>
              <label className="education-count-year">
                Cijfers voor
                <select
                  value={year}
                  onChange={(event) => changeYear(Number(event.target.value))}
                >
                  {availableYears.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <h1>{activityName(selected, hierarchy)}</h1>
            <p className="source-caption">
              {
                data.sections[
                  hierarchy.find(
                    (item) => item.code === employmentAnchor(selected).slice(0, 2),
                  )?.section ?? ''
                ]
              }
              <br />
              {path.map((item) => `${item.code} ${item.label}`).join(' › ')}
              {selected.grouped ? ' › Overige activiteiten' : ''}
            </p>
          </div>
        </section>
        <div className="container">
          <section
            className="profile-section education-overview"
            aria-label="Bedrijfsactiviteit in cijfers"
          >
            <EmploymentSummaryCards
              year={year}
              worker={workerRow ?? selected}
              outflow={estimate}
              occupationCount={
                profilesLoading || profilesError ? null : occupationMatches.length
              }
              occupationLoading={profilesLoading}
            />
          </section>
          <section
            className="profile-section employment-figures"
            id="employment-selection"
          >
            <p className="eyebrow">Ontwikkelingen en leeftijdsopbouw</p>
            <h2>Aantal werkenden</h2>
            {workerRow ? (
              <div className="education-chart-grid employment-chart-grid">
                <div>
                  <AgeDistribution
                    row={{ ...workerRow, label: activityName(selected, hierarchy) }}
                  />
                </div>
                <div>
                  <Suspense fallback={<p role="status">Trendlijn laden…</p>}>
                    <EmploymentTrend
                      row={workerRow}
                      title={activityName(selected, hierarchy)}
                      historyData={history ?? undefined}
                      selectedYear={year}
                    />
                  </Suspense>
                </div>
              </div>
            ) : (
              <p className="source-caption">
                Voor deze groep is wel een uitstroomraming beschikbaar, maar geen
                passende leeftijdsverdeling of aantal werkenden.
              </p>
            )}
            {workerRow?.hours && (
              <section className="employment-hours employment-hours-section">
                <h2>Contracturen werkenden</h2>
                <div className="education-chart-grid employment-chart-grid">
                  <div>
                    <EmploymentHours
                      row={workerRow}
                      metric={hoursMetric}
                      onMetricChange={setHoursMetric}
                    />
                  </div>
                  <div>
                    <Suspense fallback={<p role="status">Trendlijn laden…</p>}>
                      <EmploymentTrend
                        row={workerRow}
                        title={activityName(selected, hierarchy)}
                        historyData={history ?? undefined}
                        selectedYear={year}
                        measure="hours"
                        hoursMetric={hoursMetric}
                      />
                    </Suspense>
                  </div>
                </div>
              </section>
            )}
            {selected.grouped && (
              <div className="employment-members">
                <h2>Deze SBI-codes vallen onder deze groep</h2>
                <p className="source-caption">
                  De cijfers gelden voor deze codes samen.
                </p>
                <ul>
                  {selected.members?.map((member) => (
                    <li key={member.source_code}>{membershipLabel(member)}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
          <EmploymentOccupations
            key={selected.source_code}
            matches={occupationMatches}
            loading={profilesLoading}
            error={profilesError}
          />
        </div>
      </div>
    );
  }
  return (
    <section className="container section education-page employment-page">
      <p className="eyebrow">Bedrijfsactiviteiten en beroepen</p>
      <h1 className="overview-page-title">Werkenden in Fryslân</h1>
      <p className="education-intro">
        Ontdek hoeveel mensen in Fryslân wonen en werken, hoe hun leeftijdsopbouw en
        contracturen zich ontwikkelen en wat de verwachte uitstroom is.
      </p>
      {!data && (
        <p role={failed ? 'alert' : 'status'}>
          {failed
            ? 'De werkgelegenheidsgegevens konden niet worden geladen. Vernieuw de pagina.'
            : 'Werkgelegenheidsgegevens laden…'}
        </p>
      )}
      {data && (
        <>
          <div className="research-controls education-controls employment-filters">
            <label className="employment-filter">
              <span>Sector</span>
              <select
                value={section}
                onChange={(event) => {
                  setSection(event.target.value);
                  setDivision('');
                }}
              >
                <option value="">Alle sectoren</option>
                {Object.entries(data.sections).map(([letter, name]) => (
                  <option key={letter} value={letter}>
                    {letter} {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="employment-filter">
              <span>Bedrijfstak</span>
              <select
                value={division}
                onChange={(event) => setDivision(event.target.value)}
              >
                <option value="">Alle bedrijfstakken</option>
                {divisions.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.code} {item.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="related-search-field">
              <label className="employment-filter">
                <span>Zoek op beroep of ISCO-08-code</span>
                <input
                  type="search"
                  autoComplete="off"
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }
                  }}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Bijvoorbeeld accountant of 2411"
                />
              </label>
              <RelatedSearch
                query={searchQuery}
                loading={profilesLoading}
                error={profilesError}
                suggestions={suggestions}
              />
            </div>
          </div>
          <div className="sector-employment employment-overview">
            <h2>Bedrijfsactiviteiten in de SBI-indeling</h2>
            <p>
              {suppliedCount.toLocaleString('nl-NL')} beschikbare SBI-codes. Kies een
              code of bedrijfsactiviteit voor de cijfers.
            </p>
            <div className="employment-table-actions">
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setClosedSectors({});
                  setClosedDivisions({});
                }}
              >
                Alles uitklappen
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setClosedSectors(
                    Object.fromEntries(
                      sectorGroups.map((sector) => [sector.code, true]),
                    ),
                  );
                  setClosedDivisions(
                    Object.fromEntries(
                      sectorGroups.flatMap((sector) =>
                        sector.divisions.map((branch) => [branch.code, true]),
                      ),
                    ),
                  );
                }}
              >
                Alles inklappen
              </button>
            </div>
            <EmploymentCatalogueTable
              sectorGroups={sectorGroups}
              filters={filters}
              closedSectors={closedSectors}
              closedDivisions={closedDivisions}
              setClosedSectors={setClosedSectors}
              setClosedDivisions={setClosedDivisions}
            />
          </div>
        </>
      )}
    </section>
  );
}
export function EmploymentSummaryCards({
  year,
  worker,
  outflow,
  occupationCount,
  occupationLoading = false,
}: {
  year: number;
  worker?: EmploymentRecord;
  outflow?: EmploymentRecord;
  occupationCount: number | null;
  occupationLoading?: boolean;
}) {
  const cards = [
    {
      title: `Werkenden in ${year}`,
      value: worker ? sourceCount(worker) : 'Niet beschikbaar',
    },
    {
      title: 'Verwachte uitstroom in 2035',
      value:
        outflow?.outflow?.value != null
          ? outflow.outflow.value.toLocaleString('nl-NL')
          : (outflow?.outflow?.display ?? 'Niet beschikbaar'),
    },
    {
      title: 'Aansluitende beroepsgroepen',
      value: occupationCount ?? (occupationLoading ? '…' : 'Niet beschikbaar'),
    },
  ];
  return (
    <div className="education-summary-grid education-overview-grid employment-overview-grid">
      {cards.map(({ title, value }) => (
        <article className="education-summary-card" key={title}>
          <h3>{title}</h3>
          <p
            className={`education-summary-value${value === 'Niet beschikbaar' ? ' employment-summary-unavailable' : ''}`}
          >
            {value}
          </p>
          {typeof value === 'string' && value.includes('–') && (
            <p className="education-summary-scope education-range-label">
              Bandbreedte <EducationInfo text={EMPLOYMENT_RANGE_INFO} />
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

export const EmploymentCatalogueTable = memo(function EmploymentCatalogueTable({
  sectorGroups,
  filters,
  closedSectors,
  closedDivisions,
  setClosedSectors,
  setClosedDivisions,
}: {
  sectorGroups: ReturnType<typeof employmentSectorGroups>;
  filters: EmploymentFilters;
  closedSectors: Record<string, boolean>;
  closedDivisions: Record<string, boolean>;
  setClosedSectors: import('react').Dispatch<
    import('react').SetStateAction<Record<string, boolean>>
  >;
  setClosedDivisions: import('react').Dispatch<
    import('react').SetStateAction<Record<string, boolean>>
  >;
}) {
  return (
    <div className="sector-employment-table employment-table-scroll">
      <table>
        <thead>
          <tr>
            <th>SBI</th>
            <th>Bedrijfsactiviteit</th>
          </tr>
        </thead>
        <tbody>
          {sectorGroups.map((sector) => (
            <Fragment key={sector.code}>
              <tr className="employment-section">
                <th colSpan={2}>
                  <button
                    type="button"
                    className="employment-disclosure"
                    aria-expanded={!closedSectors[sector.code]}
                    aria-label={`${closedSectors[sector.code] ? 'Uitklappen' : 'Inklappen'}: sector ${sector.code} ${sector.label}`}
                    onClick={() =>
                      setClosedSectors((current) => ({
                        ...current,
                        [sector.code]: !current[sector.code],
                      }))
                    }
                  >
                    <span aria-hidden="true">
                      {closedSectors[sector.code] ? '▸' : '▾'}
                    </span>{' '}
                    {sector.code} {sector.label}
                  </button>
                </th>
              </tr>
              {!closedSectors[sector.code] &&
                sector.divisions.map((branch) => (
                  <Fragment key={branch.code}>
                    {branch.rows
                      .filter((row) => row.code === branch.code)
                      .map((row) => (
                        <EmploymentCatalogueRow
                          key={row.code}
                          row={row}
                          filters={filters}
                          toggle={{
                            expanded: !closedDivisions[branch.code],
                            onToggle: () =>
                              setClosedDivisions((current) => ({
                                ...current,
                                [branch.code]: !current[branch.code],
                              })),
                          }}
                        />
                      ))}
                    {!closedDivisions[branch.code] &&
                      branch.rows
                        .filter((row) => row.code !== branch.code)
                        .map((row) => (
                          <EmploymentCatalogueRow
                            key={row.code}
                            row={row}
                            filters={filters}
                          />
                        ))}
                  </Fragment>
                ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
});
function EmploymentCatalogueRow({
  row,
  filters,
  sectionLabel,
  toggle,
}: {
  toggle?: { expanded: boolean; onToggle: () => void };
  row: ReturnType<typeof employmentCatalogueEntries>[number];
  filters: EmploymentFilters;
  sectionLabel?: string;
}) {
  const href = employmentDetailHref(row.targetCode ?? row.code, {
    ...filters,
    measure: row.targetMeasure === 'outflow' ? 'outflow' : undefined,
  });
  return (
    <>
      {sectionLabel && (
        <tr className="employment-section">
          <th colSpan={2}>{sectionLabel}</th>
        </tr>
      )}
      <tr
        className={
          row.isParent
            ? `employment-hierarchy-heading employment-level-${row.depth}${row.depth === 0 ? ' employment-parent' : ''}`
            : undefined
        }
      >
        <td style={{ paddingInlineStart: `${0.65 + row.depth * 0.9}rem` }}>
          {toggle && (
            <button
              type="button"
              className="employment-disclosure employment-branch-toggle"
              aria-expanded={toggle.expanded}
              aria-label={`${toggle.expanded ? 'Inklappen' : 'Uitklappen'}: bedrijfstak ${row.code} ${row.label}`}
              onClick={toggle.onToggle}
            >
              <span aria-hidden="true">{toggle.expanded ? '▾' : '▸'}</span>
            </button>
          )}
          {row.targetCode || !row.isParent ? (
            <a className="employment-hierarchy-code" href={href}>
              {row.code}
            </a>
          ) : (
            <span className="employment-hierarchy-code">{row.code}</span>
          )}
        </td>
        <th scope="row" style={{ paddingInlineStart: `${0.65 + row.depth * 0.6}rem` }}>
          {row.targetCode || !row.isParent ? (
            <a className="text-button" href={href}>
              {row.label}
            </a>
          ) : (
            <span>{row.label}</span>
          )}
          {row.grouped && (
            <small>
              {row.targetMeasure === 'outflow'
                ? 'Uitstroom opgenomen in een samengevoegde SBI-groep'
                : 'Cijfers opgenomen in een samengevoegde SBI-groep'}
            </small>
          )}
          {row.targetCode && !row.grouped && row.targetMeasure === 'outflow' && (
            <small>Alleen uitstroomcijfers beschikbaar</small>
          )}
          {!row.targetCode && !row.isParent && (
            <small>
              {row.mergedOnly
                ? 'Cijfers beschikbaar binnen een samengevoegde groep'
                : 'Geen expliciete bronregel voor deze code'}
            </small>
          )}
        </th>
      </tr>
    </>
  );
}
