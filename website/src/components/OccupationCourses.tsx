import { HoSource } from './HoOccupations';
import { EducationPagination } from './EducationSourceTable';
import { useEffect, useId, useState } from 'react';
import {
  nationalCoursesForOccupation,
  loadNationalHoCourses,
} from './nationalHoCourses';
import type { NationalHoCourse } from './nationalHoCourses';
import { loadMatches, MboSource } from './MboMatches';
import type { MboRelation } from './MboMatches';

type Courses = NationalHoCourse[];
const normalizeSearch = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('nl');
export function filterOccupationCourses<T extends { name: string; year?: string }>(
  items: T[],
  query: string,
  onlyFriesland: boolean,
) {
  const terms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  return items.filter(
    (item) =>
      (!onlyFriesland || Boolean(item.year)) &&
      terms.every((term) => normalizeSearch(item.name).includes(term)),
  );
}

export function paginateOccupationCourses<T>(
  items: T[],
  requestedPage: number,
  pageSize = 10,
) {
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.max(0, Math.min(requestedPage, pages - 1));
  const start = page * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    pages,
    start: items.length ? start + 1 : 0,
    end: Math.min(start + pageSize, items.length),
  };
}

function EducationIcon() {
  return (
    <svg
      className="occupation-course-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m2 8 10-5 10 5-10 5L2 8Z" />
      <path d="M6 10v6c3.5 3 8.5 3 12 0v-6M22 8v6" />
    </svg>
  );
}

export function mboCoursesForOccupation(relations: MboRelation[], isco: string) {
  const groups = new Map<
    string,
    {
      code: string;
      codes: string[];
      name: string;
      year?: string;
      relations: MboRelation[];
    }
  >();
  for (const relation of relations) {
    if (relation.isco !== isco) continue;
    const sourceYear = [...relation.years].sort().at(-1);
    if (!sourceYear) continue;
    const year = relation.offered_in_friesland === false ? undefined : sourceYear;
    const group = groups.get(relation.code) ?? {
      code: relation.code,
      codes: [relation.code],
      name: relation.course_name,
      year,
      relations: [],
    };
    if (year && (!group.year || year > group.year)) {
      group.year = year;
      group.name = relation.course_name;
    }
    if (
      !group.relations.some(
        (existing) => JSON.stringify(existing) === JSON.stringify(relation),
      )
    )
      group.relations.push(relation);
    groups.set(relation.code, group);
  }
  // Different CREBO editions can describe the same programme. Bundle display
  // rows only; retain every source relation and a real, recent detail route.
  const unique = new Map<
    string,
    typeof groups extends Map<string, infer T> ? T : never
  >();
  const preferred = [...groups.values()].sort(
    (a, b) =>
      (b.year ?? '').localeCompare(a.year ?? '') ||
      [...b.relations.flatMap((r) => r.years)]
        .sort()[0]
        .localeCompare([...a.relations.flatMap((r) => r.years)].sort()[0]) ||
      b.code.localeCompare(a.code),
  );
  for (const group of preferred) {
    const name = group.name
      .normalize('NFKC')
      .trim()
      .replace(/\s+/g, ' ')
      .toLocaleLowerCase('nl');
    const levels = [...new Set(group.relations.flatMap((r) => r.course_levels ?? []))]
      .sort()
      .join(',');
    const key = `${levels}:${name}`;
    const existing = unique.get(key);
    if (existing) {
      existing.codes = [...new Set([...existing.codes, ...group.codes])].sort();
      existing.relations.push(...group.relations);
    } else unique.set(key, group);
  }
  return [...unique.values()].sort(
    (a, b) => a.name.localeCompare(b.name, 'nl') || a.code.localeCompare(b.code),
  );
}

