import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import ts from 'typescript';
const cache = new URL('../node_modules/.cache/scenario-tests/', import.meta.url);
await fs.mkdir(cache, { recursive: true });
for (const name of [
  'scenario2035',
  'restStudents2035',
  'graduateScenario',
  'scenarioLabour',
  'scenarioAvailability',
  'employmentEligibility',
  'sectorTrend',
  'sectorTotals',
  'ScenarioResults',
  'EducationInfo',
  'ScenarioEmploymentChart',
  'scenarioPresentation',
  'educationTrendData',
  'educationPathways',
  'perceptualSelection',
]) {
  const source = await fs.readFile(
    new URL(
      `../src/components/${name}.${['ScenarioResults', 'ScenarioEmploymentChart', 'EducationInfo'].includes(name) ? 'tsx' : 'ts'}`,
      import.meta.url,
    ),
    'utf8',
  );
  const output = ts
    .transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    })
    .outputText.replace(/from '\.\/(\w+)'/g, "from './$1.mjs'");
  await fs.writeFile(new URL(`${name}.mjs`, cache), output);
}
const m = await import(new URL('scenario2035.mjs', cache));
const labourData = await import(new URL('scenarioLabour.mjs', cache));
const sectorTotals = await import(new URL('sectorTotals.mjs', cache));
const { ScenarioResults } = await import(new URL('ScenarioResults.mjs', cache));
const presentation = await import(new URL('scenarioPresentation.mjs', cache));
const base = { year: 2024, lower: 100, upper: 104 };
const extra = {
  juniorAutomation: false,
  relatedCode: '2310',
  selectedCode: '2120',
  relatedShortage: 20,
  relatedConfirmed: false,
};
const high = {
  title: 'Hoger substitutierisico',
  highExposure: true,
  highComplementarity: false,
};
const market = (demand, cum = { lower: 110, upper: 110 }, patch = {}) =>
  m.calculateMarket(
    {
      source: 'user',
      stock: 1000,
      outflow: 110,
      demand,
      tolerance: 5,
      aiEffect: 0,
      ...patch,
    },
    cum,
  );
test('2025–2035 contains eleven years and preserves unrounded suppressed ranges', () => {
  const p = m.projectGraduates(base, 0, 25, 80);
  assert.equal(p.length, 11);
  assert.equal(p[0].year, 2025);
  assert.equal(p.at(-1).year, 2035);
  assert.deepEqual(p[0].inflow, { lower: 20, upper: 20.8 });
  assert.deepEqual(m.addIntervals(p.map((x) => x.inflow)), {
    lower: 220,
    upper: 228.80000000000004,
  });
  assert.equal(
    m.projectGraduates(base, 10, 100, 100).at(-1).graduates.lower,
    100 * 1.1 ** 11,
  );
  assert.equal(m.projectGraduates(base, -100, 100, 100).at(-1).graduates.upper, 0);
  assert.equal(m.projectGraduates(base, 101, 100, 100), null);
  assert.equal(m.projectGraduates(base, 0, 101, 100), null);
  assert.equal(m.parseAssumption(''), null);
  assert.equal(m.parseAssumption('0'), 0);
  assert.equal(m.parseAssumption('1,5'), 1.5);
});
test('allocation uses one shared course budget across professions', () => {
  const c = { key: 'hbo:1', occupations: ['2120', '2310', '2511'] };
  assert.equal(m.courseAllocation(c, '2120', {}).value, 100 / 3);
  const overrides = { 'hbo:1': { 2120: '60' } };
  assert.equal(m.courseAllocation(c, '2310', overrides).value, 20);
  assert.equal(
    c.occupations.reduce(
      (s, isco) => s + m.courseAllocation(c, isco, overrides).value,
      0,
    ),
    100,
  );
  assert.ok(
    m.courseAllocation(c, '2310', { 'hbo:1': { 2120: '80', 2310: '30' } }).error,
  );
});
test('course links deduplicate by code, prefer direct and retain missing local coverage', () => {
  const local = {
    education_type: 'hbo',
    code: '1',
    years: { 2025: { names: ['Naam'], levels: ['bachelor'] } },
    occupations: [{ code: '2120', kind: 'DIRECT', degree: 'bachelor' }],
  };
  const national = {
    ...local,
    name: 'Andere naam',
    years: {},
    occupations: [
      { code: '2120', kind: 'KANDIDAAT', degree: 'bachelor' },
      { code: '2310', kind: 'DIRECT', degree: 'bachelor' },
    ],
  };
  const courses = m.linkedScenarioCourses(
    [local],
    [national, { ...national, code: '2' }],
    '2120',
  );
  assert.equal(courses.length, 2);
  assert.equal(courses.find((c) => c.code === '1').name, 'Naam');
  assert.equal(courses.find((c) => c.code === '1').kind, 'DIRECT');
  assert.equal(courses.find((c) => c.code === '2').localYear, undefined);
  assert.deepEqual(m.linkedScenarioCourses([local], [national], '212'), []);
});
test('labour balance handles tolerance, ranges, zero and invalid assumptions', () => {
  assert.equal(market(1000).balance, 'balanced');
  assert.equal(market(1100).balance, 'shortage');
  assert.equal(market(900).balance, 'surplus');
  assert.equal(market(1000, { lower: 50, upper: 200 }).balance, 'uncertain');
  assert.equal(market(null), null);
  assert.equal(market(1000, undefined, { outflow: 1001 }), null);
  assert.equal(market(1000, undefined, { aiEffect: -10 }).demand, 900);
  assert.equal(
    market(0, { lower: 0, upper: 0 }, { stock: 0, outflow: 0 }).balance,
    'balanced',
  );
  assert.equal(market(1000, { lower: 60, upper: 60 }).balance, 'balanced');
});
test('only five scenarios; deficit can coexist with starter assumptions', () => {
  assert.equal(m.SCENARIOS.length, 5);
  const selected = m.selectScenarios(
    market(1100),
    high,
    { lower: 10, upper: 10 },
    { ...extra, juniorAutomation: true },
  );
  assert.equal(selected.main.id, 2);
  assert.deepEqual(
    selected.additional.map((x) => x.id),
    [4],
  );
  assert.equal(
    m.selectScenarios(market(900), high, { lower: 10, upper: 10 }, extra).main.id,
    1,
  );
  assert.equal(
    m.selectScenarios(market(1000), high, { lower: 10, upper: 10 }, extra).main.id,
    3,
  );
  assert.equal(
    m.selectScenarios(
      market(900),
      { ...high, title: 'Beperkte directe AI-impact', highExposure: false },
      null,
      extra,
    ).main,
    null,
  );
  assert.equal(
    m.selectScenarios(
      null,
      high,
      { lower: 1, upper: 1 },
      { ...extra, juniorAutomation: true },
    ).main,
    null,
  );
});
test('mobility requires explicit related shortage; exposure alone cannot trigger starters', () => {
  const ai = { ...high, title: 'Potentieel productiviteitswinst' };
  assert.equal(
    m.selectScenarios(market(900), ai, { lower: 1, upper: 1 }, extra).main,
    null,
  );
  assert.equal(
    m.selectScenarios(
      market(900),
      ai,
      { lower: 1, upper: 1 },
      { ...extra, relatedConfirmed: true },
    ).main.id,
    5,
  );
  assert.equal(
    m.selectScenarios(market(900), ai, null, {
      ...extra,
      relatedConfirmed: true,
      relatedCode: '2120',
    }).main,
    null,
  );
  assert.equal(
    m.selectScenarios(
      market(900),
      ai,
      { lower: 0, upper: 0 },
      { ...extra, juniorAutomation: true },
    ).main,
    null,
  );
});
test('AI thresholds retain existing median boundaries and missing values', () => {
  const p = (raw, comp) => ({ map_exposure: raw, ai_complementarity: { value: comp } });
  const profiles = [p(0, 0), p(1, 1), p(2, 2)];
  assert.equal(m.scenarioAI(profiles, profiles[1]).highExposure, null);
  assert.equal(m.scenarioAI(profiles, profiles[2]).highExposure, true);
  assert.equal(m.scenarioAI(profiles, p(null, 1)).highExposure, null);
});
test('empty or mismatched forecasts are not fabricated as zero', () => {
  assert.equal(m.aggregateProjections([]), null);
  assert.equal(m.aggregateProjections([[]]), null);
  assert.equal(m.educationBaseline([], 'hbo', '1'), null);
  assert.equal(m.formatInterval(null), 'Niet beschikbaar');
});

test('actual DUO graduation base uses 2024 without treating unavailable 2025 as observed', async () => {
  const csv = (
    await fs.readFile(
      new URL(
        '../public/data/research/afgestudeerden_hbo_friesland.csv',
        import.meta.url,
      ),
      'utf8',
    )
  )
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/);
  const headers = csv.shift().split(';');
  const rows = csv.map((line) =>
    Object.fromEntries(line.split(';').map((value, index) => [headers[index], value])),
  );
  const baseline = m.educationBaseline(rows, 'hbo', '30029');
  assert.deepEqual(baseline, { year: 2024, lower: 89, upper: 89 });
  assert.equal(
    m.addIntervals(m.projectGraduates(baseline, 0, 100, 100).map((p) => p.inflow))
      .lower,
    979,
  );
  const bad = [
    ...rows,
    { 'OPLEIDINGSCODE ACTUEEL': '30029', Jaar: '2025', Aantal: '' },
  ];
  assert.equal(m.educationBaseline(bad, 'hbo', '30029'), null);
});
test('all real AI profiles use exactly the existing map classification', async () => {
  const profiles = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/profiles.json', import.meta.url),
      'utf8',
    ),
  );
  const { interpretMapPoint } = await import(new URL('perceptualSelection.mjs', cache));
  const complete = profiles.filter(
    (p) => p.map_exposure !== null && p.ai_complementarity.value !== null,
  );
  const median = (values) => {
    const a = values.sort((a, b) => a - b),
      i = Math.floor(a.length / 2);
    return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
  };
  const em = median(complete.map((p) => p.map_exposure)),
    cm = median(complete.map((p) => p.ai_complementarity.value));
  for (const profile of complete)
    assert.equal(
      m.scenarioAI(profiles, profile).title,
      interpretMapPoint(
        {
          raw: profile.map_exposure,
          complementarity: profile.ai_complementarity.value,
        },
        em,
        cm,
      ).title,
    );
});
test('split source relations share the same allocation budget even when one source lacks the selected ISCO', () => {
  const common = {
    code: '1',
    education_type: 'hbo',
    years: { 2025: { names: ['Test'], levels: ['bachelor'] } },
  };
  const local = { ...common, occupations: [{ code: '2310', kind: 'DIRECT' }] };
  const national = { ...common, occupations: [{ code: '2120', kind: 'DIRECT' }] };
  const first = m.linkedScenarioCourses([local], [national], '2120')[0];
  const second = m.linkedScenarioCourses([local], [national], '2310')[0];
  assert.deepEqual(new Set(first.occupations), new Set(second.occupations));
  assert.equal(
    m.courseAllocation(first, '2120', {}).value +
      m.courseAllocation(second, '2310', {}).value,
    100,
  );
});
test('stable demand and missing AI do not force an unsupported scenario', () => {
  const moving = market(2000, { lower: 1110, upper: 1110 });
  assert.equal(moving.balance, 'balanced');
  assert.equal(moving.stableDemand, false);
  assert.equal(
    m.selectScenarios(moving, high, { lower: 10, upper: 10 }, extra).main,
    null,
  );
  const noAI = {
    title: 'AI-profiel niet beschikbaar',
    highExposure: null,
    highComplementarity: null,
  };
  assert.equal(m.selectScenarios(market(1100), noAI, null, extra).main.id, 2);
  assert.equal(m.selectScenarios(market(900), noAI, null, extra).main, null);
});

