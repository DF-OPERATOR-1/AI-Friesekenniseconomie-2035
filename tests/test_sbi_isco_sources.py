import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pandas as pd

from research.pipeline.imports.sbi_isco_sources import journalist_observations, build_evidence


class SbiIscoSourcesTests(unittest.TestCase):
    def write_source(self, path):
        table = [['', ''] for _ in range(31)]
        table[1] = ['Journalisten, 2023', '']
        table[6] = ['', 'x 1000']
        for i, code in enumerate('ABCDEFGHIJKLMNOPQRSTU', start=10):
            table[i] = [f'{code} Sectie', 13 if code == 'J' else 0]
        with pd.ExcelWriter(path) as writer:
            pd.DataFrame([['SBI 2008 BRC 2014 Journalisten; afgerond op duizendtallen']]).to_excel(
                writer, sheet_name='Toelichting', header=False, index=False)
            pd.DataFrame(table).to_excel(
                writer, sheet_name='Tabel 1', header=False, index=False)

    def test_singleton_classification_and_rounded_zeros(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'source.xlsx'
            self.write_source(path)
            result = journalist_observations(path, {'0213': ['2642']})
            self.assertEqual(len(result), 21)
            self.assertEqual(sum(r['value'] > 0 for r in result), 1)
            self.assertEqual(result[0]['observation_status'],
                             'nul_afgerond_geen_afwezigheidsbewijs')
            self.assertEqual(result[9]['source_cell'], 'Tabel 1!B20')
            self.assertEqual(result[9]['measure'], 'Werkzame beroepsbevolking')
            with self.assertRaises(ValueError):
                journalist_observations(path, {'0213': ['2641', '2642']})

    @patch('research.pipeline.imports.sbi_isco_sources.read_inventory', return_value=[])
    def test_measured_evidence_beats_broad_candidate_without_duplicating_counts(self, inventory):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            raw = root / 'data/raw/cbs/sbi_isco_inventaris'
            raw.mkdir(parents=True)
            (root / 'data/processed/arbeidsmarkt').mkdir(parents=True)
            (root / 'data/mappings').mkdir(parents=True)
            (root / 'data/mappings/isco2008_brc2014.csv').write_text(
                'ISCO2008unitgroup;ISCO2008unitgrouplabel\n2642;Journalisten\n2641;Auteurs\n0110;Officieren\n')
            self.write_source(raw / '2023-ebb-6139.xlsx')
            candidates = [dict(sbi_code='J', sbi_label='J Informatie', sbi_key='key', isco_code=c,
                               brc_code='02', evidence_type='mogelijk_via_brc') for c in ['2641', '2642']]
            observations = [dict(sbi_key='key', brc_code='02',
                                 Perioden='2025JJ00', OntstaneVacatures_1=5)]
            frames = build_evidence(root, observations, candidates, {
                                    '0213': ['2642'], '02': ['2641', '2642']})
            pairs = frames['SBI_ISCO_matches'].set_index('isco_code')
            self.assertEqual(len(pairs), 2)
            self.assertEqual(pairs.loc['2642', 'evidence_type'],
                             'gemeten_via_eenduidige_brc')
            self.assertEqual(pairs.loc['2641', 'evidence_type'], 'mogelijk_via_brc')
            self.assertNotIn('value', pairs.columns)
            coverage = frames['Dekking_per_ISCO'].set_index('isco_code')
            self.assertEqual(coverage.loc['0110', 'status'],
                             'geen_relatie_in_gecontroleerde_bronnen')


if __name__ == '__main__':
    unittest.main()
