import type { OccupationProfile } from '../atlas/model';
import { normalizeSearch } from './RelatedSearch';
import { relevantActivityRows } from './OccupationSectors';

const prefixes = (code: string) =>
  Array.from({ length: Math.max(0, code.length - 1) }, (_, i) => code.slice(0, i + 2));
const hasWords = (value: string, words: string[]) =>
  words.every((word) => value.includes(word));

/** Bereid de gecontroleerde beroepsrelaties en SBI-hiërarchie één keer voor. */
export function buildEmploymentSearchIndex(
  profiles: OccupationProfile[],
  codes: string[],
) {
  const available = new Set(codes);
  const descendants = new Map<string, Set<string>>();
  for (const code of available)
    for (const prefix of prefixes(code)) {
      if (!descendants.has(prefix)) descendants.set(prefix, new Set());
      descendants.get(prefix)!.add(code);
    }
  const relatedCodes = new Map<string, string[]>();
  const related = (code: string) => {
    if (!relatedCodes.has(code))
      relatedCodes.set(code, [
        ...new Set([
          ...prefixes(code).filter((prefix) => available.has(prefix)),
          ...(descendants.get(code) ?? []),
        ]),
      ]);
    return relatedCodes.get(code)!;
  };
  return profiles
    .filter((profile) => /^\d{4}$/.test(profile.isco_code))
    .map((profile) => ({
      code: profile.isco_code,
      title: profile.title,
      group: normalizeSearch(`${profile.isco_code} ${profile.title}`),
      names: (profile.occupation_names ?? []).map((name) => ({
        name,
        text: normalizeSearch(name),
      })),
      activities: relevantActivityRows(
        profile.sectors ?? [],
        profile.esco_sector_suggestions ?? [],
      ).map((row) => ({ name: row.occupation, codes: related(row.code) })),
    }));
}

/** Zoek alleen in voorbereide tekst en relaties; bereken geen koppelingen opnieuw. */
export function searchEmploymentOccupations(
  index: ReturnType<typeof buildEmploymentSearchIndex>,
  query: string,
) {
  const trimmed = query.trim();
  const words = normalizeSearch(trimmed).split(/\s+/).filter(Boolean);
  const labels = new Map<string, Set<string>>();
  if (!words.length) return new Map<string, string[]>();
  const numeric = /^\d+$/.test(trimmed);
  for (const profile of index) {
    if (numeric && trimmed !== profile.code) continue;
    const groupMatch = hasWords(profile.group, words);
    const names = groupMatch
      ? null
      : new Set(
          profile.names
            .filter((row) => hasWords(row.text, words))
            .map((row) => row.name),
        );
    if (!groupMatch && !names?.size) continue;
    for (const activity of profile.activities) {
      if (names && !names.has(activity.name)) continue;
      for (const code of activity.codes) {
        if (!labels.has(code)) labels.set(code, new Set());
        labels.get(code)!.add(activity.name || profile.title);
      }
    }
  }
  return new Map(
    [...labels].map(([code, names]) => [
      code,
      [...names].sort((a, b) => a.localeCompare(b, 'nl')),
    ]),
  );
}

/** Zelfde voorouders en afstammelingen als prefixvergelijking, in lineaire tijd. */
export function employmentVisibleCodes(codes: string[], matches: string[]) {
  const matched = new Set(matches);
  const ancestors = new Set(matches.flatMap(prefixes));
  return new Set(
    codes.filter(
      (code) =>
        ancestors.has(code) || prefixes(code).some((prefix) => matched.has(prefix)),
    ),
  );
}
