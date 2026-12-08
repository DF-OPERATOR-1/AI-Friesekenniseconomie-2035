import type { ReactNode } from 'react';
import {
  STUDENT_RETENTION_INFO,
  STUDENT_ARRIVAL_INFO,
  StudentRetentionCitation,
} from './FutureSources';
import { EducationInfo, RangeInfo } from './EducationInfo';
import { MissingInflowNotice, ScenarioResults } from './ScenarioResults';
import { allocateSectorTotals } from './sectorTotals';
import type { SectorTotalsState } from './sectorTotals';
import { relevantActivityRows } from './OccupationSectors';
import { ScenarioSectorTotals } from './ScenarioSectorTotals';
import { knownScenarioGraduateSources } from './scenarioAvailability';
import { knownScenarioEmploymentSources } from './sectorTotals';
import type { EmploymentData } from './SectorEmployment';
import type { CountsState } from './EducationCounts';
import { lazy, Suspense, useEffect, useMemo, useState, useCallback } from 'react';
import { PerceptualChart } from './PerceptualChart';
import type { OccupationProfile } from '../atlas/model';
import { searchProfiles } from '../atlas/search';
import {
  filterScenarioCourses,
  formatScenarioPercentage,
  formatScenarioCountInput,
  normalizeScenarioCountInput,
  isSmallAnnualInflow,
} from './scenarioPresentation';
import { useEducationCounts, selectEducationPopulation } from './EducationCounts';
import {
  courseCountCodes,
  courseCountGroup,
  courseCountPeriods,
  courseCodeFamily,
} from './Education';
import type { EducationData } from './Education';
import { loadMatches, MboSource } from './MboMatches';
import type { MboRelation } from './MboMatches';
import type { EducationType } from './educationTrendData';
import {
  SCENARIO_DEFAULTS,
  linkedScenarioCourses,
  scenarioCourseIncluded,
  educationCountsAtYear,
  parseAssumption,
  courseAllocation,
  aggregateProjections,
  scenarioInflowTotals,
  addIntervals,
  formatInterval,
  scenarioAI,
  calculateScenarioMarket,
  selectScenarios,
} from './scenario2035';
import type { ScenarioEducation, AllocationOverrides } from './scenario2035';
import { restCourseBaseline, studentTrendGrowth } from './restStudents2035';
import type { RestStudentData } from './restStudents2035';
import { projectGraduateScope } from './graduateScenario';
const ForecastChart = lazy(() =>
  import('./ScenarioForecastChart').then((module) => ({
    default: module.ScenarioForecastChart,
  })),
);
const DEFAULT_SCENARIO = {
  share: '100',
  growth: '',
};
type ScenarioSettings = typeof DEFAULT_SCENARIO;
function PercentageInput({
  value,
  onChange,
  min = 0,
  max = 100,
  disabled,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const invalid = value.trim() !== '' && parseAssumption(value, min, max) === null;
  return (
    <input
      type="text"
      inputMode="decimal"
      disabled={disabled}
      aria-label={label}
      aria-invalid={invalid || undefined}
      placeholder={placeholder}
      value={editing ? draft : formatScenarioPercentage(value)}
      onFocus={() => {
        setDraft(formatScenarioPercentage(value));
        setEditing(true);
      }}
      onChange={(event) => {
        setDraft(event.target.value);
        onChange(event.target.value);
      }}
      onBlur={() => setEditing(false)}
    />
  );
}
function CountInput({
  value,
  onChange,
  min,
  max,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  min: number;
  max?: number;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  return (
    <input
      type="text"
      inputMode="decimal"
      placeholder={placeholder}
      aria-invalid={
        (value.trim() !== '' && parseAssumption(value, min, max) === null) || undefined
      }
      value={editing ? draft : formatScenarioCountInput(value)}
      onFocus={() => {
        setDraft(value.replace('.', ','));
        setEditing(true);
      }}
      onChange={(event) => {
        setDraft(event.target.value);
        onChange(normalizeScenarioCountInput(event.target.value));
      }}
      onBlur={() => setEditing(false)}
    />
  );
}
function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max,
  suffix,
  help,
  placeholder,
  info,
  infoContent,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  suffix?: string;
  help?: string;
  info?: string;
  infoContent?: ReactNode;
  placeholder?: string;
}) {
  return (
    <label className="scenario-field">
      <span>
        {label}
        {suffix ? ` (${suffix})` : ''}
        {info && (
          <>
            {' '}
            <EducationInfo text={info} symbol="?" content={infoContent} />
          </>
        )}
      </span>
      {suffix?.includes('%') ? (
        <PercentageInput
          value={value}
          onChange={onChange}
          min={min}
          max={max ?? 100}
          placeholder={placeholder}
        />
      ) : (
        <CountInput
          value={value}
          onChange={onChange}
          min={min}
          max={max}
          placeholder={placeholder}
        />
      )}
      {help && <small>{help}</small>}
    </label>
  );
}
export function ScenarioExplorer({ profiles }: { profiles: OccupationProfile[] }) {
  const [selected, setSelected] = useState(''),
    [query, setQuery] = useState(''),
    [group, setGroup] = useState('');
  const [searchOpen, setSearchOpen] = useState(true);
  const [settingsByProfile, setSettingsByProfile] = useState<
    Record<string, ScenarioSettings>
  >({});
  const [sourceTotals, setSourceTotals] = useState<Record<string, SectorTotalsState>>(
    {},
  );
  const settings = settingsByProfile[selected] ?? DEFAULT_SCENARIO;
  const setSetting = <K extends keyof ScenarioSettings>(
    key: K,
    value: ScenarioSettings[K],
  ) =>
    setSettingsByProfile((current) => ({
      ...current,
      [selected]: { ...(current[selected] ?? DEFAULT_SCENARIO), [key]: value },
    }));
  const onSectorTotals = useCallback(
    (totals: SectorTotalsState) =>
      setSourceTotals((current) => ({ ...current, [selected]: totals })),
    [selected],
  );
  const [courseFilter, setCourseFilter] = useState<EducationType | ''>('');
  const [courseQuery, setCourseQuery] = useState('');
  const [editingEducation, setEditingEducation] = useState(false);
  const [explanationTarget, setExplanationTarget] = useState<HTMLDivElement | null>(
    null,
  );
  const [sources, setSources] = useState<{
      local: ScenarioEducation[];
      national: ScenarioEducation[];
    } | null>(null),
    [sourceError, setSourceError] = useState(false);
  const mbo = useEducationCounts('mbo'),
    hbo = useEducationCounts('hbo'),
    wo = useEducationCounts('wo');
  const [restData, setRestData] = useState<RestStudentData | null>(null);
  const [restError, setRestError] = useState(false);
  const [studentGrowthOverrides, setStudentGrowthOverrides] = useState<
    Record<string, string>
  >({});
  const [arrivalShare, setArrivalShare] = useState(
    String(SCENARIO_DEFAULTS.arrivalShare),
  );
  const [localStudentShare, setLocalStudentShare] = useState(
    String(SCENARIO_DEFAULTS.stayShare),
  );
  const [localStudentGrowth, setLocalStudentGrowth] = useState<Record<string, string>>(
    {},
  );
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/atlas/restgroep_afgestudeerden.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw Error();
        return response.json() as Promise<RestStudentData>;
      })
      .then((data) => {
        if (data.schema_version !== 1 || data.unit !== 'diplomaregistraties')
          throw Error();
        setRestData(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRestError(true);
      });
    return () => controller.abort();
  }, []);
  const [allocations, setAllocations] = useState<AllocationOverrides>({});
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch(`${import.meta.env.BASE_URL}data/atlas/opleidingen.json`, {
        signal: controller.signal,
      }).then((response) => {
        if (!response.ok) throw Error();
        return response.json() as Promise<EducationData>;
      }),
      loadMatches(),
      fetch(
        `${import.meta.env.BASE_URL}data/atlas/scenario_opleidingen_landelijk.json`,
        { signal: controller.signal },
      ).then((response) => {
        if (!response.ok) throw Error();
        return response.json() as Promise<{ courses: ScenarioEducation[] }>;
      }),
    ])
      .then(([data, matches, national]) => {
        if (controller.signal.aborted) return;
        const local = data.courses.map((course) => {
          const countCodes = courseCountCodes(data, course);
          const codes = Array.isArray(countCodes) ? countCodes : [countCodes];
          return {
            ...course,
            countCodes,
            countPeriods:
              courseCodeFamily(data, course)?.codes ?? courseCountPeriods(data, course),
            countScopes: Object.fromEntries(
              courseCountGroup(data, course).map((registration) => [
                registration.code,
                Object.fromEntries(
                  Object.entries(registration.years).map(([year, value]) => [
                    year,
                    value.institutions
                      .map((label) => label.match(/\(([A-Z0-9]{4})\)$/)?.[1])
                      .filter((value): value is string => Boolean(value)),
                  ]),
                ),
              ]),
            ),
            occupations:
              course.education_type === 'mbo'
                ? matches.relations
                    .filter((row: MboRelation) => codes.includes(row.code))
                    .map((row: MboRelation) => ({
                      code: row.isco,
                      kind: 'INHOUDELIJK',
                    }))
                : course.occupations,
          };
        });
        setSources({ local, national: national.courses });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSourceError(true);
      });
    return () => controller.abort();
  }, []);
  const [employmentData, setEmploymentData] = useState<EmploymentData | null>(null);
  const [employmentError, setEmploymentError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/atlas/microcbs_werkgelegenheid.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw Error('Werkendencijfers niet beschikbaar');
        return response.json() as Promise<EmploymentData>;
      })
      .then(setEmploymentData)
      .catch(() => {
        if (!controller.signal.aborted) setEmploymentError(true);
      });
    return () => controller.abort();
  }, []);
  const graduateStates = [mbo[1], hbo[1], wo[1]];
  const eligibilityError =
    sourceError ||
    employmentError ||
    restError ||
    graduateStates.some((state) => state.state === 'error');
  const eligibilityReady = Boolean(
    sources &&
    restData &&
    employmentData &&
    graduateStates.every((state) => state.state === 'ready'),
  );
  const linkedByProfile = useMemo(
    () =>
      new Map(
        profiles.map((profile) => [
          profile.isco_code,
          sources
            ? linkedScenarioCourses(
                sources.local,
                sources.national,
                profile.isco_code,
                true,
                true,
              )
            : [],
        ]),
      ),
    [profiles, sources],
  );
  const availableProfiles = useMemo(() => {
    if (
      !sources ||
      !restData ||
      !employmentData ||
      !graduateStates.every((state) => state.state === 'ready')
    )
      return [];
    // Indexeer de grote DUO-tabellen eenmaal; zoek niet per beroep de hele CSV door.
    const byCode = new Map<string, Map<string, CountsState['rows']>>();
    (['mbo', 'hbo', 'wo'] as const).forEach((type, i) => {
      const rows = new Map<string, CountsState['rows']>();
      const field =
        type === 'mbo' ? 'Erkende opleiding code' : 'OPLEIDINGSCODE ACTUEEL';
      for (const row of graduateStates[i].rows) {
        const code = row[field];
        const values = rows.get(code) ?? [];
        values.push(row);
        rows.set(code, values);
      }
      byCode.set(type, rows);
    });
    const courseCache = new Map<string, boolean>();
    const hasInflow = (course: ReturnType<typeof linkedScenarioCourses>[number]) => {
      const cached = courseCache.get(course.key);
      if (cached !== undefined) return cached;
      const year = Number(
        Object.keys(restData.levels[course.type].years).sort().at(-1),
      );
      const outside = restCourseBaseline(restData, course, year);
      const outsideFirst = restCourseBaseline(restData, course, 2021);
      const codes = Array.isArray(course.countCodes)
        ? course.countCodes
        : [course.countCodes ?? course.code];
      const rows = selectEducationPopulation(
        codes.flatMap((code) => byCode.get(course.type)?.get(code) ?? []),
        course.type,
        course.countCodes ?? course.code,
        course.countScopes,
      );
      const atYear = (value: number) =>
        !course.localYear
          ? { year: value, lower: 0, upper: 0 }
          : educationCountsAtYear(
              rows,
              course.type,
              course.countCodes ?? course.code,
              value,
              course.countPeriods,
            );
      const known = knownScenarioGraduateSources(
        atYear(year),
        atYear(2021),
        outside,
        outsideFirst,
      );
      courseCache.set(course.key, known);
      return known;
    };
    return profiles.filter(
      (profile) =>
        !profile.cbs_relevance &&
        profile.map_exposure !== null &&
        profile.ai_complementarity.value !== null &&
        knownScenarioEmploymentSources(
          relevantActivityRows(
            profile.sectors ?? [],
            profile.esco_sector_suggestions ?? [],
          ),
          employmentData.records,
        ) &&
        (linkedByProfile.get(profile.isco_code) ?? []).some(hasInflow),
    );
  }, [
    profiles,
    sources,
    restData,
    employmentData,
    linkedByProfile,
    mbo[1].state,
    mbo[1].rows,
    hbo[1].state,
    hbo[1].rows,
    wo[1].state,
    wo[1].rows,
  ]);
  const profile = availableProfiles.find((row) => row.isco_code === selected);
  const options = searchProfiles(availableProfiles, query).filter(
    (row) => !group || row.isco_code.startsWith(group),
  );
  const linked = profile ? (linkedByProfile.get(selected) ?? []) : [];
  const local = linked;
  const availableCounts = (type: EducationType) =>
    type === 'mbo' ? mbo : type === 'hbo' ? hbo : wo;
  const baseModelRows = linked.map((course) => ({
    course,
    allocation: courseAllocation(course, selected, allocations),
    included: scenarioCourseIncluded(course, selected, excluded),
    state: availableCounts(course.type)[1].state,
  }));
  const arrivalRate = parseAssumption(arrivalShare, 0, 100);
  const localStudentRate = parseAssumption(localStudentShare, 0, 100);
  const restRows = baseModelRows.map((row) => {
    const baseYear = restData
      ? Number(Object.keys(restData.levels[row.course.type].years).sort().at(-1))
      : 2024;
    const baseline = restData
      ? restCourseBaseline(restData, row.course, baseYear)
      : null;
    const first = restData ? restCourseBaseline(restData, row.course, 2021) : null;
    const trend = studentTrendGrowth(first, baseline);
    const rate =
      studentGrowthOverrides[row.course.key] !== undefined
        ? parseAssumption(studentGrowthOverrides[row.course.key], -100)
        : (trend?.value ?? null);
    const projection = row.included
      ? projectGraduateScope(baseline, rate, row.allocation.value, arrivalRate)
      : null;
    const entry = availableCounts(row.course.type)[1];
    const localCounts = (year: number) =>
      !row.course.localYear
        ? { year, lower: 0, upper: 0 }
        : entry.state === 'ready'
          ? educationCountsAtYear(
              selectEducationPopulation(
                entry.rows,
                row.course.type,
                row.course.countCodes ?? row.course.code,
                row.course.countScopes,
              ),
              row.course.type,
              row.course.countCodes ?? row.course.code,
              year,
              row.course.countPeriods,
            )
          : null;
    const localStudents = localCounts(baseYear);
    const localFirst = localCounts(2021);
    const localTrend = studentTrendGrowth(localFirst, localStudents);
    const localRate =
      localStudentGrowth[row.course.key] !== undefined
        ? parseAssumption(localStudentGrowth[row.course.key], -100)
        : (localTrend?.value ?? null);
    const localProjection = row.included
      ? projectGraduateScope(
          localStudents,
          localRate,
          row.allocation.value,
          localStudentRate,
        )
      : null;
    const localAllocated = localProjection?.at(-1)?.inflow ?? null;
    const allocated = projection?.at(-1)?.inflow ?? null;
    return {
      ...row,
      baseYear,
      localProjection,
      outsideProjection: projection,
      projection: aggregateProjections(
        [localProjection, projection].filter((part) => part !== null),
      ),
      projectionComplete: localProjection !== null && projection !== null,
      key: row.course.key,
      course: row.course,
      first,
      trend,
      rate,
      localStudents,
      localFirst,
      localTrend,
      localRate,
      localAllocated,
      baseline,
      allocated,
      included: row.included,
    };
  });
  const modelRows = restRows.map((row) => ({
    ...row,
    baseline: row.localStudents,
    rate: row.localRate,
  }));
  const restIncluded = restRows.filter((row) => row.included);
  const graduateSourceYears = [
    ...new Set(restIncluded.map((row) => row.baseYear)),
  ].sort();
  const graduateYearLabel = graduateSourceYears.length
    ? graduateSourceYears.length === 1
      ? String(graduateSourceYears[0])
      : `${graduateSourceYears[0]}–${graduateSourceYears.at(-1)}`
    : 'Bronjaar onbekend';

  const localStudentRows = restIncluded.filter((row) => row.localStudents);
  const outsideStudentRows = restIncluded.filter((row) => row.baseline);
  const localStudentTotal = localStudentRows.length
    ? addIntervals(localStudentRows.map((row) => row.localStudents!))
    : null;
  const outsideStudentTotal = outsideStudentRows.length
    ? addIntervals(outsideStudentRows.map((row) => row.baseline!))
    : null;

  const historicalRows = restIncluded.filter(
    (row) => row.trend && row.first && row.baseline,
  );
  const weightedGrowth = (rows: typeof restRows, isLocal: boolean) => {
    const weight = rows.reduce((sum, row) => {
      const first = isLocal ? row.localFirst : row.first;
      return sum + (first!.lower + first!.upper) / 2;
    }, 0);
    return weight
      ? {
          periods: [
            ...new Set(
              rows.map((row) => {
                const first = isLocal ? row.localFirst! : row.first!;
                const last = isLocal ? row.localStudents! : row.baseline!;
                return `${first.year}–${last.year}`;
              }),
            ),
          ].sort(),
          value:
            rows.reduce((sum, row) => {
              const first = isLocal ? row.localFirst : row.first;
              return (
                sum +
                ((isLocal ? row.localTrend! : row.trend!).value *
                  (first!.lower + first!.upper)) /
                  2
              );
            }, 0) / weight,
        }
      : null;
  };
  const historicalGrowth = weightedGrowth(historicalRows, false);
  const localHistoricalRows = restIncluded.filter(
    (row) => row.localTrend && row.localFirst && row.localStudents,
  );
  const localHistoricalGrowth = weightedGrowth(localHistoricalRows, true);

  const visibleCourses = filterScenarioCourses(modelRows, courseFilter, courseQuery);
  const displayCourses = visibleCourses.map((row) => ({
    ...row,
    displayYear: row.baseYear,
  }));
  const included = modelRows.filter((row) => row.included);
  const {
    points,
    cumulative,
    missingCount: missingInflowCount,
  } = scenarioInflowTotals(modelRows);
  const invalidInflowInput =
    arrivalRate === null ||
    localStudentRate === null ||
    included.some(
      (row) =>
        row.allocation.value === null ||
        (studentGrowthOverrides[row.course.key] !== undefined &&
          parseAssumption(studentGrowthOverrides[row.course.key], -100) === null) ||
        (localStudentGrowth[row.course.key] !== undefined &&
          parseAssumption(localStudentGrowth[row.course.key], -100) === null),
    );
  const inflowReady = cumulative !== null && !invalidInflowInput;
  const totals = sourceTotals[selected];
  const allocated = allocateSectorTotals(
    totals ?? null,
    parseAssumption(settings.share, 0, 100),
  );
  const stock = allocated?.stock ?? null;
  const outflow = allocated?.outflow ?? null;
  const sourceReady = Boolean(totals?.ready && totals.selectedCount > 0);
  const growth =
    settings.growth === ''
      ? (totals?.annualGrowth ?? 0)
      : parseAssumption(settings.growth, -100, 100);
  const market =
    inflowReady && sourceReady
      ? calculateScenarioMarket(stock, outflow, cumulative, growth, 5, 0, 'annual')
      : null;
  const ai = profile ? scenarioAI(profiles, profile) : null;
  const scenarios = ai
    ? selectScenarios(market, ai, points?.at(-1)?.inflow ?? null, {
        juniorAutomation: false,
        relatedCode: '',
        selectedCode: selected,
        relatedShortage: null,
        relatedConfirmed: false,
      })
    : null;
  const reason = !inflowReady
    ? 'Voor de opleidingsinstroom ontbreken nog geldige cijfers of aannames.'
    : !sourceReady
      ? 'Selecteer ten minste één SBI-activiteit met beschikbare broncijfers.'
      : parseAssumption(settings.share, 0, 100) === null
        ? 'Vul het beroepsaandeel hierboven in.'
        : !stock || !outflow
          ? !stock
            ? 'Controleer de SBI-selectie: er ontbreken werkendencijfers of er zijn overlappende broncodes.'
            : 'Vul een eigen uitstroomraming in voor deze SBI-selectie.'
          : growth === null
            ? 'Vul een jaarlijkse groei of afname tussen −100 en 100% in.'
            : 'De uitstroom kan niet groter zijn dan het aantal werkenden.';
  return (
    <section className="container section scenario-page future-page">
      <p className="eyebrow">Toekomstverkenning Fryslân</p>
      <h1 className="overview-page-title">
        Hoe ontwikkelt dit beroep zich richting 2035?
      </h1>
      <p className="scenario-intro">
        We combineren gegevens over opleidingen, arbeidsmarkt en AI om mogelijke
        ontwikkelingen richting 2035 in beeld te brengen. Je kunt alleen beroepen kiezen
        waarvoor instroom- en uitstroomcijfers beschikbaar zijn.
      </p>
      <div
        className="research-controls scenario-selection"
        role="search"
        aria-label="Beroep kiezen"
      >
        <label htmlFor="scenario-occupation-search">
          Zoek op beroep of ISCO-code:
          <input
            id="scenario-occupation-search"
            type="search"
            value={query}
            placeholder="Zoek een beroep of ISCO-code"
            aria-expanded={searchOpen}
            aria-controls="scenario-occupation-results"
            autoComplete="off"
            onFocus={() => setSearchOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchOpen(true);
              setSelected('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setSearchOpen(false);
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setSearchOpen(true);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLButtonElement>(
                      '#scenario-occupation-results button',
                    )
                    ?.focus(),
                );
              }
              if (event.key === 'Enter' && options.length === 1) {
                event.preventDefault();
                setSelected(options[0].isco_code);
                setEditingEducation(false);
                setQuery(options[0].title);
                setSearchOpen(false);
              }
            }}
          />
        </label>
        <label>
          Beroepshoofdgroep
          <select
            value={group}
            onChange={(event) => {
              setGroup(event.target.value);
              setSearchOpen(true);
              setSelected('');
              setQuery('');
            }}
          >
            <option value="">Alle hoofdgroepen</option>
            {[
              'Militaire beroepen',
              'Leidinggevenden',
              'Wetenschappelijke beroepen',
              'Technici en vakspecialisten',
              'Administratief personeel',
              'Dienstverlening en verkoop',
              'Landbouw, bosbouw en visserij',
              'Ambachtslieden',
              'Bedieners en assemblagemedewerkers',
              'Elementaire beroepen',
            ].map((name, index) => (
              <option key={index} value={index}>
                {index} | {name}
              </option>
            ))}
          </select>
        </label>
        {searchOpen && eligibilityReady && (
          <div id="scenario-occupation-results" className="scenario-search-results">
            <p className="scenario-assumption" role="status">
              {options.length
                ? `${options.length} beroepsgroepen beschikbaar. Kies een beroep:`
                : 'Geen beroepen gevonden binnen dit filter.'}
            </p>
            <ul aria-label="Gevonden beroepen">
              {options.map((row) => (
                <li key={row.isco_code}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(row.isco_code);
                      setEditingEducation(false);
                      setQuery(row.title);
                      setSearchOpen(false);
                    }}
                  >
                    <span>{row.title}</span>
                    <small>ISCO-08 {row.isco_code}</small>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {!eligibilityReady && !eligibilityError && (
        <p role="status">Cijfers voor instroom en uitstroom laden…</p>
      )}
      {eligibilityError && (
        <p role="alert">
          De cijfers voor instroom en uitstroom konden niet worden geladen. Vernieuw de
          pagina om het opnieuw te proberen.
        </p>
      )}
      {eligibilityReady && profiles.length > 0 && !availableProfiles.length && (
        <p role="status">
          Er zijn geen beroepsgroepen waarvoor zowel instroom als uitstroom beschikbaar
          is.
        </p>
      )}
      {!profile && (
        <aside className="scenario-search-intro">
          <h2>Wat laat deze verkenning zien?</h2>
          <p>
            Bekijk de mogelijke instroom vanuit opleidingen en de broncijfers voor
            werkenden en verwachte uitstroom. De SBI-selectie pas je zelf aan.
          </p>
        </aside>
      )}
      {profile && (
        <>
          <section
            className="scenario-profession-card"
            aria-label="Geselecteerd beroep en AI-positie"
          >
            <div className="scenario-selected-profession">
              <p className="eyebrow">
                ISCO-08 <span>{profile.isco_code}</span>
              </p>
              <h2>{profile.title}</h2>
              <div ref={setExplanationTarget} />
            </div>
            <div className="scenario-ai-position">
              <PerceptualChart
                compact
                selectedCode={profile.isco_code}
                explanationTarget={explanationTarget}
              />
            </div>
          </section>
          <section
            className="profile-section scenario-explore"
            aria-labelledby="scenario-explore-title"
          >
            <h2 id="scenario-explore-title">
              Scenarioberekening instroom en uitstroom
            </h2>
            <div className="scenario-workspace-block scenario-education-summary">
              <div className="scenario-block-heading">
                <h3>Instroom vanuit studie</h3>
              </div>
              <div className="scenario-aligned-columns">
                <div className="scenario-aligned-column">
                  <article className="education-summary-card">
                    <h3>Verwachte instroom in 2035</h3>
                    <p className="education-summary-value">
                      {isSmallAnnualInflow(cumulative)
                        ? 'minder dan 1'
                        : formatInterval(cumulative)}
                    </p>
                    <RangeInfo range={cumulative} />
                    <p className="education-summary-scope">2025–2035</p>
                  </article>
                  <div className="scenario-cumulative-trend">
                    {points ? (
                      <Suspense fallback={<p role="status">Trend laden…</p>}>
                        <ForecastChart points={points} cumulative />
                      </Suspense>
                    ) : (
                      <p className="scenario-assumption">
                        Instroomgrafiek niet beschikbaar.
                      </p>
                    )}
                  </div>
                </div>
                <div className="scenario-aligned-column">
                  <article className="education-summary-card">
                    <h3>Afgestudeerden in Fryslân</h3>
                    <p className="education-summary-value">
                      {formatInterval(localStudentTotal)}
                    </p>
                    <RangeInfo range={localStudentTotal} />
                    <p className="education-summary-scope">{graduateYearLabel}</p>
                  </article>
                  <div className="scenario-student-scope scenario-student-scope-local">
                    <h4>Afgestudeerden in Fryslân</h4>
                    <div className="scenario-input-grid">
                      <label className="scenario-field">
                        <span>
                          Jaarlijkse groei of afname (%){' '}
                          <EducationInfo
                            symbol="?"
                            text={`Dit is de gemiddelde jaarlijkse groei of afname van het aantal afgestudeerden in Fryslân, in procenten. ${localHistoricalGrowth ? `We gebruiken per opleiding het eerste en laatste jaar: ${localHistoricalGrowth.periods.join(' en ')}.` : 'Er zijn onvoldoende gegevens om het eerste en laatste jaar te vergelijken.'} Bij 2% groei worden 100 afgestudeerden na één jaar 102; een negatief percentage betekent afname.`}
                          />
                        </span>
                        <input
                          type="text"
                          readOnly
                          aria-label="Jaarlijkse groei of afname afgestudeerden in Fryslân"
                          value={
                            localHistoricalGrowth
                              ? localHistoricalGrowth.value.toLocaleString('nl-NL', {
                                  maximumFractionDigits: 1,
                                })
                              : 'Niet berekenbaar'
                          }
                        />
                      </label>
                      <NumberField
                        label="Aandeel dat in Fryslân blijft"
                        info={STUDENT_RETENTION_INFO}
                        infoContent={
                          <>
                            {STUDENT_RETENTION_INFO}
                            <br />
                            <br />
                            <StudentRetentionCitation />
                          </>
                        }
                        suffix="%"
                        value={localStudentShare}
                        max={100}
                        onChange={setLocalStudentShare}
                      />
                    </div>
                  </div>
                </div>
                <div className="scenario-aligned-column">
                  <article className="education-summary-card">
                    <h3>Afgestudeerden buiten Fryslân</h3>
                    <p className="education-summary-value">
                      {formatInterval(outsideStudentTotal)}
                    </p>
                    <RangeInfo range={outsideStudentTotal} />
                    <p className="education-summary-scope">{graduateYearLabel}</p>
                  </article>
                  <div className="scenario-student-scope scenario-student-scope-outside">
                    <h4>Afgestudeerden buiten Fryslân</h4>
                    <div className="scenario-input-grid">
                      <label className="scenario-field">
                        <span>
                          Jaarlijkse groei of afname (%){' '}
                          <EducationInfo
                            symbol="?"
                            text={`Dit is de gemiddelde jaarlijkse groei of afname van het aantal afgestudeerden in de rest van Nederland, zonder Fryslân, in procenten. ${historicalGrowth ? `We gebruiken per opleiding het eerste en laatste jaar: ${historicalGrowth.periods.join(' en ')}.` : 'Er zijn onvoldoende gegevens om het eerste en laatste jaar te vergelijken.'} Bij 2% groei worden 100 afgestudeerden na één jaar 102; een negatief percentage betekent afname.`}
                          />
                        </span>
                        <input
                          type="text"
                          readOnly
                          aria-label="Jaarlijkse groei of afname afgestudeerden buiten Fryslân"
                          value={
                            historicalGrowth
                              ? historicalGrowth.value.toLocaleString('nl-NL', {
                                  maximumFractionDigits: 1,
                                })
                              : 'Niet berekenbaar'
                          }
                        />
                      </label>
                      <NumberField
                        label="Aandeel dat naar Fryslân komt"
                        info={STUDENT_ARRIVAL_INFO}
                        suffix="%"
                        value={arrivalShare}
                        max={100}
                        onChange={setArrivalShare}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="scenario-inflow-extra">
                {(arrivalRate === null || localStudentRate === null) && (
                  <p role="alert">Aandeel naar en in Fryslân: 0 tot 100%.</p>
                )}
                {restError ? (
                  <p role="alert">Diplomagegevens niet geladen.</p>
                ) : !restData ? (
                  <p role="status">Diplomagegevens laden…</p>
                ) : null}
              </div>
              <div className="scenario-education-toolbar">
                <div className="scenario-education-action">
                  <button
                    type="button"
                    className="scenario-edit-button"
                    aria-expanded={editingEducation}
                    aria-controls="scenario-distribution-editor"
                    onClick={() => setEditingEducation((open) => !open)}
                  >
                    {editingEducation ? 'Bewerken sluiten' : 'Verdeling aanpassen'}
                  </button>
                </div>
                <details className="scenario-inflow-settings">
                  <summary>Hoe is dit berekend?</summary>
                  <p>
                    Startscenario: 66% voor blijven werken in Fryslân en 0% voor komen
                    van buiten Fryslân. Het beroepsaandeel wordt gelijk verdeeld over de
                    directe bronkoppelingen. De 66% is gebaseerd op de werkintentie van
                    Friese studenten in de ImagoMonitor 2025. De percentages zijn
                    aanpasbare scenario-aannames, geen gemeten aandelen.
                  </p>
                  <p>
                    Jaarlijkse instroom = afgestudeerden in het bronjaar × (1 +
                    jaarlijkse groei / 100)^(doeljaar − bronjaar) × beroepsaandeel / 100
                    × regionaal aandeel / 100.
                  </p>
                  <p>
                    De bron loopt voor mbo tot 2025 en voor hbo/wo tot 2024. Historische
                    groei is berekend vanaf 2021 tot het eigen laatste bronjaar. Groei
                    en regionale aandelen zijn scenario-aannames; afgeschermde aantallen
                    blijven bandbreedtes.
                  </p>
                  <p>
                    We gebruiken de meest recente DUO-cijfers om te berekenen hoeveel
                    mensen tot 2035 afstuderen. Daarbij houden we rekening met de
                    verwachte jaarlijkse groei, het aandeel dat in dit beroep gaat
                    werken en hoeveel daarvan beschikbaar komt voor Fryslân.
                  </p>
                  <p>
                    Per opleiding worden de bijdragen uit afgestudeerden binnen en
                    buiten Fryslân afzonderlijk berekend en vervolgens opgeteld. De
                    grafieken en arbeidsmarktbalans gebruiken dezelfde gezamenlijke
                    jaarlijkse instroom.
                  </p>
                  <p className="source-caption">
                    Volledige{' '}
                    <a
                      className="scenario-analysis-link"
                      href="#methodologie/methodologie-scenario"
                    >
                      Methodologie
                    </a>
                  </p>
                </details>
              </div>
              {included.some((row) => row.course.type === 'mbo') && <MboSource />}
              {editingEducation && (
                <div
                  id="scenario-distribution-editor"
                  className="scenario-distribution-editor"
                >
                  <h3>Opleidingen bij {profile.title}</h3>
                  <p className="source-caption">
                    Startscenario: gelijke verdeling over de direct gekoppelde beroepen.
                    Dit is een aanname, geen gemeten uitstroom.
                  </p>
                  <div className="research-controls scenario-distribution-filters">
                    <label>
                      Zoek een opleiding
                      <input
                        type="search"
                        value={courseQuery}
                        onChange={(event) => setCourseQuery(event.target.value)}
                        placeholder="Zoek op naam of opleidingscode"
                      />
                    </label>
                    <label>
                      Niveau
                      <select
                        value={courseFilter}
                        onChange={(event) =>
                          setCourseFilter(event.target.value as EducationType | '')
                        }
                      >
                        <option value="">Alle</option>
                        <option value="mbo">Mbo</option>
                        <option value="hbo">Hbo</option>
                        <option value="wo">Wo</option>
                      </select>
                    </label>
                  </div>
                  <MissingInflowNotice count={missingInflowCount} />
                  <div
                    className="education-count-scroll scenario-distribution-scroll"
                    role="region"
                    aria-label="Opleidingen en beroepsverdeling"
                    tabIndex={0}
                  >
                    <table className="education-count-table scenario-distribution-table scenario-distribution-compact">
                      <caption className="sr-only">
                        Gekoppelde opleidingen en aanpasbare modelverdeling richting{' '}
                        {profile.title}
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Opleiding</th>
                          <th scope="col">In Fryslân</th>
                          <th scope="col">Groei in Fryslân (%)</th>
                          <th scope="col">Buiten Fryslân</th>
                          <th scope="col">Groei buiten Fryslân (%)</th>
                          <th scope="col">Verwachte instroom in 2035</th>
                          <th scope="col">Naar dit beroep (%)</th>
                          <th scope="col">Meetellen</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayCourses.map(
                          ({
                            course,
                            baseline,
                            state,
                            allocation,
                            included,
                            displayYear,
                          }) => {
                            const overridden =
                              allocations[course.key]?.[selected] !== undefined;
                            const rowData = restRows.find(
                              (row) => row.key === course.key,
                            )!;
                            return (
                              <tr key={course.key}>
                                <th scope="row">
                                  {course.localYear ? (
                                    <a
                                      href={`#opleiding/${course.type}/${course.code}/${course.localYear}`}
                                    >
                                      {course.name}
                                    </a>
                                  ) : (
                                    course.name
                                  )}
                                  <small>{course.type.toUpperCase()}</small>
                                </th>
                                <td
                                  data-label="Afgestudeerden in Fryslân"
                                  title={`Afgestudeerden in ${rowData.baseYear}`}
                                >
                                  {rowData.localStudents ? (
                                    formatInterval(rowData.localStudents)
                                  ) : (
                                    <span title="Geen broncijfers">—</span>
                                  )}
                                </td>
                                <td
                                  data-label="Groei in Fryslân (%)"
                                  title={`Jaarlijkse groei vanaf 2021 tot ${rowData.baseYear}`}
                                >
                                  <PercentageInput
                                    label={`Jaarlijkse groei afgestudeerden in Fryslân ${course.name}`}
                                    min={-100}
                                    max={Number.MAX_SAFE_INTEGER}
                                    value={
                                      localStudentGrowth[course.key] ??
                                      String(
                                        restRows.find((row) => row.key === course.key)
                                          ?.localTrend?.value ?? '',
                                      )
                                    }
                                    placeholder="Onbekend"
                                    onChange={(value) =>
                                      setLocalStudentGrowth((current) => ({
                                        ...current,
                                        [course.key]: value,
                                      }))
                                    }
                                  />

                                  {localStudentGrowth[course.key] !== undefined && (
                                    <button
                                      type="button"
                                      className="text-button"
                                      onClick={() =>
                                        setLocalStudentGrowth((current) => {
                                          const next = { ...current };
                                          delete next[course.key];
                                          return next;
                                        })
                                      }
                                    >
                                      Herstel
                                    </button>
                                  )}
                                </td>
                                <td
                                  data-label="Afgestudeerden buiten Fryslân"
                                  title={`Afgestudeerden in ${rowData.baseYear}`}
                                >
                                  {rowData.baseline ? (
                                    formatInterval(rowData.baseline)
                                  ) : (
                                    <span title="Geen broncijfers">—</span>
                                  )}
                                </td>
                                <td
                                  data-label="Groei buiten Fryslân (%)"
                                  title={`Jaarlijkse groei vanaf 2021 tot ${rowData.baseYear}`}
                                >
                                  <PercentageInput
                                    label={`Jaarlijkse groei afgestudeerden ${course.name}`}
                                    min={-100}
                                    max={Number.MAX_SAFE_INTEGER}
                                    value={
                                      studentGrowthOverrides[course.key] ??
                                      String(
                                        restRows.find((row) => row.key === course.key)
                                          ?.trend?.value ?? '',
                                      )
                                    }
                                    placeholder="Onbekend"
                                    onChange={(value) =>
                                      setStudentGrowthOverrides((current) => ({
                                        ...current,
                                        [course.key]: value,
                                      }))
                                    }
                                  />

                                  {studentGrowthOverrides[course.key] !== undefined && (
                                    <button
                                      type="button"
                                      className="text-button"
                                      aria-label={`Herstel historische groei ${course.name}`}
                                      onClick={() =>
                                        setStudentGrowthOverrides((current) => {
                                          const next = { ...current };
                                          delete next[course.key];
                                          return next;
                                        })
                                      }
                                    >
                                      Herstel
                                    </button>
                                  )}
                                </td>
                                <td data-label="Instroom per jaar in 2035">
                                  {included ? (
                                    rowData.projection ? (
                                      formatInterval(rowData.projection.at(-1)!.inflow)
                                    ) : (
                                      <span title="Onvoldoende cijfers of aannames">
                                        —
                                      </span>
                                    )
                                  ) : (
                                    <span title="Telt niet mee">—</span>
                                  )}
                                </td>
                                <td data-label="Aandeel (%)">
                                  <PercentageInput
                                    min={0}
                                    max={100}
                                    disabled={!included}
                                    label={`Aandeel ${course.name} richting ${profile.title}`}
                                    value={
                                      allocations[course.key]?.[selected] ??
                                      (allocation.value === null
                                        ? ''
                                        : String(allocation.value))
                                    }
                                    placeholder="Onbekend"
                                    onChange={(value) =>
                                      setAllocations((current) => {
                                        const record = {
                                          ...(current[course.key] ?? {}),
                                        };
                                        if (value === '') delete record[selected];
                                        else record[selected] = value;
                                        return { ...current, [course.key]: record };
                                      })
                                    }
                                  />
                                  {overridden && <small>Eigen aanname</small>}
                                  {overridden && (
                                    <button
                                      type="button"
                                      className="text-button"
                                      aria-label={`Herstel gelijke beroepsverdeling ${course.name}`}
                                      onClick={() =>
                                        setAllocations((current) => {
                                          const record = {
                                            ...(current[course.key] ?? {}),
                                          };
                                          delete record[selected];
                                          return { ...current, [course.key]: record };
                                        })
                                      }
                                    >
                                      Herstel
                                    </button>
                                  )}
                                  {allocation.error && (
                                    <small role="alert">{allocation.error}</small>
                                  )}
                                </td>
                                <td data-label="Meetellen">
                                  <input
                                    type="checkbox"
                                    aria-label={`${course.name} meetellen`}
                                    checked={included}
                                    onChange={(event) =>
                                      setExcluded((current) => ({
                                        ...current,
                                        [`${selected}:${course.key}`]:
                                          !event.target.checked,
                                      }))
                                    }
                                  />
                                </td>
                              </tr>
                            );
                          },
                        )}
                      </tbody>
                    </table>
                  </div>
                  {visibleCourses.length === 0 && (
                    <p role="status">Geen opleidingen gevonden.</p>
                  )}
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setCourseFilter('');
                      setCourseQuery('');
                    }}
                  >
                    Wis filters
                  </button>
                </div>
              )}
            </div>
            <div
              className="scenario-workspace-block scenario-labour-summary"
              id="scenario-labour"
            >
              <div className="scenario-block-heading">
                <h3>
                  Uitstroom vanuit het aantal werkenden die in Fryslân wonen en werken
                </h3>
              </div>

              {profile && (
                <ScenarioSectorTotals
                  key={selected}
                  onTotalsChange={onSectorTotals}
                  action={
                    <button
                      type="button"
                      className="scenario-edit-button scenario-view-results"
                      disabled={!market}
                      aria-controls="scenario-results"
                      onClick={() =>
                        document
                          .getElementById('scenario-results')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }
                    >
                      Bekijk de berekende scenario’s
                    </button>
                  }
                  professionShare={parseAssumption(settings.share, 0, 100)}
                  annualGrowth={settings.growth}
                  onGrowthChange={(value) => setSetting('growth', value)}
                  sourceData={employmentData ?? undefined}
                  activities={relevantActivityRows(
                    profile.sectors ?? [],
                    profile.esco_sector_suggestions ?? [],
                  )}
                >
                  <label className="scenario-field">
                    <span>
                      Beroepsaandeel (%){' '}
                      <EducationInfo
                        symbol="?"
                        text="100% toont de hele SBI-selectie. Pas dit aan voor het aandeel van dit beroep."
                      />
                    </span>
                    <PercentageInput
                      value={settings.share}
                      onChange={(value) => setSetting('share', value)}
                      label="Beroepsaandeel in geselecteerde SBI-activiteiten (%)"
                      placeholder="0–100%"
                    />
                    {parseAssumption(settings.share, 0, 100) === null && (
                      <small>
                        Vul het beroepsaandeel in om de berekening te bekijken.
                      </small>
                    )}
                  </label>
                </ScenarioSectorTotals>
              )}
            </div>
          </section>
          <ScenarioResults
            market={market}
            inflow={cumulative}
            outflow={outflow}
            ai={ai}
            scenarios={scenarios}
            reason={
              parseAssumption(settings.share, 0, 100) === null
                ? 'De uitkomst verschijnt zodra de invoer compleet is.'
                : reason
            }
            ownOutflow={Boolean(totals?.estimatedOutflow)}
          />
        </>
      )}
    </section>
  );
}
