"""Controleer de gepubliceerde selectie, niet alleen de modelscore."""
import json
from pathlib import Path
import unittest
from research.pipeline.imports.mbo_link_validation import (
    build_validated_mbo_matches, candidate_reasons, validation_index, load_mbo_snapshot, MBO_SNAPSHOT,
)

ROOT = Path(__file__).resolve().parents[1]


class MboContentValidationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.courses = json.loads((ROOT / 'website/public/data/atlas/opleidingen.json').read_text())
        cls.result = build_validated_mbo_matches(ROOT, cls.courses)

    def test_high_score_cannot_override_wrong_isco_missing_work_or_wrong_role(self):
        config = json.loads((ROOT / 'research/pipeline/config/mbo_esco_quality.json').read_text())
        policy = dict(minimum_description=.72, minimum_work=.78)
        course = dict(name='Keukenmonteur', description='Monteert kasten en werkbladen volgens bouwtekeningen.', context={})
        job = dict(name='Keukenhulp', description='Wast potten en pannen af en bereidt maaltijden.', isco='9412')
        candidate = dict(isco='9412', score=.99, components=dict(description=.99, tasks=.99), work_evidence=[])
        reasons = candidate_reasons(candidate, course, job, config, policy)
        self.assertIn('werkcontext of verantwoordelijkheden sluiten niet aan', reasons)
        self.assertIn('vergelijkbare bronpassages ontbreken', reasons)
        candidate['isco']='7126'
        self.assertIn('beroepsidentificatie of ISCO wijkt af van bron', candidate_reasons(candidate, course, job, config, policy))

    @unittest.skipUnless((ROOT/'data/raw/competentnl/mbo.csv').is_file(), 'Volledige lokale bronset vereist')
    def test_only_checked_relations_are_published_and_wrong_roles_are_excluded(self):
        index = validation_index(str(ROOT))
        self.assertEqual(index['candidate_count'], 26280)
        self.assertEqual(index['courses'], 438)
        for row in self.result['relations']:
            self.assertEqual(row['status'], 'Inhoudelijke aansluiting')
            self.assertFalse(row['validation']['independent_human_validation'])
            self.assertTrue(row['validation']['evidence'])
            self.assertRegex(row['isco'], r'^\d{4}$')
        # Ook bronnen buiten de Friese selectie toetsen; geen opleidingsnaam-fuzzyjoin.
        cases = dict(courses=[dict(code=c, education_type='mbo', years={'2025':dict(names=[c])})
                              for c in ['27142','27145','25808','25743','25883','25998']])
        rows=build_validated_mbo_matches(ROOT,cases)['relations']
        pairs={(r['code'],r['isco']) for r in rows}
        self.assertIn(('27142','3256'),pairs)
        self.assertIn(('27145','3221'),pairs)
        self.assertIn(('25883','7213'),pairs)
        self.assertIn(('25998','2512'),pairs)
        self.assertNotIn(('27142','2262'),pairs)
        self.assertNotIn(('27145','2262'),pairs)
        self.assertNotIn(('25808','1420'),pairs)
        self.assertNotIn(('25743','1420'),pairs)
        self.assertNotIn(('25883','1439'),pairs)

    def test_older_codes_use_exact_qualification_and_applicable_years(self):
        courses={c['code']:c for c in self.courses['courses'] if c['education_type']=='mbo'}
        routes=[r for r in self.result['relations'] if 'qualification_route' in r]
        self.assertTrue(routes)
        for r in routes:
            route=r['qualification_route']
            self.assertTrue(route['sources'])
            self.assertNotEqual(route['source_code'],r['code'])
            for year in r['years']:
                self.assertIn(route['qualification'],[q['code'] for q in courses[r['code']]['years'][year]['qualifications']])
        # Scenario-invoer heeft alleen code/naam/jaar. Zelfde bronkwalificatie blijft leidend.
        bare=dict(courses=[dict(code=c['code'], education_type='mbo',
                    years={y:dict(names=d['names']) for y,d in c['years'].items()}) for c in courses.values()])
        scenario=build_validated_mbo_matches(ROOT,bare)
        self.assertEqual({(r['code'],r['isco'],tuple(r['years'])) for r in self.result['relations']},
                         {(r['code'],r['isco'],tuple(r['years'])) for r in scenario['relations']})

    def test_junior_accountmanager_old_and_new_codes_link_to_sales_not_store_management(self):
        rows=self.result['relations']
        for code in ('93802','25132','25877'):
            found=[r for r in rows if r['code']==code]
            self.assertTrue(found, code)
            self.assertEqual({r['isco'] for r in found}, {'3322'})
            self.assertTrue(all(r['source']=='CompetentNL' for r in found))
        old=[r for r in rows if r['code']=='25132']
        self.assertTrue(all(r['qualification_route']['qualification']=='b0896' for r in old))
        self.assertTrue(all(r['years']==['2021','2022','2023','2024','2025'] for r in old))

    @unittest.skipUnless((ROOT/'data/raw/competentnl/mbo.csv').is_file(), 'Volledige lokale bronset vereist')
    def test_full_search_and_every_source_course_are_accounted_for(self):
        index=validation_index(str(ROOT))
        self.assertEqual(index['search']['occupations'],len(index['cnl']))
        self.assertEqual(index['search']['occupations'],3294)
        codes={c['code'] for c in index['search']['courses']}
        assessments=index['content_reviews']['course_assessments']
        self.assertEqual(codes,{c['code'] for c in assessments})
        self.assertEqual(len(assessments),len(codes))
        self.assertTrue(all(c['note'] for c in assessments))
        # Algemeen leidinggeven of een andere maritieme rol levert geen schijnmatch.
        cases=dict(courses=[dict(code=c,education_type='mbo',years={'2025':dict(names=[c])})
                            for c in ['27047','25973','27127']])
        self.assertEqual(build_validated_mbo_matches(ROOT,cases)['relations'],[])

    def test_additional_trades_and_historical_sbb_descriptions_are_found(self):
        rows=self.result['relations']
        for code,isco in [('25399','5141'),('25184','1412'),('25808','5223'),
                          ('25743','9333'),('25775','4321')]:
            self.assertTrue(any(r['code']==code and r['isco']==isco for r in rows),(code,isco))
        for code in ('25399','25184'):
            record=next(r for r in rows if r['code']==code)
            self.assertTrue(record['validation']['evidence']['historical_source'])
            self.assertTrue(any('s-bb.nl' in e['url'] for e in record['evidence']))

    def test_no_duplicates_or_silent_name_based_matches(self):
        rows=self.result['relations']
        keys=[(r['code'],r['occupation_uri'],r['isco']) for r in rows]
        self.assertEqual(len(keys),len(set(keys)))
        unknown=dict(courses=[dict(code='00000',education_type='mbo',years={'2025':dict(names=['Software developer'])})])
        if (ROOT/'data/raw/competentnl/mbo.csv').is_file():
            self.assertEqual(build_validated_mbo_matches(ROOT,unknown)['relations'],[])
        else:
            with self.assertRaisesRegex(ValueError, 'opleidingscode/jaar'):
                build_validated_mbo_matches(ROOT,unknown)


