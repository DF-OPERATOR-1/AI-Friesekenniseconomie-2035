import unittest
import json
import tempfile
from pathlib import Path
from research.pipeline.imports.sbi_content import parse_sbi, covers, TextIndex, reasoned_candidates


class SBIContentTests(unittest.TestCase):
    def test_exclusions_and_hierarchy_do_not_leak(self):
        rows = parse_sbi(
            '## 62 ICT\n#### 6201 Software\n**Deze klasse omvat:**\n- programmeren\n**Deze klasse omvat niet:**\n- repareren\n#### 6202 Advies\n- adviseren\n## Colofon\ngeen activiteit')
        self.assertEqual(rows[1]['included'], 'programmeren')
        self.assertEqual(rows[1]['excluded'], 'repareren')
        self.assertEqual(rows[2]['included'], 'adviseren')
        self.assertEqual(rows[2]['excluded'], '')

    def test_context_preserves_sector_boundaries(self):
        for parent in ['62', 'J', '58-63', 'J-M']:
            self.assertTrue(covers(parent, '6201'))
        for parent in ['A-U', 'C', '61', '10-12']:
            self.assertFalse(covers(parent, '6201'))

    def test_excluded_activity_does_not_enter_positive_query(self):
        members = [dict(name='Programmeur', description='software programmeren', tasks=[], skills=[], knowledge_areas=[]),
                   dict(name='Monteur', description='machines repareren', tasks=[], skills=[], knowledge_areas=[])]
        index = TextIndex(members)
        self.assertGreater(index.query('software programmeren')[0]['description'], .8)
        self.assertNotIn(1, index.query('software programmeren'))

    def test_duplicate_codes_fail(self):
        with self.assertRaises(ValueError):
            parse_sbi('#### 6201 Software\n#### 6201 Software')

    def test_reasoned_candidates_require_matching_source_passages_and_no_score(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'additions.json'
            item = dict(isco_code='2120', occupation_uri='urn:data-scientist', occupation='Data scientist',
                        sbi_code='6311', sbi_anchor='gegevensverwerking', occupation_anchor='verwerkt data',
                        rationale='Voor dienstverlenende gegevensverwerkers.', match_fields=['Beroepsomschrijving'])
            path.write_text(json.dumps(dict(candidates=[item])))
            sectors = parse_sbi('#### 6311 Gegevensverwerking\n- gegevensverwerking')
            members = [dict(isco_code='2120', uri='urn:data-scientist',
                            name='Data scientist', description='verwerkt data')]
            rows = reasoned_candidates(path, sectors, members)
            self.assertIsNone(rows[0]['score'])
            self.assertEqual(rows[0]['review_status'], 'te_beoordelen')
            self.assertEqual(rows[0]['match_method'], 'inhoudelijk_beredeneerd')
            item['sbi_anchor'] = 'software ontwikkelen'
            path.write_text(json.dumps(dict(candidates=[item])))
            with self.assertRaisesRegex(ValueError, 'Bronpassage ontbreekt'):
                reasoned_candidates(path, sectors, members)

    def test_match_needs_multiple_specific_words_not_one_incidental_word(self):
        from research.pipeline.imports.sbi_content import supporting_passages
        sector = dict(title='Groothandel in ruwe tabak',
                      included='ruwe tabak', excluded='')
        member = dict(name='Data scientist',
                      description='Verwerkt ruwe data tot inzichten.', tasks=[])
        self.assertIsNone(supporting_passages(sector, member))
        sector = dict(title='Testen van elektrische apparaten',
                      included='elektrische apparaten testen', excluded='')
        member = dict(name='Technicus',
                      description='Test elektrische apparaten.', tasks=[])
        self.assertIsNotNone(supporting_passages(sector, member))

    def test_ranking_is_per_concrete_occupation_and_explicit_additions_take_precedence(self):
        from research.pipeline.imports.sbi_content import select_per_occupation
        rows = [dict(isco_code='2512', occupation_uri='urn:'+member, sbi_code=code, score=score)
                for member in ['a', 'b'] for code, score in [('6201', .5), ('6202', .4), ('6311', .3)]]
        result = select_per_occupation(rows, [], 2)
        self.assertEqual(len(result), 4)
        explicit = [dict(isco_code='2512', occupation_uri='urn:a',
                         sbi_code='72192', score=None)]
        result = select_per_occupation(rows, explicit, 2)
        self.assertEqual([r['sbi_code']
                         for r in result if r['occupation_uri'] == 'urn:a'], ['72192'])

    def test_task_similarity_is_not_diluted_by_unrelated_tasks(self):
        member = dict(name='Technicus', description='', tasks=[dict(
            name='Elektrische apparaten testen', description='')], skills=[], knowledge_areas=[])
        other = dict(member, tasks=member['tasks'] +
                     [dict(name='Paarden verzorgen', description='')])
        score_a = TextIndex([member]).query('elektrische apparaten testen')[0]['tasks']
        score_b = TextIndex([other]).query('elektrische apparaten testen')[0]['tasks']
        self.assertAlmostEqual(score_a, 1)
        self.assertAlmostEqual(score_b, 1)

    def test_using_medical_equipment_does_not_imply_manufacturing(self):
        from research.pipeline.imports.sbi_content import supporting_passages
        sector = dict(title='Vervaardiging van medische instrumenten en hulpmiddelen',
                      included='medische instrumenten', excluded='')
        member = dict(name='Verpleegkundige', description='Verzorgt patiënten.', tasks=[dict(
            name='Medische instrumenten gebruiken', description='Medische instrumenten instellen voor de patiënt.')])
        self.assertIsNone(supporting_passages(sector, member))

    def test_exact_occupational_name_can_identify_a_branch(self):
        from research.pipeline.imports.sbi_content import supporting_passages
        sector = dict(title='Registeraccountants',
                      included='controleren van jaarrekeningen', excluded='')
        member = dict(name='Registeraccountant',
                      description='Controleert jaarrekeningen.', tasks=[])
        result = supporting_passages(sector, member)
        self.assertEqual(result['field'], 'Beroepsnaam')

    def test_direct_occupation_name_takes_precedence_over_incidental_other_branches(self):
        from research.pipeline.imports.sbi_content import select_per_occupation
        rows = [dict(isco_code='2411', occupation_uri='urn:accountant', sbi_code='69201', score=.05, match_method='directe_beroepsnaam'),
                dict(isco_code='2411', occupation_uri='urn:accountant', sbi_code='7010', score=.3, match_method='woord_tfidf')]
        self.assertEqual([r['sbi_code']
                         for r in select_per_occupation(rows, [], 3)], ['69201'])