test('scenario selection contains all local education types and respects matching degrees', () => {
  const profiles = ['2120', '2310', '2511', '1111', '9999'].map((isco_code) => ({
    isco_code,
    cbs_relevance: isco_code === '1111' ? { note: 'Beperkt' } : null,
  }));
  const course = {
    code: '1',
    education_type: 'hbo',
    years: { 2025: { levels: ['bachelor'] } },
    occupations: [
      { code: '2120', kind: 'DIRECT', degree: 'bachelor' },
      { code: '2310', kind: 'DIRECT', degree: 'master' },
      { code: '1111', kind: 'DIRECT', degree: 'bachelor' },
    ],
  };
  const mbo = {
    ...course,
    education_type: 'mbo',
    occupations: [{ code: '2511', kind: 'DIRECT' }],
  };
  const noLocalYear = {
    ...course,
    code: '3',
    years: {},
    occupations: [{ code: '9999', kind: 'DIRECT' }],
  };
  assert.deepEqual(
    m
      .availableScenarioProfiles(profiles, [course, mbo, noLocalYear])
      .map((p) => p.isco_code),
    ['2120', '2511'],
  );
  assert.deepEqual(m.availableScenarioProfiles(profiles, []), []);
});
test('local scenario professions and both DUO series use the existing Friese selection', async () => {
  const { courses } = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/opleidingen.json', import.meta.url),
      'utf8',
    ),
  );
  const profiles = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/profiles.json', import.meta.url),
      'utf8',
    ),
  );
  const available = m.availableScenarioProfiles(profiles, courses);
  assert.ok(available.length > 0 && available.length < profiles.length);
  assert.ok(available.some((p) => p.isco_code === '2120'));
  for (const p of available)
    assert.ok(
      m
        .linkedScenarioCourses(courses, [], p.isco_code)
        .every((c) => c.localYear && ['hbo', 'wo'].includes(c.type)),
    );
  const lines = (
    await fs.readFile(
      new URL('../public/data/research/studenten_hbo_friesland.csv', import.meta.url),
      'utf8',
    )
  )
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/);
  const headers = lines.shift().split(';');
  const rows = lines.map((line) =>
    Object.fromEntries(line.split(';').map((v, i) => [headers[i], v])),
  );
  assert.deepEqual(m.educationBaseline(rows, 'hbo', '30029'), {
    year: 2025,
    lower: 584,
    upper: 592,
  });
});

test('mbo old and current codes form one course and one allocation budget', () => {
  const countCodes = ['25195', '25718'];
  const countPeriods = [
    { code: '25195', start: '20150801', end: '20280801' },
    { code: '25718', start: '20210801', end: '0' },
  ];
  const courses = countCodes.map((code) => ({
    code,
    education_type: 'mbo',
    countCodes,
    countPeriods,
    years: {
      2025: { names: [code === '25718' ? 'Fotograaf' : 'Oude naam'], levels: ['4'] },
    },
    occupations: [
      { code: '3431', kind: 'VOORSTEL' },
      { code: '3432', kind: 'VOORSTEL' },
    ],
  }));
  const linked = m.linkedScenarioCourses(courses, [], '3431');
  assert.equal(linked.length, 1);
  assert.equal(linked[0].code, '25718');
  assert.equal(linked[0].name, 'Fotograaf');
  assert.equal(linked[0].kind, 'VOORSTEL');
  assert.deepEqual(linked[0].countCodes, countCodes);
  assert.equal(m.courseAllocation(linked[0], '3431', {}).value, 50);
});
test('mbo baselines include historical DUO codes and retain the same suppressed bands as education pages', async () => {
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/opleidingen.json', import.meta.url),
      'utf8',
    ),
  );
  const family = data.code_families.find((f) => f.id === 'junior-accountmanager');
  const codes = family.codes.map((c) => c.code);
  for (const [file, lower, upper] of [
    ['studenten_mbo_friesland.csv', 145, 153],
    ['afgestudeerden_mbo_friesland.csv', 30, 46],
  ]) {
    const lines = (
      await fs.readFile(
        new URL(`../public/data/research/${file}`, import.meta.url),
        'utf8',
      )
    )
      .replace(/^\uFEFF/, '')
      .trim()
      .split(/\r?\n/);
    const headers = lines.shift().split(';');
    const rows = lines.map((line) =>
      Object.fromEntries(line.split(';').map((v, i) => [headers[i], v])),
    );
    assert.deepEqual(m.educationBaseline(rows, 'mbo', codes, family.codes), {
      year: 2025,
      lower,
      upper,
    });
  }
});

test('labour sources arrive and refresh without replacing user scenarios, including explicit empty and zero', () => {
  const source = { value: 500, source: 'Testbron', referenceYear: 2025 };
  assert.deepEqual(labourData.resolveLabourValue(undefined, undefined), {
    value: '',
    origin: 'missing',
    source: undefined,
  });
  assert.equal(labourData.resolveLabourValue(source, undefined).value, '500');
  assert.equal(labourData.resolveLabourValue(source, undefined).origin, 'data');
  for (const override of ['600', '', '0']) {
    const resolved = labourData.resolveLabourValue(source, override);
    assert.equal(resolved.value, override);
    assert.equal(resolved.origin, 'user');
    assert.equal(
      labourData.resolveLabourValue({ ...source, value: 700 }, override).value,
      override,
    );
  }
  assert.equal(source.value, 500);
  assert.equal(
    labourData.resolveLabourValue({ ...source, value: 0 }, undefined).value,
    '0',
  );
  for (const value of [-1, NaN, Infinity])
    assert.equal(
      labourData.resolveLabourValue({ ...source, value }, undefined).value,
      '',
    );
});

test('reset restores latest labour source without affecting other fields or occupations and recalculates balance', () => {
  const overrides = { 1111: { stock: '600', outflow: '100' }, 2222: { stock: '800' } };
  const reset = labourData.resetLabourValue(overrides, '1111', 'stock');
  const observation = { value: 500, source: 'Testbron', referenceYear: 2025 };
  const before = labourData.resolveLabourValue(observation, overrides['1111'].stock);
  const restored = labourData.resolveLabourValue(observation, reset['1111'].stock);
  const calculate = (entry) =>
    m.calculateMarket(
      {
        source: entry.origin === 'data' ? 'data' : 'user',
        stock: m.parseAssumption(entry.value),
        outflow: 100,
        demand: 550,
        tolerance: 5,
        aiEffect: 0,
      },
      { lower: 50, upper: 54 },
    );
  assert.deepEqual(calculate(before).supply, { lower: 550, upper: 554 });
  assert.deepEqual(calculate(restored).supply, { lower: 450, upper: 454 });
  assert.equal(restored.origin, 'data');
  assert.equal(reset['1111'].outflow, '100');
  assert.equal(reset['2222'].stock, '800');
  assert.equal(overrides['1111'].stock, '600');
  assert.equal(
    labourData.resolveLabourValue({ ...observation, value: 510 }, reset['1111'].stock)
      .value,
    '510',
  );
  assert.equal(labourData.resolveLabourValue(undefined, reset['1111'].stock).value, '');
});

test('education filters only change visible rows; hidden course allocations and projections remain in totals', () => {
  const courses = [
    {
      key: 'mbo:1',
      code: '1',
      type: 'mbo',
      name: 'Techniek',
      occupations: ['1111', '2222'],
    },
    { key: 'hbo:2', code: '2', type: 'hbo', name: 'Économie', occupations: ['1111'] },
    { key: 'wo:3', code: '3', type: 'wo', name: 'Rechten', occupations: ['1111'] },
  ];
  const overrides = { 'mbo:1': { 1111: '25', 2222: '75' } };
  const rows = courses.map((course) => ({
    course,
    projection: m.projectGraduates(
      base,
      0,
      m.courseAllocation(course, '1111', overrides).value,
      100,
    ),
  }));
  const original = structuredClone(rows);
  const total = () => m.aggregateProjections(rows.map((row) => row.projection));
  const before = total();
  for (const [type, query, count] of [
    ['mbo', '', 1],
    ['hbo', 'economie', 1],
    ['wo', '', 1],
    ['', '2', 1],
    ['', 'unknown', 0],
    ['', '', 3],
  ]) {
    const visible = presentation.filterScenarioCourses(rows, type, query);
    assert.equal(visible.length, count);
    assert.deepEqual(total(), before);
    assert.deepEqual(rows, original);
  }
  assert.equal(presentation.filterScenarioCourses(rows, 'mbo', '')[0], rows[0]);
  // Changing an individual setting persists through searches and recomputes the full population.
  overrides['mbo:1']['1111'] = '50';
  overrides['mbo:1']['2222'] = '50';
  rows[0].projection = m.projectGraduates(
    base,
    0,
    m.courseAllocation(courses[0], '1111', overrides).value,
    100,
  );
  presentation.filterScenarioCourses(rows, 'wo', 'Rechten');
  assert.notDeepEqual(total(), before);
  assert.equal(
    presentation.filterScenarioCourses(rows, '', '')[0].projection,
    rows[0].projection,
  );
  // A hidden invalid allocation is still invalid; filtering never repairs or discards it.
  overrides['mbo:1']['2222'] = '80';
  presentation.filterScenarioCourses(rows, 'hbo', '');
  assert.ok(m.courseAllocation(courses[0], '1111', overrides).error);
});

