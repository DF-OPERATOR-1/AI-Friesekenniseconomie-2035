"""Landelijke DUO-studentenbron minus de bestaande, ongewijzigde projectselectie."""
import argparse
import csv
import hashlib
import io
import json
import re
from collections import Counter
from pathlib import Path

from openpyxl import Workbook, load_workbook

ROOT = Path(__file__).resolve().parents[2]
SOURCES = {
    'mbo': '03.-studenten-per-instelling-plaats-sectorkamer-type-mbo-opleiding-niveau-geslacht-2021-2025.csv',
    'hbo': '01a.-ingeschrevenen-hbo-2025.csv',
    'wo': '01b.-ingeschrevenen-wo-domein-wo-2025.csv',
}


def read_table(path):
    content = path.read_bytes()
    try:
        text = content.decode('utf-8-sig')
    except UnicodeDecodeError:
        text = content.decode('cp1252')
    table = list(csv.reader(io.StringIO(text, newline=''), delimiter=';'))
    if not table or len(set(table[0])) != len(table[0]):
        raise ValueError(f'Lege bron of dubbele kolommen: {path}')
    if any(len(row) != len(table[0]) for row in table[1:]):
        raise ValueError(f'Onverwachte rijlengte: {path}')
    return table[0], table[1:]


def normalize_source(headers, rows, target_headers, level):
    """Zet iedere oorspronkelijke broncel om naar het formaat van de selectie."""
    if level == 'mbo':
        measures = [(i, m[2], m[1].lower()) for i, h in enumerate(headers)
                    if (m := re.fullmatch(r'(?:DIP)?(MAN|VROUW)(20\d{2})', h))]
    else:
        measures = [(i, h, None)
                    for i, h in enumerate(headers) if re.fullmatch(r'20\d{2}', h)]
    if not measures or target_headers[-3:] != ['Geslacht', 'Jaar', 'Aantal']:
        raise ValueError('Onverwacht jaar-/geslacht-/aantalschema')
    metadata = target_headers[:-3]
    expected = set(metadata) | {headers[i] for i, _, _ in measures}
    if level != 'mbo':
        expected.add('GESLACHT')
    if set(headers) != expected:
        raise ValueError('Bronkenmerken en selectie sluiten niet aan')
    indices = [headers.index(h) for h in metadata]
    output = []
    for row in rows:
        for i, year, gender in measures:
            value = row[i]
            if value not in ('', '<5') and not value.isdigit():
                raise ValueError(f'Onbekende DUO-telwaarde: {value!r}')
            sex = gender if gender is not None else row[headers.index('GESLACHT')]
            output.append(tuple(row[j] for j in indices) + (sex, year, value))
    return output


def complement(source, selected):
    """Trek volledige bronrijen af, inclusief duplicaatmultipliciteit en telwaarde."""
    all_counts, selected_counts = Counter(source), Counter(map(tuple, selected))
    if selected_counts - all_counts:
        raise ValueError(
            'Bestaande selectie bevat rijen of waarden die niet in de landelijke bron staan')
    # Een identieke uitvoerrij mag niet verdeeld over beide groepen achterblijven.
    for row, count in selected_counts.items():
        if count != all_counts[row]:
            raise ValueError(
                'Identieke bronrijen zijn slechts gedeeltelijk geselecteerd; afbakening is ambigu')
    rest = [row for row in source if row not in selected_counts]
    if Counter(rest) + selected_counts != all_counts or set(rest) & set(selected_counts):
        raise ValueError('Landelijk = selectie + restgroep sluit niet aan')
    return rest


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build(root=ROOT, check=False):
    output = root / 'data/processed/onderwijs/restgroep'
    exports, report = {}, {}
    for level, filename in SOURCES.items():
        source_path = root / 'data/raw/onderwijs' / filename
        selected_path = root / \
            f'data/processed/onderwijs/studenten_{level}_friesland.csv'
        selected_hash = sha(selected_path)
        headers, source = read_table(source_path)
        target, selected = read_table(selected_path)
        normalized = normalize_source(headers, source, target, level)
        rest = complement(normalized, selected)
        name = f'studenten_{level}_restgroep.csv'
        exports[name] = (target, rest)
        report[level] = dict(source=source_path.relative_to(root).as_posix(),
                             source_sha256=sha(source_path),
                             selection=selected_path.relative_to(root).as_posix(),
                             selection_sha256=selected_hash,
                             national_cells=len(normalized), selected_cells=len(selected), rest_cells=len(rest),
                             partition_verified=True,
                             rest_value_status=dict(Counter('nul' if r[-1] == '0' else 'afgeschermd' if r[-1] == '<5' else
                                                            'onbekend' if r[-1] == '' else 'positief' for r in rest)))
        if sha(selected_path) != selected_hash:
            raise ValueError('Selectie is tijdens de verwerking gewijzigd')
    if check:
        for name, (headers, rows) in exports.items():
            saved_headers, saved_rows = read_table(output / name)
            if headers != saved_headers or rows != list(map(tuple, saved_rows)):
                raise ValueError(f'Restgroep niet actueel: {name}')
    else:
        output.mkdir(parents=True, exist_ok=True)
        workbook = Workbook(write_only=True)
        for name, (headers, rows) in exports.items():
            path = output / name
            temporary = path.with_suffix('.tmp')
            try:
                with temporary.open('w', encoding='utf-8-sig', newline='') as stream:
                    writer = csv.writer(stream, delimiter=';')
                    writer.writerow(headers)
                    writer.writerows(rows)
                actual_headers, actual_rows = read_table(temporary)
                if actual_headers != headers or list(map(tuple, actual_rows)) != rows:
                    raise ValueError(f'Export wijkt af bij teruglezen: {name}')
                temporary.replace(path)
            finally:
                temporary.unlink(missing_ok=True)
            sheet = workbook.create_sheet(name.split('_')[1].upper())
            sheet.freeze_panes = 'A2'
            sheet.append(headers)
            for row in rows:
                sheet.append(row)
        excel = output / 'DUO_studenten_restgroep.xlsx'
        temporary_excel = output / 'DUO_studenten_restgroep.tmp.xlsx'
        try:
            workbook.save(temporary_excel)
            with_excel = load_workbook(temporary_excel, read_only=True)
            try:
                for name, (headers, rows) in exports.items():
                    values = with_excel[name.split('_')[1].upper()].values
                    if next(values) != tuple(headers):
                        raise ValueError('Onverwachte Excel-kolommen')
                    count = 0
                    for actual, expected in zip(values, rows, strict=True):
                        if actual != tuple(None if value == '' else value for value in expected):
                            raise ValueError('Excel wijkt af van broncellen')
                        count += 1
                    if count != len(rows):
                        raise ValueError('Onverwacht aantal Excel-rijen')
            finally:
                with_excel.close()
            temporary_excel.replace(excel)
        finally:
            temporary_excel.unlink(missing_ok=True)
        manifest = dict(definition='Alle landelijke DUO-studentenbroncellen minus de bestaande projectselectie; geen herinterpretatie van filters.',
                        note='Restgroep is geen bewijs van woonplaats, nationaliteit, exacte studielocatie of verhuisbereidheid. Ook niet-geselecteerde nulcellen blijven behouden.',
                        files=report)
        (output / 'restgroep_controle.json').write_text(json.dumps(manifest,
                                                                   ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true',
                        help='Vergelijk restgroep-CSV met huidige bronnen en selectie, zonder schrijven')
    args = parser.parse_args()
    print(json.dumps(build(check=args.check), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
