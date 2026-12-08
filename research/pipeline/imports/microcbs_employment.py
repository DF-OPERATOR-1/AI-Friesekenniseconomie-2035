"""Importeer aangeleverde sectoraggregaten; nooit verdelen over ISCO-beroepen."""
import csv
import hashlib
import json
import math
from collections import defaultdict
from pathlib import Path
from .sbi_content import load_sbi_records, SECTIONS
from .sbi_paths import SBI_SOURCE

SOURCE_DIR = Path('data/processed/werkenden_fryslan')
FILES = ('leeftijdsopbouw_per_sbi_aantal.csv', 'leeftijdsopbouw_per_sbi_uren.csv', 'uitstroom_tot_2035_frl.csv')
AGES = ('<20', '20-40', '40-65', '65+')


def cell(value, status="observed"):
    if value == '<10':
        return {'value': None, 'display': '<10', 'status': 'suppressed'}
    number = float(value)
    if not math.isfinite(number) or number < 0:
        raise ValueError('Negatieve bronwaarde')
    return {'value': number, 'display': value, 'status': status}


def build(root):
    root = Path(root)
    catalog = defaultdict(list)
    official = load_sbi_records(root)
    names = {row['sbi_code']: row['title'] for row in official}
    section_names = json.loads((root / 'data/mappings/sbi/sbi2008_secties.json').read_text())['sections']
    hierarchy = [{'code': row['sbi_code'], 'label': row['title'],
                  'parent': row['sbi_code'][:-1] if len(row['sbi_code']) > 2 else None,
                  'section': next(letter for letter, first, last in SECTIONS if first <= int(row['sbi_code'][:2]) <= last)} for row in official]
    for row in official:
        catalog[row['sbi_code'].ljust(5, '0')].append(row['sbi_code'])
    sources, tables = [], []
    for name in FILES:
        path = root / SOURCE_DIR / name
        sources.append({'file': (SOURCE_DIR / name).as_posix(), 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
        with path.open(encoding='utf-8-sig', newline='') as stream:
            tables.append(list(csv.DictReader(stream)))

    def identity(row):
        return (row.get('jaar'), row['sbi_aggregatie'], row['sbi_oorspronkelijk'])

    hours = {identity(row): row for row in tables[1]}
    if len(hours) != len(tables[1]) or set(hours) != {identity(row) for row in tables[0]}:
        raise ValueError('Aantallen en uren sluiten niet op dezelfde bronregels aan')
    records = []
    seen = set()
    for index, rows in ((0, tables[0]), (2, tables[2])):
        for row in rows:
            key = (index, *identity(row))
            if key in seen:
                raise ValueError('Dubbele bronregel')
            seen.add(key)
            original = sorted(set(code.strip() for code in row['sbi_oorspronkelijk'].split(',')))
            # De bron vult SBI-2008-codes aan met nullen. Alleen koppelen aan
            # bestaande officiële codes; neem bij identieke hiërarchietitels het diepste niveau.
            codes = sorted(set(max(catalog[code], key=len) for code in original if catalog.get(code)))
            record = {'id': f'{index}:{row.get("jaar", "2025-2035")}:{row["sbi_aggregatie"]}',
                      'source': FILES[index], 'source_code': row['sbi_aggregatie'],
                      'original_codes': original, 'codes': codes,
                      'unmapped_codes': [code for code in original if not catalog.get(code)],
                      'members': [{'source_code': code, 'code': max(catalog[code], key=len) if catalog.get(code) else None,
                                   'label': names[max(catalog[code], key=len)] if catalog.get(code) else 'Naam niet beschikbaar'} for code in original],
                      'label': row['sbi_beschrijving'], 'source_level': int(row['sbi_niveau']),
                      'grouped': len(original) > 1 or '_overig' in row['sbi_aggregatie']}
            if index == 0:
                record.update(year=int(row['jaar']), ages={age: cell(row[age]) for age in AGES},
                              hours={age: cell(hours[identity(row)][age]) for age in AGES})
                values = [record['ages'][age]['value'] for age in AGES]
                record['count'] = sum(values) if all(value is not None for value in values) else None
                record['known_count'] = sum(value for value in values if value is not None)
            else:
                record.update(baseline_year=2025, reference_year=2035,
                              outflow=cell(row['verwacht_aantal_uitstromers_tot_2035'], 'estimated'),
                              lost_hours=cell(row['verwacht_verlies_contracturen_tot_2035'], 'estimated'))
            records.append(record)
    return {'source_name': 'Aangeleverde microCBS-sectorgegevens', 'sources': sources,
            'hierarchy': hierarchy, 'sections': section_names,
            'classification': 'SBI 2008', 'classification_basis': 'SBI 2008 voor alle drie de CSV-bestanden, bevestigd door gebruiker; codes en namen gecontroleerd tegen SBI 2008.',
            'measure': 'employed_persons', 'unit': 'persons', 'statistical_unit': 'unknown',
            'microdata_sources': ['WoonbasePopulatiePersonen (2018–2025)', 'SPOLISBUS (2018–2025)', 'BETAB (2018–2025)'],
            'work_region_method': 'SPOLISBUS gekoppeld aan BETAB, gefilterd op Fryslân via GEMVHJJJ (gemeente hoofdvestiging); woonplaats via WoonbasePopulatiePersonen.',
            'aggregation_method': 'SBI 2008 zoveel mogelijk op vijf cijfers; bij minder dan tien werkenden over alle leeftijden samenvoegen tot minimaal tien, met twee cijfers als ondergrens.',
            'suppression_method': 'Afscherming ter voorkoming van groepsonthulling. Bij minder dan tien werkenden binnen leeftijd/SBI worden aantallen en contracturen afgeschermd, ongeacht nulurencontracten. Bij minimaal tien werkenden kunnen nul contracturen zichtbaar blijven.',
            'method_provenance': 'Toelichting gebruiker bij de drie CSV-bestanden, 6 december 2026.',
            'geography_basis': 'residence_and_workplace', 'geography_name': 'Fryslân',
            'population_definition': 'Mensen die in Fryslân wonen en werken.',
            'population_provenance': 'Toelichting gebruiker bij de aangeleverde bestanden, 4 december 2026.',
            'hours_unit': 'hours', 'hours_reference_period': 'unknown',
            'hours_unit_provenance': 'Toelichting gebruiker: contracturen zijn in uren, 6 december 2026.', 'activity_role': 'unknown', 'establishment_role': 'unknown',
            'outflow_reference_year': 2035, 'baseline_year': 2025, 'outflow_definition': 'Verwachte uitstroom van de arbeidsmarkt in Fryslân in 2035, uitgesplitst naar SBI-code; volgens toelichting gebruiker.', 'records': records}


def publish(root, target):
    data = build(root)
    data['available_source_years'] = sorted({row['year'] for row in data['records'] if 'year' in row})
    history = {'years': data['available_source_years'], 'records': [
        dict(row)
        for row in data['records'] if 'year' in row]}
    (Path(target) / 'microcbs_werkgelegenheid_trend.json').write_text(json.dumps(history, ensure_ascii=False, separators=(',', ':')) + '\n')
    # De pagina gebruikt de startpopulatie 2025 en de uitstroomraming voor 2035.
    # Oudere bronjaren blijven in de oorspronkelijke bestanden beschikbaar.
    data['records'] = [row for row in data['records'] if row.get('year') == 2025 or 'outflow' in row]
    (Path(target) / 'microcbs_werkgelegenheid.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    return data
