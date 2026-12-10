import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const cache = new URL('../node_modules/.cache/atlas-tests/', import.meta.url);
await fs.mkdir(cache, { recursive: true });
for (const name of [
  'search',
  'Atlas',
  'TopicIcon',
  'EducationInfo',
  'EducationSourceTable',
  'perceptualSelection',
  'MboMatches',
  'HoCourses',
  'OccupationCourses',
  'nationalHoCourses',
  'HoOccupations',
  'OccupationActivityTable',
  'OccupationSectors',
  'SectorEmployment',
  'Employment',
  'EmploymentHours',
  'ChartUncertainty',
  'ContentTabs',
  'RelatedSearch',
  'EmploymentOccupations',
  'EmploymentTrend',
  'employmentTrendData',
  'sectorTrend',
  'sectorTotals',
  'employmentEligibility',
  'employmentSearch',
  'ScenarioSectorTotals',
]) {
  const component = [
    'EducationInfo',
    'EducationSourceTable',
    'TopicIcon',
    'perceptualSelection',
    'MboMatches',
    'HoCourses',
    'HoOccupations',
    'OccupationCourses',
    'nationalHoCourses',
    'OccupationActivityTable',
    'OccupationSectors',
    'SectorEmployment',
    'Employment',
    'EmploymentHours',
    'ChartUncertainty',
    'ContentTabs',
    'RelatedSearch',
    'EmploymentOccupations',
    'EmploymentTrend',
    'employmentTrendData',
    'sectorTrend',
    'sectorTotals',
    'employmentEligibility',
    'employmentSearch',
    'ScenarioSectorTotals',
  ].includes(name);
  const source = await fs.readFile(
    new URL(
      `../src/${component ? 'components' : 'atlas'}/${name}.${['search', 'perceptualSelection', 'nationalHoCourses', 'employmentTrendData', 'sectorTotals', 'sectorTrend', 'employmentEligibility', 'employmentSearch'].includes(name) ? 'ts' : 'tsx'}`,
      import.meta.url,
    ),
    'utf8',
  );
  const output = ts
    .transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    })
    .outputText.replace("'./search'", "'./search.mjs'")
    .replace("'../components/EducationSourceTable'", "'./EducationSourceTable.mjs'")
    .replace("'./EducationSourceTable'", "'./EducationSourceTable.mjs'")
    .replace("'../components/TopicIcon'", "'./TopicIcon.mjs'")
    .replace("'../components/OccupationSectors'", "'./OccupationSectors.mjs'")
    .replace("'./OccupationSectors'", "'./OccupationSectors.mjs'")
    .replace("'./OccupationActivityTable'", "'./OccupationActivityTable.mjs'")
    .replace("'./SectorEmployment'", "'./SectorEmployment.mjs'")
    .replace("'./Employment'", "'./Employment.mjs'")
    .replace("'./EmploymentHours'", "'./EmploymentHours.mjs'")
    .replace("'./ChartUncertainty'", "'./ChartUncertainty.mjs'")
    .replace("'./EmploymentOccupations'", "'./EmploymentOccupations.mjs'")
    .replace("'./RelatedSearch'", "'./RelatedSearch.mjs'")
    .replaceAll("'./ContentTabs'", "'./ContentTabs.mjs'")
    .replace("'../components/ContentTabs'", "'./ContentTabs.mjs'")
    .replace("'../atlas/search'", "'./search.mjs'")
    .replace("'./EmploymentTrend'", "'./EmploymentTrend.mjs'")
    .replace("'./employmentTrendData'", "'./employmentTrendData.mjs'")
    .replace("'./sectorTotals'", "'./sectorTotals.mjs'")
    .replace("'./sectorTrend'", "'./sectorTrend.mjs'")
    .replace("'./employmentEligibility'", "'./employmentEligibility.mjs'")
    .replace("'./employmentSearch'", "'./employmentSearch.mjs'")
    .replace("'../components/OccupationCourses'", "'./OccupationCourses.mjs'")
    .replace("'./nationalHoCourses'", "'./nationalHoCourses.mjs'")
    .replace("'./HoCourses'", "'./HoCourses.mjs'")
    .replace("'./MboMatches'", "'./MboMatches.mjs'")
    .replace("'../components/HoCourses'", "'./HoCourses.mjs'")
    .replace("'./HoOccupations'", "'./HoOccupations.mjs'")
    .replace("'../components/MboMatches'", "'./MboMatches.mjs'")
    .replaceAll("'./EducationInfo'", "'./EducationInfo.mjs'")
    .replaceAll('import.meta.env.BASE_URL', "'/'")
    .replace("'../components/perceptualSelection'", "'./perceptualSelection.mjs'")
    .replace(
      /import (\w+) from '(.*?\.svg)';/g,
      (_, name, path) => `const ${name} = ${JSON.stringify(path)};`,
    );
  await fs.writeFile(new URL(`${name}.mjs`, cache), output);
}
const { searchProfiles, profileCode } = await import(new URL('search.mjs', cache));
const { Home, Occupations, Profile, SpecificOccupationDetails, OccupationCategory } =
  await import(new URL('Atlas.mjs', cache));
const profiles = JSON.parse(
  await fs.readFile(new URL('../public/data/atlas/profiles.json', import.meta.url)),
);
const render = (component, props) =>
  renderToStaticMarkup(React.createElement(component, props));
test('zoeken op naam, ISCO en indicatorstatus', () => {
  const p = profiles.find((p) => p.ai_exposure.value !== null);
  assert.equal(searchProfiles(profiles, p.isco_code)[0].title, p.title);
  assert.ok(
    searchProfiles(profiles, p.title.toUpperCase()).some(
      (r) => r.isco_code === p.isco_code,
    ),
  );
  assert.equal(searchProfiles(profiles, 'onbestaand beroep xyz').length, 0);
  assert.ok(
    searchProfiles(profiles, '', 'both').every(
      (r) => r.ai_exposure.value !== null && r.ai_complementarity.value !== null,
    ),
  );
  assert.ok(
    searchProfiles(profiles, '', '', 'unavailable').every(
      (r) => r.data_status === 'unavailable',
    ),
  );
});
test('directe hashroute behoudt voorloopnul en weigert ongeldige codes', () => {
  assert.equal(profileCode('#beroep/0110'), '0110');
  assert.equal(profileCode('#beroep/110'), null);
  assert.equal(profileCode('#beroep/abcd'), null);
});
test('beroepspagina toont ontbrekende gegevens en teruglink', () => {
  const html = render(Profile, { code: '0110', profiles });
  assert.match(html, /Niet beschikbaar/);
  assert.match(html, /href="#invloed-ai"/);
});
test('onbekend beroep heeft herstelroute', () =>
  assert.match(render(Profile, { code: '9999', profiles }), /Beroep niet gevonden/));