test('definitive graduate method: zero, positive and negative growth use the actual DUO source year for all eleven years', () => {
  for (const sourceYear of [2021, 2024, 2025]) {
    for (const growth of [0, 2, -2]) {
      const baseline = { year: sourceYear, lower: 100, upper: 100 };
      const result = m.projectGraduates(baseline, growth, 25, 80);
      assert.deepEqual(
        result.map((point) => point.year),
        Array.from({ length: 11 }, (_, i) => 2025 + i),
      );
      for (const point of result) {
        const graduates = 100 * (1 + growth / 100) ** (point.year - sourceYear);
        assert.equal(point.graduates.lower, graduates);
        assert.equal(point.graduates.upper, graduates);
        assert.ok(Math.abs(point.inflow.lower - graduates * 0.25 * 0.8) < 1e-10);
      }
      const expectedTotal = Array.from(
        { length: 11 },
        (_, i) => 100 * (1 + growth / 100) ** (2025 + i - sourceYear) * 0.25 * 0.8,
      ).reduce((sum, value) => sum + value, 0);
      assert.ok(
        Math.abs(
          m.addIntervals(result.map((point) => point.inflow)).lower - expectedTotal,
        ) < 1e-10,
      );
    }
  }
  assert.equal(
    m.projectGraduates({ year: 2024, lower: 100, upper: 100 }, 2, 100, 100).at(-1)
      .graduates.lower,
    100 * 1.02 ** 11,
  );
  assert.equal(
    m.projectGraduates({ year: 2025, lower: 100, upper: 100 }, 2, 100, 100).at(-1)
      .graduates.lower,
    100 * 1.02 ** 10,
  );
});

test('multiple graduate cohorts aggregate before presentation, including suppressed counts and changed profession shares', () => {
  const course = { key: 'hbo:privacy', occupations: ['1111', '2222', '3333'] };
  const suppressed = { year: 2024, lower: 0, upper: 4 };
  const other = { year: 2025, lower: 28, upper: 28 };
  const original = structuredClone({ course, suppressed, other });
  const autoShare = m.courseAllocation(course, '1111', {}).value;
  const automatic = m.projectGraduates(suppressed, 2, autoShare, 80);
  const second = m.projectGraduates(other, -2, 50, 80);
  const total = m.aggregateProjections([automatic, second]);
  assert.equal(automatic.at(-1).inflow.lower, 0);
  assert.ok(
    Math.abs(automatic.at(-1).inflow.upper - ((4 * 1.02 ** 11) / 3) * 0.8) < 1e-12,
  );
  assert.equal(
    total.at(-1).inflow.upper,
    automatic.at(-1).inflow.upper + second.at(-1).inflow.upper,
  );
  const cumulative = m.addIntervals(total.map((point) => point.inflow));
  const perCourse = m.addIntervals([
    m.addIntervals(automatic.map((point) => point.inflow)),
    m.addIntervals(second.map((point) => point.inflow)),
  ]);
  assert.ok(Math.abs(cumulative.lower - perCourse.lower) < 1e-10);
  assert.ok(Math.abs(cumulative.upper - perCourse.upper) < 1e-10);
  const changedShare = m.courseAllocation(course, '1111', {
    [course.key]: { 1111: '50,0' },
  }).value;
  const changed = m.aggregateProjections([
    m.projectGraduates(suppressed, 2, changedShare, 80),
    second,
  ]);
  assert.ok(changed.at(-1).inflow.upper > total.at(-1).inflow.upper);
  assert.deepEqual({ course, suppressed, other }, original);
  // Students are source information, not an argument to any projection or aggregate.
  assert.deepEqual(m.projectGraduates(suppressed, 0, 100, 100)[0].inflow, {
    lower: 0,
    upper: 4,
  });
});

test('display whole persons and outward ranges without collapsing DUO uncertainty or rounding calculations', () => {
  assert.equal(m.formatInterval({ lower: 0, upper: 4 }), '0–4');
  assert.equal(m.formatInterval({ lower: 19.6, upper: 20.3 }), '19–21');
  assert.equal(m.formatInterval({ lower: 3872.1, upper: 4466.2 }), '3.872–4.467');
  assert.equal(m.formatInterval({ lower: 19.6, upper: 19.6 }), '20');
  assert.equal(m.formatInterval({ lower: 0.01, upper: 0.4 }), '0–1');
  assert.equal(m.formatInterval({ lower: 1e-11, upper: 2e-11 }), '0–1');
  assert.equal(m.formatInterval(null), 'Niet beschikbaar');
  const inflow = m.projectGraduates(base, 2, 100 / 3, 80);
  const before = structuredClone(inflow);
  for (const point of inflow) m.formatInterval(point.inflow);
  assert.deepEqual(inflow, before);
  assert.equal(presentation.isSmallAnnualInflow({ lower: 0.4, upper: 0.4 }), true);
  for (const value of [
    null,
    { lower: 0, upper: 0 },
    { lower: 0, upper: 0.4 },
    { lower: 1, upper: 1 },
  ])
    assert.equal(presentation.isSmallAnnualInflow(value), false);
});

test('percentage presentation uses Dutch comma and at most one decimal, preserving exact stored model shares', () => {
  assert.equal(presentation.formatScenarioPercentage(''), '');
  assert.equal(presentation.formatScenarioPercentage('0.0'), '0');
  assert.equal(presentation.formatScenarioPercentage(100 / 3), '33,3');
  assert.equal(presentation.formatScenarioPercentage('16,67'), '16,7');
  assert.equal(presentation.formatScenarioPercentage('-2.34'), '-2,3');
  const course = { key: 'hbo:1', occupations: ['1111', '2222', '3333'] };
  const exact = m.courseAllocation(course, '1111', {}).value;
  presentation.formatScenarioPercentage(exact);
  assert.equal(exact, 100 / 3);
  assert.equal(m.courseAllocation(course, '1111', {}).value, 100 / 3);
});

test('compact result keeps all five existing scenario selections and supplies a two-sentence explanation and action', () => {
  const supportive = {
    ...high,
    title: 'Potentieel productiviteitswinst',
    highComplementarity: true,
  };
  const examples = [
    [market(900), high, extra, 1],
    [market(1100), supportive, extra, 2],
    [market(1000), high, extra, 3],
    [
      market(1000, { lower: 50, upper: 200 }),
      high,
      { ...extra, juniorAutomation: true },
      4,
    ],
    [market(900), supportive, { ...extra, relatedConfirmed: true }, 5],
  ];
  for (const [balance, ai, assumptions, id] of examples) {
    const result = m.selectScenarios(balance, ai, { lower: 1, upper: 4 }, assumptions);
    assert.equal(result.main.id, id);
    assert.equal(result.main.title, m.SCENARIOS[id - 1].title);
    const copy = presentation.scenarioResultCopy(id, ai);
    assert.ok(copy.explanation.length > 0);
    assert.ok(copy.action.length > 0);
    for (const text of [copy.explanation, copy.action, copy.consequences])
      assert.ok(text.split(/(?<=[.!?])\s+/).filter(Boolean).length <= 2);
  }
  assert.equal(presentation.scenarioResultCopy(99, high), null);
  assert.equal(
    m.selectScenarios(
      null,
      high,
      { lower: 1, upper: 4 },
      { ...extra, juniorAutomation: true, relatedConfirmed: true },
    ).main,
    null,
  );
  assert.equal(
    m.selectScenarios(examples[3][0], high, { lower: 1, upper: 4 }, extra).main,
    null,
  );
  assert.equal(
    m.selectScenarios(market(900), supportive, { lower: 1, upper: 4 }, extra).main,
    null,
  );
});

test('shortage and surplus amounts have positive correctly ordered bounds, with neutral signed differences around equilibrium', () => {
  const shortage = presentation.scenarioBalanceDisplay(
    market(1100, { lower: 100, upper: 120 }),
  );
  assert.deepEqual(shortage, {
    label: 'Mogelijk tekort',
    value: { lower: 90, upper: 110 },
  });
  assert.equal(m.formatInterval(shortage.value), '90–110');
  const surplus = presentation.scenarioBalanceDisplay(
    market(800, { lower: 100, upper: 120 }),
  );
  assert.deepEqual(surplus, {
    label: 'Mogelijk overschot',
    value: { lower: 190, upper: 210 },
  });
  const balanced = presentation.scenarioBalanceDisplay(
    market(1000, { lower: 100, upper: 120 }),
  );
  assert.equal(balanced.label, 'Ongeveer in evenwicht');
  assert.deepEqual(balanced.value, { lower: -10, upper: 10 });
  const uncertain = presentation.scenarioBalanceDisplay(
    market(1000, { lower: 50, upper: 200 }),
  );
  assert.equal(uncertain.label, 'Balans onzeker');
  assert.deepEqual(uncertain.value, { lower: -60, upper: 90 });
  const positive = presentation.scenarioBalanceDisplay({
    ...market(1000, { lower: 120, upper: 200 }),
    balance: 'uncertain',
    gap: { lower: 10, upper: 90 },
  });
  assert.deepEqual(positive, {
    label: 'Mogelijk overschot',
    value: { lower: 10, upper: 90 },
  });
  const negative = presentation.scenarioBalanceDisplay({
    ...market(1000, { lower: 20, upper: 100 }),
    balance: 'uncertain',
    gap: { lower: -90, upper: -10 },
  });
  assert.deepEqual(negative, {
    label: 'Mogelijk tekort',
    value: { lower: 10, upper: 90 },
  });
});

test('shortage explanation respects actual AI profile instead of assuming AI support for every occupation', () => {
  const limited = presentation.scenarioResultCopy(2, {
    ...high,
    title: 'Beperkte directe AI-impact',
    highExposure: false,
  });
  assert.match(limited.explanation, /beperkte directe invloed/);
  const supportive = presentation.scenarioResultCopy(2, {
    ...high,
    highComplementarity: true,
  });
  assert.match(supportive.explanation, /werkzaamheden ondersteunen/);
  assert.notEqual(limited.explanation, supportive.explanation);
});