class MboPublicationSnapshotTests(unittest.TestCase):
    def test_snapshot_preserves_checked_relations_for_publication(self):
        courses = json.loads((ROOT/'website/public/data/atlas/opleidingen.json').read_text())
        cached = load_mbo_snapshot(ROOT, courses)
        actual = build_validated_mbo_matches(ROOT, courses)
        key = lambda r: (r['code'], r['occupation_uri'], r['isco'], tuple(r['years']))
        self.assertEqual(sorted(map(key, cached['relations'])), sorted(map(key, actual['relations'])))
        self.assertTrue(all(r['validation']['evidence'] for r in cached['relations']))
        self.assertTrue(any(r['code']=='25132' and r['isco']=='3322' for r in cached['relations']))

    def test_snapshot_rejects_changed_input_and_unknown_year(self):
        import tempfile
        import gzip
        import shutil
        payload = json.loads(gzip.decompress((ROOT/MBO_SNAPSHOT).read_bytes()))
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for name in [MBO_SNAPSHOT, *payload['input_hashes']]:
                target = root/name
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(ROOT/name, target)
            course = dict(courses=[dict(code='25132',education_type='mbo',years={'2099':dict(names=['Test'])})])
            with self.assertRaisesRegex(ValueError, 'opleidingscode/jaar'):
                load_mbo_snapshot(root, course)
            target = root/next(iter(payload['input_hashes']))
            target.write_bytes(target.read_bytes()+b' ')
            with self.assertRaisesRegex(ValueError, 'invoer gewijzigd'):
                load_mbo_snapshot(root, dict(courses=[]))