test('home en lijst renderen met echte profielen', () => {
  assert.match(render(Home, { profiles }), /Zoek op beroep/);
  assert.match(render(Occupations, { profiles }), /#beroep\/0110/);
});
test('bestaande visualisaties bewaren filters, schalen en beroepslinks', async () => {
  for (const file of ['PerceptualChart', 'ExposureChart']) {
    const source = await fs.readFile(
      new URL(`../src/components/${file}.tsx`, import.meta.url),
      'utf8',
    );
    assert.match(source, /#beroep\//);
    if (file === 'PerceptualChart') assert.match(source, /<table/);
    else {
      assert.doesNotMatch(source, /<table/);
      assert.match(source, /accessibilityLayer=\{true\}/);
    }
    assert.match(source, /setQuery/);
  }
  const map = await fs.readFile(
    new URL('../src/components/PerceptualChart.tsx', import.meta.url),
    'utf8',
  );
  assert.match(map, /median\(complete/);
  assert.match(map, /exportSvg/);
});
test('homepage biedt direct echte beroepen aan zonder willekeurige resultatenlijst', () => {
  const html = render(Home, { profiles });
  assert.match(html, /Wat betekent AI/);
  assert.match(html, /role="search"/);
  assert.match(html, /#beroep\/2512/);
  assert.match(html, /Bekijk beroep/);
  assert.doesNotMatch(html, /ISCO-08 0110/);
});
test('profiel toont AI-scores met mediaan, Hoog/Laag en vereenvoudigde context', () => {
  const row = profiles.find((p) => p.isco_code === '2512');
  const html = render(Profile, { code: row.isco_code, profiles });
  assert.match(html, /score-grid/);
  assert.ok(
    html.includes(
      row.map_exposure.toLocaleString('nl-NL', { maximumFractionDigits: 3 }),
    ),
  );
  assert.ok(
    html.includes(
      row.ai_complementarity.value.toLocaleString('nl-NL', {
        maximumFractionDigits: 3,
      }),
    ),
  );

  assert.match(html, /Hoog|Laag|Op de mediaan/);
  assert.match(html, /Mediaan:/);
  assert.match(html, /6,024/);
  assert.equal(Number(html.match(/aria-valuenow="([^"]+)"/)[1]), row.map_exposure);
  assert.doesNotMatch(html, /Berekend|Hoe zijn deze scores berekend|Beroepsprofiel ·/);
  assert.doesNotMatch(
    html,
    /Bronnen en beperkingen|Bron en berekening|BRC 2014-beroepsgroep|De beschikbare cijfers|De bronnen worden stapsgewijs/,
  );
  assert.doesNotMatch(
    html,
    /Arbeidsmarkt in Fryslân|Ga naar Toekomst 2035|Vooruitblik|Openstaande vacatures/,
  );
  assert.match(html, /Welke beroepen vallen onder deze beroepsgroep/);
  assert.match(html, /Welke bedrijfsactiviteiten sluiten aan bij dit beroep\?/);
  assert.doesNotMatch(html, /Aantal studenten en afgestudeerden/);
  assert.match(html, /Welke opleidingen sluiten aan bij deze beroepsgroep/);
  const sectionLabels = [
    ...html.matchAll(
      /<p class="eyebrow">(Invloed van AI|Opleidingen|Werkzaamheden|Bedrijfsactiviteiten)<\/p>/g,
    ),
  ].map((match) => match[1]);
  assert.deepEqual(sectionLabels, [
    'Invloed van AI',
    'Opleidingen',
    'Werkzaamheden',
    'Bedrijfsactiviteiten',
  ]);
  assert.ok(
    html.indexOf('Welke opleidingen sluiten aan') <
      html.indexOf('Welke beroepen vallen onder'),
  );
  assert.match(html, /href="#methodologie\/opleiding-beroep-verantwoording"/);
  assert.match(html, /Bronnen en methodologische toelichting/);
  assert.ok(
    html.indexOf('Welke beroepen vallen onder deze beroepsgroep') <
      html.indexOf('Welke bedrijfsactiviteiten sluiten aan bij dit beroep?'),
  );
});

test('beroepsinhoud en ontbrekende scores zijn zichtbaar zonder scores te verzinnen', () => {
  const list = render(Occupations, { profiles });
  assert.match(list, /Vind een beroep/);
  assert.match(list, /occupation-table/);
  assert.match(list, /AI-blootstelling/);
  assert.match(list, /Complementariteit/);
  assert.doesNotMatch(list, /Filter op beschikbaarheid/);
  assert.match(list, /Per pagina/);
  assert.match(list, /occupation-status is-present/);
  assert.match(list, /occupation-status is-missing/);
  const missing = profiles.find((p) => p.ai_exposure.value === null);
  const html = render(Profile, { code: missing.isco_code, profiles });
  assert.match(html, /Niet beschikbaar/);
  const withContent = profiles.find(
    (p) => p.description.value && p.tasks.value && p.skills.value,
  );
  const content = render(Profile, { code: withContent.isco_code, profiles });
  assert.match(content, /Welke beroepen vallen onder deze beroepsgroep/);
  assert.match(content, /Beroepen laden/);
  assert.ok(profiles.every((p) => p.vacancies.value === null));
  assert.ok(profiles.some((p) => p.knowledge_areas.value?.length > 0));
});

test('specifieke beroepen hebben eigen definities, taken en vaardigheden', async () => {
  const members = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/occupations/2512.json', import.meta.url),
    ),
  );
  assert.ok(members.length > 1);
  assert.equal(new Set(members.map((m) => m.uri)).size, members.length);
  assert.ok(
    members.every(
      (m) =>
        m.name &&
        typeof m.description === 'string' &&
        Array.isArray(m.tasks) &&
        Array.isArray(m.skills) &&
        Array.isArray(m.knowledge_areas),
    ),
  );
  assert.ok(new Set(members.map((m) => JSON.stringify(m.tasks))).size > 1);
  const source = await fs.readFile(
    new URL('../src/atlas/Atlas.tsx', import.meta.url),
    'utf8',
  );
  assert.match(source, /setSelected\(event.target.value\)/);
});

test('beroepsdetails groeperen bronwaarden, tonen taakdefinities en vermelden CompetentNL', () => {
  const item = (name, importance, description = '') => ({
    uri: name,
    name,
    importance,
    description,
    code: '',
  });
  const html = render(SpecificOccupationDetails, {
    member: {
      uri: 'test',
      name: 'Testberoep',
      description: 'Definitie van het beroep',
      tasks: [
        item('Kerntaak', 'essentieel', 'Uitleg kerntaak'),
        item('Aanvullende taak', 'optioneel', 'Uitleg extra taak'),
      ],
      knowledge_areas: [item('Testkennisgebied', 'essentieel', 'Uitleg kennisgebied')],
      skills: [
        item('Kernvaardigheid', 'essentieel'),
        item('Belangrijke vaardigheid', 'belangrijk'),
        item('Aanvullende vaardigheid', 'enigszins'),
      ],
    },
  });
  for (const level of ['Essentieel', 'Optioneel', 'Belangrijk', 'Enigszins belangrijk'])
    assert.ok(html.includes(level));
  assert.match(html, /<span>Kerntaak<\/span>/);
  assert.match(html, /task-blocks/);
  assert.match(html, /Uitleg kerntaak/);
  assert.match(html, /Uitleg extra taak/);
  assert.match(html, /Kennisgebieden/);
  assert.match(html, /Testkennisgebied/);
  assert.match(html, /Uitleg kennisgebied/);
  assert.equal((html.match(/Bron: CompetentNL/g) || []).length, 1);
  assert.match(html, /creativecommons.org/);
  assert.match(html, /Bewerkt/);
});

test('vaardighedencategorie toont zes items in bronvolgorde en een toegankelijke uitklapknop', () => {
  const entries = Array.from({ length: 9 }, (_, i) => ({
    uri: `skill-${i}`,
    name: `Vaardigheid ${i}`,
    importance: 'essentieel',
    description: '',
    code: '',
  }));
  const html = render(OccupationCategory, { entries, label: 'Essentieel' });
  assert.equal((html.match(/<li/g) || []).length, 6);
  for (let i = 0; i < 6; i++) assert.ok(html.includes(`Vaardigheid ${i}`));
  assert.ok(!html.includes('Vaardigheid 6'));
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-controls="[^"]+"/);
  assert.match(html, /Toon alle vaardigheden/);
  assert.ok(html.indexOf('Vaardigheid 0') < html.indexOf('Vaardigheid 5'));
  const short = render(OccupationCategory, {
    entries: entries.slice(0, 3),
    label: 'Essentieel',
  });
  assert.doesNotMatch(short, /Toon alle vaardigheden/);
});
test('profiel toont sectoren en bewaart ontbrekende scores zonder nulschaal', () => {
  const missing = profiles.find(
    (p) => p.ai_exposure.value === null && p.ai_complementarity.value === null,
  );
  const html = render(Profile, { code: missing.isco_code, profiles });
  assert.match(html, /Wat voor invloed heeft AI op dit beroep/);
  assert.match(html, /Welke beroepen vallen onder deze beroepsgroep/);
  assert.match(html, /Welke bedrijfsactiviteiten sluiten aan bij dit beroep\?/);
  assert.doesNotMatch(html, /role="meter"/);
  assert.doesNotMatch(html, /Hoe zijn deze scores berekend/);
  assert.doesNotMatch(html, /Toekomst 2035/);
  const details = render(SpecificOccupationDetails, {
    member: { uri: 'empty', name: 'Leeg', description: '', tasks: [], skills: [] },
  });
  assert.match(details, /Voor dit beroep zijn nog geen taken beschikbaar/);
});

test('voorbeelden van werkzaamheden krijgen een eigen kop zonder brontekst te verliezen', () => {
  const html = render(SpecificOccupationDetails, {
    member: {
      uri: 'example',
      name: 'Voorbeeld',
      description:
        'Geeft leiding. Voorbeelden van werkzaamheden: bewaakt de groei, onderhoudt contacten.',
      tasks: [],
      skills: [],
    },
  });
  assert.match(html, /<p>Geeft leiding.<\/p>/);
  assert.match(html, /<h3>Voorbeelden van werkzaamheden<\/h3>/);
  assert.match(html, /<p>Bewaakt de groei, onderhoudt contacten.<\/p>/);
});

test('taken staan in één categorieblok met uitklapbare rijen zonder lijstmarkeringen', () => {
  const entries = Array.from({ length: 8 }, (_, i) => ({
    uri: `task-${i}`,
    name: `Taak ${i}`,
    description: `Uitleg ${i}`,
    importance: 'essentieel',
    code: '',
  }));
  const html = render(OccupationCategory, {
    entries,
    label: 'Essentieel',
    kind: 'tasks',
  });
  assert.doesNotMatch(html, /<ul|<li/);
  assert.equal((html.match(/<details/g) || []).length, 6);
  assert.match(html, /Toon alle taken/);
  assert.equal((html.match(/task-category-panel/g) || []).length, 1);
  assert.doesNotMatch(html, /task-column|grid-template-columns/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /Uitleg 0/);
});

test('ESCO-aanvulling heeft herkenbare bron en geen verzonnen takenlijst', async () => {
  const row = profiles.find((p) => p.content_source === 'ESCO');
  assert.ok(row);
  assert.equal(row.content_version, '1.2.1');

  const members = JSON.parse(
    await fs.readFile(
      new URL(
        `../public/data/atlas/occupations/${row.isco_code}.json`,
        import.meta.url,
      ),
    ),
  );
  const html = render(SpecificOccupationDetails, { member: members[0] });
  assert.match(html, /geen afzonderlijke takenlijst/);
  assert.match(
    html,
    /This service uses the ESCO classification of the European Commission/,
  );
  assert.match(html, /role="tab"[^>]*>Taken<\/button>/);
  assert.match(html, /Niet beschikbaar/);
});

test('zeven CBS-groepen tonen bron, beperking en uitsluitend beschikbare AI-scores', () => {
  const codes = ['1113', '4414', '6310', '6320', '6330', '6340', '9624'];
  assert.deepEqual(
    profiles
      .filter((p) => p.cbs_relevance)
      .map((p) => p.isco_code)
      .sort(),
    codes,
  );
  for (const code of codes) {
    const row = profiles.find((p) => p.isco_code === code);
    const html = render(Profile, { code, profiles });
    assert.equal(row.member_count, 0);
    assert.match(html, /Beperkte gegevens beschikbaar/);
    assert.match(html, /Het CBS beschouwt deze beroepsgroep als niet relevant/);
    assert.ok(html.includes(`href="${row.cbs_relevance.source_url}"`));
    assert.match(html, /CBS, Codelijsten en beroepenindex ISCO 2008/);
    assert.match(html, /uitstroom op de arbeidsmarkt/);
    assert.match(html, /AI-blootstelling/);
    assert.doesNotMatch(
      html,
      /Bron: CompetentNL|Beroepen laden|Opleidingen verkennen|Welke opleidingen sluiten aan|profile-education-section|<h2>Regionale context/,
    );
  }
});

test('ESCO toont Nederlandse brontekst en gedeelde competentiekaarten zonder brondata te wijzigen', () => {
  const row = profiles.find((p) => p.content_source === 'ESCO');
  const page = render(Profile, { code: row.isco_code, profiles });
  assert.doesNotMatch(page, /Officiële ESCO-bronvermelding/);
  const member = {
    uri: 'esco:example',
    name: 'voorbeeld',
    source: 'ESCO',
    description: 'Een beroepsomschrijving.',
    tasks: [],
    skills: [
      {
        uri: 's',
        name: 'selectie uitvoeren',
        importance: 'essentieel',
        description: 'selecteert geschikte materialen.',
        code: '',
      },
    ],
    knowledge_areas: [
      {
        uri: 'k',
        name: 'materiaalkennis',
        importance: 'optioneel',
        description: 'kennis van materialen.',
        code: '',
      },
    ],
  };
  const before = JSON.stringify(member);
  const html = render(SpecificOccupationDetails, { member });
  assert.match(html, /Selectie uitvoeren/);
  assert.match(html, /Nederlandstalige classificatie/);
  assert.match(html, /<span lang="en">This service uses the ESCO classification/);
  assert.match(html, /Materiaalkennis/);
  assert.match(html, /Selecteert geschikte materialen/);
  assert.match(html, /Klik op een vaardigheid voor de toelichting/);
  assert.match(html, /Klik op een kennisgebied voor de toelichting/);
  assert.match(html, /competency-category-panel/);
  assert.match(html, /Essentieel/);
  assert.match(html, /Optioneel/);
  assert.match(html, /Niet beschikbaar/);
  assert.equal(JSON.stringify(member), before);
});

test('werkzaamheden toont de keuze-instructie als ondertitel en bron tussen voorbeelden en taken', () => {
  for (const source of ['ESCO', 'CompetentNL']) {
    const row = profiles.find((p) => p.content_source === source);
    const profile = render(Profile, { code: row.isco_code, profiles });
    assert.match(
      profile,
      /Welke beroepen vallen onder deze beroepsgroep\?<\/h2><p class="profile-section-intro">Kies hieronder/,
    );
    const beforeSectors = profile.split(
      '<section class="profile-section profile-sectors-section">',
    )[0];
    assert.doesNotMatch(beforeSectors, /class="competent-source"/);
    const html = render(SpecificOccupationDetails, {
      member: {
        uri: 'source-test',
        name: 'Testberoep',
        source,
        source_version: '1.2.1',
        description: 'Omschrijving. Voorbeelden van werkzaamheden: voorbeeldtaak.',
        tasks: [],
        skills: [],
      },
    });
    assert.ok(
      html.indexOf('Voorbeelden van werkzaamheden') <
        html.indexOf('class="competent-source"'),
    );
    assert.ok(
      html.indexOf('class="competent-source"') <
        html.indexOf('aria-label="Werkzaamheden"'),
    );
    assert.equal((html.match(/class="competent-source"/g) ?? []).length, 1);
    if (source === 'ESCO') {
      assert.match(html, /<strong>Bron:<\/strong> Europese Commissie/);
      assert.match(html, /ESCO v1.2.1/);
    } else {
      assert.match(html, /Bron: CompetentNL/);
      assert.match(html, /creativecommons.org/);
    }
  }
});

const { coursesForOccupation, HoCourseList } = await import(
  new URL('HoCourses.mjs', cache)
);
const hoCourse = (code, type, occupations, levels = ['bachelor']) => ({
  code,
  education_type: type,
  name: `Opleiding ${code}`,
  years: {
    2024: { names: ['Oude naam'], levels: ['master'] },
    2025: { names: [`Opleiding ${code}`], levels },
  },
  occupations,
});
test('beroepsgroep toont unieke hbo/wo-opleidingen met passende graad en behoudt kandidaten apart', () => {
  const relation = (kind, degree = 'bachelor', code = '2422') => ({
    code,
    kind,
    degree,
  });
  const courses = [
    hoCourse('12345', 'hbo', [
      relation('KANDIDAAT'),
      relation('DIRECT'),
      relation('DIRECT'),
    ]),
    hoCourse('54321', 'wo', [relation('KANDIDAAT')]),
    hoCourse('99999', 'mbo', [relation('DIRECT')]),
    hoCourse('88888', 'wo', [relation('DIRECT', 'master')]),
    hoCourse('77777', 'hbo', [relation('DIRECT', 'bachelor', '0110')]),
  ];
  const links = coursesForOccupation(courses, '2422');
  assert.deepEqual(
    links.map((l) => [l.code, l.kind, l.year]),
    [
      ['12345', 'DIRECT', '2025'],
      ['54321', 'KANDIDAAT', '2025'],
    ],
  );
  const html = renderToStaticMarkup(
    React.createElement(HoCourseList, { courses, isco: '2422' }),
  );
  assert.match(html, /#opleiding\/hbo\/12345\/2025/);
  assert.match(html, /#opleiding\/wo\/54321\/2025/);
  assert.match(html, /Directe koppelingen/);
  assert.match(html, /Afgeleide koppelingen/);
  assert.doesNotMatch(html, /99999|88888|77777/);
});
test('ontbrekende opleidingskoppeling is geen uitspraak over opleidingsmogelijkheden', () => {
  const html = renderToStaticMarkup(
    React.createElement(HoCourseList, { courses: [], isco: '0110' }),
  );
  assert.match(html, /Dit betekent niet dat er geen passende opleiding bestaat/);
  assert.match(html, /mbo-opleidingen kunnen aansluiten/);
});

const {
  OccupationCourseContent,
  mboCoursesForOccupation,
  paginateOccupationCourses,
  filterOccupationCourses,
} = await import(new URL('OccupationCourses.mjs', cache));
const mboRelation = (changes = {}) => ({
  code: '25132',
  course_name: '(Junior) accountmanager',
  years: ['2024', '2025'],
  occupation_uri: 'https://example.org/accountmanager',
  occupation: 'Accountmanager',
  isco: '2422',
  status: 'Voorstel',
  source: 'CompetentNL',
  score: 72,
  note: 'Voorlopige onderbouwing',
  method: 'Onderzoeksvoorstel',
  ...changes,
});
test('gekoppelde opleidingen hebben één sectie, drie vaste niveaus en tellingen zonder dubbele opleidingen', () => {
  const relation = (kind) => ({ code: '2422', kind, degree: 'bachelor' });
  const courses = [
    {
      ...hoCourse('12345', 'hbo', [relation('DIRECT'), relation('KANDIDAAT')]),
      years: { 2025: { names: ['Bedrijfskunde'], levels: ['bachelor'] } },
    },
    {
      ...hoCourse('54321', 'wo', [relation('KANDIDAAT')]),
      years: { 2025: { names: ['Bestuurskunde'], levels: ['bachelor'] } },
    },
  ];
  const input = [
    mboRelation(),
    mboRelation({
      occupation_uri: 'https://example.org/adviseur',
      occupation: 'Adviseur',
    }),
    mboRelation(),
  ];
  const before = JSON.stringify({ courses, input });
  const groups = mboCoursesForOccupation(input, '2422');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].relations.length, 2);
  const html = render(OccupationCourseContent, {
    isco: '2422',
    courses,
    relations: input,
  });
  assert.equal((html.match(/<h2>/g) ?? []).length, 1);
  assert.match(html, /Welke opleidingen sluiten aan bij deze beroepsgroep\?/);
  assert.doesNotMatch(html, /Gele onderlijn: aangeboden in Fryslân/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 3);
  assert.equal((html.match(/role="tabpanel"/g) ?? []).length, 3);
  for (const level of ['Mbo', 'Hbo', 'Wo'])
    assert.match(html, new RegExp(`class="occupation-course-label">${level}</span>`));
  assert.match(html, /class="occupation-course-count"[^>]*>1 opleiding</);
  assert.equal(
    (html.match(/class="occupation-course-count"[^>]*>1 opleiding</g) ?? []).length,
    3,
  );
  assert.doesNotMatch(
    html,
    /<details class="occupation-course-level"|occupation-course-chevron/,
  );
  assert.equal(
    (html.match(/<footer class="occupation-course-footer">/g) ?? []).length,
    3,
  );
  const kpiCards = [
    ...html.matchAll(/<button class="occupation-course-heading"[^>]*>(.*?)<\/button>/g),
  ];
  assert.equal(kpiCards.length, 3);
  assert.ok(kpiCards.every((card) => card[1].includes('occupation-course-count')));
  assert.ok(
    html.indexOf('class="occupation-course-controls"') <
      html.indexOf('class="occupation-course-kpi"'),
  );
  assert.ok(
    html.lastIndexOf('class="occupation-course-kpi"') <
      html.indexOf('class="occupation-course-level"'),
  );
  assert.ok(kpiCards.every((card) => !card[1].includes('occupation-course-links')));
  assert.equal((html.match(/class="occupation-course-icon"/g) ?? []).length, 3);
  assert.doesNotMatch(html, /<details[^>]*\bopen(?:=|\s|>)/);
  for (const href of [
    '#opleiding/mbo/25132/2025',
    '#opleiding/hbo/12345/2025',
    '#opleiding/wo/54321/2025',
  ])
    assert.equal(html.split(`href="${href}"`).length - 1, 1);
  assert.doesNotMatch(html, /voorlopig, nog in ontwikkeling en worden aangevuld/);
  assert.match(html, /Inhoudelijke koppeling: DataFryslân/);
  assert.match(html, /Ontdek welke opleidingen aansluiten bij deze beroepsgroep/);
  assert.match(
    html,
    /Een opleiding kan toegang bieden tot verschillende beroepen en leidt niet automatisch tot een specifiek beroep/,
  );
  assert.doesNotMatch(html, /Directe koppelingen/);
  assert.match(html, /Afgeleide koppelingen/);
  assert.doesNotMatch(
    html,
    /<summary>Bronnen en methodologische toelichting<\/summary>/,
  );
  assert.match(
    html,
    /href="#methodologie\/opleiding-beroep-verantwoording">Bronnen en methodologische toelichting<\/a>/,
  );
  assert.equal(
    (
      html.match(
        /De koppelingen tussen opleidingen en ISCO-beroepen zijn door DataFryslân samengesteld/g,
      ) ?? []
    ).length,
    2,
  );
  assert.doesNotMatch(html, /Koppelingen via de Studiekeuzedatabase/);
  const levelBlocks = html.split('<section class="occupation-course-level"').slice(1);
  for (const block of levelBlocks.slice(1)) {
    assert.match(
      block.split('<p class="occupation-course-sources-link">')[0],
      /href="https:\/\/lcsk.nl\/over-ons\/studiekeuzedata-raadplegen\/"/,
    );
  }
  assert.doesNotMatch(html, /<p class="education-profession-source">/);
  assert.match(
    html,
    /href="https:\/\/lcsk.nl\/over-ons\/studiekeuzedata-raadplegen\/"/,
  );
  assert.match(html, /Studiekeuzedatabase, versie 26.6/);
  assert.equal(JSON.stringify({ courses, input }), before);
});
test('aantallen blijven per niveau gescheiden en onderscheiden nul, laden en bronfouten', () => {
  const ready = render(OccupationCourseContent, {
    isco: '2422',
    courses: [],
    relations: [mboRelation({ isco: '0110' })],
  });
  assert.equal((ready.match(/>0 opleidingen</g) ?? []).length, 3);
  assert.match(ready, />0 opleidingen</);
  assert.match(ready, /Dit betekent niet dat er geen passende opleiding bestaat/);
  assert.doesNotMatch(
    ready,
    /Er is gebruik gemaakt van de data van Landelijk Centrum Studiekeuze/,
  );
  assert.doesNotMatch(ready, /lcsk.nl/);
  assert.match(ready, /role="tablist" aria-label="Opleidingsniveau"/);
  assert.match(ready, /Geen mbo-opleidingen gevonden/);
  assert.match(ready, /Geen hbo-opleidingen gevonden/);
  assert.match(ready, /Geen wo-opleidingen gevonden/);
  const loading = render(OccupationCourseContent, {
    isco: '2422',
    courses: null,
    relations: null,
  });
  assert.equal(
    (loading.match(/class="occupation-course-count"[^>]*>Opleidingen laden…</g) ?? [])
      .length,
    3,
  );
  assert.doesNotMatch(loading, />0 opleidingen</);
  const failure = render(OccupationCourseContent, {
    isco: '2422',
    courses: [],
    relations: null,
    mboError: true,
  });
  assert.match(failure, /class="occupation-course-count"[^>]*>Niet beschikbaar</);
  assert.equal((failure.match(/>0 opleidingen</g) ?? []).length, 2);
});
test('gelijke mbo-opleidingen bundelen CREBO-edities en behouden verschillende niveaus', () => {
  const input = [
    mboRelation({
      code: '25017',
      course_name: 'Meubelmaker',
      course_levels: ['3'],
      years: ['2021', '2025'],
    }),
    mboRelation({
      code: '25926',
      course_name: '  Meubelmaker ',
      course_levels: ['3'],
      years: ['2024', '2025'],
    }),
    mboRelation({
      code: '25999',
      course_name: 'Meubelmaker',
      course_levels: ['4'],
      years: ['2025'],
    }),
    mboRelation({
      code: '25018',
      course_name: 'Andere opleiding',
      course_levels: ['3'],
    }),
    mboRelation({
      code: '25927',
      course_name: 'Meubelmaker',
      course_levels: ['3'],
      isco: '9999',
    }),
  ];
  const before = JSON.stringify(input);
  const groups = mboCoursesForOccupation(input, '2422');
  assert.equal(groups.length, 3);
  const bundled = groups.find((group) => group.code === '25926');
  assert.deepEqual(bundled.codes, ['25017', '25926']);
  assert.equal(bundled.year, '2025');
  assert.equal(bundled.relations.length, 2);
  const html = render(OccupationCourseContent, {
    isco: '2422',
    courses: [],
    relations: input,
  });
  assert.match(html, /CREBO 25017, 25926/);
  assert.match(html, /href="#opleiding\/mbo\/25926\/2025"/);
  assert.doesNotMatch(html, /href="#opleiding\/mbo\/25017/);
  assert.equal(JSON.stringify(input), before);
});

test('landelijke mbo-suggesties tonen buitenregionale opleidingen zonder lokale detailroute', () => {
  const local = mboRelation({ course_levels: ['4'], offered_in_friesland: true });
  const outside = mboRelation({
    code: '29999',
    course_name: 'Landelijke mbo-opleiding',
    course_levels: ['3'],
    offered_in_friesland: false,
  });
  const sameOutside = mboRelation({
    code: '29998',
    course_levels: ['4'],
    offered_in_friesland: false,
  });
  const groups = mboCoursesForOccupation([outside, local, sameOutside], '2422');
  assert.equal(groups.length, 2);
  assert.equal(groups.find((g) => g.code === '29999').year, undefined);
  const bundled = groups.find((g) => g.code === local.code);
  assert.deepEqual(bundled.codes, ['25132', '29998']);
  const filtered = filterOccupationCourses(groups, '', true);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].code, local.code);
  const html = render(OccupationCourseContent, {
    isco: '2422',
    courses: [],
    relations: [outside, local, sameOutside],
  });
  assert.match(html, /Landelijke mbo-opleiding/);
  assert.match(html, /href="#opleiding\/mbo\/25132\/2025"/);
  assert.doesNotMatch(html, /href="#opleiding\/mbo\/29999/);
});

test('alle bestaande mbo- en hbo/wo-koppelingen verwijzen na bundeling naar bestaande opleidingsdetails', async () => {
  const { courses } = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/opleidingen.json', import.meta.url),
      'utf8',
    ),
  );
  const { relations, national_relations } = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/mbo_beroep_matches.json', import.meta.url),
      'utf8',
    ),
  );
  for (const isco of new Set(relations.map((r) => r.isco))) {
    const links = mboCoursesForOccupation(relations, isco);
    assert.equal(
      new Set(links.flatMap((link) => link.codes)).size,
      new Set(relations.filter((r) => r.isco === isco).map((r) => r.code)).size,
    );
    for (const link of links)
      assert.ok(
        courses.some(
          (c) =>
            c.education_type === 'mbo' && c.code === link.code && c.years[link.year],
        ),
      );
  }
  assert.ok(national_relations.length > relations.length);
  for (const isco of new Set(national_relations.map((r) => r.isco))) {
    const links = mboCoursesForOccupation(national_relations, isco);
    for (const link of links) {
      if (link.year) {
        assert.ok(
          courses.some(
            (c) =>
              c.education_type === 'mbo' && c.code === link.code && c.years[link.year],
          ),
        );
      } else {
        assert.ok(link.relations.every((r) => r.offered_in_friesland === false));
      }
    }
  }
  const codes = new Set(
    courses.flatMap((c) => (c.occupations ?? []).map((o) => o.code)),
  );
  for (const isco of codes)
    for (const link of coursesForOccupation(courses, isco))
      assert.ok(
        courses.some(
          (c) =>
            c.education_type === link.type &&
            c.code === link.code &&
            c.years[link.year],
        ),
      );
});