test('student context uses the exact graduate source year and never falls back to a different cohort', async () => {
  const readRows = async (file) => {
    const lines = (
      await fs.readFile(
        new URL(`../public/data/research/${file}`, import.meta.url),
        'utf8',
      )
    )
      .replace(/^\uFEFF/, '')
      .trim()
      .split(/\r?\n/);
    const headers = lines.shift().split(';');
    return lines.map((line) =>
      Object.fromEntries(
        line.split(';').map((value, index) => [headers[index], value]),
      ),
    );
  };
  const graduates = await readRows('afgestudeerden_hbo_friesland.csv');
  const students = await readRows('studenten_hbo_friesland.csv');
  const baseline = m.educationBaseline(graduates, 'hbo', '30029');
  const sameYear = m.educationCountsAtYear(students, 'hbo', '30029', baseline.year);
  assert.equal(sameYear.year, baseline.year);
  const original = structuredClone(baseline);
  assert.equal(
    m.educationCountsAtYear(
      students.filter((row) => row.Jaar !== String(baseline.year)),
      'hbo',
      '30029',
      baseline.year,
    ),
    null,
  );
  assert.equal(m.educationCountsAtYear(students, 'hbo', '30029', 2019), null);
  assert.deepEqual(baseline, original);
  const projection = m.projectGraduates(baseline, 2, 50, 80);
  for (const year of [2021, 2022, 2023, 2024, 2025]) {
    const shownGraduates = m.educationCountsAtYear(graduates, 'hbo', '30029', year);
    const shownStudents = m.educationCountsAtYear(students, 'hbo', '30029', year);
    if (shownGraduates) assert.equal(shownGraduates.year, year);
    if (shownStudents) assert.equal(shownStudents.year, year);
    assert.deepEqual(m.projectGraduates(baseline, 2, 50, 80), projection);
  }
});

test('cumulative trend is a running sum of annual unrounded inflow and ends at the existing total', () => {
  const annual = m.aggregateProjections([
    m.projectGraduates(base, 2, 100 / 3, 80),
    m.projectGraduates({ year: 2025, lower: 0, upper: 4 }, -2, 50, 80),
  ]);
  const original = structuredClone(annual);
  const trend = presentation.cumulativeInflowSeries(annual);
  assert.equal(trend.length, 11);
  for (let index = 0; index < annual.length; index++) {
    assert.equal(trend[index].year, annual[index].year);
    assert.deepEqual(
      trend[index].inflow,
      m.addIntervals(annual.slice(0, index + 1).map((point) => point.inflow)),
    );
  }
  assert.deepEqual(
    trend.at(-1).inflow,
    m.addIntervals(annual.map((point) => point.inflow)),
  );
  assert.deepEqual(annual, original);
  assert.deepEqual(presentation.cumulativeInflowSeries([]), []);
});

test('Dutch count input displays grouping and keeps raw numbers, emptiness and validation intact', () => {
  assert.equal(presentation.formatScenarioCountInput('10000'), '10.000');
  assert.equal(presentation.formatScenarioCountInput('1000000'), '1.000.000');
  assert.equal(presentation.formatScenarioCountInput('10000.5'), '10.000,5');
  assert.equal(presentation.formatScenarioCountInput(''), '');
  assert.equal(presentation.formatScenarioCountInput('0'), '0');
  assert.equal(presentation.normalizeScenarioCountInput('10.000'), '10000');
  assert.equal(presentation.normalizeScenarioCountInput('1.000.000'), '1000000');
  assert.equal(presentation.normalizeScenarioCountInput('10.000,5'), '10000.5');
  assert.equal(presentation.normalizeScenarioCountInput('10 000'), '10000');
  assert.equal(
    m.parseAssumption(presentation.normalizeScenarioCountInput('-10.000')),
    null,
  );
  assert.equal(m.parseAssumption(presentation.normalizeScenarioCountInput('')), null);
  assert.equal(
    m.parseAssumption(presentation.normalizeScenarioCountInput('10.000')),
    10000,
  );
});

test('ISCO 2149 includes national-only courses and their exact external DUO counts', async () => {
  const { courses: local } = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/opleidingen.json', import.meta.url),
      'utf8',
    ),
  );
  const { courses: national } = JSON.parse(
    await fs.readFile(
      new URL(
        '../public/data/atlas/scenario_opleidingen_landelijk.json',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  const rest = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/restgroep_studenten.json', import.meta.url),
      'utf8',
    ),
  );
  const students = await import(new URL('restStudents2035.mjs', cache));
  const linked = m.linkedScenarioCourses(local, national, '2149');
  const external = linked.filter((course) => !course.localYear);
  assert.ok(external.length > 100);
  const engineering = external.find(
    (course) => course.code === '30107' && course.type === 'hbo',
  );
  assert.ok(engineering);
  const baseline = students.restCourseBaseline(rest, engineering);
  assert.ok(baseline && baseline.upper > 0);
  const expected = rest.levels.hbo.courses.find((course) => course.code === '30107')
    .years['2025'];
  assert.deepEqual(baseline, {
    year: 2025,
    lower: expected.lower,
    upper: expected.upper,
  });
  const forecast = students.projectRestStudents(baseline, 0, 10).at(-1);
  assert.equal(forecast.potential.upper, (baseline.upper * 10) / 100);
});

test('a national-only occupational route is available without inventing a local course page', () => {
  const courses = [
    {
      code: '30107',
      education_type: 'hbo',
      name: 'Engineering',
      years: {},
      occupations: [{ code: '2149', kind: 'DIRECT' }],
    },
  ];
  const profile = { isco_code: '2149' };
  assert.equal(m.availableScenarioProfiles([profile], [], courses).length, 1);
  assert.equal(m.linkedScenarioCourses([], courses, '2149')[0].localYear, undefined);
});

test('national mbo codes in one local code family are counted once', () => {
  const resident = {
    code: 'new',
    countCodes: ['old', 'new'],
    education_type: 'mbo',
    years: { 2025: { levels: ['4'] } },
    occupations: [{ code: '2149', kind: 'VOORSTEL' }],
  };
  const national = ['old', 'new'].map((code) => ({
    code,
    education_type: 'mbo',
    years: {},
    occupations: [{ code: '2149', kind: 'VOORSTEL' }],
  }));
  const linked = m.linkedScenarioCourses([resident], national, '2149');
  assert.equal(linked.length, 1);
  assert.deepEqual(linked[0].countCodes, ['old', 'new']);
});

test('local and external graduate cohorts produce one annual inflow without student stock', async () => {
  const { projectGraduateScope } = await import(new URL('graduateScenario.mjs', cache));
  const local = projectGraduateScope({ year: 2024, lower: 100, upper: 100 }, 0, 50, 80);
  const external = projectGraduateScope(
    { year: 2024, lower: 200, upper: 200 },
    0,
    50,
    10,
  );
  const combined = m.aggregateProjections([local, external]);
  assert.equal(combined.at(-1).inflow.lower, 50);
  assert.equal(m.addIntervals(combined.map((row) => row.inflow)).lower, 550);
  assert.equal(
    projectGraduateScope({ year: 2025, lower: 0, upper: 0 }, null, 100, 100).at(-1)
      .inflow.upper,
    0,
  );
  assert.equal(
    projectGraduateScope({ year: 2024, lower: 200, upper: 200 }, null, 100, 0).at(-1)
      .inflow.upper,
    0,
  );
  assert.equal(projectGraduateScope(null, 0, 100, 0), null);
  assert.equal(
    projectGraduateScope({ year: 2024, lower: 100, upper: 100 }, 10, 100, 100).at(-1)
      .inflow.lower,
    100 * 1.1 ** 11,
  );
});

test('only a source-linked course can count; candidate relations require explicit selection', () => {
  const course = { key: 'hbo:1', kind: 'DIRECT', occupations: ['2165'] };
  assert.equal(m.scenarioCourseIncluded(course, '2165', {}), true);
  assert.equal(
    m.scenarioCourseIncluded(course, '2149', { '2149:hbo:1': false }),
    false,
  );
  const candidate = { ...course, kind: 'KANDIDAAT' };
  assert.equal(m.scenarioCourseIncluded(candidate, '2165', {}), false);
  assert.equal(
    m.scenarioCourseIncluded(candidate, '2165', { '2165:hbo:1': false }),
    true,
  );
  assert.equal(m.scenarioCourseIncluded(course, '2165', { '2165:hbo:1': true }), false);
  assert.equal(
    m.scenarioCourseIncluded({ ...course, kind: 'VOORSTEL' }, '2165', {}),
    false,
  );
});

test('strict scenario selection removes candidate courses and candidate allocation routes completely', () => {
  const national = [
    {
      code: '1',
      education_type: 'hbo',
      years: {},
      occupations: [
        { code: '2165', kind: 'DIRECT' },
        { code: '2149', kind: 'KANDIDAAT' },
      ],
    },
    {
      code: '2',
      education_type: 'hbo',
      years: {},
      occupations: [{ code: '2165', kind: 'KANDIDAAT' }],
    },
    {
      code: '3',
      education_type: 'mbo',
      years: {},
      occupations: [{ code: '2165', kind: 'VOORSTEL' }],
    },
  ];
  const courses = m.linkedScenarioCourses([], national, '2165', true);
  assert.equal(courses.length, 1);
  assert.equal(courses[0].code, '1');
  assert.deepEqual(courses[0].occupations, ['2165']);
  assert.equal(m.courseAllocation(courses[0], '2165', {}).value, 100);
  assert.equal(m.linkedScenarioCourses([], national, '2149', true).length, 0);
  assert.equal(
    m.availableScenarioProfiles([{ isco_code: '2149' }], [], national).length,
    0,
  );
});

test('a compatibility relation supplies no measured occupation share, even with only one linked profession', () => {
  const course = { key: 'hbo:1', occupations: ['2165'] };
  assert.equal(m.courseAllocation(course, '2165', {}, true).value, null);
  assert.equal(
    m.courseAllocation(course, '2165', { 'hbo:1': { 2165: '40' } }, true).value,
    40,
  );
  assert.equal(
    m.courseAllocation(course, '2165', { 'hbo:1': { 2165: '0' } }, true).value,
    0,
  );
  const multiple = { ...course, occupations: ['2165', '2149'] };
  assert.equal(
    m.courseAllocation(multiple, '2149', { 'hbo:1': { 2165: '40' } }, true).value,
    null,
  );
  assert.ok(
    m.courseAllocation(multiple, '2149', { 'hbo:1': { 2165: '80', 2149: '30' } }, true)
      .error,
  );
});

