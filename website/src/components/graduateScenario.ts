import { projectGraduates } from './scenario2035';
import { projectRestStudents } from './restStudents2035';
import type { Interval } from './scenario2035';

/** Zero cohorts and zero regional allocation do not require an invented growth rate. */
export function projectGraduateScope(
  baseline: (Interval & { year: number }) | null,
  growth: number | null,
  allocation: number | null,
  regionalShare: number | null,
) {
  if (!baseline || allocation === null || regionalShare === null) return null;
  const inactive = baseline.upper === 0 || allocation === 0 || regionalShare === 0;
  if (growth === null && !inactive) return null;
  const rate = inactive ? 0 : growth!;
  if (rate > 100) {
    return (
      projectRestStudents(baseline, rate, regionalShare)?.map((point) => ({
        year: point.year,
        graduates: point.students,
        inflow: {
          lower: (point.potential.lower * allocation) / 100,
          upper: (point.potential.upper * allocation) / 100,
        },
      })) ?? null
    );
  }
  return projectGraduates(baseline, rate, allocation, regionalShare);
}
