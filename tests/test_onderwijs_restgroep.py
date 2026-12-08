import unittest
from research.onderwijs.restgroep import complement, normalize_source


class RestgroepTests(unittest.TestCase):
    def test_source_cells_partition_preserves_suppression_and_zero(self):
        headers = ['Opleiding', 'MAN2025', 'VROUW2025']
        target = ['Opleiding', 'Geslacht', 'Jaar', 'Aantal']
        source = normalize_source(
            headers, [['001', '<5', '0'], ['002', '', '12']], target, 'mbo')
        selected = [('001', 'man', '2025', '<5')]
        rest = complement(source, selected)
        self.assertEqual(rest, [('001', 'vrouw', '2025', '0'),
                         ('002', 'man', '2025', ''), ('002', 'vrouw', '2025', '12')])
        self.assertEqual(len(rest) + len(selected), len(source))

    def test_changed_selection_value_is_rejected(self):
        with self.assertRaises(ValueError):
            complement([('001', '<5')], [('001', '3')])

    def test_partial_duplicate_selection_is_rejected(self):
        with self.assertRaises(ValueError):
            complement([('001', '7'), ('001', '7')], [('001', '7')])
        self.assertEqual(complement([('001', '7'), ('001', '7')], [
                         ('001', '7'), ('001', '7')]), [])

    def test_ho_keeps_gender_and_year_cells(self):
        headers = ['PROVINCIE', 'GESLACHT', '2024', '2025']
        target = ['PROVINCIE', 'Geslacht', 'Jaar', 'Aantal']
        result = normalize_source(
            headers, [['Utrecht', 'vrouw', '9', '<5']], target, 'hbo')
        self.assertEqual(result, [('Utrecht', 'vrouw', '2024',
                         '9'), ('Utrecht', 'vrouw', '2025', '<5')])


if __name__ == '__main__':
    unittest.main()
