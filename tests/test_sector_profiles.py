import csv
import json
import tempfile
import unittest
from pathlib import Path
from research.pipeline.imports.sector_profiles import load_rule_sector_profiles as load_sector_profiles, hierarchy_index, branch_hierarchy
from research.pipeline.imports.sbi_paths import SBI_SOURCE, SBI_MAPPINGS


class SectorProfilesTests(unittest.TestCase):
    def sources(self, root):
        folder = root / SBI_MAPPINGS
        folder.mkdir(parents=True)
        (folder / 'sbi2008_secties.json').write_text(json.dumps(dict(sections={
            'A': 'Landbouw, bosbouw en visserij', 'J': 'Informatie en communicatie'})))
        (root / SBI_SOURCE).parent.mkdir(parents=True, exist_ok=True)
        (root / SBI_SOURCE).write_text(
            '## 01 Landbouw\n#### 0113 Groenten\n- groenteteelt\n'
            '##### 01131 Groenten in de volle grond\n- vollegrondsteelt\n'
            '## 62 Informatietechnologie\n#### 6201 Software\n- programmeren\n'
            '**Deze klasse omvat niet:**\n- hardware')

    def test_hierarchy_preserves_names_and_leading_zeros(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            self.sources(root)
            records, names, sections = hierarchy_index(root)
            self.assertEqual([r['sbi_code'] for r in records], [
                             '01', '0113', '01131', '62', '6201'])
            child = branch_hierarchy('01131', names, sections)
            self.assertEqual(child['division'], dict(code='01', label='Landbouw'))
            self.assertEqual(child['section'], dict(
                code='A', label='Landbouw, bosbouw en visserij'))
            self.assertEqual(records[-1]['excluded'], 'hardware')
            with self.assertRaises(ValueError):
                branch_hierarchy('J', {}, {})

    def test_only_content_is_loaded_without_vacancy_context(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            self.sources(root)
            path = root / 'data/processed/arbeidsmarkt/sbi_isco_inhoudelijk.csv'
            path.parent.mkdir(parents=True)
            item = dict(isco_code='2512', sbi_code='6201', sbi_label='Software',
                        sbi_version='SBI 2008', evidence_type='inhoudelijke_kandidaat',
                        review_status='te_beoordelen', occupation='Programmeur', occupation_uri='urn:programmeur',
                        source_url='https://www.cbs.nl/toelichting', sbi_activities='Software ontwikkelen',
                        sbi_exclusions='Hardware repareren', description_score='.2', tasks_score='.3',
                        skills_score='0', knowledge_areas_score='.1',
                        vacancy_context='[{"sbi_code":"J","brc_code":"08"}]')
            with path.open('w', newline='') as stream:
                writer = csv.DictWriter(stream, list(item), delimiter=';')
                writer.writeheader()
                writer.writerow(item)
            rows = load_sector_profiles(root)['2512']
            self.assertEqual(len(rows), 1)
            candidate = rows[0]
            self.assertEqual(candidate['occupation'], 'Programmeur')
            self.assertEqual(candidate['division'], dict(
                code='62', label='Informatietechnologie'))
            self.assertEqual(candidate['section'], dict(
                code='J', label='Informatie en communicatie'))
            self.assertEqual(candidate['match_fields'], [
                             'Beroepsomschrijving', 'Taken', 'Kennisgebieden'])
            self.assertNotIn('vacancy_context', candidate)
            self.assertNotIn('brc_codes', candidate)
            self.assertEqual(candidate['exclusions'], 'Hardware repareren')

    def test_keywords_come_from_supporting_passages_and_filter_generic_words(self):
        from research.pipeline.imports.sector_profiles import candidate_keywords
        row = dict(sbi_passage='Testen van elektrische apparaten bij bedrijven',
                   occupation_passage='Testen van elektrische apparaten in grote bedrijven')
        self.assertEqual(candidate_keywords(row), [
                         'testen', 'elektrische', 'apparaten'])
        row['occupation_passage'] = 'Verzorgt patiënten'
        self.assertEqual(candidate_keywords(row), [])

    def test_plain_explanation_keeps_the_branch_and_work_evidence_separate(self):
        from research.pipeline.imports.sector_profiles import candidate_explanation
        row = dict(sbi_passage='Ontwikkelen van software',
                   occupation_passage='Software ontwerpen: Schrijft een ontwerp en test dit.')
        result = candidate_explanation(row)
        self.assertEqual(result['branch_activity'], 'Ontwikkelen van software')
        self.assertEqual(result['work_activity'], 'Software ontwerpen')
        explicit = candidate_explanation(row, 'Je maakt ruwe data bruikbaar.')
        self.assertEqual(explicit['explanation'], 'Je maakt ruwe data bruikbaar.')
        self.assertEqual(explicit['work_activity'], '')


class HybridSectorProfilesTests(unittest.TestCase):
    def test_group_level_links_preserve_ambiguity_and_missing_score(self):
        from research.pipeline.imports.sector_profiles import load_hybrid_sector_profiles
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            target = root / 'data/processed/isco_sbi_hybrid'
            target.mkdir(parents=True)
            (target / 'validation_report.json').write_text(json.dumps(dict(
                status='semantic_complete', config=dict(sbi_level='section', threshold=.65))))
            item = dict(isco_code='0110', isco_label='Officieren', sbi_code='O', sbi_label='Overheid',
                        link_type='empirisch', mapping_ambiguity='ambigu_via_brede_brc',
                        similarity_score='', semantic_rank='', reference_period='2024JJ00', model_version='')
            with (target / 'isco_sbi_links.csv').open('w', newline='') as stream:
                writer = csv.DictWriter(stream, list(item), delimiter=';')
                writer.writeheader()
                writer.writerow(item)
            link = load_hybrid_sector_profiles(root)['0110'][0]
            self.assertEqual(link['code'], 'O')
            self.assertEqual(link['mapping_ambiguity'], 'ambigu_via_brede_brc')
            self.assertIsNone(link['similarity_score'])
            self.assertNotIn('occupation', link)
            self.assertEqual(link['threshold'], .65)
