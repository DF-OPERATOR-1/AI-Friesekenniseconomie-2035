import type { OccupationProfile } from '../atlas/model';
import { occupationHref } from '../atlas/search';
import { relevantActivityRows } from './OccupationSectors';
export type EmploymentOccupationMatch = {
  code: string;
  name: string;
  occupations: string[];
  sbiCodes: string[];
  sources: string[];
};
export function linkedEmploymentOccupations(
  profiles: OccupationProfile[],
  sourceCodes: string[],
) {
  const valid = sourceCodes.filter((code) => /^\d{2,5}$/.test(code));
  const matches: EmploymentOccupationMatch[] = [];
  for (const profile of profiles) {
    if (!/^\d{4}$/.test(profile.isco_code)) continue;
    const activities = relevantActivityRows(
      profile.sectors ?? [],
      profile.esco_sector_suggestions ?? [],
    );
    const matchingActivities = activities.filter((row) =>
      valid.some((code) => row.code.startsWith(code) || code.startsWith(row.code)),
    );
    if (!matchingActivities.length) continue;
    matches.push({
      code: profile.isco_code,
      name: profile.title,
      occupations: [
        ...new Set(matchingActivities.map((row) => row.occupation).filter(Boolean)),
      ].sort((a, b) => a.localeCompare(b, 'nl')),
      sbiCodes: [...new Set(matchingActivities.map((row) => row.code))].sort(),
      sources: [
        ...new Set(
          matchingActivities.flatMap((row) => [
            ...row.semantic.flatMap((item) => [item.occupation_uri, ...item.sources]),
            ...row.european
              .filter(
                (item) =>
                  !item.sbi_candidates.find((target) => target.code === row.code)
                    ?.needs_exclusion_review,
              )
              .flatMap((item) => [item.occupation_uri, item.esco_uri, item.source_url]),
          ]),
        ),
      ].filter((source): source is string => Boolean(source)),
    });
  }
  return matches.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
}
export function filterEmploymentOccupations(
  matches: EmploymentOccupationMatch[],
  query: string,
) {
  const words = query.toLocaleLowerCase('nl').trim().split(/\s+/).filter(Boolean);
  return matches.filter((row) =>
    words.every((word) =>
      `ISCO ${row.code} ${row.name} ${row.occupations.join(' ')} ${row.sbiCodes.join(' ')}`
        .toLocaleLowerCase('nl')
        .includes(word),
    ),
  );
}
export function EmploymentDisclaimer({
  id = 'employment-occupation-scope',
}: { id?: string } = {}) {
  return (
    <aside className="employment-occupation-disclaimer" aria-labelledby={id}>
      <h3 id={id}>Let op: sectorcijfers zijn geen beroepsaantallen</h3>
      <p>
        De getoonde cijfers geven aan hoeveel mensen werkzaam zijn binnen een bepaalde
        bedrijfsactiviteit (SBI-code), niet hoeveel mensen een specifiek beroep
        uitoefenen. Binnen een sector komen vaak verschillende beroepen voor. Zo werken
        in een ziekenhuis niet alleen artsen en verpleegkundigen, maar ook accountants,
        HR-managers en administratief medewerkers. Zij worden allemaal meegeteld bij de
        bedrijfsactiviteit van het ziekenhuis.
      </p>
      <p>
        Bij gespecialiseerde bedrijven kan de bedrijfsactiviteit nauwer aansluiten bij
        een bepaald beroep. Ook dan is niet bekend hoeveel medewerkers dat beroep
        daadwerkelijk uitoefenen.
      </p>
      <p>
        De koppelingen geven daarom alleen inzicht in de inhoudelijke relatie tussen
        beroepen en bedrijfsactiviteiten. Het ontbreken van een koppeling betekent niet
        dat een beroep binnen die sector niet voorkomt.
      </p>
    </aside>
  );
}

