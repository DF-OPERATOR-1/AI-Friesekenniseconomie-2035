import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import ts from 'typescript';

const source = await fs.readFile(
  new URL('../src/components/restStudents2035.ts', import.meta.url),
  'utf8',
);
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const m = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`
);
const count = (lower, upper = lower) => ({
  lower,
  upper,
  status: 'test',
  source_cells: 1,
});

test('student stock grows from the DUO year and Friesland share applies once', () => {
  const baseline = { year: 2025, lower: 100, upper: 104 };
  const result = m.projectRestStudents(baseline, 10, 20);
  assert.equal(result.length, 11);
  assert.equal(result.at(-1).year, 2035);
  assert.equal(result.at(-1).students.lower, 100 * 1.1 ** 10);
  assert.equal(result.at(-1).potential.upper, (104 * 1.1 ** 10 * 20) / 100);
  assert.equal(m.projectRestStudents(baseline, 0, 0).at(-1).potential.lower, 0);
  assert.equal(m.projectRestStudents(baseline, -100, 100).at(-1).students.upper, 0);
  assert.equal(m.projectRestStudents(baseline, 0, 101), null);
  assert.equal(m.projectRestStudents(baseline, -101, 20), null);
  assert.equal(m.projectRestStudents({ ...baseline, year: 2030 }, 0, 20), null);
});

test('only the exact linked course codes contribute, never the education-level total', () => {
  const data = {
    levels: {
      mbo: {
        years: { 2025: count(999999) },
        courses: [
          { code: '001', years: { 2025: count(100, 104) } },
          { code: '002', years: { 2025: count(200) } },
          { code: '003', years: { 2025: count(null) } },
        ],
      },
    },
  };
  assert.deepEqual(m.restCourseBaseline(data, { type: 'mbo', code: '001' }), {
    year: 2025,
    lower: 100,
    upper: 104,
  });
  assert.equal(m.restCourseBaseline(data, { type: 'mbo', code: '003' }), null);
  assert.equal(m.restCourseBaseline(data, { type: 'mbo', code: '004' }), null);
  assert.deepEqual(
    m.restCourseBaseline(data, {
      type: 'mbo',
      code: '002',
      countCodes: ['001', '002'],
      countPeriods: [
        { code: '001', start: '20200101', end: '20250101' },
        { code: '002', start: '20250101', end: '0' },
      ],
    }),
    { year: 2025, lower: 200, upper: 200 },
  );
});

test('student assumptions are placed inside the existing education inflow block', async () => {
  const source = await fs.readFile(
    new URL('../src/components/ScenarioExplorer.tsx', import.meta.url),
    'utf8',
  );
  const start = source.indexOf('<h3>Instroom vanuit studie</h3>');
  const end = source.indexOf('Uitstroom vanuit het aantal werkenden');
  assert.ok(start >= 0 && end > start);
  const block = source.slice(start, end);
  assert.equal((block.match(/Jaarlijkse groei of afname \(%\)/g) ?? []).length, 2);
  assert.ok(!source.includes('Volg trend per opleiding'));
  assert.ok(source.includes('Herstel historische groei'));
  assert.ok(block.includes('label="Aandeel dat naar Fryslân komt"'));
  assert.ok(block.includes('Afgestudeerden buiten Fryslân'));
  assert.ok(!source.includes('<RestStudentsScenario'));
});

test('annual trend uses four years, supports decline and does not fabricate zero-start growth', () => {
  const first = { year: 2021, lower: 100, upper: 100 };
  const last = { year: 2025, lower: 146.41, upper: 146.41 };
  assert.ok(Math.abs(m.studentTrendGrowth(first, last).value - 10) < 1e-10);
  assert.ok(
    m.studentTrendGrowth(last, { year: 2029, lower: 100, upper: 100 }).value < 0,
  );
  assert.equal(m.studentTrendGrowth({ ...first, lower: 0 }, last), null);
  assert.equal(m.studentTrendGrowth(null, last), null);
  const suppressed = m.studentTrendGrowth(first, { ...last, lower: 140, upper: 150 });
  assert.ok(suppressed.lower < suppressed.value && suppressed.value < suppressed.upper);
});

test('top three includes only positive valid growth and keeps the input untouched', () => {
  const rows = [
    { name: 'A', trend: { value: 2 } },
    { name: 'B', trend: null },
    { name: 'C', trend: { value: -3 } },
    { name: 'D', trend: { value: 20 } },
    { name: 'E', trend: { value: 8 } },
    { name: 'F', trend: { value: 4 } },
  ];
  assert.deepEqual(
    m.topStudentGrowth(rows).map((row) => row.name),
    ['D', 'E', 'F'],
  );
  assert.equal(rows[0].name, 'A');
});

test('local and external students have distinct controls and per-course growth', async () => {
  const source = await fs.readFile(
    new URL('../src/components/ScenarioExplorer.tsx', import.meta.url),
    'utf8',
  );
  assert.ok(
    source.indexOf('<h4>Afgestudeerden in Fryslân</h4>') <
      source.indexOf('<h4>Afgestudeerden buiten Fryslân</h4>'),
  );
  assert.ok(source.includes('label="Aandeel dat naar Fryslân komt"'));
  assert.ok(!source.includes('label="Aandeel dat naar Fryslân komt in 2035"'));
  assert.ok(source.includes('studentTrendGrowth(localFirst, localStudents)'));
  assert.ok(source.includes('Groei in Fryslân (%)'));
  assert.ok(source.includes('Groei buiten Fryslân (%)'));
});