test('agreed default scenario combines direct route allocation, 66% retention and 0% attraction', async () => {
  const { projectGraduateScope } = await import(new URL('graduateScenario.mjs', cache));
  const course = { key: 'hbo:test', occupations: ['2165', '2149'] };
  const allocation = m.courseAllocation(course, '2165', {}).value;
  const local = projectGraduateScope(
    { year: 2024, lower: 100, upper: 100 },
    0,
    allocation,
    m.SCENARIO_DEFAULTS.stayShare,
  );
  const external = projectGraduateScope(
    { year: 2024, lower: 200, upper: 200 },
    0,
    allocation,
    m.SCENARIO_DEFAULTS.arrivalShare,
  );
  assert.equal(m.aggregateProjections([local, external]).at(-1).inflow.lower, 33);
  assert.equal(m.SCENARIO_DEFAULTS.arrivalShare, 0);
  assert.equal(external.at(-1).inflow.upper, 0);
  const custom = m.courseAllocation(course, '2165', {
    'hbo:test': { 2165: '60' },
  }).value;
  assert.equal(custom, 60);
  assert.equal(
    m.courseAllocation(course, '2149', { 'hbo:test': { 2165: '60' } }).value,
    40,
  );
});

test('scenario enables existing mbo routes while excluding candidate relations', () => {
  const national = [
    {
      code: '1',
      education_type: 'mbo',
      years: {},
      occupations: [{ code: '7212', kind: 'VOORSTEL' }],
    },
    {
      code: '2',
      education_type: 'hbo',
      years: {},
      occupations: [{ code: '7212', kind: 'KANDIDAAT' }],
    },
    {
      code: '3',
      education_type: 'wo',
      years: {},
      occupations: [{ code: '7212', kind: 'DIRECT' }],
    },
    {
      code: '4',
      education_type: 'mbo',
      years: {},
      occupations: [{ code: '7212', kind: 'KANDIDAAT' }],
    },
  ];
  const courses = m.linkedScenarioCourses([], national, '7212', true, true);
  assert.deepEqual(
    courses.map((c) => c.code),
    ['1', '3'],
  );
  assert.equal(courses[0].kind, 'VOORSTEL');
  assert.equal(m.scenarioCourseIncluded(courses[0], '7212', {}), true);
  assert.equal(
    m.scenarioCourseIncluded(courses[0], '7212', { [`7212:${courses[0].key}`]: true }),
    false,
  );
  assert.equal(
    m.availableScenarioProfiles([{ isco_code: '7212' }], [], [national[0]]).length,
    1,
  );
});

test('microCBS requires an explicit occupation share and preserves sector uncertainty', () => {
  const stock = {
    year: 2025,
    source_code: '62090',
    original_codes: ['62090'],
    count: null,
    ages: {
      '<20': { value: null, display: '<10' },
      '20-40': { value: 103 },
      '40-65': { value: 135 },
      '65+': { value: null, display: '<10' },
    },
  };
  const outflow = { original_codes: ['62090'], outflow: { value: 40, display: '40' } };
  assert.equal(labourData.sectorLabourEstimate({ stock, outflow }, null), null);
  assert.equal(labourData.sectorLabourEstimate({ stock, outflow }, 101), null);
  assert.equal(
    labourData.sectorLabourEstimate({ stock: { ...stock, year: 2024 }, outflow }, 25),
    null,
  );
  const result = labourData.sectorLabourEstimate({ stock, outflow }, 25);
  assert.deepEqual(result, {
    stock: { lower: 59.5, upper: 64 },
    outflow: { lower: 10, upper: 10 },
    demand: { lower: 10, upper: 10 },
  });
  assert.equal(
    labourData.sectorLabourEstimate(
      { stock, outflow: { ...outflow, original_codes: ['62010'] } },
      25,
    ).demand,
    null,
  );
  assert.deepEqual(labourData.sectorLabourEstimate({ stock, outflow }, 0).stock, {
    lower: 0,
    upper: 0,
  });
});
test('replacement balance compares inflow with replacement, without subtracting outflow twice', () => {
  const result = m.calculateReplacementMarket(
    { lower: 240, upper: 250 },
    { lower: 40, upper: 50 },
    { lower: 45, upper: 45 },
    5,
    0,
  );
  assert.deepEqual(result.supply, { lower: 45, upper: 45 });
  assert.deepEqual(result.demandRange, { lower: 40, upper: 50 });
  assert.deepEqual(result.gap, { lower: -5, upper: 5 });
  assert.equal(result.balance, 'uncertain');
  assert.equal(result.replacementOnly, true);
  assert.equal(result.stableDemand, false);
  assert.equal(
    m.calculateReplacementMarket(
      { lower: 240, upper: 250 },
      { lower: 40, upper: 50 },
      { lower: 5, upper: 10 },
      5,
      0,
    ).balance,
    'shortage',
  );
  assert.equal(
    m.calculateReplacementMarket(
      { lower: 240, upper: 250 },
      { lower: 40, upper: 50 },
      { lower: 80, upper: 90 },
      5,
      0,
    ).balance,
    'surplus',
  );
  assert.equal(
    m.calculateReplacementMarket(
      { lower: 240, upper: 250 },
      null,
      { lower: 5, upper: 10 },
      5,
      0,
    ),
    null,
  );
  assert.equal(
    m.calculateReplacementMarket(
      { lower: 10, upper: 10 },
      { lower: 11, upper: 11 },
      { lower: 5, upper: 10 },
      5,
      0,
    ),
    null,
  );
});

test('bronwerkgelegenheid en uitstroom sluiten aan op de vijf scenario’s met expliciete groeiaanname', () => {
  const stock = { lower: 1000, upper: 1000 },
    outflow = { lower: 100, upper: 100 },
    inflow = { lower: 100, upper: 100 };
  const stable = m.calculateScenarioMarket(stock, outflow, inflow, 0, 5, 0);
  assert.deepEqual(stable.supply, { lower: 1000, upper: 1000 });
  assert.deepEqual(stable.demandRange, stock);
  assert.deepEqual(stable.gap, { lower: 0, upper: 0 });
  assert.equal(stable.stableDemand, true);
  assert.equal(
    m.selectScenarios(stable, high, { lower: 10, upper: 10 }, extra).main.id,
    3,
  );
  const growing = m.calculateScenarioMarket(stock, outflow, inflow, 20, 5, 0);
  assert.equal(growing.balance, 'shortage');
  assert.equal(
    m.selectScenarios(growing, high, { lower: 10, upper: 10 }, extra).main.id,
    2,
  );
  const shrinking = m.calculateScenarioMarket(stock, outflow, inflow, -20, 5, 0);
  assert.equal(shrinking.balance, 'surplus');
  assert.equal(
    m.selectScenarios(shrinking, high, { lower: 10, upper: 10 }, extra).main.id,
    1,
  );
  assert.ok(
    m
      .selectScenarios(
        stable,
        high,
        { lower: 10, upper: 10 },
        { ...extra, juniorAutomation: true },
      )
      .additional.some((scenario) => scenario.id === 4),
  );
  assert.ok(
    m
      .selectScenarios(
        shrinking,
        high,
        { lower: 10, upper: 10 },
        { ...extra, relatedConfirmed: true },
      )
      .additional.some((scenario) => scenario.id === 5),
  );
});
test('scenario balance preserves the shared startpopulation in supply and demand', () => {
  const result = m.calculateScenarioMarket(
    { lower: 1000, upper: 1200 },
    { lower: 100, upper: 110 },
    { lower: 100, upper: 110 },
    0,
    5,
    0,
  );
  assert.deepEqual(result.supply, { lower: 990, upper: 1210 });
  assert.deepEqual(result.demandRange, { lower: 1000, upper: 1200 });
  assert.deepEqual(result.gap, { lower: -10, upper: 10 });
  assert.equal(result.balance, 'balanced');
  assert.equal(
    m.calculateScenarioMarket(
      { lower: 10, upper: 10 },
      { lower: 11, upper: 11 },
      { lower: 0, upper: 0 },
      0,
      5,
      0,
    ),
    null,
  );
  assert.equal(
    m.calculateScenarioMarket(
      null,
      { lower: 1, upper: 1 },
      { lower: 0, upper: 0 },
      0,
      5,
      0,
    ),
    null,
  );
  assert.equal(
    m.calculateScenarioMarket(
      { lower: 10, upper: 10 },
      { lower: 1, upper: 1 },
      { lower: 0, upper: 0 },
      101,
      5,
      0,
    ),
    null,
  );
});