export function EmploymentOccupations({
  matches,
  loading = false,
  error = false,
}: {
  matches: EmploymentOccupationMatch[];
  loading?: boolean;
  error?: boolean;
}) {
  const sources = [
    ...new Map(
      matches
        .flatMap((row) => row.sources)
        .filter((source) => /^https?:\/\//.test(source))
        .map((source) => {
          const host = new URL(source).hostname;
          const label = host.endsWith('competentnl.nl')
            ? 'CompetentNL'
            : host.endsWith('cbs.nl')
              ? 'CBS (SBI 2008)'
              : host.includes('europa.eu') || host.includes('esco')
                ? 'ESCO (Europese Commissie)'
                : host;
          return [label, { label, href: source }] as const;
        }),
    ).values(),
  ].sort((a, b) => {
    const order = ['CompetentNL', 'CBS (SBI 2008)', 'ESCO (Europese Commissie)'];
    return (
      (order.includes(a.label) ? order.indexOf(a.label) : 3) -
      (order.includes(b.label) ? order.indexOf(b.label) : 3)
    );
  });
  return (
    <section
      className="profile-section education-careers employment-occupations"
      id="employment-occupations"
    >
      <p className="eyebrow">Beroepsgroepen</p>
      <h2>Aansluitende beroepsgroepen</h2>
      <p className="profile-section-intro">
        Deze beroepsgroepen sluiten inhoudelijk aan bij de bedrijfsactiviteiten.
      </p>
      <EmploymentDisclaimer />
      {loading ? (
        <p role="status">Beroepsgroepen laden…</p>
      ) : error ? (
        <p role="alert">De beroepskoppelingen konden niet worden geladen.</p>
      ) : (
        <>
          <p className="education-result-count" role="status">
            {matches.length} aansluitende beroepsgroepen
          </p>
          {!matches.length ? (
            <p>
              Er zijn nog geen inhoudelijke beroepskoppelingen beschikbaar voor deze
              bedrijfsactiviteiten.
            </p>
          ) : (
            <div
              className="employment-occupation-table-scroll"
              role="region"
              aria-label="Aansluitende beroepsgroepen"
              tabIndex={0}
            >
              <table className="occupation-table">
                <thead>
                  <tr>
                    <th>ISCO-08</th>
                    <th>Beroepsgroep</th>
                    <th>Aansluitende beroepen</th>
                    <th>SBI-aansluiting</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map((row) => (
                    <tr key={row.code}>
                      <td>
                        <a href={occupationHref(row.code)}>{row.code}</a>
                      </td>
                      <th scope="row">
                        <a href={occupationHref(row.code)}>{row.name}</a>
                      </th>
                      <td>
                        <ul className="employment-occupation-examples">
                          {row.occupations.slice(0, 3).map((name) => (
                            <li key={name}>
                              <a href={occupationHref(row.code, name)}>{name}</a>
                            </li>
                          ))}
                        </ul>
                        {row.occupations.length > 3 && (
                          <details>
                            <summary>
                              Meer beroepen ({row.occupations.length - 3})
                            </summary>
                            <ul className="employment-occupation-examples">
                              {row.occupations.slice(3).map((name) => (
                                <li key={name}>
                                  <a href={occupationHref(row.code, name)}>{name}</a>
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </td>
                      <td>{row.sbiCodes.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {sources.length > 0 && (
            <p className="source-caption">
              <em>
                Bron:{' '}
                {sources.map(({ label, href }, index) => (
                  <span key={label}>
                    {index > 0 && '; '}
                    {label === 'CompetentNL' ? (
                      <>
                        CompetentNL — CC BY 4.0 (
                        <a href="https://creativecommons.org/licenses/by/4.0/deed.nl">
                          https://creativecommons.org/licenses/by/4.0/deed.nl
                        </a>
                        ). Bewerkt.
                      </>
                    ) : (
                      <a href={href}>{label}</a>
                    )}
                  </span>
                ))}
              </em>
            </p>
          )}
        </>
      )}
    </section>
  );
}
export function EmploymentOccupationSources({
  matches,
}: {
  matches: EmploymentOccupationMatch[];
}) {
  const sources = [...new Set(matches.flatMap((row) => row.sources))].sort();
  return (
    <>
      <h3>Beroepskoppelingen</h3>
      <p>
        De aansluitende ISCO-beroepsgroepen volgen uit de bestaande vergelijking van
        beroepswerkzaamheden en SBI 2008-bedrijfsactiviteiten, aangevuld met Europese
        ESCO/NACE-bronroutes. Koppelingen met een openstaande uitsluitingscontrole
        worden niet gebruikt. Iedere beroepsgroep telt één keer mee. Dit is geen gemeten
        verdeling van werkenden over beroepen.
      </p>
      {sources.length > 0 && (
        <ul className="employment-occupation-examples">
          {sources.map((source) => (
            <li key={source}>
              {/^https?:\/\//.test(source) ? <a href={source}>{source}</a> : source}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