export function OccupationCourseContent({
  isco,
  courses,
  relations,
  hoError = false,
  mboError = false,
}: {
  isco: string;
  courses: Courses | null;
  relations: MboRelation[] | null;
  hoError?: boolean;
  mboError?: boolean;
}) {
  const controlId = useId();
  const [query, setQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  const [pagesByLevel, setPagesByLevel] = useState<Record<string, number>>({});
  const [onlyFriesland, setOnlyFriesland] = useState(false);
  useEffect(() => setPagesByLevel({}), [query, onlyFriesland, isco]);
  const mbo = mboCoursesForOccupation(relations ?? [], isco);
  const ho = [
    ...new Map(
      nationalCoursesForOccupation(courses ?? [], isco).map((course) => [
        `${course.type}:${course.code}`,
        course,
      ]),
    ).values(),
  ];
  const levels = (['mbo', 'hbo', 'wo'] as const).map((type) => {
    const allItems = ho.filter((course) => course.type === type);
    const items = filterOccupationCourses(allItems, query, onlyFriesland);
    const mboItems = filterOccupationCourses(mbo, query, onlyFriesland);
    const total = type === 'mbo' ? mbo.length : allItems.length;
    const ready = type === 'mbo' ? relations !== null : courses !== null;
    const error = type === 'mbo' ? mboError : hoError;
    const count = type === 'mbo' ? mboItems.length : items.length;
    const mboPage = paginateOccupationCourses(mboItems, pagesByLevel[type] ?? 0);
    const visibleMbo = mboPage.items;
    const orderedItems = [
      ...items.filter((item) => item.kind === 'DIRECT'),
      ...items.filter((item) => item.kind !== 'DIRECT'),
    ];
    const hoPage = paginateOccupationCourses(orderedItems, pagesByLevel[type] ?? 0);
    const visibleItems = hoPage.items;
    const pagination = type === 'mbo' ? mboPage : hoPage;
    const countText = count === total ? String(count) : `${count} van ${total}`;
    const label = { mbo: 'Mbo', hbo: 'Hbo', wo: 'Wo' }[type];
    return {
      type,
      total,
      ready,
      error,
      count,
      visibleMbo,
      visibleItems,
      countText,
      pagination,
      label,
    };
  });
  const activeLevel =
    selectedLevel ??
    Math.max(
      0,
      levels.findIndex((level) => level.count > 0),
    );
  return (
    <section className="profile-section profile-education-section">
      <p className="eyebrow">Opleidingen</p>
      <div className="occupation-courses">
        <h2>Welke opleidingen sluiten aan bij deze beroepsgroep?</h2>
        <p>
          Ontdek welke opleidingen aansluiten bij deze beroepsgroep. Een opleiding kan
          toegang bieden tot verschillende beroepen en leidt niet automatisch tot een
          specifiek beroep. We tonen landelijke suggesties voor mbo, hbo en wo.
          Opleidingen uit de Friese selectie zijn herkenbaar aan de onderstreepte naam
          en hebben een detailpagina. Met het filter toon je alleen deze selectie.
        </p>
        <div
          className="occupation-course-controls"
          role="search"
          aria-label="Gekoppelde opleidingen zoeken"
        >
          <label htmlFor={`${controlId}-search`}>
            Zoek een opleiding
            <input
              id={`${controlId}-search`}
              type="search"
              value={query}
              placeholder="Zoek op opleidingsnaam…"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          </label>
          <label
            className="occupation-course-region-filter"
            htmlFor={`${controlId}-region`}
          >
            <input
              id={`${controlId}-region`}
              type="checkbox"
              checked={onlyFriesland}
              onChange={(event) => {
                setOnlyFriesland(event.target.checked);
              }}
            />
            Alleen aangeboden in Fryslân
          </label>
        </div>
        <div
          className="occupation-course-grid"
          role="tablist"
          aria-label="Opleidingsniveau"
        >
          {levels.map(
            ({ type, label, error, ready, count, total, countText }, index) => (
              <div className="occupation-course-kpi" key={type}>
                <button
                  className="occupation-course-heading"
                  type="button"
                  role="tab"
                  id={`${controlId}-level-${index}`}
                  aria-controls={`${controlId}-panel-${index}`}
                  aria-selected={activeLevel === index}
                  tabIndex={activeLevel === index ? 0 : -1}
                  onClick={() => setSelectedLevel(index)}
                  onKeyDown={(event) => {
                    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
                      return;
                    event.preventDefault();
                    const next =
                      event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? 2
                          : (activeLevel + (event.key === 'ArrowRight' ? 1 : -1) + 3) %
                            3;
                    setSelectedLevel(next);
                    document.getElementById(`${controlId}-level-${next}`)?.focus();
                  }}
                >
                  <span className="occupation-course-label">{label}</span>
                  <span className="occupation-course-count" aria-live="polite">
                    {error
                      ? 'Niet beschikbaar'
                      : !ready
                        ? 'Opleidingen laden…'
                        : `${countText} ${count === 1 && count === total ? 'opleiding' : 'opleidingen'}`}
                  </span>
                </button>
              </div>
            ),
          )}
        </div>
        <div className="occupation-course-results">
          {levels.every(
            (level) => level.ready && !level.error && level.count === 0,
          ) && (
            <p role="status">
              {levels.some((level) => level.total > 0)
                ? 'Geen opleidingen gevonden met deze zoekopdracht of dit filter.'
                : 'Voor deze beroepsgroep zijn nog geen gekoppelde opleidingen beschikbaar. Dit betekent niet dat er geen passende opleiding bestaat.'}
            </p>
          )}
          {levels.map(
            (
              {
                type,
                label,
                error,
                ready,
                count,
                visibleMbo,
                visibleItems,
                pagination,
              },
              index,
            ) => {
              return (
                <section
                  className="occupation-course-level"
                  key={type}
                  role="tabpanel"
                  id={`${controlId}-panel-${index}`}
                  aria-labelledby={`${controlId}-level-${index}`}
                  hidden={activeLevel !== index}
                >
                  <div className="occupation-course-body">
                    {!error && ready && count === 0 && (
                      <p role="status">
                        Geen {label.toLowerCase()}-opleidingen gevonden met deze
                        zoekopdracht of dit filter.
                      </p>
                    )}
                    {error && (
                      <p role="alert">
                        De opleidingskoppelingen konden niet worden geladen. Open de
                        pagina opnieuw om het nogmaals te proberen.
                      </p>
                    )}
                    {!error && !ready && <p role="status">Opleidingen laden…</p>}
                    {!error && ready && count > 0 && (
                      <div
                        className="occupation-course-paged-list"
                        role="region"
                        aria-label={`${label}-opleidingen`}
                        tabIndex={0}
                        key={`${query}:${onlyFriesland}`}
                      >
                        {!error && ready && type === 'mbo' && visibleMbo.length > 0 && (
                          <ul className="occupation-course-links">
                            {visibleMbo.map((course) => (
                              <li key={course.code}>
                                {course.year ? (
                                  <a
                                    href={`#opleiding/mbo/${course.code}/${course.year}`}
                                  >
                                    <EducationIcon />
                                    <span className="occupation-course-local">
                                      {course.name}
                                      <small className="occupation-course-crebo">
                                        CREBO {course.codes.join(', ')}
                                      </small>
                                    </span>
                                  </a>
                                ) : (
                                  <span className="occupation-course-name">
                                    <EducationIcon />
                                    <span>
                                      {course.name}
                                      <small className="occupation-course-crebo">
                                        CREBO {course.codes.join(', ')}
                                      </small>
                                    </span>
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                        {!error &&
                          ready &&
                          type !== 'mbo' &&
                          (['DIRECT', 'KANDIDAAT'] as const).map((kind) => {
                            const matches = visibleItems.filter(
                              (course) => course.kind === kind,
                            );
                            return (
                              matches.length > 0 && (
                                <div key={kind}>
                                  {kind === 'KANDIDAAT' && (
                                    <h3>Afgeleide koppelingen</h3>
                                  )}
                                  <ul className="occupation-course-links">
                                    {matches.map((course) => (
                                      <li key={course.code}>
                                        {course.year ? (
                                          <a
                                            href={`#opleiding/${type}/${course.code}/${course.year}`}
                                          >
                                            <EducationIcon />
                                            <span className="occupation-course-local">
                                              {course.name}
                                            </span>
                                          </a>
                                        ) : (
                                          <span className="occupation-course-name">
                                            <EducationIcon />
                                            <span>{course.name}</span>
                                          </span>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )
                            );
                          })}
                      </div>
                    )}
                    <footer className="occupation-course-footer">
                      {!error && ready && count > 0 && (
                        <p className="occupation-course-shown" role="status">
                          {pagination.start}–{pagination.end} van {count} opleidingen
                        </p>
                      )}
                      {!error && ready && pagination.pages > 1 && (
                        <EducationPagination
                          label={`Paginering ${label.toLowerCase()}-opleidingen`}
                          page={pagination.page}
                          pages={pagination.pages}
                          results={count}
                          onChange={(page) =>
                            setPagesByLevel((current) => ({ ...current, [type]: page }))
                          }
                        />
                      )}
                      {(type === 'mbo' || (!error && ready && count > 0)) &&
                        (type === 'mbo' ? <MboSource /> : <HoSource />)}
                      {type === 'mbo' && (
                        <p className="occupation-course-sources-link">
                          <a href="#methodologie/opleiding-beroep-verantwoording">
                            Bronnen en methodologische toelichting
                          </a>
                        </p>
                      )}
                    </footer>
                  </div>
                </section>
              );
            },
          )}
        </div>
      </div>
    </section>
  );
}

export function OccupationCourses({ isco }: { isco: string }) {
  const [courses, setCourses] = useState<Courses | null>(null);
  const [relations, setRelations] = useState<MboRelation[] | null>(null);
  const [hoError, setHoError] = useState(false);
  const [mboError, setMboError] = useState(false);
  useEffect(() => {
    let active = true;
    loadNationalHoCourses()
      .then((data) => {
        if (active) setCourses(data.courses);
      })
      .catch(() => {
        if (active) setHoError(true);
      });
    loadMatches()
      .then((data) => {
        if (active) setRelations(data.national_relations ?? data.relations);
      })
      .catch(() => {
        if (active) setMboError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <OccupationCourseContent
      isco={isco}
      courses={courses}
      relations={relations}
      hoError={hoError}
      mboError={mboError}
    />
  );
}
