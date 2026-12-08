import { OccupationActivityTable } from './OccupationActivityTable';
import type { EscoSectorSuggestion, OccupationSector } from '../atlas/model';

export const ACTIVITY_SCOPE =
  'De koppeling is gebaseerd op overeenkomsten tussen de werkzaamheden van een beroep en de hoofdactiviteiten van bedrijven. Een beroep kan ook voorkomen bij bedrijven met andere hoofdactiviteiten. De getoonde bedrijfsactiviteiten geven daarom geen volledig beeld van waar mensen met dit beroep werken.';

export function selectOccupationBranches(
  sectors: OccupationSector[],
  occupationName = '',
) {
  return sectors.filter(
    (s) =>
      s.evidence === 'inhoudelijke_kandidaat' &&
      s.exclusion_check !== 'inhoudelijk_te_controleren' &&
      (!occupationName ||
        s.occupation?.toLocaleLowerCase('nl') ===
          occupationName.toLocaleLowerCase('nl')),
  );
}

interface ActivityRow {
  code: string;
  label: string;
  version: string;
  occupation: string;
  occupationUri: string;
  semantic: OccupationSector[];
  european: EscoSectorSuggestion[];
}

export function combineActivityRows(
  sectors: OccupationSector[],
  european: EscoSectorSuggestion[],
  occupationName = '',
) {
  const rows = new Map<string, ActivityRow>();
  function get(
    code: string,
    label: string,
    version: string,
    occupation: string,
    uri: string,
  ) {
    const key = `${uri}:${['SBI 2008 versie 2018 update 2022', 'SBI 2008 update 2022'].includes(version) ? 'SBI2008:2018-2022' : version}:${code}`;
    if (!rows.has(key))
      rows.set(key, {
        code,
        label,
        version,
        occupation,
        occupationUri: uri,
        semantic: [],
        european: [],
      });
    return rows.get(key)!;
  }
  for (const s of selectOccupationBranches(sectors, occupationName)) {
    get(
      s.code,
      s.label,
      s.version,
      s.occupation ?? '',
      s.occupation_uri ?? '',
    ).semantic.push(s);
  }
  for (const item of european) {
    if (
      occupationName &&
      item.occupation.toLocaleLowerCase('nl') !== occupationName.toLocaleLowerCase('nl')
    )
      continue;
    for (const target of item.sbi_candidates) {
      const row = get(
        target.code,
        target.label,
        target.version,
        item.occupation,
        item.occupation_uri,
      );
      if (
        !row.european.some(
          (e) => e.esco_uri === item.esco_uri && e.nace_code === item.nace_code,
        )
      )
        row.european.push(item);
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      Math.max(-1, ...b.semantic.map((s) => s.similarity_score ?? -1)) -
        Math.max(-1, ...a.semantic.map((s) => s.similarity_score ?? -1)) ||
      a.code.localeCompare(b.code, 'nl') ||
      a.occupation.localeCompare(b.occupation, 'nl'),
  );
}

function activityText(row: ActivityRow) {
  return (
    row.semantic[0]?.activities ||
    row.european.flatMap((e) => e.sbi_candidates).find((s) => s.code === row.code)
      ?.activities ||
    ''
  );
}

export function activityExplanation(row: ActivityRow) {
  const lines = activityText(row)
    .split(/\n+/)
    .map((line) => line.replace(/^[\s*\-]+/, '').trim())
    .filter(Boolean);
  if (!lines.length)
    return 'Deze bedrijfsactiviteit wordt bij dit beroep genoemd in de Europese beroepenbron.';
  // Een volledige activiteit, zonder midden in een zin af te kappen. De hele
  // toelichting en onderbouwing blijven in de brongegevens beschikbaar.
  let first = lines[0];
  if (first.endsWith(':') && lines[1]) first += ' ' + lines[1];
  const clean = first
    .replace(/\s+/g, ' ')
    .replace(/[;:,]+$/, '')
    .trim();
  return (
    clean.charAt(0).toLocaleUpperCase('nl') +
    clean.slice(1) +
    (/[.!?]$/.test(clean) ? '' : '.')
  );
}

export function activityKeywords(row: ActivityRow) {
  const text = `${row.label} ${activityText(row)}`;
  const topics: [string, RegExp][] = [
    ['Software', /software|computerprogramma/iu],
    ['Databanken', /databank|database/iu],
    ['Gegevens', /\bdata\b|gegevens/iu],
    ['Computerbeheer', /computerfaciliteit|systeembeheer/iu],
    ['IT', /informatietechnologie|computerconsultancy/iu],
    ['Advies', /advies|advisering|consultancy/iu],
    ['Onderzoek', /onderzoek|speurwerk/iu],
    ['Ontwerp', /ontwerp|vormgeving/iu],
    ['Onderwijs', /onderwijs|lesgeven/iu],
    ['Zorg', /verpleging|verzorging|gezondheidszorg|thuiszorg/iu],
    ['Handel', /handel|winkels/iu],
    ['Productie', /vervaardig|productie|produceren/iu],
    ['Vervoer', /vervoer|transport/iu],
    ['Bouw', /bouwnijverheid|bouwen|bouw van/iu],
    ['Financiën', /financ|accountan|boekhoud/iu],
    ['Landbouw', /landbouw|teelt|veehouder/iu],
    ['Horeca', /restaurant|horeca|hotel/iu],
  ];
  const tags = topics
    .filter(([, pattern]) => pattern.test(text))
    .map(([label]) => label);
  for (const word of row.semantic.flatMap((item) => item.match_keywords ?? [])) {
    const label = word.charAt(0).toLocaleUpperCase('nl') + word.slice(1);
    if (
      !tags.some((tag) => tag.toLocaleLowerCase('nl') === label.toLocaleLowerCase('nl'))
    )
      tags.push(label);
  }
  return tags.slice(0, 4);
}

export function supportedSemanticActivity(source: OccupationSector) {
  const context = Boolean(
    source.activities?.trim() &&
    (source.occupation_excerpt || source.work_activity)?.trim(),
  );
  if (
    !context ||
    source.content_review ||
    source.relationship_kind === 'mogelijke_ondersteuning' ||
    source.exclusion_check === 'inhoudelijk_te_controleren'
  )
    return false;
  if (source.match_method === 'embedding_cosine')
    return (
      source.similarity_score != null &&
      source.threshold != null &&
      Number.isFinite(source.similarity_score) &&
      source.similarity_score >= source.threshold
    );
  return (
    ['inhoudelijk_beredeneerd', 'directe_beroepsnaam'].includes(
      source.match_method ?? '',
    ) && Boolean(source.rationale?.trim())
  );
}

// Dezelfde selectie voor beroep → SBI, SBI → ISCO, zoeken en scenario's.
export function relevantActivityRows(
  sectors: OccupationSector[],
  european: EscoSectorSuggestion[],
  occupationName = '',
) {
  return combineActivityRows(sectors, european, occupationName)
    .map((row) => ({
      ...row,
      semantic: row.semantic.filter(supportedSemanticActivity),
      european: row.european.filter((source) => {
        const target = source.sbi_candidates.find((item) => item.code === row.code);
        return target && !target.needs_exclusion_review && !target.content_review;
      }),
    }))
    .filter(
      (row) =>
        row.version.includes('2008') &&
        /^\d{2,5}$/.test(row.code) &&
        (row.semantic.length > 0 || row.european.length > 0),
    );
}

export function OccupationSectors({
  sectors,
  occupationName,
  escoSuggestions = [],
}: {
  sectors: OccupationSector[];
  occupationName?: string;
  escoSuggestions?: EscoSectorSuggestion[];
}) {
  const ready = occupationName
    ? relevantActivityRows(sectors, escoSuggestions, occupationName)
    : [];
  const linked = [
    ...new Map(
      ready.map((row) => [
        row.code,
        {
          code: row.code,
          label: row.label,
          explanation:
            activityText(row).trim() && activityExplanation(row).length <= 180
              ? activityExplanation(row)
              : '',
        },
      ]),
    ).values(),
  ];
  return (
    <section className="profile-section profile-sectors-section">
      <p className="eyebrow">Bedrijfsactiviteiten</p>
      <h2>Welke bedrijfsactiviteiten sluiten aan bij dit beroep?</h2>
      <p className="profile-section-intro">
        De werkzaamheden van dit beroep sluiten mogelijk aan bij de onderstaande
        bedrijfsactiviteiten. Het beroep kan ook voorkomen bij bedrijven met andere
        activiteiten.
      </p>
      {occupationName ? (
        <p className="occupation-activity-selected">
          Geselecteerd beroep: <strong>{occupationName}</strong>
        </p>
      ) : (
        <p>
          Kies bij Werkzaamheden een specifiek beroep om de bijbehorende
          bedrijfsactiviteiten te bekijken.
        </p>
      )}
      {!!linked.length && <OccupationActivityTable activities={linked} />}
      {occupationName && !linked.length && (
        <p>
          Voor {occupationName} zijn nog geen voldoende onderbouwde bedrijfsactiviteiten
          gevonden.
        </p>
      )}
      <p className="occupation-course-sources-link">
        <a href="#methodologie/methodologie-beroepsactiviteiten">
          Bronnen en methodologische toelichting
        </a>
      </p>
    </section>
  );
}
