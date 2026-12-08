import { SourceInformation } from './SourceInformation';
import { ReferenceList, scientificSource } from './References';
import { EducationSources, OccupationContentSources } from './EducationSources';
import { useEffect, useState } from 'react';

type Dataset = {
  file: string;
  name: string;
  description: string;
  contents?: string[];
  website_use?: string;
  organization: string;
  publication_year: number | null;
  publication_years?: number[];
  citation?: string;
  geography: string;
  classification: string;
  license: string | null;
  limitations: string;
  download: string | null;
  downloads?: Record<string, string>;
  rights_status: string;
  show_rights_status?: boolean;
};
export function sourceGroups(rows: Dataset[]) {
  return [
    {
      title: 'AI-beroepsscores',
      items: rows.filter((row) => row.classification.startsWith('ISCO')),
    },
    {
      title: 'Beroepsinhoud',
      content: true,
      items: rows.filter((row) => row.classification.startsWith('ESCO')),
    },
    {
      title: 'Onderwijs',
      items: rows.filter((row) => row.classification.startsWith('DUO')),
    },
    { title: 'Opleidingskoppelingen', items: [], education: true },
  ].sort((a, b) => a.title.localeCompare(b.title, 'nl'));
}
export function ResearchDownloads() {
  const [rows, setRows] = useState<Dataset[] | null>(null);
  const [error, setError] = useState(false);
  const [chromeHeight, setChromeHeight] = useState(180);
  useEffect(() => {
    const elements = [
      document.querySelector('.site-header'),
      document.querySelector('footer'),
    ].filter((element): element is Element => Boolean(element));
    const measure = () =>
      setChromeHeight(
        elements.reduce(
          (sum, element) => sum + element.getBoundingClientRect().height,
          0,
        ),
      );
    const observer = new ResizeObserver(measure);
    elements.forEach((element) => observer.observe(element));
    measure();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const match = /^#open-data\/([a-z0-9-]+)$/.exec(window.location.hash);
    if (!match || !rows) return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById(match[1])
        ?.scrollIntoView({ block: 'start', behavior: 'instant' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [rows]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/atlas/catalogue.json`, {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setRows)
      .catch((e) => {
        if (e.name !== 'AbortError') setError(true);
      });
    return () => controller.abort();
  }, []);
  return (
    <section
      className="container section sources-page"
      style={{ height: `calc(100dvh - ${chromeHeight}px)` }}
    >
      <div className="sources-intro">
        <p className="eyebrow">Gebruikte data</p>
        <h1>
          Bronnen &<br />
          open data
        </h1>
        <p>
          Bekijk de gegevens en bronnen waarop AI Index Fryslân is gebaseerd.
          Beschikbare bestanden kun je hier downloaden.
        </p>
        <p className="sources-note">
          <strong>Niet alles is te downloaden</strong>
          <br />
          Sommige gegevens zijn alleen op de website te bekijken. Bij iedere bron staat
          duidelijk aangegeven of je deze kunt downloaden.
        </p>
      </div>
      <div
        className="sources-list"
        role="region"
        aria-label="Bronnen per onderwerp"
        tabIndex={0}
      >
        {error && <p role="alert">Broncatalogus kon niet worden geladen.</p>}
        {!rows && !error && <p role="status">Bronnen laden…</p>}
        {sourceGroups(rows ?? []).map((group) =>
          group.education ? (
            <EducationSources key={group.title} />
          ) : group.content ? (
            <OccupationContentSources key={group.title} />
          ) : (
            group.items.length > 0 && (
              <section
                className="source-group"
                key={group.title}
                id={group.title === 'Onderwijs' ? 'onderwijs-duo' : undefined}
              >
                <h2>{group.title}</h2>
                {[...group.items]
                  .sort((a, b) => a.name.localeCompare(b.name, 'nl'))
                  .map((row) => {
                    const publication = scientificSource(row.file);
                    return (
                      <article className="source-row" key={row.file}>
                        <div className="source-summary source-summary-downloads">
                          <div>
                            <h3>
                              {row.name.charAt(0).toLocaleUpperCase('nl-NL') +
                                row.name.slice(1)}
                            </h3>
                            {row.classification.startsWith('BRC') &&
                              row.description && <p>{row.description}</p>}
                            {row.geography && (
                              <p className="source-geography">{row.geography}</p>
                            )}
                          </div>
                          {row.download ? (
                            <div className="source-download-formats">
                              {Object.entries(
                                row.downloads ?? { csv: row.download },
                              ).map(([format, path]) => (
                                <a
                                  key={format}
                                  className="source-download"
                                  href={`${import.meta.env.BASE_URL}${path}`}
                                  download
                                  aria-label={`${row.name} downloaden als ${format === 'xlsx' ? 'Excel' : format === 'dta' ? 'Stata' : 'CSV'}`}
                                >
                                  {format === 'xlsx'
                                    ? 'Excel'
                                    : format === 'dta'
                                      ? 'Stata'
                                      : 'CSV'}
                                </a>
                              ))}
                            </div>
                          ) : (
                            <span className="source-pending">Geen download</span>
                          )}
                        </div>
                        <SourceInformation
                          file={row.file}
                          contents={
                            row.contents?.length ? row.contents : [row.description]
                          }
                          organization={publication ? undefined : row.organization}
                          processing={
                            publication?.processing ??
                            (row.classification.startsWith('DUO')
                              ? /_(hbo|wo)_/.test(row.file)
                                ? 'Gefilterd op Fryslân door DataFryslân.'
                                : 'Selectie en bewerking van DUO-bronregels door DataFryslân.'
                              : row.classification.startsWith('BRC')
                                ? 'Aangeleverde UWV-cijfers volgens BRC Plus; niet gekoppeld aan ISCO-profielen.'
                                : 'Selectie en bewerking door DataFryslân.')
                          }
                          year={
                            row.publication_years?.length
                              ? row.publication_years.join('; ')
                              : (row.publication_year ??
                                'z.d. (publicatiejaar niet vastgesteld)')
                          }
                          classification={row.classification}
                          limitations={
                            row.classification.startsWith('DUO')
                              ? row.limitations
                              : undefined
                          }
                          license={row.license ?? 'Niet vastgesteld'}
                          references={
                            publication ? (
                              <ReferenceList topics={publication.topics} />
                            ) : (
                              <p className="apa-citation">
                                {row.citation ?? row.organization}
                              </p>
                            )
                          }
                          note={
                            row.show_rights_status !== false &&
                            row.rights_status !== 'Goedgekeurd'
                              ? row.rights_status
                              : undefined
                          }
                        />
                      </article>
                    );
                  })}
              </section>
            )
          ),
        )}
        <section className="source-group" id="werkgelegenheid-microcbs">
          <h2>Werkenden in Fryslân</h2>
          <p className="reference-note">
            Resultaten gebaseerd op eigen berekeningen DataFryslân in projectnummer 9378
            op basis van niet-openbare microdata van het Centraal Bureau voor de
            Statistiek.
          </p>
          {[
            {
              file: 'leeftijdsopbouw_per_sbi_aantal.csv',
              name: 'Leeftijdsopbouw - aantal werkenden',
              description:
                'Laat zien hoeveel mensen er per leeftijdscategorie werkzaam zijn binnen een SBI in Fryslân.',
            },
            {
              file: 'leeftijdsopbouw_per_sbi_uren.csv',
              name: 'Leeftijdsopbouw - contracturen',
              description:
                'Laat zien hoeveel contracturen er per leeftijdscategorie zijn binnen een SBI in Fryslân.',
            },
            {
              file: 'uitstroom_tot_2035_frl.csv',
              name: 'Verwachte uitstroom in 2035',
              description:
                'Laat zien hoeveel mensen er in 2035 naar verwachting uitstromen van de arbeidsmarkt in Fryslân, uitgesplitst naar SBI-code.',
            },
          ].map((row) => (
            <article className="source-row" key={row.file}>
              <div className="source-summary source-summary-downloads">
                <div>
                  <h3>{row.name}</h3>
                  <p className="source-geography">
                    Mensen die in Fryslân wonen en werken
                  </p>
                </div>
                <div className="source-download-formats">
                  {[
                    ['csv', 'CSV'],
                    ['xlsx', 'Excel'],
                    ['dta', 'Stata'],
                  ].map(([extension, label]) => (
                    <a
                      key={extension}
                      className="source-download"
                      href={`${import.meta.env.BASE_URL}data/research/${row.file.replace(/\.csv$/, `.${extension}`)}`}
                      download
                      aria-label={`${row.name} downloaden als ${label}`}
                    >
                      {label}
                    </a>
                  ))}
                </div>
              </div>
              <SourceInformation
                file={row.file}
                contents={[row.description]}
                organization="DataFryslân; Centraal Bureau voor de Statistiek"
                processing={
                  <>
                    Eigen berekeningen DataFryslân op basis van
                    WoonbasePopulatiePersonen, SPOLISBUS en BETAB (2018–2025). We
                    selecteren werkenden in Fryslân via de gemeente van de
                    hoofdvestiging van de werkgever (GEMVHJJJ). Met
                    WoonbasePopulatiePersonen bepalen we welke van deze werkenden ook in
                    Fryslân wonen. SBI-codes zijn zoveel mogelijk op het meest
                    gedetailleerde niveau behouden. Bij minder dan tien werkenden zijn
                    activiteiten samengevoegd binnen een hoger SBI-niveau, tot maximaal
                    het niveau van de SBI-bedrijfstak (tweecijferige SBI-code).
                    Resterende kleine waarden zijn vervangen door ‘&lt;10’.
                  </>
                }
                year="2026"
                classification="SBI 2008"
                license="Niet vastgesteld"
                limitations="De cijfers gaan over werkenden die in Fryslân wonen en werken. Voor de werkregio is de gemeente van de hoofdvestiging van de werkgever gebruikt. Cijfers voor samengevoegde SBI-codes gelden voor de hele groep."
                references={
                  <p className="apa-citation">
                    DataFryslân. (2026). {row.name} [Databestand]. Eigen berekeningen in
                    projectnummer 9378 op basis van niet-openbare CBS-microdata.
                  </p>
                }
              />
            </article>
          ))}
        </section>
      </div>
    </section>
  );
}
