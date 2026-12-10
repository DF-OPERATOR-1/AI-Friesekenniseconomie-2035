import type { OccupationProfile } from '../atlas/model';
import type { EmploymentRecord } from './SectorEmployment';
import { sectorRecordRange } from './sectorTotals';
import { SCENARIO_DEFAULTS } from './scenario2035';
import type { Interval } from './scenario2035';
import { projectGraduateScope } from './graduateScenario';
import { studentTrendGrowth } from './restStudents2035';

type Baseline = (Interval & { year: number }) | null;

/** Er moet met de broncijfers een instroomprojectie gemaakt kunnen worden. */
export function knownScenarioGraduateSources(
  local: Baseline,
  localFirst: Baseline,
  outside: Baseline,
  outsideFirst: Baseline,
) {
  const localProjection = projectGraduateScope(
    local,
    studentTrendGrowth(localFirst, local)?.value ?? null,
    100,
    SCENARIO_DEFAULTS.stayShare,
  );
  const outsideProjection = projectGraduateScope(
    outside,
    studentTrendGrowth(outsideFirst, outside)?.value ?? null,
    100,
    SCENARIO_DEFAULTS.arrivalShare,
  );
  return localProjection !== null && outsideProjection !== null;
}

/** Browsing available sources must not require a complete default forecast.
 * Activities without matching outflow are excluded from the calculation.
 */
export function scenarioProfileSelectable(
  profile: Pick<OccupationProfile, 'cbs_relevance'>,
  linkedCourseCount: number,
  stockRecords: EmploymentRecord[],
) {
  return (
    !profile.cbs_relevance &&
    linkedCourseCount > 0 &&
    stockRecords.some(
      (row) => row.year === 2025 && sectorRecordRange(row, 'stock') !== null,
    )
  );
}
