import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from research.pipeline.imports.brc_sbi import (
    ROOT, SBI, brc_code, build_cbs, classification_index, sbi_code,
    download_snapshot, read_snapshot,
)


class BrcSbiTests(unittest.TestCase):
    @patch('research.pipeline.imports.brc_sbi.requests.Session')
    def test_pagination_uses_feed_and_snapshot_detects_changes(self, session):
        calls = []

        def get(url, params, timeout):
            from unittest.mock import Mock
            calls.append((url, params))
            response = Mock()
            batch = ([{'ID': i} for i in range(1000)] if params['$skip'] == 0
                     else [{'ID': 1000}]) if params else [{'Key': 'test'}]
            response.json.return_value = {'value': batch}
            return response

        session.return_value.__enter__.return_value.get.side_effect = get
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory)
            download_snapshot(folder)
            self.assertEqual(len(read_snapshot(folder)['TypedDataSet']), 1001)
            self.assertIn('/ODataFeed/', calls[-1][0])
            self.assertEqual(calls[-1][1]['$skip'], 1000)
            self.assertTrue(all(params is None for _, params in calls[:5]))
            (folder / 'TypedDataSet.json').write_text('[]')
            with self.assertRaises(ValueError):
                read_snapshot(folder)

    def test_technical_keys_are_not_classification_codes(self):
        snapshot = {
            'Beroepenindeling': [{'Key': 'A000162', 'Title': '011 Docenten'}],
            SBI: [{'Key': '307610 ', 'Title': '10-12 Voedingsmiddelen'}],
            'TypedDataSet': [dict(ID=1, Beroepenindeling='A000162',
                                  BedrijfstakkenBranchesSBI2008='307610 ',
                                  Perioden='2025JJ00', OntstaneVacatures_1=None)],
        }
        observations, relations = build_cbs(snapshot, {'011': ['2310', '2320']})
        self.assertEqual(len(observations), 1)
        self.assertIsNone(observations[0]['OntstaneVacatures_1'])
        self.assertEqual(observations[0]['brc_code'], '011')
        self.assertEqual(observations[0]['sbi_code'], '10-12')
        self.assertEqual(len(relations), 0)
        snapshot['TypedDataSet'][0]['OntstaneVacatures_1'] = 0
        self.assertEqual(build_cbs(snapshot, {'011': ['2310', '2320']})[1], [])
        snapshot['TypedDataSet'][0]['OntstaneVacatures_1'] = 2.5
        observations, relations = build_cbs(snapshot, {'011': ['2310', '2320']})
        self.assertEqual(len(relations), 2)
        self.assertTrue(
            all(r['evidence_type'] == 'mogelijk_via_brc' for r in relations))
        self.assertTrue(all('OntstaneVacatures_1' not in r for r in relations))
        self.assertIsNone(brc_code('Totaal'))
        self.assertEqual(sbi_code('A-U Alle activiteiten'), 'A-U')

    def test_leading_zeros_in_existing_crosswalk(self):
        index = classification_index(ROOT / 'data/mappings/isco2008_brc2014.csv')
        self.assertIn('0110', index['0634'])


if __name__ == '__main__':
    unittest.main()
