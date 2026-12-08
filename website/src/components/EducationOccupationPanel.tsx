import { EducationPagination } from './EducationSourceTable';
import { useEffect, useState } from 'react';
import { loadMatches } from './MboMatches';
import type { MboRelation } from './MboMatches';

let labelsPromise: Promise<Record<string, string>> | undefined;
function occupationLabels() {
  return (labelsPromise ??= fetch(`${import.meta.env.BASE_URL}data/atlas/profiles.json`)
    .then((response) => {
      if (!response.ok) throw Error('Beroepsgroepen niet beschikbaar');
      return response.json();
    })
    .then((rows: { isco_code: string; title: string }[]) =>
      Object.fromEntries(rows.map((row) => [row.isco_code, row.title])),
    )
    .catch((error) => {
      labelsPromise = undefined;
      throw error;
    }));
}
type Relation = { code: string; name: string; kind: string; degree?: string };
export function uniqueEducationOccupations(relations: Relation[], levels?: string[]) {
  const result = new Map<string, Relation>();
  for (const relation of relations) {
    if (
      !/^\d{4}$/.test(relation.code) ||
      (levels && !levels.some((level) => level.toLowerCase() === relation.degree))
    )
      continue;
    if (!result.has(relation.code) || relation.kind === 'DIRECT')
      result.set(relation.code, relation);
  }
  return [...result.values()].sort(
    (a, b) =>
      Number(b.kind === 'DIRECT') - Number(a.kind === 'DIRECT') ||
      a.name.localeCompare(b.name, 'nl'),
  );
}
export function useEducationOccupations(
  type: string,
  code: string,
  occupations: Relation[],
  levels: string[],
) {
  const [relations, setRelations] = useState<MboRelation[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (type !== 'mbo') return;
    let active = true;
    setRelations(null);
    setError(false);
    Promise.all([loadMatches(), occupationLabels()])
      .then(([data, labels]) => {
        if (active)
          setRelations(
            data.relations
              .filter((row: MboRelation) => row.code === code)
              .map((row: MboRelation) => ({
                ...row,
                occupation: labels[row.isco] ?? row.occupation,
              })),
          );
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [type, code]);
  const matches =
    type === 'mbo'
      ? uniqueEducationOccupations(
          (relations ?? []).map((row) => ({
            code: row.isco,
            name: row.occupation,
            kind: 'INHOUDELIJK',
          })),
        )
      : uniqueEducationOccupations(occupations, levels);
  return {
    matches,
    relations,
    error,
    loading: type === 'mbo' && relations === null && !error,
  };
}
export function educationOccupationPage(items: Relation[], requestedPage: number) {
  const pages = Math.max(1, Math.ceil(items.length / 10));
  const page = Math.max(0, Math.min(requestedPage, pages - 1));
  const start = page * 10;
  return {
    items: items.slice(start, start + 10),
    page,
    pages,
    start: items.length ? start + 1 : 0,
    end: Math.min(start + 10, items.length),
  };
}

export function EducationOccupationPanel({
  matches,
  loading,
  error,
}: {
  matches: Relation[];
  relations: MboRelation[] | null;
  loading: boolean;
  error: boolean;
  qualifications: { code: string; name: string }[];
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const matchKey = matches.map((row) => `${row.code}:${row.kind}`).join('|');
  useEffect(() => setPage(0), [matchKey]);
  const terms = query.toLocaleLowerCase('nl').trim().split(/\s+/).filter(Boolean);
  const found = matches.filter((row) =>
    terms.every((term) => row.name.toLocaleLowerCase('nl').includes(term)),
  );
  const pagination = educationOccupationPage(found, page);
  return (
    <section className="profile-section education-careers">
      <p className="eyebrow">Beroepsgroepen</p>
      <h2>Aansluitende beroepsgroepen</h2>
      <p className="profile-section-intro">
        Deze beroepsgroepen geven mogelijke beroepsrichtingen aan. Een koppeling
        betekent niet automatisch dat een afgestudeerde voor ieder beroep gekwalificeerd
        is.
      </p>
      {matches.length > 0 && (
        <label className="education-profession-search">
          Zoek een beroepsgroep
          <input
            type="search"
            value={query}
            placeholder="Zoek op beroepsnaam"
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        </label>
      )}
      {loading && <p role="status">Beroepskoppelingen laden…</p>}
      {error && <p role="alert">De beroepskoppelingen konden niet worden geladen.</p>}
      {!loading && !error && (
        <>
          {matches.length > 0 && (
            <p className="education-result-count" role="status">
              {query
                ? `${found.length} van ${matches.length} beroepsgroepen gevonden`
                : `${matches.length} ${matches.length === 1 ? 'beroepsgroep' : 'beroepsgroepen'} gekoppeld aan deze opleiding`}
            </p>
          )}
          {matches.length > 0 && !found.length && (
            <p>Geen beroepsgroepen gevonden voor deze zoekopdracht.</p>
          )}
          {found.length > 0 && (
            <div
              className="occupation-course-paged-list education-career-scroll education-career-paged-list"
              role="region"
              aria-label="Gekoppelde beroepsgroepen"
              key={query}
            >
              {['DIRECT', 'KANDIDAAT', 'INHOUDELIJK', 'VOORSTEL'].map((kind) => {
                const items = pagination.items.filter((row) => row.kind === kind);
                if (!items.length) return null;
                return (
                  <div className="education-career-group" key={kind}>
                    {kind !== 'DIRECT' && (
                      <h3 className="occupation-course-list-label">
                        {kind === 'KANDIDAAT'
                          ? 'Afgeleide koppelingen'
                          : kind === 'INHOUDELIJK'
                            ? 'Inhoudelijke aansluiting'
                            : 'Voorgestelde koppelingen'}
                      </h3>
                    )}
                    <ul className="occupation-course-links">
                      {items.map((row) => (
                        <li key={row.code}>
                          <a href={`#beroep/${row.code}`}>
                            <span
                              className="occupation-course-icon education-work-icon"
                              aria-hidden="true"
                            />
                            <span>{row.name}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
          {found.length > 0 && (
            <footer className="occupation-course-footer">
              <p className="occupation-course-shown" role="status">
                {pagination.start}–{pagination.end} van {found.length}{' '}
                {found.length === 1 ? 'beroepsgroep' : 'beroepsgroepen'}
              </p>
              {pagination.pages > 1 && (
                <EducationPagination
                  label="Paginering aansluitende beroepsgroepen"
                  page={pagination.page}
                  pages={pagination.pages}
                  results={found.length}
                  onChange={setPage}
                />
              )}
            </footer>
          )}
        </>
      )}
    </section>
  );
}