const { nationalCoursesForOccupation } = await import(
  new URL('nationalHoCourses.mjs', cache)
);
test('landelijke beroepslijst toont ook opleidingen buiten Fryslân en maakt alleen bestaande detailroutes klikbaar', () => {
  const relation = { code: '2114', kind: 'DIRECT', degree: 'master' };
  const courses = [
    {
      code: '11111',
      education_type: 'wo',
      name: 'Friese opleiding',
      occupations: [relation],
      years: { 2025: { levels: ['master'] } },
    },
    {
      code: '22222',
      education_type: 'wo',
      name: 'Landelijke opleiding',
      occupations: [relation, relation],
      years: {},
    },
    {
      code: '33333',
      education_type: 'wo',
      name: 'Landelijke kandidaat',
      occupations: [{ ...relation, kind: 'KANDIDAAT' }],
      years: {},
    },
  ];
  const links = nationalCoursesForOccupation(courses, '2114');
  assert.equal(links.length, 3);
  assert.equal(links.filter((l) => l.year).length, 1);
  const html = render(OccupationCourseContent, {
    isco: '2114',
    courses,
    relations: [],
  });
  assert.match(html, />3 opleidingen</);
  assert.match(html, /Landelijke opleiding/);
  assert.match(html, /Landelijke kandidaat/);
  assert.match(html, /href="#opleiding\/wo\/11111\/2025"/);
  assert.doesNotMatch(html, /href="#opleiding\/wo\/(22222|33333)/);
  assert.doesNotMatch(
    html,
    /Dit overzicht bevat landelijke opleidingen|Doorklikken kan bij opleidingen/,
  );
  assert.doesNotMatch(html, /Aangeboden in Fryslân/);
  assert.equal((html.match(/class="occupation-course-local"/g) ?? []).length, 1);
});
test('Geologen en geofysici behoudt alle landelijke wo-koppelingen zonder Friese opleidingspagina’s toe te voegen', async () => {
  const { courses: national } = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/ho_isco_landelijk.json', import.meta.url),
      'utf8',
    ),
  );
  const { courses: local } = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/opleidingen.json', import.meta.url),
      'utf8',
    ),
  );
  const links = nationalCoursesForOccupation(national, '2114');
  assert.equal(links.filter((l) => l.type === 'wo' && l.kind === 'DIRECT').length, 8);
  assert.equal(
    links.filter((l) => l.type === 'wo' && l.kind === 'KANDIDAAT').length,
    3,
  );
  assert.ok(links.some((l) => l.name === 'Earth Sciences'));
  assert.ok(links.every((l) => !l.year));
  for (const isco of new Set(
    national.flatMap((c) => c.occupations.map((o) => o.code)),
  )) {
    const links = nationalCoursesForOccupation(national, isco);
    assert.equal(links.length, new Set(links.map((l) => `${l.type}:${l.code}`)).size);
    assert.equal(
      links.length,
      new Set(
        links.map(
          (l) =>
            `${l.type}:${l.name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('nl')}`,
        ),
      ).size,
    );
    for (const link of links.filter((l) => l.year))
      assert.ok(
        local.some(
          (c) =>
            c.code === link.code &&
            c.education_type === link.type &&
            c.years[link.year],
        ),
      );
  }
});