test('wijzigingen in gezamenlijke SBI-selectie werken door in alle vijf scenario’s', () => {
  const stock = [
    { original_codes: ['62010'], count: 500 },
    { original_codes: ['62020'], count: 500 },
  ];
  const outflow = [
    { original_codes: ['62010'], outflow: { value: 50 } },
    { original_codes: ['62020'], outflow: { value: 50 } },
  ];
  const all = sectorTotals.allocateSectorTotals(
    sectorTotals.selectedSectorTotals(stock, outflow),
    50,
  );
  const one = sectorTotals.allocateSectorTotals(
    sectorTotals.selectedSectorTotals([stock[0]], outflow),
    50,
  );
  assert.deepEqual(all, {
    stock: { lower: 500, upper: 500 },
    outflow: { lower: 50, upper: 50 },
  });
  assert.deepEqual(one, {
    stock: { lower: 250, upper: 250 },
    outflow: { lower: 25, upper: 25 },
  });
  const calculate = (input, growth = 0) =>
    m.calculateScenarioMarket(
      input.stock,
      input.outflow,
      { lower: 50, upper: 50 },
      growth,
      5,
      0,
    );
  const result = (market, patch = {}) =>
    m.selectScenarios(market, high, { lower: 5, upper: 5 }, { ...extra, ...patch });
  assert.equal(result(calculate(all)).main.id, 3);
  assert.equal(result(calculate(one)).main.id, 1);
  assert.equal(result(calculate(all, 100)).main.id, 2);
  assert.ok(
    result(calculate(all), { juniorAutomation: true }).additional.some(
      (scenario) => scenario.id === 4,
    ),
  );
  assert.ok(
    result(calculate(one), { relatedConfirmed: true }).additional.some(
      (scenario) => scenario.id === 5,
    ),
  );
  assert.equal(
    sectorTotals.allocateSectorTotals(
      sectorTotals.selectedSectorTotals(stock, outflow),
      null,
    ),
    null,
  );
  const missing = sectorTotals.allocateSectorTotals(
    sectorTotals.selectedSectorTotals(stock, [outflow[0]]),
    50,
  );
  assert.equal(missing.outflow, null);
  assert.equal(
    m.calculateScenarioMarket(
      missing.stock,
      missing.outflow,
      { lower: 50, upper: 50 },
      0,
      5,
      0,
    ),
    null,
  );
});
test('scenarioresultaten tonen hoofdscenario, aanvullende scenario’s en ontbrekende invoer', () => {
  const market = m.calculateScenarioMarket(
    { lower: 1000, upper: 1000 },
    { lower: 100, upper: 100 },
    { lower: 100, upper: 100 },
    0,
    5,
    0,
  );
  const scenarios = m.selectScenarios(
    market,
    high,
    { lower: 10, upper: 10 },
    { ...extra, juniorAutomation: true },
  );
  const html = renderToStaticMarkup(
    React.createElement(ScenarioResults, {
      market,
      inflow: { lower: 100, upper: 100 },
      outflow: { lower: 100, upper: 100 },
      stock: { lower: 1000, upper: 1000 },
      ai: high,
      scenarios,
      reason: '',
    }),
  );
  assert.match(
    html,
    /id="scenario-result-title">Transformatie zonder groot banenverlies/,
  );
  assert.match(html, /Aanvullend: De startersparadox/);
  assert.match(html, /Wat betekenen deze ontwikkelingen voor het beroep/);
  assert.match(html, /class="scenario-result-callout"/);
  assert.doesNotMatch(html, /class="scenario-methodology-link"/);
  assert.ok(
    html.indexOf('scenario-result-callout') < html.indexOf('scenario-balance-summary'),
  );
  assert.ok(html.indexOf('scenario-result-notes') > html.indexOf('Wat kun je doen?'));

  assert.match(html, /Alle vijf scenario’s en voorwaarden/);
  assert.match(html, /<dt>Verwachte instroom in 2035<\/dt>/);
  assert.match(html, /<dt>Verwachte uitstroom in 2035<\/dt>/);
  assert.doesNotMatch(html, /Hoe volgt de balans uit instroom en uitstroom/);
  const empty = renderToStaticMarkup(
    React.createElement(ScenarioResults, {
      market: null,
      ai: high,
      scenarios: null,
      reason: 'Vul eerst het beroepsaandeel in.',
    }),
  );
  assert.match(empty, /Vul eerst het beroepsaandeel in/);
  assert.match(empty, /id="scenario-result-title">Nog niet berekend/);
});

test('SBI-trend telt alleen identieke bronpopulaties op en bewaart ontbrekende jaren', async () => {
  const { selectedSectorTrend, sectorAnnualGrowth } = await import(
    new URL('sectorTrend.mjs', cache)
  );
  const record = (year, codes, count) => ({ year, original_codes: codes, count });
  const selected = [record(2025, ['01110'], 120), record(2025, ['01120', '01130'], 60)];
  const history = [
    record(2023, ['01110'], 100),
    record(2023, ['01130', '01120'], 50),
    record(2024, ['01110'], 110),
    record(2024, ['01120'], 55),
    ...selected,
  ];
  const points = selectedSectorTrend(selected, history);
  assert.deepEqual(points, [
    { year: 2023, stock: { lower: 150, upper: 150 } },
    { year: 2024, stock: null },
    { year: 2025, stock: { lower: 180, upper: 180 } },
  ]);
  assert.ok(
    Math.abs(sectorAnnualGrowth(points).value - (Math.sqrt(1.2) - 1) * 100) < 1e-10,
  );
  assert.equal(
    selectedSectorTrend(selected, [...history, record(2025, ['01110'], 120)]).at(-1)
      .stock,
    null,
  );
  assert.equal(selectedSectorTrend([], history)[0].stock, null);
  assert.equal(
    sectorAnnualGrowth([{ year: 2025, stock: { lower: 0, upper: 9 } }]),
    null,
  );
});
test('historische groei gebruikt bandbreedtes zonder nulvoorraden als groei te interpreteren', async () => {
  const { sectorAnnualGrowth, projectedSectorTrend } = await import(
    new URL('sectorTrend.mjs', cache)
  );
  const trend = sectorAnnualGrowth([
    { year: 2020, stock: { lower: 90, upper: 100 } },
    { year: 2025, stock: { lower: 100, upper: 120 } },
  ]);
  assert.equal(trend.lower, 0);
  assert.ok(trend.value > 0 && trend.value < trend.upper);
  assert.equal(
    sectorAnnualGrowth([
      { year: 2020, stock: { lower: 0, upper: 9 } },
      { year: 2025, stock: { lower: 100, upper: 120 } },
    ]),
    null,
  );
  assert.equal(
    projectedSectorTrend({ lower: 100, upper: 110 }, 0).at(-1).stock.upper,
    110,
  );
  assert.deepEqual(projectedSectorTrend(null, 2), []);
});
test('jaarlijkse groei wordt tien keer samengesteld en uitstroom eenmaal van beroepsvoorraad afgetrokken', async () => {
  const { projectedSectorTrend } = await import(new URL('sectorTrend.mjs', cache));
  const stock = { lower: 1000, upper: 1100 },
    outflow = { lower: 100, upper: 109 },
    inflow = { lower: 200, upper: 220 };
  for (const rate of [-2, 0, 2, 10]) {
    const result = m.calculateScenarioMarket(
      stock,
      outflow,
      inflow,
      rate,
      5,
      0,
      'annual',
    );
    assert.ok(result);
    assert.deepEqual(result.supply, { lower: 1091, upper: 1220 });
    assert.ok(
      Math.abs(result.demandRange.lower - 1000 * (1 + rate / 100) ** 10) < 1e-8,
    );
    assert.deepEqual(
      projectedSectorTrend(stock, rate).at(-1).stock,
      result.demandRange,
    );
  }
  const allocated = sectorTotals.allocateSectorTotals({ stock, outflow }, 25);
  const result = m.calculateScenarioMarket(
    allocated.stock,
    allocated.outflow,
    inflow,
    2,
    5,
    0,
    'annual',
  );
  assert.equal(result.outflow, 25);
  assert.equal(result.supply.lower, 250 - 109 * 0.25 + 200);
  assert.ok(Math.abs(result.demand - 250 * 1.02 ** 10) < 1e-8);
});

test('ontbrekende SBI-uitstroom kan met eigen invoer worden aangevuld zonder bronbandbreedtes te overschrijven', () => {
  const totals = { stock: { lower: 1000, upper: 1009 }, outflow: null };
  assert.deepEqual(sectorTotals.completeScenarioSectorTotals(totals, {}), totals);
  for (const value of ['', ' ', '-1', 'NaN', 'Infinity', '1e3', '10abc'])
    assert.equal(
      sectorTotals.completeScenarioSectorTotals(totals, { outflow: value }).outflow,
      null,
    );
  assert.deepEqual(
    sectorTotals.completeScenarioSectorTotals(totals, { outflow: '0' }).outflow,
    { lower: 0, upper: 0 },
  );
  const completed = sectorTotals.completeScenarioSectorTotals(totals, {
    outflow: '100,5',
  });
  assert.deepEqual(completed, {
    stock: totals.stock,
    outflow: { lower: 100.5, upper: 100.5 },
  });
  assert.equal(totals.outflow, null);
  const actual = { stock: totals.stock, outflow: { lower: 100, upper: 109 } };
  assert.deepEqual(
    sectorTotals.completeScenarioSectorTotals(actual, { outflow: '900' }),
    actual,
  );
});

test('eigen uitstroom bij ontbrekende brondekking herstelt alle vijf scenario’s met hetzelfde beroepsaandeel', () => {
  const source = { stock: { lower: 1000, upper: 1000 }, outflow: null };
  const resolved = sectorTotals.completeScenarioSectorTotals(source, {
    outflow: '100',
  });
  const allocated = sectorTotals.allocateSectorTotals(resolved, 50);
  assert.deepEqual(allocated, {
    stock: { lower: 500, upper: 500 },
    outflow: { lower: 50, upper: 50 },
  });
  const calculate = (inflow, growth = 0) =>
    m.calculateScenarioMarket(
      allocated.stock,
      allocated.outflow,
      { lower: inflow, upper: inflow },
      growth,
      5,
      0,
      'annual',
    );
  const select = (market, patch = {}) =>
    m.selectScenarios(market, high, { lower: 5, upper: 5 }, { ...extra, ...patch });
  assert.equal(select(calculate(200)).main.id, 1);
  assert.equal(select(calculate(50, 10)).main.id, 2);
  assert.equal(select(calculate(50)).main.id, 3);
  assert.ok(
    select(calculate(50), { juniorAutomation: true }).additional.some(
      (row) => row.id === 4,
    ),
  );
  assert.ok(
    select(calculate(200), { relatedConfirmed: true }).additional.some(
      (row) => row.id === 5,
    ),
  );
  const market = calculate(50);
  const scenarios = select(market);
  const html = renderToStaticMarkup(
    React.createElement(ScenarioResults, {
      market,
      inflow: { lower: 50, upper: 50 },
      outflow: allocated.outflow,
      stock: allocated.stock,
      ai: high,
      scenarios,
      reason: '',
      ownOutflow: true,
    }),
  );
  assert.match(html, /De uitstroom is je eigen raming/);
  assert.doesNotMatch(html, /Nog niet berekend/);
});

test('de eerder blokkerende selectie uit de werkelijke CSV-bron blijft berekenbaar met een eigen uitstroomraming', async () => {
  const data = JSON.parse(
    await fs.readFile(
      new URL('../public/data/atlas/microcbs_werkgelegenheid.json', import.meta.url),
    ),
  );
  const stock = data.records.filter((row) => row.year === 2025);
  const outflow = data.records.filter((row) => row.outflow);
  const row = stock.find(
    (row) => sectorTotals.selectedSectorTotals([row], outflow).outflow === null,
  );
  assert.ok(row, 'De bron bevat populaties met onvolledige uitstroomdekking');
  const source = sectorTotals.selectedSectorTotals([row], outflow);
  assert.equal(source.outflow, null);
  const completed = sectorTotals.completeScenarioSectorTotals(source, {
    outflow: String(Math.floor(source.stock.lower / 10)),
  });
  const input = sectorTotals.allocateSectorTotals(completed, 25);
  assert.ok(
    m.calculateScenarioMarket(
      input.stock,
      input.outflow,
      { lower: 10, upper: 19 },
      0,
      5,
      0,
      'annual',
    ),
  );
  assert.deepEqual(completed.stock, source.stock);
  assert.equal(source.outflow, null);
});

