import gzip
import json
from pathlib import Path
import tempfile
import unittest

from research.pipeline.imports.sbi_content import parse_sbi
from research.pipeline.imports.sbi_reasoning import generate, load_rules
from research.pipeline.imports.sbi_paths import SBI_SOURCE, SBI_MAPPINGS

ROOT = Path(__file__).resolve().parents[1]


class SBIReasoningTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sectors = parse_sbi((ROOT / SBI_SOURCE).read_text())
        groups = json.loads(gzip.decompress(
            (ROOT / 'data/processed/competentnl_members.json.gz').read_bytes()))
        esco = json.loads(gzip.decompress(
            (ROOT / 'data/processed/esco_aanvulling.json.gz').read_bytes()))['members']
        groups.update({k: v for k, v in esco.items() if k not in groups})
        cls.members = [dict(m, isco_code=code)
                       for code, rows in groups.items() for m in rows]
        cls.rows, cls.audit, cls.metadata = generate(ROOT, cls.sectors, cls.members)
        cls.by_name = {}
        for row in cls.rows:
            cls.by_name.setdefault(row['occupation'], []).append(row)

    def codes(self, name):
        return {r['sbi_code'] for r in self.by_name[name]}

    def test_every_source_occupation_has_one_to_three_traceable_proposals(self):
        expected = {(m['isco_code'], m['uri']) for m in self.members}
        actual = {(r['isco_code'], r['occupation_uri']) for r in self.rows}
        self.assertEqual(expected, actual)
        pairs = {(r['isco_code'], r['occupation_uri'], r['sbi_code'])
                 for r in self.rows}
        self.assertEqual(len(pairs), len(self.rows))
        self.assertEqual(len(self.audit), len(expected))
        self.assertTrue(all(1 <= r['candidates'] <= 3 for r in self.audit))
        self.assertTrue(
            all(r['match_method'] == 'inhoudelijk_beredeneerd' for r in self.rows))
        self.assertTrue(all(r['score'] is None and r['review_status']
                        == 'te_beoordelen' for r in self.rows))
        self.assertTrue(all(r['rule_reference'] and r['rationale'] for r in self.rows))

    def test_source_passages_are_actual_inclusions_and_occupation_text(self):
        sectors = {s['sbi_code']: s for s in self.sectors}
        members = {(m['isco_code'], m['uri']): m for m in self.members}
        for row in self.rows:
            self.assertIn(row['sbi_anchor'], sectors[row['sbi_code']]
                          [row['sbi_anchor_field']])
            self.assertIn(row['member_anchor'], members[(
                row['isco_code'], row['occupation_uri'])][row['member_anchor_field']])

    def test_approved_data_scientist_choices_remain_individual(self):
        self.assertEqual(self.codes('Data scientist'), {'6311', '7220', '72192'})
        self.assertEqual(self.codes('Actuaris'), {'66292'})
        self.assertTrue(all(
            r['reasoning_route'] == 'individuele_aanvulling' for r in self.by_name['Data scientist']))

    def test_specialisms_do_not_inherit_an_unrelated_family_branch(self):
        cases = {'Greenkeeper': '8130', 'Paddenstoelenkweker': '01133',
                 'Manager museum': '91021', 'Wondverpleegkundige': '86102',
                 'Registeraccountant': '69201', 'Verkoopmedewerker computers en computerbenodigdheden': '4741',
                 'Banden- en uitlaatspecialist': '45202', 'Autodemontagetechnicus': '3831',
                 'Arts jeugdgezondheidszorg': '86923', 'Officier van justitie': '84231',
                 'Balkman / balkvrouw': '4211', 'Schapenscheerder': '0162',
                 'Chauffeur dierenambulance': '7500', 'Hiker': '7711',
                 'Wetenschappelijk onderzoeker diergeneeskunde': '72191',
                 'Keuringsdierenarts': '71201', 'Spelersmakelaar': '7490',
                 'Operator cateringautomaten': '77391', 'Medewerker recreatie-activiteiten': '93211'}
        for name, code in cases.items():
            with self.subTest(name=name):
                self.assertEqual(self.codes(name), {code})
        self.assertNotIn('32991', self.codes('Productiemedewerker'))

    def test_missing_family_route_stops_instead_of_assigning_a_generic_sector(self):
        with self.assertRaisesRegex(ValueError, 'Geen inhoudelijke route'):
            from research.pipeline.imports.sbi_reasoning import choose_rule
            choose_rule(dict(isco_code='9999', name='Onbekend beroep'), {}, [], [])

    def test_invalid_rule_sbi_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            target = root / SBI_MAPPINGS
            target.mkdir(parents=True)
            for name in ['sbi_beroepsfamilies.tsv', 'sbi_functiespecificaties.tsv', 'sbi_winkelassortimenten.tsv']:
                (target / name).write_bytes((ROOT / SBI_MAPPINGS / name).read_bytes())
            path = target / 'sbi_beroepsfamilies.tsv'
            path.write_text(path.read_text().replace('8422', '99999', 1))
            with self.assertRaisesRegex(ValueError, 'Ongeldige detailbranche'):
                load_rules(root, {s['sbi_code']: s for s in self.sectors})