test('dezelfde opleidingsnaam verschijnt één keer en een directe koppeling gaat vóór een afgeleide broncode', () => {
  const course = (code, name, kind, years = {}, education_type = 'wo') => ({
    code,
    name,
    education_type,
    years,
    occupations: [{ code: '2114', kind, degree: 'master' }],
  });
  const courses = [
    course('22222', 'Earth Sciences', 'KANDIDAAT', { 2025: { levels: ['master'] } }),
    course('11111', 'Earth Sciences', 'DIRECT'),
    course('33333', '  Earth   Sciences ', 'KANDIDAAT'),
    course('44444', 'Earth Sciences', 'DIRECT', {}, 'hbo'),
    course('55555', 'Hydrology', 'KANDIDAAT'),
    course('66666', 'Hydrology', 'KANDIDAAT', { 2025: { levels: ['master'] } }),
  ];
  const before = JSON.stringify(courses);
  const links = nationalCoursesForOccupation(courses, '2114');
  assert.equal(links.length, 3);
  const earth = links.find((l) => l.type === 'wo' && l.name === 'Earth Sciences');
  assert.equal(earth.kind, 'DIRECT');
  assert.equal(earth.code, '11111');
  assert.equal(
    earth.year,
    undefined,
    'geen Friese route overnemen van een afgeleide koppeling',
  );
  assert.equal(links.find((l) => l.name === 'Hydrology').code, '66666');
  assert.deepEqual(nationalCoursesForOccupation([...courses].reverse(), '2114'), links);
  const html = render(OccupationCourseContent, {
    isco: '2114',
    courses,
    relations: [],
  });
  assert.equal(
    (html.match(/<span>Earth Sciences<\/span>/g) ?? []).length,
    2,
    'één vermelding per onderwijssoort',
  );
  assert.doesNotMatch(html, /#opleiding\/wo\/22222/);
  assert.equal(JSON.stringify(courses), before);
});

test('zoeken filtert de volledige lijst op naam en combineert met beschikbaarheid in Fryslân', () => {
  const courses = [
    { name: 'Toegepaste Wiskunde', year: '2025' },
    { name: 'Data Science', year: undefined },
    { name: 'Data Science Fryslân', year: '2024' },
    { name: 'Earth Sciences', year: undefined },
  ];
  const before = JSON.stringify(courses);
  assert.deepEqual(
    filterOccupationCourses(courses, '  data SCIENCE ', false),
    courses.slice(1, 3),
  );
  assert.deepEqual(filterOccupationCourses(courses, 'science data', true), [
    courses[2],
  ]);
  assert.deepEqual(filterOccupationCourses(courses, 'fryslan', true), [courses[2]]);
  assert.deepEqual(filterOccupationCourses(courses, '', true), [
    courses[0],
    courses[2],
  ]);
  assert.deepEqual(filterOccupationCourses(courses, 'bestaat niet', false), []);
  assert.equal(filterOccupationCourses(courses, '', false).length, 4);
  assert.equal(JSON.stringify(courses), before);
});
test('lange opleidingslijsten gebruiken pagina’s zonder intern scrollvak', () => {
  const courses = Array.from({ length: 300 }, (_, index) => ({
    code: String(60000 + index),
    education_type: 'wo',
    name: `Opleiding ${String(index).padStart(3, '0')}`,
    occupations: [
      { code: '2120', kind: index < 290 ? 'DIRECT' : 'KANDIDAAT', degree: 'master' },
    ],
    years: {},
  }));
  const html = render(OccupationCourseContent, {
    isco: '2120',
    courses,
    relations: [],
  });
  assert.match(html, /class="occupation-course-grid"/);
  assert.match(html, /type="search"/);
  assert.match(html, /Alleen aangeboden in Fryslân/);
  assert.match(html, />300 opleidingen</);
  assert.match(html, /1–10 van 300 opleidingen/);
  assert.doesNotMatch(html, /Toon 8 meer|occupation-course-more/);
  assert.equal((html.match(/class="occupation-course-name"/g) ?? []).length, 10);
  assert.match(html, /Paginering wo-opleidingen/);
  assert.match(html, /Opleiding 000/);
  assert.doesNotMatch(html, /Opleiding 010|Opleiding 299/);
  assert.doesNotMatch(html, /class="occupation-course-scroll"/);
  const paged = Array.from(
    { length: 30 },
    (_, page) => paginateOccupationCourses(courses, page).items,
  ).flat();
  assert.equal(paged.length, 300);
  assert.equal(new Set(paged.map((course) => course.code)).size, 300);
  assert.equal(paginateOccupationCourses(courses, 999).page, 29);
  assert.equal(paginateOccupationCourses([], 5).page, 0);
  assert.match(html, /role="region" aria-label="Wo-opleidingen" tabindex="0"/);
  const results = filterOccupationCourses(
    nationalCoursesForOccupation(courses, '2120'),
    'Opleiding 299',
    false,
  );
  assert.equal(results.length, 1, 'zoeken vindt ook opleidingen buiten de eerste acht');
  assert.equal(results[0].kind, 'KANDIDAAT');
});

const {
  matchingOccupationNames,
  occupationHref,
  profileOccupation,
  selectedOccupationUri,
} = await import(new URL('search.mjs', cache));
const { OccupationSearchResult } = await import(new URL('Atlas.mjs', cache));
test('Data scientist vindt ISCO 2120 en verschijnt als herkenbaar, aanklikbaar zoekresultaat', async () => {
  const matches = searchProfiles(profiles, 'Data scientist');
  const row = matches.find((p) => p.isco_code === '2120');
  assert.ok(row);
  assert.deepEqual(matchingOccupationNames(row, 'Data scientist'), ['Data scientist']);
  for (const query of [
    ' DATA   SCIENTIST ',
    'data-scientist',
    'scientist data',
    'data sci',
  ])
    assert.ok(
      searchProfiles(profiles, query).some((p) => p.isco_code === '2120'),
      query,
    );
  const html = render(OccupationSearchResult, { row, query: 'Data scientist' });
  assert.match(html, /Wiskundigen, actuarissen en statistici/);
  assert.match(html, />Data scientist<\/a>/);
  assert.match(html, /href="#beroep\/2120\?beroep=Data%20scientist"/);
  assert.doesNotMatch(html, /Computer vision engineer/);
  const href = occupationHref(row.isco_code, 'Data scientist');
  assert.equal(profileCode(href), '2120');
  assert.equal(profileOccupation(href), 'Data scientist');
  const members = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/occupations/2120.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(
    selectedOccupationUri(members, profileOccupation(href)),
    members.find((m) => m.name === 'Data scientist').uri,
  );
  assert.equal(selectedOccupationUri(members, 'onbekende naam'), members[0].uri);
  assert.equal(profileOccupation('#beroep/2120'), '');
  assert.equal(selectedOccupationUri([], 'Data scientist'), '');
});
test('alle specifieke beroepsnamen zijn vindbaar binnen hun ISCO-groep en zoeken bewaart indicatorfilters', () => {
  const before = JSON.stringify(profiles);
  for (const row of profiles)
    for (const name of row.occupation_names ?? []) {
      assert.ok(
        searchProfiles(profiles, name).some((p) => p.isco_code === row.isco_code),
        `${row.isco_code}: ${name}`,
      );
      assert.ok(matchingOccupationNames(row, name).includes(name));
    }
  assert.equal(JSON.stringify(profiles), before);
  assert.ok(
    searchProfiles(profiles, 'data', 'both').every(
      (p) => p.ai_exposure.value !== null && p.ai_complementarity.value !== null,
    ),
  );
  assert.deepEqual(matchingOccupationNames(profiles[0], ''), []);
  assert.equal(searchProfiles(profiles, '').length, profiles.length);
  assert.deepEqual(searchProfiles(profiles, 'bestaat-absoluut-niet-xyz'), []);
});

test('alle beroepsprofielen en specifieke zoeklinks leveren een bestaande detailpagina op', async () => {
  for (const row of profiles) {
    const href = occupationHref(row.isco_code);
    assert.equal(profileCode(href), row.isco_code);
    const html = render(Profile, { code: row.isco_code, profiles });
    assert.doesNotMatch(html, /<h1>Beroep niet gevonden<\/h1>/, row.isco_code);
    assert.match(html, /profile-header/, row.isco_code);
    if (row.member_count) {
      const members = JSON.parse(
        await fs.readFile(
          new URL(
            `../public/data/atlas/occupations/${row.isco_code}.json`,
            import.meta.url,
          ),
          'utf8',
        ),
      );
      assert.equal(members.length, row.member_count, row.isco_code);
      for (const member of members) {
        const specificHref = occupationHref(row.isco_code, member.name);
        assert.equal(profileCode(specificHref), row.isco_code);
        assert.equal(
          selectedOccupationUri(members, profileOccupation(specificHref)),
          members.find((m) => m.name === member.name).uri,
        );
      }
      assert.doesNotThrow(
        () => render(SpecificOccupationDetails, { member: members[0] }),
        row.isco_code,
      );
    }
  }
});
test('alle 208 specifieke beroepen binnen ISCO 2310 zijn gevuld en kunnen worden weergegeven', async () => {
  const members = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/occupations/2310.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(members.length, 208);
  for (const member of members) {
    const html = render(SpecificOccupationDetails, { member });
    assert.ok(member.description.trim(), member.name);
    assert.match(html, /Beroepsomschrijving/);
    assert.match(html, /role="tab"[^>]*>Taken<\/button>/);
  }
});

test('beroepenoverzicht begrenst de pagina en behoudt alle resultaten via paginering', () => {
  const html = render(Occupations, { profiles });
  const body = html.split('<tbody>')[1].split('</tbody>')[0];
  assert.equal((body.match(/<tr>/g) || []).length, 10);
  assert.match(html, new RegExp(`${profiles.length} beroepen beschikbaar`));
  assert.match(html, /aria-label="Paginering beroepen"/);
  assert.match(html, /option value="10" selected/);
  assert.match(html, /option value="20"/);
  assert.doesNotMatch(html, /viewport-overview|100dvh/);
});

test('bedrijfsactiviteiten zijn compact met één gezamenlijke bronuitleg', async () => {
  const { OccupationSectors, ACTIVITY_SCOPE } = await import(
    new URL('OccupationSectors.mjs', cache)
  );
  const row = profiles.find((p) => p.isco_code === '2120');
  const html = render(OccupationSectors, {
    sectors: row.sectors,
    escoSuggestions: row.esco_sector_suggestions,
    occupationName: 'Data scientist',
  });
  assert.match(html, /Welke bedrijfsactiviteiten sluiten aan bij dit beroep\?/);
  assert.equal((html.match(/<details/g) ?? []).length, 0);
  assert.equal((html.match(/<summary>/g) ?? []).length, 0);
  assert.match(html, /Bronnen en methodologische toelichting/);
  const standard = html.split('<details')[0];
  assert.doesNotMatch(
    standard,
    /Tekstscore:|tekstembeddings|Inhoudelijke aansluiting · voorstel/,
  );
  assert.doesNotMatch(standard, /Kernwoorden|Inhoudelijke aansluiting|Tekstscore/);
  assert.doesNotMatch(html, /nog geen Friese werkgelegenheidsaantallen/);
  assert.match(html, /href="#methodologie\/methodologie-beroepsactiviteiten"/);
  assert.match(html, /Geselecteerd beroep: <strong>Data scientist/);
  assert.match(html, /Werkenden in Fryslân/);
  assert.doesNotMatch(html, /Bekijk alle werkenden in Fryslân/);
});

test('alle branchekandidaten hebben afdeling, sectie en een toelichting', () => {
  const matches = profiles.flatMap((profile) => profile.sectors ?? []);
  assert.ok(matches.length > 0);
  assert.ok(matches.every((s) => s.evidence === 'inhoudelijke_kandidaat'));
  assert.ok(
    matches.every((s) => s.division.code === s.code.slice(0, 2) && s.division.label),
  );
  assert.ok(matches.every((s) => /^[A-U]$/.test(s.section.code) && s.section.label));
  assert.ok(matches.every((s) => s.rationale && s.review_status === 'te_beoordelen'));
  assert.ok(matches.every((s) => s.explanation));
  assert.ok(matches.every((s) => s.match_keywords.length <= 4));
  assert.ok(matches.every((s) => !('vacancy_context' in s) && !('brc_codes' in s)));
  const counts = new Map();
  for (const match of matches)
    counts.set(match.occupation_uri, (counts.get(match.occupation_uri) ?? 0) + 1);
  assert.ok([...counts.values()].every((n) => n <= 3));
  assert.ok(
    matches.some((s) => s.occupation_uri.startsWith('http://data.europa.eu/esco/')),
  );
});

test('Data scientist krijgt eigen semantische voorstellen en erft geen andere beroepen', async () => {
  const { selectOccupationBranches } = await import(
    new URL('OccupationSectors.mjs', cache)
  );
  const row = profiles.find((p) => p.isco_code === '2120');
  const selected = selectOccupationBranches(row.sectors, 'Data scientist');
  assert.ok(selected.length > 0 && selected.length <= 3);
  assert.ok(selected.every((s) => s.match_method === 'embedding_cosine'));
  assert.ok(selected.every((s) => s.occupation === 'Data scientist'));
  assert.ok(selected.every((s) => /^\d{4,5}$/.test(s.code)));
  assert.ok(selected.every((s) => s.similarity_score >= s.threshold));
  assert.deepEqual(
    selected.map((s) => s.similarity_score),
    selected.map((s) => s.similarity_score).sort((a, b) => b - a),
  );
  assert.deepEqual(selectOccupationBranches(row.sectors, 'Onbekend beroep'), []);
});

test('ontbrekende matches leveren een korte melding zonder andere SBI-branches', async () => {
  const { OccupationSectors } = await import(new URL('OccupationSectors.mjs', cache));
  const html = render(OccupationSectors, {
    sectors: [],
    occupationName: 'Voorbeeldberoep',
  });
  assert.match(html, /nog geen voldoende onderbouwde bedrijfsactiviteiten gevonden/);
  assert.doesNotMatch(html, /Waarom sluit deze branche aan|BRC|Blader door/);
});

test('semantische branchevoorstellen blijven bij hun concrete bronberoep zonder geforceerde dekking', async () => {
  let occupationCount = 0;
  for (const profile of profiles) {
    if (!profile.member_count) continue;
    const members = JSON.parse(
      await fs.readFile(
        new URL(
          `../public/data/atlas/occupations/${profile.isco_code}.json`,
          import.meta.url,
        ),
      ),
    );
    const sectors = profile.sectors ?? [];
    for (const member of members) {
      const matching = sectors.filter((s) => s.occupation_uri === member.uri);
      assert.ok(
        matching.length <= 3,
        `${profile.isco_code}: ${member.name} mist eigen SBI`,
      );
      assert.ok(matching.every((s) => s.match_method === 'embedding_cosine'));
      assert.ok(
        matching.every(
          (s) => s.explanation && s.rationale && s.similarity_score >= s.threshold,
        ),
      );
      occupationCount++;
    }
  }
  assert.equal(occupationCount, 3387);
});

test('website-export bevat geen ongebruikte vacaturecontext', async () => {
  const { OccupationSectors } = await import(new URL('OccupationSectors.mjs', cache));
  assert.ok(profiles.every((p) => !('vacancy_sector_context' in p)));
  const row = profiles.find((p) => p.isco_code === '2120');
  const html = render(OccupationSectors, {
    sectors: row.sectors,
    occupationName: 'Data scientist',
  });
  assert.doesNotMatch(
    html,
    /Landelijke vacaturegegevens|Landelijke brongegevens|Aandelen per bronjaar|BRC-groep|Historische samenstelling/,
  );
  assert.match(html, /Bronnen en methodologische toelichting/);
});

test('Data scientist krijgt aanvullende Europese branche-ideeën zonder ISCO-wijziging', async () => {
  const { OccupationSectors } = await import(new URL('OccupationSectors.mjs', cache));
  const row = profiles.find((p) => p.isco_code === '2120');
  const suggestions = row.esco_sector_suggestions.filter(
    (s) => s.occupation === 'Data scientist',
  );
  assert.equal(suggestions.length, 2);
  assert.ok(suggestions.every((s) => s.esco_isco === '2511' && s.isco_difference));
  assert.deepEqual(
    suggestions.flatMap((s) => s.sbi_candidates.map((b) => b.code)).sort(),
    ['6201', '6202', '6203'],
  );
  const html = render(OccupationSectors, {
    sectors: row.sectors,
    escoSuggestions: row.esco_sector_suggestions,
    occupationName: 'Data scientist',
  });
  assert.match(html, /Bronnen en methodologische toelichting/);
  assert.match(html, /Cijfers laden/);
  assert.match(html, /href="#methodologie\/methodologie-beroepsactiviteiten"/);
  assert.doesNotMatch(html, /% van de vacatures|Landelijke vacaturegegevens/);
  assert.equal(row.isco_code, '2120');
});

test('Europese bron toont alleen het gekozen concrete beroep en verzint geen SBI-digit', async () => {
  const { OccupationSectors } = await import(new URL('OccupationSectors.mjs', cache));
  const row = profiles.find((p) => p.isco_code === '2120');
  const html = render(OccupationSectors, {
    sectors: [],
    escoSuggestions: row.esco_sector_suggestions,
    occupationName: 'Onbekend beroep',
  });
  assert.doesNotMatch(html, /Europese bron: NACE|SBI 6201/);
  assert.ok(
    profiles
      .flatMap((p) => p.esco_sector_suggestions ?? [])
      .every((s) => s.sbi_candidates.every((b) => b.code.length <= 4)),
  );
});

test('gelijke bedrijfsactiviteiten combineren bronnen maar behouden classificatieversies', async () => {
  const { combineActivityRows } = await import(new URL('OccupationSectors.mjs', cache));
  const sector = {
    code: '6201',
    label: 'Software',
    version: 'SBI 2008 versie 2018 update 2022',
    occupation: 'Voorbeeld',
    occupation_uri: 'urn:one',
    evidence: 'inhoudelijke_kandidaat',
    similarity_score: 0.7,
  };
  const european = {
    occupation: 'Voorbeeld',
    occupation_uri: 'urn:one',
    esco_uri: 'urn:esco',
    nace_code: 'K62.1',
    sbi_candidates: [
      { code: '6201', label: 'Software', version: 'SBI 2008 update 2022' },
    ],
  };
  const rows = combineActivityRows([sector], [european], 'Voorbeeld');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].semantic.length, 1);
  assert.equal(rows[0].european.length, 1);
  assert.equal(
    combineActivityRows(
      [sector],
      [
        {
          ...european,
          sbi_candidates: [{ code: '6201', label: 'Software', version: 'SBI 2025' }],
        },
      ],
      'Voorbeeld',
    ).length,
    2,
  );
  assert.equal(
    combineActivityRows(
      [{ ...sector, exclusion_check: 'inhoudelijk_te_controleren' }],
      [],
      'Voorbeeld',
    ).length,
    0,
  );
  assert.equal(sector.version, 'SBI 2008 versie 2018 update 2022');
});