test('een ontbrekende opleidingsbijdrage blokkeert de zichtbare instroom niet voor de scenariobalans', async () => {
  const projection = Array.from({ length: m.END_YEAR - m.START_YEAR + 1 }, (_, i) => ({
    year: m.START_YEAR + i,
    graduates: { lower: 10, upper: 19 },
    inflow: { lower: 5, upper: 9 },
  }));
  const input = m.scenarioInflowTotals([
    { included: true, projection, projectionComplete: true },
    { included: true, projection: null, projectionComplete: false },
    { included: false, projection: null, projectionComplete: false },
  ]);
  assert.deepEqual(input.points, m.aggregateProjections([projection]));
  assert.deepEqual(input.cumulative, { lower: 55, upper: 99 });
  assert.equal(input.missingCount, 1);
  const market = m.calculateScenarioMarket(
    { lower: 500, upper: 509 },
    { lower: 150, upper: 159 },
    input.cumulative,
    0,
    5,
    0,
    'annual',
  );
  assert.ok(market);
  const scenarios = m.selectScenarios(market, high, input.points.at(-1).inflow, extra);
  assert.equal(scenarios.main.id, 2);
  const html = renderToStaticMarkup(
    React.createElement(ScenarioResults, {
      market,
      inflow: input.cumulative,
      outflow: { lower: 150, upper: 159 },
      stock: { lower: 500, upper: 509 },
      ai: high,
      scenarios,
      reason: '',
    }),
  );
  assert.doesNotMatch(html, /nog instroomgegevens/);
  const { MissingInflowNotice } = await import(new URL('ScenarioResults.mjs', cache));
  const notice = renderToStaticMarkup(
    React.createElement(MissingInflowNotice, { count: input.missingCount }),
  );
  assert.match(notice, /Bij 1 opleiding ontbreken/);
  assert.doesNotMatch(html, /Nog niet berekend/);
  assert.equal(
    m.scenarioInflowTotals([
      { included: true, projection: null, projectionComplete: false },
    ]).cumulative,
    null,
  );
});

test('uitstroombalken tonen 2025 en 2035 per SBI met hetzelfde beroepsaandeel als de KPI’s', async () => {
  const row = {
    id: 'software',
    source_code: '62010',
    original_codes: ['62010'],
    label: 'Software',
    count: 100,
  };
  const outflow = [{ original_codes: ['62010'], outflow: { value: 20 } }];
  const [bar] = sectorTotals.sectorOutflowBars([row], outflow, 25);
  assert.deepEqual(bar.stock, { lower: 25, upper: 25 });
  assert.deepEqual(bar.outflow, { lower: 5, upper: 5 });
  assert.deepEqual(bar.percentage, { lower: 20, upper: 20 });
  const { ScenarioEmploymentChart } = await import(
    new URL('ScenarioEmploymentChart.mjs', cache)
  );
  const html = renderToStaticMarkup(
    React.createElement(ScenarioEmploymentChart, {
      rows: [row],
      allOutflow: outflow,
      professionShare: 25,
      total: { stock: bar.stock, outflow: bar.outflow },
    }),
  );
  assert.match(html, /5 uitstroom \(20%\)/);
  assert.match(html, /25 werkenden/);
  assert.doesNotMatch(html, /<figcaption/);
  assert.equal(
    renderToStaticMarkup(
      React.createElement(ScenarioEmploymentChart, {
        rows: [row],
        allOutflow: outflow,
        professionShare: null,
        total: null,
      }),
    ),
    '',
  );

  assert.doesNotMatch(html, /doorgetrokken|2026|recharts/);
  assert.deepEqual(
    sectorTotals.outflowPercentage(
      { lower: 100, upper: 109 },
      { lower: 20, upper: 29 },
    ),
    { lower: 2000 / 109, upper: 29 },
  );
  assert.equal(
    sectorTotals.outflowPercentage({ lower: 0, upper: 0 }, { lower: 0, upper: 0 }),
    null,
  );
  assert.equal(
    sectorTotals.outflowPercentage({ lower: 10, upper: 10 }, { lower: 20, upper: 20 }),
    null,
  );
  assert.equal(sectorTotals.sectorOutflowBars([row], outflow, null)[0].stock, null);
});

test('een samengevoegde of eigen uitstroomraming wordt niet als afzonderlijke SBI-uitstroom getekend', async () => {
  const rows = [
    {
      id: 'a',
      source_code: '62010',
      original_codes: ['62010'],
      label: 'Software',
      count: 100,
    },
    {
      id: 'b',
      source_code: '62020',
      original_codes: ['62020'],
      label: 'Advies',
      count: 100,
    },
  ];
  const outflow = [{ original_codes: ['62010', '62020'], outflow: { value: 20 } }];
  const bars = sectorTotals.sectorOutflowBars(rows, outflow, 50);
  assert.ok(bars.every((bar) => bar.outflow === null && bar.percentage === null));
  const { ScenarioEmploymentChart } = await import(
    new URL('ScenarioEmploymentChart.mjs', cache)
  );
  const html = renderToStaticMarkup(
    React.createElement(ScenarioEmploymentChart, {
      rows,
      allOutflow: [],
      professionShare: 50,
      total: { stock: { lower: 100, upper: 100 }, outflow: { lower: 10, upper: 10 } },
      ownOutflow: true,
    }),
  );
  assert.equal((html.match(/Uitstroom niet beschikbaar/g) ?? []).length, 2);
  assert.match(html, /De eigen uitstroomraming staat alleen bij het totaal/);
  assert.match(html, /10 uitstroom \(10%\)/);
});

test('KPI start met de bronstand en schakelt alleen bij eigen groei naar de raming voor 2035', () => {
  const stock = { lower: 100, upper: 109 };
  assert.deepEqual(sectorTotals.scenarioStockKpi(stock, ''), {
    label: 'Werkenden in 2025',
    value: stock,
  });
  const projected = sectorTotals.scenarioStockKpi(stock, '10');
  assert.equal(projected.label, 'Geraamde werkenden in 2035');
  assert.equal(projected.value.lower, 100 * 1.1 ** 10);
  assert.equal(projected.value.upper, 109 * 1.1 ** 10);
  assert.deepEqual(sectorTotals.scenarioStockKpi(stock, '0').value, stock);
  for (const growth of ['-101', '101', 'NaN', ' '])
    assert.equal(sectorTotals.scenarioStockKpi(stock, growth).value, null);
  assert.deepEqual(stock, { lower: 100, upper: 109 });
});

test('gecontroleerde mbo-koppelingen blijven standaard actief in de scenario’s', () => {
  const course = {
    key: 'mbo:27145',
    code: '27145',
    name: 'Mbo-Verpleegkundige',
    type: 'mbo',
    kind: 'INHOUDELIJK',
    occupations: ['3221'],
    years: {},
  };
  const routes = m.linkedScenarioCourses(
    [],
    [
      {
        code: '27145',
        education_type: 'mbo',
        name: 'Mbo-Verpleegkundige',
        years: {},
        occupations: [{ code: '3221', kind: 'INHOUDELIJK' }],
      },
    ],
    '3221',
    true,
  );
  assert.equal(routes.length, 1);
  assert.equal(routes[0].kind, 'INHOUDELIJK');
  assert.equal(m.scenarioCourseIncluded(course, '3221', {}), true);
  assert.equal(
    m.scenarioCourseIncluded(course, '3221', { '3221:mbo:27145': true }),
    false,
  );
});

test('volledige standaardberekening vereist uitstroomdekking en bekende werkenden uit dezelfde bronselectie', async () => {
  const { knownScenarioEmploymentSources } = await import(
    new URL('sectorTotals.mjs', cache)
  );
  const activities = [{ code: '62', version: 'SBI 2008' }];
  const stock = {
    id: 'stock',
    year: 2025,
    codes: ['6201', '6202'],
    original_codes: ['62010', '62020'],
    grouped: true,
    source_code: '62_overig',
    count: 100,
  };
  const outflow = {
    id: 'outflow',
    codes: ['6201', '6202'],
    original_codes: ['62010', '62020'],
    grouped: true,
    source_code: '62_overig',
    outflow: { value: 20, display: '20' },
  };
  assert.equal(knownScenarioEmploymentSources(activities, [stock, outflow]), true);
  assert.equal(knownScenarioEmploymentSources(activities, [stock]), false);
  assert.equal(knownScenarioEmploymentSources(activities, [outflow]), false);
  assert.equal(knownScenarioEmploymentSources(activities, []), false);
  assert.equal(
    knownScenarioEmploymentSources(activities, [
      stock,
      { ...outflow, outflow: { value: 101, display: '101' } },
    ]),
    false,
  );
  const partlyCovered = { ...outflow, original_codes: ['62010'], codes: ['6201'] };
  assert.equal(
    knownScenarioEmploymentSources(activities, [stock, partlyCovered]),
    false,
  );
  assert.equal(
    knownScenarioEmploymentSources(activities, [
      stock,
      { ...outflow, outflow: { value: null, display: '<10' } },
    ]),
    true,
  );
  assert.equal(
    knownScenarioEmploymentSources(activities, [
      stock,
      { ...outflow, outflow: { value: 0, display: '0' } },
    ]),
    true,
  );
  assert.equal(
    knownScenarioEmploymentSources(activities, [
      stock,
      { ...outflow, outflow: { value: null, display: 'onbekend' } },
    ]),
    false,
  );
  assert.equal(
    knownScenarioEmploymentSources(
      [{ code: '86', version: 'SBI 2008' }],
      [stock, outflow],
    ),
    false,
  );
  assert.equal(
    knownScenarioEmploymentSources(
      [{ code: '62', version: 'SBI 2025' }],
      [stock, outflow],
    ),
    false,
  );
});

test('controle van de standaardinstroom bewaart ontbrekende aannames, nul en bandbreedtes', async () => {
  const { knownScenarioGraduateSources } = await import(
    new URL('scenarioAvailability.mjs', cache)
  );
  const first = { year: 2021, lower: 10, upper: 10 };
  const latest = { year: 2024, lower: 14, upper: 18 };
  const outside = { year: 2024, lower: 30, upper: 34 };
  assert.equal(knownScenarioGraduateSources(latest, first, outside, first), true);
  assert.equal(knownScenarioGraduateSources(null, first, outside, first), false);
  assert.equal(knownScenarioGraduateSources(latest, null, outside, first), false);
  assert.equal(knownScenarioGraduateSources(latest, first, null, first), false);
  const zero = { year: 2024, lower: 0, upper: 0 };
  assert.equal(knownScenarioGraduateSources(zero, null, zero, null), true);
});

