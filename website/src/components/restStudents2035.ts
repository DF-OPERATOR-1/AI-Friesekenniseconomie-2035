import type { Interval } from './scenario2035';

export type RestCount = {
  lower: number | null;
  upper: number | null;
  status: string;
  source_cells: number;
};
export type RestYears = Record<string, RestCount>;
export type RestStudentData = {
  schema_version: number;
  population: string;
  unit: string;
  levels: Record<
    'mbo' | 'hbo' | 'wo',
    { years: RestYears; courses: { code: string; name: string; years: RestYears }[] }
  >;
};

/** Student stock scenario, never annual graduates or cumulative labour inflow. */
export function projectRestStudents(
  baseline: Interval & { year: number },
  annualGrowth: number,
  frieslandShare: number,
) {
  if (
    ![
      baseline.lower,
      baseline.upper,
      baseline.year,
      annualGrowth,
      frieslandShare,
    ].every(Number.isFinite) ||
    baseline.lower < 0 ||
    baseline.upper < baseline.lower ||
    !Number.isInteger(baseline.year) ||
    baseline.year < 2021 ||
    baseline.year > 2025 ||
    annualGrowth < -100 ||
    frieslandShare < 0 ||
    frieslandShare > 100
  )
    return null;
  return Array.from({ length: 11 }, (_, index) => {
    const year = 2025 + index;
    const factor = (1 + annualGrowth / 100) ** (year - baseline.year);
    const students = { lower: baseline.lower * factor, upper: baseline.upper * factor };
    const potential = {
      lower: (students.lower * frieslandShare) / 100,
      upper: (students.upper * frieslandShare) / 100,
    };
    return { year, students, potential };
  });
}

/** Restrict the rest group to the actual linked course codes, never level totals. */
export function restCourseBaseline(
  data: RestStudentData,
  course: {
    type: 'mbo' | 'hbo' | 'wo';
    code: string;
    countCodes?: string | string[];
    countPeriods?: { code: string; start: string; end: string }[];
  },
  year = 2025,
) {
  const codes = [
    ...new Set(
      Array.isArray(course.countCodes)
        ? course.countCodes
        : [course.countCodes ?? course.code],
    ),
  ];
  const applicable = codes.filter((code) => {
    const period = course.countPeriods?.find((period) => period.code === code);
    return (
      !period ||
      (period.start <= `${year}1001` &&
        (period.end === '0' || `${year}1001` < period.end))
    );
  });
  if (!applicable.length) return null;
  let lower = 0,
    upper = 0;
  for (const code of applicable) {
    const count = data.levels[course.type].courses.find(
      (candidate) => candidate.code === code,
    )?.years[String(year)];
    if (!count || count.lower === null || count.upper === null) return null;
    lower += count.lower;
    upper += count.upper;
  }
  return { year, lower, upper };
}

/** CAGR across the same course/code family. A zero start cannot imply infinite growth. */
export function studentTrendGrowth(
  first: (Interval & { year: number }) | null,
  last: (Interval & { year: number }) | null,
) {
  if (!first || !last || first.lower <= 0 || last.lower < 0 || last.year <= first.year)
    return null;
  const years = last.year - first.year;
  return {
    lower: ((last.lower / first.upper) ** (1 / years) - 1) * 100,
    upper: ((last.upper / first.lower) ** (1 / years) - 1) * 100,
    value:
      (((last.lower + last.upper) / (first.lower + first.upper)) ** (1 / years) - 1) *
      100,
  };
}

export function topStudentGrowth<
  T extends { trend: ReturnType<typeof studentTrendGrowth> },
>(rows: T[]) {
  return rows
    .filter((row) => row.trend && row.trend.value > 0)
    .sort((a, b) => b.trend!.value - a.trend!.value)
    .slice(0, 3);
}