test('Europese uitsluitingssignalen blijven bij de bronnen en niet in de hoofdlijst', async () => {
  const { OccupationSectors } = await import(new URL('OccupationSectors.mjs', cache));
  const html = render(OccupationSectors, {
    sectors: [],
    occupationName: 'Voorbeeld',
    escoSuggestions: [
      {
        occupation: 'Voorbeeld',
        occupation_uri: 'urn:one',
        esco_uri: 'urn:esco',
        esco_label: 'Voorbeeld',
        esco_isco: '2511',
        isco_difference: false,
        occupation_link_method: 'direct_esco_uri',
        nace_code: 'K62.1',
        nace_label: 'Software',
        sbi_candidates: [
          {
            code: '6201',
            label: 'Software',
            version: 'SBI 2008 update 2022',
            needs_exclusion_review: true,
            exclusions: 'Uitgesloten activiteit',
          },
        ],
        translation_status: 'te_beoordelen',
        source_url: 'https://example.test',
      },
    ],
  });
  assert.doesNotMatch(html.split('<details')[0], /SBI 6201/);
  assert.doesNotMatch(html, /SBI 6201/);
  assert.match(html, /nog geen voldoende onderbouwde bedrijfsactiviteiten gevonden/);
  assert.match(html, /href="#methodologie\/methodologie-beroepsactiviteiten"/);
  assert.equal((html.match(/<details/g) ?? []).length, 0);
});

test('activiteitomschrijving begint met een hoofdletter en eindigt zonder afkapping', async () => {
  const { activityExplanation, activityKeywords } = await import(
    new URL('OccupationSectors.mjs', cache)
  );
  const text =
    'samenstellen van databanken en samenvoegen van gegevens uit meerdere bronnen ' +
    'met behoud van de oorspronkelijke informatie '.repeat(5);
  const row = {
    code: '5812',
    label: 'Databanken',
    semantic: [{ activities: text + ';', match_keywords: [] }],
    european: [],
  };
  const description = activityExplanation(row);
  assert.ok(description.startsWith('Samenstellen'));
  assert.ok(description.endsWith('.'));
  assert.ok(description.includes('oorspronkelijke informatie'));
  assert.ok(description.length > 150);
  assert.doesNotMatch(description, /…/);
  assert.deepEqual(activityKeywords(row), ['Databanken', 'Gegevens']);
});

test('microCBS keeps suppressed counts and distinguishes residual groups from parent totals', async () => {
  const { sourceCount, matchesActivity } = await import(
    new URL('SectorEmployment.mjs', cache)
  );
  assert.equal(sourceCount({ count: 766 }), '766');
  assert.equal(sourceCount({ count: 0 }), '0');
  assert.equal(
    sourceCount({ count: null, known_count: 238, ages: {} }),
    'Niet beschikbaar',
  );
  assert.match(
    sourceCount({
      count: null,
      known_count: 238,
      ages: {
        '<20': { value: null, display: '<10' },
        '20-40': { value: 103 },
        '40-65': { value: 135 },
        '65+': { value: null, display: '<10' },
      },
    }),
    /^238–256$/,
  );
  assert.equal(matchesActivity({ codes: ['6201'] }, ['6201']), true);
  assert.equal(matchesActivity({ codes: ['6201'] }, ['6202']), false);
  assert.equal(
    matchesActivity({ codes: ['01301', '01304', '01305'] }, ['01302']),
    false,
  );
  assert.equal(matchesActivity({ codes: ['01301', '01304', '01305'] }, ['0130']), true);
});

test('leeftijdsfiguur toont bronwaarden en tekent geen geschatte balk voor afgeschermde aantallen', async () => {
  const { AgeDistribution } = await import(new URL('SectorEmployment.mjs', cache));
  const html = render(AgeDistribution, {
    row: {
      label: 'Software',
      year: 2022,
      ages: {
        '<20': { value: null, display: '<10' },
        '20-40': { value: 400, display: '400' },
        '40-65': { value: 200, display: '200' },
        '65+': { value: 0, display: '0' },
      },
    },
  });
  assert.match(html, /Leeftijdsverdeling/);
  assert.match(html, /Leeftijdsverdeling: Software/);
  assert.match(html, /Werkenden in 2022/);
  assert.doesNotMatch(html, /Werkenden in 2025/);
  assert.match(html, /width:100%/);
  assert.match(html, /width:50%/);
  assert.match(html, /width:0%/);
  assert.match(html, /&lt;10/);
  assert.equal((html.match(/class="employment-age-bar"/g) ?? []).length, 3);
  assert.doesNotMatch(html, />Afgeschermd</);
});

test('SBI-navigatie bewaart de hiërarchie en plaatst overig bij de eigen ouder', async () => {
  const { sortEmploymentRows, activityName, membershipLabel } = await import(
    new URL('Employment.mjs', cache)
  );
  const rows = [
    { source_code: '02000', codes: ['02'] },
    { source_code: '01_overig', grouped: true, codes: ['0119', '0129'] },
    { source_code: '01411', codes: ['01411'] },
    { source_code: '0130_overig', grouped: true, codes: ['01301', '01304'] },
    { source_code: '01305', codes: ['01305'] },
    { source_code: '01301', codes: ['01301'] },
    { source_code: '01110', codes: ['0111'] },
  ];
  assert.deepEqual(
    sortEmploymentRows(rows).map((row) => row.source_code),
    ['01110', '01301', '01305', '0130_overig', '01411', '01_overig', '02000'],
  );
  assert.equal(rows[0].source_code, '02000'); // invoer blijft ongewijzigd
  assert.equal(
    activityName(rows[3], [{ code: '0130', label: 'Teelt van planten' }]),
    'Overige activiteiten binnen Teelt van planten',
  );
  assert.equal(
    membershipLabel({ source_code: '62010', code: '6201', label: 'Software' }),
    'SBI 6201 Software (broncode 62010)',
  );
});

test('werkgelegenheidstrend vergelijkt dezelfde SBI-populatie en vult ontbrekende jaren niet in', async () => {
  const { buildEmploymentTrend, employmentPointLabel } = await import(
    new URL('employmentTrendData.mjs', cache)
  );
  const observed = (value) => ({ value, display: String(value) });
  const hidden = { value: null, display: '<10' };
  const history = {
    years: [2021, 2020, 2019, 2018],
    records: [
      {
        year: 2018,
        source_code: '62_overig',
        original_codes: ['62010', '62020'],
        count: 100,
      },
      {
        year: 2019,
        source_code: '62_overig',
        original_codes: ['62010', '62090'],
        count: 999,
      },
      {
        year: 2020,
        source_code: 'changed-name',
        original_codes: ['62020', '62010'],
        count: null,
        ages: {
          '<20': hidden,
          '20-40': observed(40),
          '40-65': observed(30),
          '65+': observed(0),
        },
      },
    ],
  };
  const points = buildEmploymentTrend(history, { original_codes: ['62010', '62020'] });
  assert.deepEqual(points, [
    { year: 2018, value: 100, interval: null },
    { year: 2019, value: null, interval: null },
    { year: 2020, value: null, interval: [70, 79] },
    { year: 2021, value: null, interval: null },
  ]);
  assert.equal(employmentPointLabel(points[2]), '70–79');
  assert.equal(employmentPointLabel(points[1]), 'Niet beschikbaar');
  assert.equal(
    buildEmploymentTrend(history, { original_codes: ['62010', '62020'] }, '65+')[2]
      .value,
    0,
  );
  assert.equal(history.years[0], 2021);
});

test('werkgelegenheidstabel toont elke bovenliggende SBI-groep vóór de eigen activiteiten', async () => {
  const { employmentHierarchyEntries } = await import(new URL('Employment.mjs', cache));
  const hierarchy = [
    { code: '01', label: 'Landbouw' },
    { code: '013', label: 'Plantenteelt' },
    { code: '0130', label: 'Plantenteelt nader' },
    { code: '014', label: 'Dierhouderij' },
    { code: '0141', label: 'Melkvee' },
  ];
  const rows = [
    { id: 'c', source_code: '01411', codes: ['01411'] },
    { id: 'b', source_code: '0130_overig', grouped: true, codes: ['01304', '01305'] },
    { id: 'a', source_code: '01301', codes: ['01301'] },
    { id: 'd', source_code: '01_overig', grouped: true, codes: ['0119'] },
  ];
  const entries = employmentHierarchyEntries(rows, hierarchy);
  assert.deepEqual(
    entries.map((entry) =>
      entry.kind === 'group' ? entry.code : entry.row.source_code,
    ),
    ['013', '0130', '01301', '0130_overig', '014', '0141', '01411', '01_overig'],
  );
  assert.equal(
    entries.filter((entry) => entry.kind === 'group' && entry.code === '0130').length,
    1,
  );
  assert.ok(entries[3].depth > entries[1].depth);
  assert.equal(entries.at(-1).depth, 1);
});

test('geselecteerde SBI-totalen tellen broncodes eenmaal en splitsen uitstroomgroepen niet', async () => {
  const { selectedSectorTotals, sumSectorRecords } = await import(
    new URL('sectorTotals.mjs', cache)
  );
  const a = { original_codes: ['62010'], count: 100 };
  const b = { original_codes: ['62020'], count: 200 };
  const groupedOutflow = { original_codes: ['62010', '62020'], outflow: { value: 30 } };
  assert.deepEqual(selectedSectorTotals([a, b], [groupedOutflow]), {
    stock: { lower: 300, upper: 300 },
    outflow: { lower: 30, upper: 30 },
  });
  assert.equal(selectedSectorTotals([a], [groupedOutflow]).outflow, null);
  assert.deepEqual(selectedSectorTotals([], [groupedOutflow]), {
    stock: { lower: 0, upper: 0 },
    outflow: { lower: 0, upper: 0 },
  });
  assert.equal(sumSectorRecords([a, a], 'stock'), null);
  const hidden = {
    original_codes: ['62090'],
    count: null,
    ages: {
      '<20': { value: null, display: '<10' },
      '20-40': { value: 103 },
      '40-65': { value: 135 },
      '65+': { value: null, display: '<10' },
    },
  };
  assert.deepEqual(sumSectorRecords([a, hidden], 'stock'), { lower: 338, upper: 356 });
  assert.equal(
    selectedSectorTotals([a, b], [{ original_codes: ['62010'], outflow: { value: 0 } }])
      .outflow,
    null,
  );
});

test('SBI-detailroutes bewaren broncodes, jaar en overzichtsfilters voor terugnavigatie', async () => {
  const { employmentDetailHref, employmentOverviewHref, readEmploymentRoute } =
    await import(new URL('Employment.mjs', cache));
  const filters = { year: 2022, sector: 'A', division: '01', query: 'Teelt & bomen' };
  const detail = employmentDetailHref('0130_overig', filters);
  assert.deepEqual(readEmploymentRoute(detail), {
    ...filters,
    detail: true,
    code: '0130_overig',
  });
  assert.deepEqual(readEmploymentRoute(employmentOverviewHref(filters)), {
    ...filters,
    detail: false,
    code: null,
  });
  assert.equal(
    readEmploymentRoute(employmentDetailHref('01110', filters)).code,
    '01110',
  );
  assert.equal(readEmploymentRoute('#werkgelegenheid/sbi/onbekend').code, null);
  assert.equal(readEmploymentRoute('#werkgelegenheid/sbi/01110/extra').code, null);
  assert.equal(readEmploymentRoute('#werkgelegenheid/sbi/%3Cscript%3E').code, null);
  assert.equal(
    readEmploymentRoute('#werkgelegenheid/sbi/01110?jaar=onbekend').year,
    2025,
  );
  assert.equal(readEmploymentRoute('#werkgelegenheid/sbi/01110?jaar=2024').year, 2024);
});
test('alle SBI-activiteiten in het overzicht hebben een eigen geldige detailroute', async () => {
  const { employmentDetailHref, readEmploymentRoute } = await import(
    new URL('Employment.mjs', cache)
  );
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  const rows = data.records.filter((row) => row.year === 2025);
  const routes = rows.map((row) =>
    employmentDetailHref(row.source_code, {
      year: 2025,
      sector: '',
      division: '',
      query: '',
    }),
  );
  assert.equal(new Set(routes).size, rows.length);
  for (let index = 0; index < rows.length; index++)
    assert.equal(readEmploymentRoute(routes[index]).code, rows[index].source_code);
});