test('beroepskeuze toont beschikbare brongegevens ook zonder uitstroom of AI-score', async () => {
  const { scenarioProfileSelectable } = await import(
    new URL('scenarioAvailability.mjs', cache)
  );
  const profile = {
    cbs_relevance: null,
    map_exposure: null,
    ai_complementarity: { value: null },
  };
  const stock = { year: 2025, count: 100 };
  assert.equal(scenarioProfileSelectable(profile, 1, [stock]), true);
  assert.equal(scenarioProfileSelectable(profile, 1, []), false);
  assert.equal(scenarioProfileSelectable(profile, 0, [stock]), false);
  assert.equal(
    scenarioProfileSelectable(
      { cbs_relevance: { note: 'Geen concrete beroepsgroep' } },
      1,
      [stock],
    ),
    false,
  );
  assert.equal(
    scenarioProfileSelectable(profile, 1, [{ ...stock, year: 2024 }]),
    false,
  );
  assert.equal(scenarioProfileSelectable(profile, 1, [{ year: 2025 }]), false);
  assert.equal(scenarioProfileSelectable(profile, 1, [{ year: 2025, count: 0 }]), true);
  assert.equal(
    scenarioProfileSelectable(profile, 1, [
      {
        year: 2025,
        ages: Object.fromEntries(
          ['<20', '20-40', '40-65', '65+'].map((age) => [
            age,
            { value: null, display: '<10' },
          ]),
        ),
      },
    ]),
    true,
  );
  // Selecting a profile does not invent the missing outflow or enable a balance.
  assert.equal(
    m.calculateScenarioMarket(
      { lower: 100, upper: 100 },
      null,
      { lower: 10, upper: 10 },
      0,
      5,
      0,
      'annual',
    ),
    null,
  );
});

test('scenario slaat werkenden zonder vergelijkbare uitstroom over en bewaart gezamenlijke bronpopulaties', () => {
  const stock = (id, codes, count = 100) => ({
    id,
    original_codes: codes,
    count,
    year: 2025,
  });
  const outflow = (id, codes, value = 10) => ({
    id,
    original_codes: codes,
    outflow: { value, display: String(value) },
  });
  const a = stock('a', ['a']),
    b = stock('b', ['b']),
    c = stock('c', ['c']);
  const available = sectorTotals.matchingScenarioSectorGroups(
    [a, b],
    [outflow('oa', ['a'])],
  );
  assert.deepEqual(available.rows, [a]);
  assert.equal(available.excludedCount, 1);
  assert.deepEqual(
    sectorTotals.selectedSectorTotals(available.rows, [outflow('oa', ['a'])]),
    {
      stock: { lower: 100, upper: 100 },
      outflow: { lower: 10, upper: 10 },
    },
  );
  const shared = outflow('oab', ['a', 'b'], 20);
  const grouped = sectorTotals.matchingScenarioSectorGroups([a, b, c], [shared]);
  assert.deepEqual(grouped.rows, [a, b]);
  assert.deepEqual(grouped.groups, [[a, b]]);
  assert.deepEqual(sectorTotals.selectedSectorTotals(grouped.rows, [shared]), {
    stock: { lower: 200, upper: 200 },
    outflow: { lower: 20, upper: 20 },
  });
  assert.equal(sectorTotals.matchingScenarioSectorGroups([a], [shared]).rows.length, 0);
  // Een gelijknamige restgroep met andere leden is geen volledige dekking.
  assert.equal(
    sectorTotals.matchingScenarioSectorGroups(
      [stock('same_name', ['a', 'b'])],
      [outflow('same_name', ['a'])],
    ).rows.length,
    0,
  );
  // Na het verwijderen van een onvolledige groep kan ook een gedeelde raming vervallen.
  assert.equal(
    sectorTotals.matchingScenarioSectorGroups(
      [stock('ab', ['a', 'b']), c],
      [outflow('oac', ['a', 'c'])],
    ).rows.length,
    0,
  );
  assert.equal(sectorTotals.matchingScenarioSectorGroups([a], []).rows.length, 0);
  assert.equal(
    sectorTotals.matchingScenarioSectorGroups([a], [outflow('missing', ['a'], null)])
      .rows.length,
    0,
  );
  const suppressed = outflow('small', ['a'], null);
  suppressed.outflow.display = '<10';
  assert.deepEqual(sectorTotals.matchingScenarioSectorGroups([a], [suppressed]).rows, [
    a,
  ]);
  assert.deepEqual(
    sectorTotals.matchingScenarioSectorGroups([a], [outflow('zero', ['a'], 0)]).rows,
    [a],
  );
});

test('zichtbare berekening verklaart tekort door groei en overschot bij afname met dezelfde modelwaarden', async () => {
  const { ScenarioCalculation } = await import(new URL('ScenarioResults.mjs', cache));
  const stock = { lower: 1000, upper: 1000 };
  const outflow = { lower: 200, upper: 200 };
  const inflow = { lower: 100, upper: 100 };
  const annualGrowth = (2 ** (1 / 10) - 1) * 100;
  const shortage = m.calculateScenarioMarket(
    stock,
    outflow,
    inflow,
    annualGrowth,
    5,
    0,
    'annual',
  );
  assert.deepEqual(shortage.stockRange, stock);
  assert.ok(Math.abs(shortage.demandChangeRange.lower - 1000) < 1e-8);
  const html = renderToStaticMarkup(
    React.createElement(ScenarioCalculation, {
      market: shortage,
      inflow,
      outflow,
      annualGrowth,
    }),
  );
  assert.match(html, /Hoe ontstaat dit tekort/);
  assert.match(
    html,
    /<details class="scenario-calculation-details"><summary>Meer over de berekening/,
  );
  assert.match(html, /De getoonde aantallen zijn afgerond/);
  assert.match(html, /Benodigde werkenden in 2035/);
  assert.doesNotMatch(html, /<thead/);
  assert.match(html, /Extra benodigde werkenden/);
  assert.match(html, /samengesteld over tien jaar/);
  assert.match(html, /Mogelijk tekort<\/th><td>1.100<\/td>/);
  assert.match(html, /Instroom en uitstroom zijn cumulatieve aantallen/);
  assert.ok(
    html.indexOf('Uitstroom tot 2035') < html.indexOf('Extra benodigde werkenden'),
  );
  assert.ok(
    html.indexOf('Extra benodigde werkenden') < html.indexOf('Instroom tot 2035'),
  );
  const rate = (0.5 ** (1 / 10) - 1) * 100;
  const surplus = m.calculateScenarioMarket(
    stock,
    outflow,
    inflow,
    rate,
    5,
    0,
    'annual',
  );
  const declining = renderToStaticMarkup(
    React.createElement(ScenarioCalculation, {
      market: surplus,
      inflow,
      outflow,
      annualGrowth: rate,
    }),
  );
  assert.match(declining, /Hoe ontstaat dit overschot/);
  assert.match(
    declining,
    /Minder benodigde werkenden<\/th><td><span class="scenario-calculation-sign">\+<\/span>500/,
  );
  assert.match(declining, /Mogelijk overschot<\/th><td>400<\/td>/);
});

test('berekening bij nul groei bewaart bronbandbreedtes en toont geen negatieve nul', async () => {
  const { ScenarioCalculation } = await import(new URL('ScenarioResults.mjs', cache));
  const stock = { lower: 1000, upper: 1100 };
  const outflow = { lower: 743, upper: 743 };
  const inflow = { lower: 711, upper: 757 };
  const market = m.calculateScenarioMarket(stock, outflow, inflow, 0, 5, 0, 'annual');
  assert.deepEqual(market.demandChangeRange, { lower: 0, upper: 0 });
  assert.deepEqual(market.gap, { lower: -32, upper: 14 });
  const html = renderToStaticMarkup(
    React.createElement(ScenarioCalculation, {
      market,
      inflow,
      outflow,
      annualGrowth: 0,
    }),
  );
  assert.match(
    html,
    /Extra benodigde werkenden<\/th><td><span class="scenario-calculation-sign"><\/span>0/,
  );
  assert.match(html, /711–757/);
  assert.match(html, /Hoe ontstaat deze balans/);
  const missing = renderToStaticMarkup(
    React.createElement(ScenarioCalculation, {
      market,
      inflow: null,
      outflow,
      annualGrowth: 0,
    }),
  );
  assert.equal(missing, '');
});

test('scenario zonder marge onderscheidt kleine tekorten, overschotten, exact evenwicht en onzekerheid', () => {
  const calculate = (inflow, growth = 0) =>
    m.calculateScenarioMarket(
      { lower: 1000, upper: 1000 },
      { lower: 100, upper: 100 },
      inflow,
      growth,
      0,
      0,
      'annual',
    );
  const shortage = calculate({ lower: 99, upper: 99 });
  assert.equal(shortage.balance, 'shortage');
  assert.equal(shortage.tolerance, 0);
  assert.equal(presentation.scenarioBalanceDisplay(shortage).label, 'Mogelijk tekort');
  const surplus = calculate({ lower: 101, upper: 101 });
  assert.equal(surplus.balance, 'surplus');
  const balanced = calculate({ lower: 100, upper: 100 });
  assert.equal(balanced.balance, 'balanced');
  assert.equal(presentation.scenarioBalanceDisplay(balanced).label, 'In evenwicht');
  for (const inflow of [
    { lower: 99, upper: 101 },
    { lower: 100, upper: 101 },
    { lower: 99, upper: 100 },
  ])
    assert.equal(calculate(inflow).balance, 'uncertain');
  const growing = calculate({ lower: 100, upper: 100 }, 0.01);
  assert.equal(growing.balance, 'shortage');
  assert.equal(growing.stableDemand, false);
  assert.equal(
    m.selectScenarios(growing, high, { lower: 10, upper: 10 }, extra).main.id,
    2,
  );
  const fractional = calculate({ lower: 99.5, upper: 99.5 });
  assert.equal(fractional.balance, 'shortage');
  const html = renderToStaticMarkup(
    React.createElement(ScenarioResults, {
      market: fractional,
      inflow: { lower: 99.5, upper: 99.5 },
      outflow: { lower: 100, upper: 100 },
      annualGrowth: 0,
      ai: null,
      scenarios: null,
      reason: '',
    }),
  );
  assert.match(html, /Mogelijk tekort/);
  assert.equal((html.match(/minder dan 1/g) ?? []).length, 2);
});
