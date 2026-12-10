import json
import tempfile
import unittest
from pathlib import Path

from research.onderwijs.restgroep_scenario import load, summarize, SNAPSHOT


class RestgroepScenarioTests(unittest.TestCase):
    def test_suppressed_counts_are_bounds_and_unknown_is_not_zero(self):
        part = [('opleiding-a', '10'), ('opleiding-b', '<5'), ('opleiding-c', '0')]
        self.assertEqual(summarize(part), dict(
            lower=10, upper=14, status='afgeschermd', source_cells=3))
        self.assertEqual(summarize([('afgeschermd', '<5')]), dict(
            lower=0, upper=4, status='afgeschermd', source_cells=1))
        self.assertIsNone(summarize(part + [('opleiding-d', '')])['lower'])
        self.assertIsNone(summarize([('same', '10'), ('same', '10')])['lower'])

    def test_cached_snapshot_works_without_raw_but_rejects_changed_selection(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            path = root / SNAPSHOT
            path.parent.mkdir(parents=True)
            content = {'sources': {'mbo': dict(source='raw.csv', source_sha256='absent',
                                               selection='selection.csv', selection_sha256='wrong')}, 'levels': {}}
            path.write_text(json.dumps(content))
            self.assertEqual(load(root), content)
            (root / 'selection.csv').write_text('changed')
            with self.assertRaisesRegex(ValueError, 'verouderd'):
                load(root)


class GraduateSchemaTests(unittest.TestCase):
    def test_diploma_cells_use_original_dip_columns(self):
        from research.onderwijs.restgroep import normalize_source, complement
        headers = ['Opleiding', 'DIPMAN2024', 'DIPVROUW2024']
        target = ['Opleiding', 'Geslacht', 'Jaar', 'Aantal']
        normalized = normalize_source(headers, [['001', '<5', '7']], target, 'mbo')
        self.assertEqual(
            normalized, [('001', 'man', '2024', '<5'), ('001', 'vrouw', '2024', '7')])
        self.assertEqual(complement(normalized, [normalized[0]]), [normalized[1]])