test('volledige SBI-catalogus toont ook codes in restgroepen en verwijst naar hun gezamenlijke cijfers', async () => {
  const { employmentCatalogueEntries, resolveEmploymentRecord } = await import(
    new URL('Employment.mjs', cache)
  );
  const grouped = {
    source_code: '0130_overig',
    grouped: true,
    codes: ['01304', '01305'],
    members: [{ code: '01304' }, { code: '01305' }],
  };
  const own = {
    source_code: '01301',
    grouped: false,
    codes: ['01301'],
    members: [{ code: '01301' }],
  };
  const hierarchy = [
    { code: '01', parent: null, label: 'Landbouw' },
    { code: '013', parent: '01', label: 'Planten' },
    { code: '0130', parent: '013', label: 'Teelt' },
    { code: '01301', parent: '0130', label: 'Bollen' },
    { code: '01304', parent: '0130', label: 'Potplanten' },
    { code: '01305', parent: '0130', label: 'Bomen' },
    { code: '0141', parent: '014', label: 'Melkvee' },
  ];
  const rows = employmentCatalogueEntries([grouped, own], hierarchy);
  assert.equal(rows.length, hierarchy.length);
  assert.equal(rows.find((row) => row.code === '01304').targetCode, '0130_overig');
  assert.equal(rows.find((row) => row.code === '01304').grouped, true);
  assert.equal(rows.find((row) => row.code === '01301').targetCode, '01301');
  assert.equal(rows.find((row) => row.code === '0141').targetCode, undefined);
  assert.equal(resolveEmploymentRecord([grouped, own], '01305'), grouped);
  assert.equal(resolveEmploymentRecord([grouped, own], '0130_overig'), grouped);
  assert.equal(
    resolveEmploymentRecord(
      [grouped, { ...grouped, source_code: '01_overig' }],
      '01304',
    ),
    undefined,
  );
});
test('alle officiële SBI-codes blijven zichtbaar ongeacht beschikbaarheid van Friese broncijfers', async () => {
  const { employmentCatalogueEntries, employmentDetailHref, readEmploymentRoute } =
    await import(new URL('Employment.mjs', cache));
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  const stock = data.records.filter((row) => row.year === 2025);
  const rows = employmentCatalogueEntries(stock, data.hierarchy);
  assert.equal(rows.length, data.hierarchy.length);
  assert.equal(new Set(rows.map((row) => row.code)).size, data.hierarchy.length);
  for (const row of rows) {
    const target = row.targetCode ?? row.code;
    assert.equal(
      readEmploymentRoute(
        employmentDetailHref(target, {
          year: 2025,
          sector: '',
          division: '',
          query: '',
        }),
      ).code,
      target,
    );
    if (row.grouped)
      assert.ok(
        stock.some(
          (source) =>
            source.source_code === row.targetCode &&
            source.grouped &&
            source.members.some((member) => member.code === row.code),
        ),
      );
  }
});

test('codes met uitsluitend uitstroomcijfers verwijzen naar de juiste bron en restgroep', async () => {
  const {
    employmentCatalogueEntries,
    employmentDetailHref,
    employmentOverviewHref,
    readEmploymentRoute,
  } = await import(new URL('Employment.mjs', cache));
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  const stock = data.records.filter((row) => row.year === 2025),
    outflow = data.records.filter((row) => row.outflow);
  const rows = employmentCatalogueEntries(stock, data.hierarchy, outflow);
  for (const [code, target] of [
    ['0899', '08_overig'],
    ['45191', '45_overig'],
    ['85322', '85_overig'],
    ['85323', '85323'],
  ]) {
    const row = rows.find((item) => item.code === code);
    assert.equal(row.targetCode, target);
    assert.equal(row.targetMeasure, 'outflow');
    const filters = {
      year: 2025,
      sector: '',
      division: '',
      query: '',
      measure: 'outflow',
    };
    assert.equal(
      readEmploymentRoute(employmentDetailHref(target, filters)).measure,
      'outflow',
    );
    assert.equal(
      readEmploymentRoute(employmentOverviewHref(filters)).measure,
      undefined,
    );
    assert.ok(
      outflow.some(
        (record) =>
          record.source_code === target &&
          record.members.some((member) => member.code === code),
      ),
    );
  }
  const stockGroup = stock.find((row) => row.source_code === '85_overig');
  const outflowGroup = outflow.find((row) => row.source_code === '85_overig');
  assert.notDeepEqual(stockGroup.original_codes, outflowGroup.original_codes);
});

test('inklapbare SBI-sectoren en bedrijfstakken bewaren alle codes in hun eigen hiërarchie', async () => {
  const { employmentCatalogueEntries, employmentSectorGroups } = await import(
    new URL('Employment.mjs', cache)
  );
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  const rows = employmentCatalogueEntries(
    data.records.filter((row) => row.year === 2025),
    data.hierarchy,
    data.records.filter((row) => row.outflow),
  );
  const groups = employmentSectorGroups(rows, data.sections);
  const flattened = groups.flatMap((sector) =>
    sector.divisions.flatMap((branch) => branch.rows),
  );
  assert.equal(flattened.length, rows.length);
  assert.equal(new Set(flattened.map((row) => row.code)).size, rows.length);
  for (const sector of groups)
    for (const branch of sector.divisions) {
      assert.ok(
        branch.rows.every(
          (row) => row.section === sector.code && row.code.startsWith(branch.code),
        ),
      );
      assert.ok(branch.rows.some((row) => row.code === branch.code));
    }
  assert.deepEqual(
    groups.map((group) => group.code),
    Object.keys(data.sections),
  );
});

test('tussenlayout behoudt één tabel en klapt sectoren en bedrijfstakken afzonderlijk in', async () => {
  const {
    employmentCatalogueEntries,
    employmentSectorGroups,
    EmploymentCatalogueTable,
  } = await import(new URL('Employment.mjs', cache));
  const hierarchy = [
    { code: '01', label: 'Landbouw', parent: null, section: 'A' },
    { code: '011', label: 'Eenjarige gewassen', parent: '01', section: 'A' },
    { code: '0111', label: 'Granen', parent: '011', section: 'A' },
    { code: '02', label: 'Bosbouw', parent: null, section: 'A' },
    { code: '021', label: 'Bosbeheer', parent: '02', section: 'A' },
    { code: '0210', label: 'Bomen', parent: '021', section: 'A' },
  ];
  const sectorGroups = employmentSectorGroups(
    employmentCatalogueEntries([], hierarchy),
    { A: 'Landbouw en bosbouw' },
  );
  const props = {
    sectorGroups,
    filters: { year: 2025, sector: '', division: '', query: '' },
    closedSectors: {},
    closedDivisions: {},
    setClosedSectors: () => {},
    setClosedDivisions: () => {},
  };
  const full = render(EmploymentCatalogueTable, props);
  assert.equal((full.match(/<table/g) ?? []).length, 1);
  assert.doesNotMatch(full, /<details/);
  assert.match(full, /sbi\/0111/);
  assert.match(full, /sbi\/0210/);
  assert.match(full, /aria-expanded="true"/);
  const sectorClosed = render(EmploymentCatalogueTable, {
    ...props,
    closedSectors: { A: true },
  });
  assert.doesNotMatch(sectorClosed, /sbi\/0111/);
  assert.match(sectorClosed, /aria-expanded="false"/);
  const divisionClosed = render(EmploymentCatalogueTable, {
    ...props,
    closedDivisions: { '01': true },
  });
  assert.match(divisionClosed, /bedrijfstak 01 Landbouw/);
  assert.doesNotMatch(divisionClosed, /sbi\/0111/);
  assert.match(divisionClosed, /sbi\/0210/);
});

test('alleen afzonderlijk gerapporteerde SBI-codes vanaf niveau 2 tellen mee', async () => {
  const { isIndividualSbiRecord } = await import(
    new URL('employmentEligibility.mjs', cache)
  );
  const own = {
    grouped: false,
    source_code: '62090',
    original_codes: ['62090'],
    codes: ['6209'],
    label: 'Overige dienstverlening',
  };
  assert.equal(isIndividualSbiRecord(own), true);
  assert.equal(isIndividualSbiRecord({ ...own, codes: ['62'] }), true);
  assert.equal(isIndividualSbiRecord({ ...own, codes: ['6'] }), false);
  assert.equal(isIndividualSbiRecord({ ...own, codes: ['620901'] }), false);
  assert.equal(isIndividualSbiRecord({ ...own, grouped: true }), false);
  assert.equal(isIndividualSbiRecord({ ...own, source_code: '62_overig' }), false);
  assert.equal(
    isIndividualSbiRecord({ ...own, original_codes: ['62010', '62090'] }),
    false,
  );
});
test('afzonderlijke bronregels blijven afzonderlijk identificeerbaar in de bewaarde brondata', async () => {
  const { isIndividualSbiRecord } = await import(
    new URL('employmentEligibility.mjs', cache)
  );
  const { employmentCatalogueEntries } = await import(new URL('Employment.mjs', cache));
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  const selected = data.records.filter(isIndividualSbiRecord);
  const stock = selected.filter((row) => row.year === 2025),
    outflow = selected.filter((row) => row.outflow);
  assert.equal(stock.length, 458);
  assert.equal(outflow.length, 399);
  assert.ok(
    selected.every((row) => !row.grouped && !row.source_code.includes('_overig')),
  );
  assert.ok(
    stock.some((row) => Object.values(row.ages).some((cell) => cell.display === '<10')),
  );
  const catalogue = employmentCatalogueEntries(
    stock,
    data.hierarchy,
    outflow,
    data.records,
  );
  assert.ok(catalogue.every((row) => !row.grouped));
  assert.equal(catalogue.find((row) => row.code === '01304').targetCode, undefined);
  assert.equal(catalogue.find((row) => row.code === '01304').mergedOnly, true);
  assert.equal(catalogue.find((row) => row.code === '85323').targetMeasure, 'outflow');
});

test('gegroepeerde SBI-bronregels tellen weer mee zonder hun cijfers over leden te verdelen', async () => {
  const { isUsableSbiRecord } = await import(
    new URL('employmentEligibility.mjs', cache)
  );
  const { employmentCatalogueEntries, employmentSourceCatalogue } = await import(
    new URL('Employment.mjs', cache)
  );
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  const stock = data.records.filter(
    (row) => row.year === 2025 && isUsableSbiRecord(row),
  );
  const outflow = data.records.filter((row) => row.outflow && isUsableSbiRecord(row));
  assert.equal(stock.length, 555);
  assert.equal(outflow.length, 497);
  assert.ok(stock.some((row) => row.grouped));
  const all = employmentCatalogueEntries(stock, data.hierarchy, outflow);
  const provided = employmentSourceCatalogue(all);
  assert.equal(provided.filter((row) => row.targetCode).length, 782);
  assert.ok(provided.every((row) => row.targetCode || row.isParent));
  assert.equal(all.find((row) => row.code === '01304').targetCode, '01_overig');
  assert.equal(all.find((row) => row.code === '01304').grouped, true);
  assert.equal(all.find((row) => row.code === '85322').targetCode, '85_overig');
  assert.equal(all.find((row) => row.code === '85322').targetMeasure, 'outflow');
  assert.ok(provided.length < all.length);
  assert.ok(!provided.some((row) => !row.isParent && !row.targetCode));
});

test('contracturengrafiek berekent per persoon en laat nulnoemers en verborgen aantallen onbekend', async () => {
  const { buildHoursBars, EmploymentHours } = await import(
    new URL('EmploymentHours.mjs', cache)
  );
  const row = {
    label: 'Software',
    year: 2025,
    ages: {
      '<20': { value: 10 },
      '20-40': { value: 20 },
      '40-65': { value: null, display: '<10' },
      '65+': { value: 0 },
    },
    hours: {
      '<20': { value: 200 },
      '20-40': { value: 600 },
      '40-65': { value: 300 },
      '65+': { value: 0 },
    },
  };
  const average = buildHoursBars(row, 'average');
  assert.deepEqual(
    average.map((bar) => bar.value),
    [20, 30, null, null],
  );
  assert.deepEqual(
    buildHoursBars(row, 'total').map((bar) => bar.value),
    [200, 600, 300, 0],
  );
  const html = render(EmploymentHours, { row });
  assert.match(html, /Gemiddelde contracturen per persoon/);
  assert.doesNotMatch(html, /<table/);
  assert.equal((html.match(/class="employment-age-bar"/g) ?? []).length, 2);
  const suppressed = {
    ...row,
    hours: { ...row.hours, '<20': { value: null, display: '<10' } },
  };
  assert.equal(buildHoursBars(suppressed, 'average')[0].value, null);
  assert.equal(buildHoursBars(suppressed, 'total')[0].display, '<10');
});

