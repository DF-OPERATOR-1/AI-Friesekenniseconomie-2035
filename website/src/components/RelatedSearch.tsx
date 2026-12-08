import type { OccupationProfile } from '../atlas/model';

export const normalizeSearch = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('nl')
    .replace(/[-–—]/g, ' ');
export function matchesSearch(value: string, query: string) {
  const words = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  return (
    words.length > 0 && words.every((word) => normalizeSearch(value).includes(word))
  );
}
export function occupationQueryProfiles(profiles: OccupationProfile[], query: string) {
  if (!query.trim()) return [];
  return profiles.flatMap((profile) => {
    if (/^\d+$/.test(query.trim()) && query.trim() !== profile.isco_code) return [];
    if (matchesSearch(`${profile.isco_code} ${profile.title}`, query)) return [profile];
    const names = new Set(
      (profile.occupation_names ?? []).filter((name) => matchesSearch(name, query)),
    );
    if (!names.size) return [];
    return [
      {
        ...profile,
        occupation_names: [...names],
        sectors: profile.sectors?.filter((row) => names.has(row.occupation ?? '')),
        esco_sector_suggestions: profile.esco_sector_suggestions?.filter((row) =>
          names.has(row.occupation),
        ),
      },
    ];
  });
}
export type RelatedSuggestion = { href: string; title: string; context: string };
export function RelatedSearch({
  suggestions,
  query,
  loading = false,
  error = false,
}: {
  suggestions: RelatedSuggestion[];
  query: string;
  loading?: boolean;
  error?: boolean;
}) {
  if (!query.trim()) return null;
  if (!suggestions.length && !loading && !error) return null;
  return (
    <div className="related-search" aria-label="Zoeksuggesties">
      <p className="related-search-status" role="status">
        {loading
          ? 'Beroepskoppelingen laden…'
          : error
            ? 'Een deel van de beroepskoppelingen kon niet worden geladen'
            : 'Suggesties bij je zoekopdracht'}
      </p>
      {!!suggestions.length && (
        <ul>
          {suggestions.slice(0, 6).map((suggestion) => (
            <li key={suggestion.href}>
              <a
                href={suggestion.href}
                onMouseDown={(event) => {
                  // Safari does not focus links on mouse-down. Keep the input
                  // focused so :focus-within cannot hide the link before click.
                  if (event.button === 0) event.preventDefault();
                }}
              >
                <strong>{suggestion.title}</strong>
                <span>{suggestion.context}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