test('omgekeerde SBI-koppeling telt ISCO-groepen eenmaal en bewaart alleen passende beroepsrelaties', async () => {
  const { linkedEmploymentOccupations, filterEmploymentOccupations } = await import(
    new URL('EmploymentOccupations.mjs', cache)
  );
  const relation = (code, occupation, extra = {}) => ({
    code,
    label: code,
    version: 'SBI 2008 update 2022',
    evidence: 'inhoudelijke_kandidaat',
    occupation,
    occupation_uri: `test:${occupation}`,
    sources: ['Testbron beroepsinhoud'],
    activities: 'De bedrijfsactiviteit uit de bron.',
    occupation_excerpt: 'De werkzaamheden uit de beroepsomschrijving.',
    match_method: 'inhoudelijk_beredeneerd',
    rationale:
      'Onderbouwde aansluiting tussen de werkzaamheden en de bedrijfsactiviteit.',
    ...extra,
  });
  const european = (occupation, held) => ({
    occupation,
    occupation_uri: `esco:${occupation}`,
    esco_uri: `esco:${occupation}`,
    nace_code: 'K62.2',
    source_url: held ? 'https://example.com/held' : 'https://example.com/valid',
    sbi_candidates: [
      {
        code: '6203',
        label: 'Computerbeheer',
        version: 'SBI 2008 update 2022',
        needs_exclusion_review: held,
      },
    ],
  });
  const rows = [
    {
      isco_code: '2512',
      title: 'Softwareontwikkelaars',
      sectors: [
        relation('6201', 'Programmeur'),
        relation('6201', 'Programmeur'),
        relation('6202', 'Adviseur'),
        relation('5812', 'Twijfelaar', {
          exclusion_check: 'inhoudelijk_te_controleren',
        }),
        relation('6210', 'Andere versie', { version: 'SBI 2025' }),
        relation('6201', 'Alleen BRC', { evidence: 'mogelijk_via_brc' }),
      ],
      esco_sector_suggestions: [
        european('Computerbeheerder', false),
        european('Nog te beoordelen', true),
      ],
    },
  ];
  const matches = linkedEmploymentOccupations(rows, ['62']);
  assert.equal(matches.length, 1);
  assert.deepEqual(matches[0].sbiCodes, ['6201', '6202', '6203']);
  assert.deepEqual(matches[0].occupations, [
    'Adviseur',
    'Computerbeheerder',
    'Programmeur',
  ]);
  assert.ok(matches[0].sources.includes('https://example.com/valid'));
  assert.ok(!matches[0].sources.includes('https://example.com/held'));
  assert.equal(linkedEmploymentOccupations(rows, ['5812']).length, 0);
  assert.deepEqual(filterEmploymentOccupations(matches, 'ISCO 2512'), matches);
  assert.deepEqual(filterEmploymentOccupations(matches, 'Computerbeheerder'), matches);
  assert.equal(filterEmploymentOccupations(matches, 'Niet bestaand').length, 0);
});
test('werkgelegenheidsdetail toont drie onderwijsstijl-KPI’s en een tabel met aansluitende ISCO-beroepsgroepen', async () => {
  const { linkedEmploymentOccupations, EmploymentOccupations } = await import(
    new URL('EmploymentOccupations.mjs', cache)
  );
  const { EmploymentSummaryCards } = await import(new URL('Employment.mjs', cache));
  const matches = linkedEmploymentOccupations(profiles, ['6201']);
  assert.ok(
    matches.some(
      (row) => row.code === '2120' && row.occupations.includes('Data scientist'),
    ),
  );
  const summary = render(EmploymentSummaryCards, {
    year: 2025,
    worker: { count: 200 },
    outflow: { outflow: { value: 30 }, lost_hours: { value: 468.25 } },
    occupationCount: matches.length,
  });
  assert.equal((summary.match(/<article/g) ?? []).length, 3);
  assert.doesNotMatch(summary, /Verwacht verlies contracturen/);
  assert.match(summary, /education-overview-grid/);
  assert.match(summary, /Aansluitende beroepsgroepen/);
  assert.match(summary, /Werkenden in 2025/);
  const html = render(EmploymentOccupations, { matches });
  assert.doesNotMatch(html, /type="search"|Zoek een beroepsgroep/);
  assert.match(html, /employment-occupation-disclaimer/);
  assert.match(html, /sectorcijfers zijn geen beroepsaantallen/);
  assert.match(html, /accountants, HR-managers en administratief medewerkers/);
  assert.match(html, /ziekenhuis/);
  assert.match(html, /HR-managers/);
  assert.doesNotMatch(html, /We vergelijken de werkzaamheden/);
  assert.match(html, /Bron:/);
  assert.match(html, /CompetentNL/);
  assert.match(html, /CBS \(SBI 2008\)/);
  assert.match(html, /CompetentNL — CC BY 4.0/);
  assert.match(html, /Bewerkt\./);
  assert.match(html, /https:\/\/creativecommons.org\/licenses\/by\/4.0\/deed.nl/);
  assert.match(html, /<table/);
  assert.match(html, /ISCO-08/);
  assert.match(html, /href="#beroep\/2120"/);
  assert.match(html, /href="#beroep\/2120\?beroep=Data%20scientist"/);
  const loading = render(EmploymentSummaryCards, {
    year: 2025,
    occupationCount: null,
    occupationLoading: true,
  });
  assert.match(loading, /…/);
  const unavailable = render(EmploymentSummaryCards, {
    year: 2025,
    occupationCount: null,
  });
  assert.match(unavailable, /Niet beschikbaar/);
});

test('contracturentrend gebruikt gewogen gemiddelden en behoudt onzekerheid zonder nulnoemers', async () => {
  const { contractHoursPoint, buildContractHoursTrend } = await import(
    new URL('employmentTrendData.mjs', cache)
  );
  const known = (value) => ({ value, display: String(value) });
  const row = {
    year: 2025,
    original_codes: ['62010'],
    ages: { '<20': known(10), '20-40': known(40), '40-65': known(0), '65+': known(0) },
    hours: {
      '<20': known(200),
      '20-40': known(1200),
      '40-65': known(0),
      '65+': known(0),
    },
  };
  assert.equal(contractHoursPoint(row, 'total', 'average').value, 28);
  assert.equal(contractHoursPoint(row, '20-40', 'average').value, 30);
  assert.equal(contractHoursPoint(row, 'total', 'total').value, 1400);
  assert.equal(contractHoursPoint(row, '65+', 'average').value, null);
  const hidden = {
    ...row,
    ages: { ...row.ages, '65+': { value: null, display: '<10' } },
    hours: { ...row.hours, '65+': { value: null, display: '<10' } },
  };
  const average = contractHoursPoint(hidden, 'total', 'average');
  assert.equal(average.value, null);
  assert.deepEqual(average.interval, [1400 / 59, 1409 / 50]);
  assert.equal(contractHoursPoint(hidden, '65+', 'average').interval, null);
  const history = {
    years: [2024, 2025],
    records: [{ ...row, year: 2024, original_codes: ['62010', '62020'] }, row],
  };
  assert.deepEqual(buildContractHoursTrend(history, row, 'total', 'average'), [
    { year: 2024, value: null, interval: null },
    { year: 2025, value: 28, interval: null },
  ]);
});

test('contracturen tonen één decimaal en ronden intervalgrenzen naar buiten af', async () => {
  const { formatContractHours, employmentPointLabel } = await import(
    new URL('employmentTrendData.mjs', cache)
  );
  assert.equal(formatContractHours(468.25), '468,3');
  assert.equal(formatContractHours(20), '20,0');
  assert.equal(
    employmentPointLabel({ year: 2025, value: 23.456, interval: null }, 1),
    '23,5',
  );
  assert.equal(
    employmentPointLabel({ year: 2025, value: null, interval: [23.456, 28.124] }, 1),
    '23,4–28,2',
  );
  const { buildHoursBars } = await import(new URL('EmploymentHours.mjs', cache));
  const row = {
    year: 2025,
    ages: { '<20': { value: 10 } },
    hours: { '<20': { value: 200 } },
  };
  assert.equal(buildHoursBars(row, 'average')[0].display, '20,0');
  assert.equal(buildHoursBars(row, 'total')[0].display, '200,0');
});

test('beroepszoekopdracht begrenst SBI-suggesties tot het specifieke beroep', async () => {
  const { occupationQueryProfiles, RelatedSearch } = await import(
    new URL('RelatedSearch.mjs', cache)
  );
  const { linkedEmploymentOccupations } = await import(
    new URL('EmploymentOccupations.mjs', cache)
  );
  const selected = occupationQueryProfiles(profiles, 'data scientist');
  assert.ok(selected.length > 0);
  assert.ok(selected.some((p) => p.isco_code === '2120'));
  assert.ok(
    selected.every((p) =>
      (p.sectors ?? []).every((s) => /data scientist/i.test(s.occupation)),
    ),
  );
  assert.ok(
    linkedEmploymentOccupations(selected, ['6201']).some((m) =>
      m.occupations.includes('Data scientist'),
    ),
  );
  assert.equal(linkedEmploymentOccupations(selected, ['66292']).length, 0);
  assert.equal(occupationQueryProfiles(profiles, 'onbekend beroep xyz').length, 0);
  assert.equal(occupationQueryProfiles(profiles, '62').length, 0);
  const html = render(RelatedSearch, {
    query: 'data scientist',
    suggestions: [
      {
        href: '#werkgelegenheid/sbi/62010?jaar=2025',
        title: '6201 Softwareontwikkeling',
        context: 'Inhoudelijke aansluiting: Data scientist',
      },
    ],
  });
  assert.match(html, /href="#werkgelegenheid\/sbi\/62010\?jaar=2025"/);
  assert.match(html, /Inhoudelijke aansluiting: Data scientist/);
  assert.equal(render(RelatedSearch, { query: '', suggestions: [] }), '');
});

test('beroepstabel houdt samengevoegde bronpopulaties, nul en afscherming uit elkaar', async () => {
  const {
    combineOccupationActivityFigures,
    activityFigureLabel,
    OccupationActivityFigures,
  } = await import(new URL('OccupationActivityTable.mjs', cache));
  const activity = (code) => ({ code, label: `Activiteit ${code}`, explanation: '' });
  const stock = {
    id: 'stock-one',
    source_code: '62010',
    label: 'Software',
    original_codes: ['62010'],
    codes: ['6201'],
    year: 2025,
    count: 0,
  };
  const outflow = {
    id: 'outflow-one',
    source_code: '62010',
    label: 'Software',
    original_codes: ['62010'],
    codes: ['6201'],
    outflow: { value: 0, display: '0' },
  };
  const group = {
    id: 'stock-group',
    source_code: '62_overig',
    label: 'Overige activiteiten binnen SBI 62',
    original_codes: ['62020', '62030'],
    codes: ['6202', '6203'],
    grouped: true,
    year: 2025,
    count: 20,
    members: [
      { source_code: '62020', code: '6202', label: 'Advies' },
      { source_code: '62030', code: '6203', label: 'Beheer' },
    ],
  };
  const sameNamedOtherPopulation = {
    id: 'outflow-group',
    source_code: '62_overig',
    label: 'Overige activiteiten binnen SBI 62',
    original_codes: ['62010', '62030'],
    codes: ['6201', '6203'],
    grouped: true,
    outflow: { value: null, display: '<10' },
  };
  const model = combineOccupationActivityFigures(
    [activity('62'), activity('6201'), activity('6202')],
    [stock, stock, outflow, group, sameNamedOtherPopulation],
  );
  assert.equal(model.rows.length, 3);
  const individual = model.rows.find((row) => row.key === '62010');
  assert.equal(individual.stock.length, 1);
  assert.equal(activityFigureLabel(individual.stock, 'stock', false), '0');
  assert.equal(activityFigureLabel(individual.outflow, 'outflow', false), '0');
  const stockGroup = model.rows.find((row) => row.key === '62020|62030');
  const forecastGroup = model.rows.find((row) => row.key === '62010|62030');
  assert.equal(stockGroup.outflow.length, 0);
  assert.equal(forecastGroup.stock.length, 0);
  assert.equal(activityFigureLabel(forecastGroup.outflow, 'outflow', false), '<10');
  const html = render(OccupationActivityFigures, {
    activities: [activity('6201'), activity('6202')],
    data: { records: [stock, outflow, group, sameNamedOtherPopulation] },
  });
  assert.equal((html.match(/<table/g) ?? []).length, 1);
  assert.match(html, /samengevoegde bronregel/);
  assert.match(html, /Broncode 62_overig/);
  assert.doesNotMatch(html, /Cijfers voor samengevoegde bedrijfsactiviteiten/);
  assert.match(html, /Niet beschikbaar/);
  assert.match(html, /&lt;10/);
  assert.match(html, /mensen die in Fryslân wonen én werken/);
  assert.doesNotMatch(html, /Leeftijdsverdeling|Kernwoorden|Inhoudelijke aansluiting/);
});
test('bronintervallen worden behouden en gekoppelde activiteiten worden niet na vijf afgekapt', async () => {
  const { activityFigureLabel, combineOccupationActivityFigures } = await import(
    new URL('OccupationActivityTable.mjs', cache)
  );
  const age = (value) => ({ value, display: value === null ? '<10' : String(value) });
  const record = {
    id: 'source',
    year: 2025,
    source_code: '58120',
    original_codes: ['58120'],
    codes: ['5812'],
    count: null,
    ages: { '<20': age(0), '20-40': age(10), '40-65': age(20), '65+': age(null) },
  };
  assert.equal(activityFigureLabel([record], 'stock', false), '30–39');
  assert.equal(activityFigureLabel([], 'stock', false), 'Niet beschikbaar');
  const activities = Array.from({ length: 8 }, (_, index) => ({
    code: String(4100 + index),
    label: `Activiteit ${index}`,
    explanation: '',
  }));
  assert.equal(combineOccupationActivityFigures(activities, []).rows.length, 0);
  const records = activities.map((activity) => ({
    id: activity.code,
    source_code: activity.code,
    codes: [activity.code],
    original_codes: [activity.code],
    label: activity.label,
    year: 2025,
    count: 10,
  }));
  assert.equal(combineOccupationActivityFigures(activities, records).rows.length, 8);
});
test('trefwoordvoorstellen en activiteiten van andere beroepen worden niet overgenomen', async () => {
  const { OccupationSectors } = await import(new URL('OccupationSectors.mjs', cache));
  const sector = {
    code: '6201',
    label: 'Software',
    version: 'SBI 2008',
    occupation: 'Voorbeeld',
    evidence: 'inhoudelijke_kandidaat',
    match_method: 'woord_tfidf',
    similarity_score: 0.9,
    threshold: 0.65,
  };
  const html = render(OccupationSectors, {
    sectors: [sector],
    occupationName: 'Voorbeeld',
  });
  assert.doesNotMatch(html, /SBI 6201/);
  const noOccupation = render(OccupationSectors, {
    sectors: [{ ...sector, match_method: 'embedding_cosine' }],
  });
  assert.match(noOccupation, /Kies bij Werkzaamheden een specifiek beroep/);
  assert.doesNotMatch(noOccupation, /SBI 6201/);
});

test('publieke beroepsactiviteiten vereisen broncontext en voldoende tekstscore', async () => {
  const { supportedSemanticActivity } = await import(
    new URL('OccupationSectors.mjs', cache)
  );
  const source = {
    match_method: 'embedding_cosine',
    similarity_score: 0.7,
    threshold: 0.65,
    activities: 'Beheren van databanken',
    occupation_excerpt: 'Analyseert en beheert onderzoeksgegevens',
  };
  assert.equal(supportedSemanticActivity(source), true);
  assert.equal(supportedSemanticActivity({ ...source, similarity_score: 0.5 }), false);
  assert.equal(supportedSemanticActivity({ ...source, occupation_excerpt: '' }), false);
  assert.equal(
    supportedSemanticActivity({
      ...source,
      exclusion_check: 'inhoudelijk_te_controleren',
    }),
    false,
  );
  assert.equal(
    supportedSemanticActivity({ ...source, match_method: 'woord_tfidf' }),
    false,
  );
});
test('echte Friese broncijfers voor Data scientist blijven bij hun juiste bronpopulatie', async () => {
  const { combineActivityRows } = await import(new URL('OccupationSectors.mjs', cache));
  const { combineOccupationActivityFigures, activityFigureLabel } = await import(
    new URL('OccupationActivityTable.mjs', cache)
  );
  const profile = profiles.find((row) => row.isco_code === '2120');
  const activities = combineActivityRows(
    profile.sectors,
    profile.esco_sector_suggestions,
    'Data scientist',
  ).map((row) => ({ code: row.code, label: row.label, explanation: '' }));
  const source = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
      'utf8',
    ),
  );
  const model = combineOccupationActivityFigures(activities, source.records);
  assert.equal(
    model.rows.find((row) => row.sourceCode === '58120'),
    undefined,
    'geen fictieve individuele CSV-regel voor een groepslid',
  );
  const group = model.rows.find((row) => row.sourceCode === '58_overig');
  assert.ok(group.stock.length);
  assert.equal(
    group.outflow.length,
    0,
    'gelijke broncode met andere leden levert geen verkeerd gekoppelde uitstroom',
  );
  const software = model.rows.find((row) => row.sourceCode === '62010');
  assert.equal(activityFigureLabel(software.stock, 'stock', false), '766');
  assert.equal(activityFigureLabel(software.outflow, 'outflow', false), '94');
  const ids = model.rows.flatMap((row) =>
    [...row.stock, ...row.outflow].map((record) => record.id),
  );
  assert.equal(ids.length, new Set(ids).size);
});

test('werkzaamheden tonen uitsluitend aanwezige categorieën zonder herhaalde titels', () => {
  const item = (name, importance) => ({
    uri: `urn:${name}`,
    name,
    importance,
    description: '',
  });
  const member = {
    uri: 'urn:categories',
    name: 'Voorbeeldberoep',
    source: 'CompetentNL',
    description: 'Beschrijving.',
    tasks: [item('Taak één', 'essentieel'), item('Taak twee', 'optioneel')],
    skills: [item('Vaardigheid', 'belangrijk')],
    knowledge_areas: [item('Kennis', 'optioneel')],
  };
  const html = render(SpecificOccupationDetails, { member });
  assert.doesNotMatch(html, /<h3>\s*(Taken|Vaardigheden|Kennisgebieden)/);
  assert.match(html, /aria-label="Belangrijkheid taken"/);
  assert.match(html, /aria-label="Belangrijkheid vaardigheden"/);
  assert.match(html, /aria-label="Belangrijkheid kennisgebieden"/);
  assert.match(html, />Essentieel \(1\)<\/button>/);
  assert.match(html, />Optioneel \(1\)<\/button>/);
  assert.match(html, />Belangrijk \(1\)<\/button>/);
  assert.doesNotMatch(html, />Enigszins belangrijk/);
  const empty = render(SpecificOccupationDetails, {
    member: { ...member, tasks: [], skills: [], knowledge_areas: [] },
  });
  assert.doesNotMatch(empty, /aria-label="Belangrijkheid/);
  assert.match(empty, /nog geen taken beschikbaar/);
});

test('toon-allesbediening staat vóór de categorietabs en blijft gekoppeld aan de juiste inhoud', () => {
  const entries = Array.from({ length: 10 }, (_, index) => ({
    uri: `urn:toolbar-${index}`,
    name: `Item ${index}`,
    importance: 'essentieel',
    description: '',
  }));
  const html = render(SpecificOccupationDetails, {
    member: {
      uri: 'urn:toolbar',
      name: 'Voorbeeld',
      source: 'CompetentNL',
      description: 'Beschrijving.',
      tasks: entries,
      skills: entries,
      knowledge_areas: entries,
    },
  });
  for (const label of [
    'Toon alle taken',
    'Toon alle vaardigheden',
    'Toon alle kennisgebieden',
  ]) {
    assert.match(html, new RegExp(`>${label}<\\/button>`));
  }
  assert.ok(
    html.indexOf('>Toon alle taken</button>') <
      html.indexOf('>Essentieel (10)</button>'),
  );
  assert.equal(
    (html.match(/class="skills-toggle competency-show-all"/g) ?? []).length,
    3,
  );
  const collapsed = render(OccupationCategory, {
    entries,
    label: 'Essentieel',
    kind: 'tasks',
    showLabel: false,
    showToggle: false,
    expanded: false,
  });
  const expanded = render(OccupationCategory, {
    entries,
    label: 'Essentieel',
    kind: 'tasks',
    showLabel: false,
    showToggle: false,
    expanded: true,
  });
  assert.doesNotMatch(collapsed, /Item 9/);
  assert.match(expanded, /Item 9/);
  assert.doesNotMatch(expanded, /skills-toggle|skill-category-heading/);
});

test('data scientist houdt uitgeverijen, fotografie en computerbeheer buiten de directe selectie', async () => {
  const { relevantActivityRows } = await import(
    new URL('OccupationSectors.mjs', cache)
  );
  const { linkedEmploymentOccupations } = await import(
    new URL('EmploymentOccupations.mjs', cache)
  );
  const { occupationQueryProfiles } = await import(new URL('RelatedSearch.mjs', cache));
  const selected = occupationQueryProfiles(profiles, 'data scientist');
  const profile = selected.find((row) => row.isco_code === '2120');
  const accepted = relevantActivityRows(
    profile.sectors,
    profile.esco_sector_suggestions,
    'Data scientist',
  );
  assert.deepEqual(accepted.map((row) => row.code).sort(), ['6201', '6202']);
  for (const codes of [['58'], ['5812'], ['74201', '74202', '74203'], ['6203']])
    assert.equal(linkedEmploymentOccupations(selected, codes).length, 0);
  assert.ok(profile.sectors.find((row) => row.code === '5812').content_review.reason);
});

test('alle gepubliceerde ISCO-profielen gebruiken dezelfde selectie richting de oorspronkelijke SBI-bronregels en terug', async () => {
  const { relevantActivityRows } = await import(
    new URL('OccupationSectors.mjs', cache)
  );
  const { linkedEmploymentOccupations } = await import(
    new URL('EmploymentOccupations.mjs', cache)
  );
  const { combineOccupationActivityFigures } = await import(
    new URL('OccupationActivityTable.mjs', cache)
  );
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  let checked = 0;
  for (const profile of profiles) {
    const activities = relevantActivityRows(
      profile.sectors ?? [],
      profile.esco_sector_suggestions ?? [],
    );
    for (const activity of activities) {
      const forward = relevantActivityRows(
        profile.sectors ?? [],
        profile.esco_sector_suggestions ?? [],
        activity.occupation,
      );
      assert.ok(
        forward.some(
          (row) =>
            row.code === activity.code && row.occupationUri === activity.occupationUri,
        ),
      );
      const reverse = linkedEmploymentOccupations([profile], [activity.code]);
      assert.ok(
        reverse.some((row) => row.occupations.includes(activity.occupation)),
        `${profile.isco_code}:${activity.occupation}:${activity.code}`,
      );
    }
    const { rows } = combineOccupationActivityFigures(activities, data.records);
    for (const source of rows) {
      const reverse = linkedEmploymentOccupations([profile], source.codes);
      assert.equal(reverse.length, 1, `${profile.isco_code}:${source.sourceCode}`);
      assert.ok(
        source.matchedCodes.every((code) => reverse[0].sbiCodes.includes(code)),
      );
      const originals = [...source.originalCodes].sort().join('|');
      assert.ok(
        [...source.stock, ...source.outflow].every(
          (row) => [...row.original_codes].sort().join('|') === originals,
        ),
      );
      checked++;
    }
  }
  assert.ok(checked > 1000);
});

test('de voorbereide werkendenzoekindex behoudt alle gecontroleerde SBI-beroepsrelaties', async () => {
  const {
    buildEmploymentSearchIndex,
    searchEmploymentOccupations,
    employmentVisibleCodes,
  } = await import(new URL('employmentSearch.mjs', cache));
  const { occupationQueryProfiles } = await import(new URL('RelatedSearch.mjs', cache));
  const { linkedEmploymentOccupations } = await import(
    new URL('EmploymentOccupations.mjs', cache)
  );
  const { employmentCatalogueEntries, employmentSourceCatalogue } = await import(
    new URL('Employment.mjs', cache)
  );
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  const catalogue = employmentSourceCatalogue(
    employmentCatalogueEntries(
      data.records.filter((row) => row.year === 2025),
      data.hierarchy,
      data.records.filter((row) => row.outflow),
      data.records,
    ),
  );
  const codes = catalogue.filter((row) => row.targetCode).map((row) => row.code);
  const index = buildEmploymentSearchIndex(profiles, codes);
  const normalized = (map) =>
    Object.fromEntries(
      [...map]
        .filter(([, labels]) => labels.length)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([code, labels]) => [code, [...new Set(labels)].sort()]),
    );
  for (const query of [
    'a',
    'data scientist',
    'verpleegkundige',
    '2120',
    '62',
    'fotograaf',
    'onbekend beroep xyz',
  ]) {
    const matching = occupationQueryProfiles(profiles, query);
    const expected = new Map(
      codes.map((code) => [
        code,
        linkedEmploymentOccupations(matching, [code]).flatMap((row) =>
          row.occupations.length ? row.occupations : [row.name],
        ),
      ]),
    );
    const actual = searchEmploymentOccupations(index, query);
    assert.deepEqual(normalized(actual), normalized(expected), query);
    const matched = [...actual.keys()];
    const visible = catalogue
      .filter((row) =>
        matched.some((code) => row.code.startsWith(code) || code.startsWith(row.code)),
      )
      .map((row) => row.code);
    assert.deepEqual(
      [
        ...employmentVisibleCodes(
          catalogue.map((row) => row.code),
          matched,
        ),
      ],
      visible,
      query,
    );
  }
  assert.equal(searchEmploymentOccupations(index, '').size, 0);
});

test('algemene AI-blootstelling gebruikt voor ieder beroep dezelfde ongestandaardiseerde score als kaart en profiel', async () => {
  const { exposureChartRows } = await import(new URL('perceptualSelection.mjs', cache));
  const research = JSON.parse(
    await fs.readFile(
      new URL('../public/data/research/occupations.json', import.meta.url),
      'utf8',
    ),
  );
  const original = JSON.stringify(research.rows);
  const rows = exposureChartRows(research.rows);
  for (const profile of profiles) {
    const row = rows.find((row) => row.code === profile.isco_code);
    if (row) assert.equal(row.exposure, profile.map_exposure, profile.isco_code);
  }
  assert.equal(JSON.stringify(research.rows), original);
  const values = rows
    .map((r) => r.exposure)
    .filter((value) => value !== null)
    .sort((a, b) => a - b);
  const median = (values[values.length / 2 - 1] + values[values.length / 2]) / 2;
  assert.equal(values.length, 422);
  assert.equal(Number(median.toFixed(3)), 6.024);
  for (let i = 0; i < rows.length; i++) {
    assert.equal(rows[i].language, research.rows[i].language);
    assert.equal(rows[i].image, research.rows[i].image);
  }
  assert.equal(exposureChartRows([{ raw: null, exposure: -0.024 }])[0].exposure, null);
});

test('AI-blootstellingsbalken beginnen bij de mediaan en houden de oorspronkelijke scoreschaal', async () => {
  const { exposureMedianScale, exposureBarRange } = await import(
    new URL('perceptualSelection.mjs', cache)
  );
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/research/occupations.json', import.meta.url),
      'utf8',
    ),
  );
  const values = data.rows.filter((row) => row.raw !== null).map((row) => row.raw);
  const scale = exposureMedianScale(values);
  assert.equal(Number(scale.median.toFixed(3)), 6.024);
  assert.ok(scale.domain[0] > 0);
  assert.equal((scale.domain[0] + scale.domain[1]) / 2, scale.median);
  assert.equal(scale.ticks[2], scale.median);
  for (const value of values) {
    const range = exposureBarRange(value, scale.median);
    assert.ok(range.includes(value));
    assert.ok(range.includes(scale.median));
    if (value < scale.median) assert.equal(range[1], scale.median);
    if (value > scale.median) assert.equal(range[0], scale.median);
  }
  assert.deepEqual(exposureBarRange(6, 6), [6, 6]);
  assert.equal(exposureMedianScale([]).median, null);
  assert.equal(exposureMedianScale([-2, -1, 1, 2]).median, 0);
});

test('Accountants telt alleen bedrijfsactiviteiten met vergelijkbare uitstroom mee', async () => {
  const { relevantActivityRows } = await import(
    new URL('OccupationSectors.mjs', cache)
  );
  const {
    scenarioSectorSourceRows,
    matchingScenarioSectorGroups,
    selectedSectorTotals,
  } = await import(new URL('sectorTotals.mjs', cache));
  const { ScenarioSectorTotals } = await import(
    new URL('ScenarioSectorTotals.mjs', cache)
  );
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
      'utf8',
    ),
  );
  const accountants = profiles.find((row) => row.isco_code === '2411');
  const activities = relevantActivityRows(
    accountants.sectors ?? [],
    accountants.esco_sector_suggestions ?? [],
  );
  const rows = scenarioSectorSourceRows(activities, data.records);
  const comparable = matchingScenarioSectorGroups(rows.stock, rows.outflow);
  assert.equal(rows.stock.length, 10);
  assert.equal(comparable.excludedCount, 1);
  assert.ok(!comparable.rows.some((row) => row.source_code === '80_overig'));
  const totals = selectedSectorTotals(comparable.rows, rows.outflow);
  assert.deepEqual(totals, {
    stock: { lower: 3225, upper: 3288 },
    outflow: { lower: 743, upper: 743 },
  });
  const html = render(ScenarioSectorTotals, { activities, sourceData: data });
  assert.match(html, /9 van 10 bedrijfsactiviteiten geselecteerd/);
  assert.doesNotMatch(html, /niet mee omdat er geen bijpassende uitstroomdata/);
  assert.doesNotMatch(html, /eigen invoer|Vul een eigen raming/);
  const unmatched = rows.stock.find((row) => row.source_code === '80_overig');
  const empty = render(ScenarioSectorTotals, {
    activities,
    sourceData: { ...data, records: [unmatched] },
  });
  assert.match(empty, /0 van 1 bedrijfsactiviteiten geselecteerd/);
  assert.match(empty, /arbeidsmarktbalans kan nog niet worden berekend/);
});

test('lege werkgelegenheidstrend heeft een duidelijke melding onder de leeftijdskeuze', async () => {
  const { EmploymentTrend } = await import(new URL('EmploymentTrend.mjs', cache));
  const html = render(EmploymentTrend, {
    row: { original_codes: ['62010'] },
    title: 'ICT',
    historyData: { years: [2025], records: [] },
  });
  assert.match(html, /Voor deze selectie is er geen data beschikbaar/);
  assert.match(html, /class="employment-trend-empty" role="status"/);
  assert.doesNotMatch(html, /geen vergelijkbare jaarcijfers/);
});
