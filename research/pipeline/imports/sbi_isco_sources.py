"""Aanvullende CBS-bronnen en herleidbaar bewijs voor SBI–ISCO-relaties."""
import csv
import hashlib
import json
import re
from datetime import datetime, timezone

import pandas as pd
import requests

TABLES = ('85081NED', '86320NED', '86309NED', '85276NED', '85272NED',
          '70236ned', '70237ned', '84435NED')
JOURNALISTS_PAGE = 'https://www.cbs.nl/nl-nl/maatwerk/2024/14/bedrijfstak-journalisten-2023'
JOURNALISTS_FILE = 'https://www.cbs.nl/-/media/_excel/2024/14/2023-ebb-6139.xlsx'
MEASURED_COLUMNS = ['sbi_code', 'sbi_label', 'sbi_version', 'isco_code', 'brc_code',
                    'brc_label', 'year', 'value', 'unit', 'measure', 'geography',
                    'evidence_type', 'source_url', 'source_cell', 'source_sha256']


def refresh_sources(root):
    folder = root / 'data/raw/cbs/sbi_isco_inventaris'
    folder.mkdir(parents=True, exist_ok=True)
    with requests.Session() as session:
        for table in TABLES:
            content = {'table': table}
            for endpoint in ('DataProperties', 'TableInfos'):
                response = session.get(
                    f'https://opendata.cbs.nl/ODataApi/OData/{table}/{endpoint}', timeout=120)
                response.raise_for_status()
                content[endpoint] = response.json()['value']
            (folder / f'{table}_metadata.json').write_text(
                json.dumps(content, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        response = session.get(JOURNALISTS_FILE, timeout=120)
        response.raise_for_status()
        # Controleer dat dit nog steeds een leesbare Excel-bron is.
        import io
        pd.ExcelFile(io.BytesIO(response.content))
        (folder / '2023-ebb-6139.xlsx').write_bytes(response.content)
    paths = [folder / f'{t}_metadata.json' for t in TABLES] + \
        [folder / '2023-ebb-6139.xlsx']
    manifest = dict(retrieved_at=datetime.now(timezone.utc).isoformat(),
                    journalist_source_page=JOURNALISTS_PAGE,
                    journalist_download=JOURNALISTS_FILE,
                    sha256={p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in paths})
    (folder / 'sources.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')


def read_inventory(folder):
    manifest = json.loads((folder / 'sources.json').read_text(encoding='utf-8'))
    for name, expected in manifest['sha256'].items():
        if hashlib.sha256((folder / name).read_bytes()).hexdigest() != expected:
            raise ValueError(f'Gewijzigde aanvullende CBS-bron: {name}')
    result = []
    for table in TABLES:
        content = json.loads(
            (folder / f'{table}_metadata.json').read_text(encoding='utf-8'))
        dimensions = [r['Title']
                      for r in content['DataProperties'] if 'Dimension' in r['Type']]
        if table == '85081NED':
            assessment = 'SBI 2008 en BRC samen gemeten; brede categorieën, geen ISCO-4'
        elif table in ('70236ned', '70237ned'):
            assessment = 'Historisch 2000–2008; geen directe ISCO 2008–SBI 2008-waarneming'
        else:
            assessment = 'Beroep en SBI niet samen als dimensies; geen gezamenlijke verdeling afleidbaar'
        result.append(dict(source=table, title=content['TableInfos'][0]['Title'],
                           dimensions=' | '.join(dimensions), assessment=assessment,
                           url=f'https://www.cbs.nl/nl-nl/cijfers/detail/{table}'))
    result.append(dict(source='2023-ebb-6139', title='Bedrijfstak journalisten, 2023',
                       dimensions='BRC 2014 Journalisten | SBI 2008-sectie | 2023',
                       assessment='BRC 0213 heeft in lokaal schakelschema uitsluitend ISCO 2642; gemeten werkenden, geen vacatures',
                       url=JOURNALISTS_PAGE))
    return result


def journalist_observations(path, index):
    # Alleen doorzetten zolang de BRC-groep eenduidig naar ISCO verwijst.
    if index.get('0213') != ['2642']:
        raise ValueError('BRC Journalisten is niet meer eenduidig ISCO 2642')
    explanation = pd.read_excel(path, sheet_name='Toelichting', header=None).fillna('')
    explanation = ' '.join(str(v) for row in explanation.values for v in row).casefold()
    if not all(term in explanation for term in ('sbi 2008', 'brc 2014', 'journalisten', 'afgerond op duizendtallen')):
        raise ValueError('Onverwachte definitie in CBS-journalistenbron')
    table = pd.read_excel(path, sheet_name='Tabel 1', header=None).fillna('')
    if '2023' not in str(table.iloc[1, 0]) or '1000' not in str(table.iloc[6, 1]):
        raise ValueError('Onverwachte periode of eenheid in CBS-journalistenbron')
    output = []
    for row_number, row in table.iterrows():
        label = str(row.iloc[0]).strip()
        if not re.match(r'^[A-U] ', label):
            continue
        value = row.iloc[1]
        if not isinstance(value, (float, int)) or value < 0:
            raise ValueError(f'Onverwacht CBS-cijfer: {value!r}')
        output.append(dict(sbi_code=label[0], sbi_label=label, sbi_version='SBI 2008',
                           isco_code='2642', brc_code='0213', brc_label='Journalisten',
                           year=2023, value=value, unit='x 1 000', measure='Werkzame beroepsbevolking',
                           geography='Nederland', evidence_type='gemeten_via_eenduidige_brc',
                           observation_status='positief_afgerond' if value > 0 else 'nul_afgerond_geen_afwezigheidsbewijs',
                           source_url=JOURNALISTS_PAGE, source_cell=f'Tabel 1!B{row_number + 1}',
                           source_sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
    if {r['sbi_code'] for r in output} != set('ABCDEFGHIJKLMNOPQRSTU') or len(output) != 21:
        raise ValueError('Onverwachte SBI-secties in CBS-journalistenbron')
    return output


def build_evidence(root, observations, relations, index):
    folder = root / 'data/raw/cbs/sbi_isco_inventaris'
    inventory = read_inventory(folder)
    journalists = journalist_observations(folder / '2023-ebb-6139.xlsx', index)
    measured = [r for r in journalists if r['value'] > 0]
    # Voeg alleen eenduidige BRC-relaties toe als die daadwerkelijk worden gemeten.
    # De huidige vacaturebron heeft uitsluitend bredere klassen/segmenten.
    for row in observations:
        codes = index.get(row['brc_code'], [])
        if len(codes) == 1 and row.get('OntstaneVacatures_1') is not None and row['OntstaneVacatures_1'] > 0:
            measured.append(dict(sbi_code=row['sbi_code'], sbi_label=row['sbi_label'],
                                 sbi_version='SBI 2008', isco_code=codes[0], brc_code=row['brc_code'],
                                 brc_label=row['brc_label'], year=row['Perioden'][:
                                                                                  4], value=row['OntstaneVacatures_1'],
                                 unit='x 1 000', measure='Ontstane vacatures', geography='Nederland',
                                 evidence_type='gemeten_via_eenduidige_brc', source_url='https://www.cbs.nl/nl-nl/cijfers/detail/85081NED',
                                 source_cell=f"TypedDataSet ID={row['ID']}",
                                 source_sha256=hashlib.sha256((root / 'data/raw/cbs/85081NED/TypedDataSet.json').read_bytes()).hexdigest()))
    possible = pd.DataFrame(relations)
    possible['sbi_version'] = 'SBI 2008'
    possible['source_url'] = 'https://www.cbs.nl/nl-nl/cijfers/detail/85081NED'
    # Bewaar ondersteunende jaren per BRC–SBI-paar; geen optelsom van overlappende categorieën.
    positive_years = {}
    for row in observations:
        if row.get('OntstaneVacatures_1') is not None and row['OntstaneVacatures_1'] > 0:
            positive_years.setdefault(
                (row['sbi_key'], row['brc_code']), set()).add(row['Perioden'][:4])
    possible['positive_observation_years'] = [
        '|'.join(sorted(positive_years[(r['sbi_key'], r['brc_code'])])) for r in relations]
    with (root / 'data/mappings/isco2008_brc2014.csv').open(encoding='utf-8-sig', newline='') as stream:
        labels = {r['ISCO2008unitgroup']: r['ISCO2008unitgrouplabel']
                  for r in csv.DictReader(stream, delimiter=';')}
    possible['isco_label'] = possible['isco_code'].map(labels)
    measured_frame = pd.DataFrame(measured, columns=MEASURED_COLUMNS)
    measured_frame['isco_label'] = measured_frame['isco_code'].map(labels)
    # Eén relatie per SBI–ISCO-paar; bewaar alle bewijsroutes, zonder aantallen.
    combined = {}
    for row in possible.to_dict('records') + measured_frame.to_dict('records'):
        key = (row['sbi_code'], row['isco_code'])
        item = combined.setdefault(key, dict(sbi_code=row['sbi_code'], sbi_label=row['sbi_label'],
                                             sbi_version='SBI 2008', isco_code=row['isco_code'], isco_label=labels[row['isco_code']],
                                             evidence_type='mogelijk_via_brc', brc_codes=set(), source_urls=set()))
        item['brc_codes'].add(row['brc_code'])
        item['source_urls'].add(row['source_url'])
        if row['evidence_type'] == 'gemeten_via_eenduidige_brc':
            item['evidence_type'] = row['evidence_type']
    pairs = [dict(row, brc_codes='|'.join(sorted(row['brc_codes'])),
                  source_urls='|'.join(sorted(row['source_urls'])))
             for key, row in sorted(combined.items())]
    coverage = []
    for code, label in sorted(labels.items()):
        selected = [r for r in pairs if r['isco_code'] == code]
        measured_count = sum(r['evidence_type'] ==
                             'gemeten_via_eenduidige_brc' for r in selected)
        coverage.append(dict(isco_code=code, isco_label=label, measured_sbi_relations=measured_count,
                             possible_sbi_relations=len(selected) - measured_count,
                             status='gemeten_relaties_beschikbaar' if measured_count else
                             'alleen_mogelijk_via_brc' if selected else 'geen_relatie_in_gecontroleerde_bronnen'))
    frames = {
        'SBI_ISCO_matches': pd.DataFrame(pairs),
        'Dekking_per_ISCO': pd.DataFrame(coverage),
        'Gemeten_ISCO_SBI': measured_frame,
        'Mogelijk_via_brede_BRC': possible,
        'Journalisten_alle_observaties': pd.DataFrame(journalists),
        'Broninventaris': pd.DataFrame(inventory),
    }
    for frame in frames.values():
        if 'sbi_code' in frame.columns:
            frame['sbi_level'] = frame['sbi_code'].map(
                lambda code: 'totaal' if code == 'A-U' else 'aggregaat' if '-' in code else
                'sectie' if code.isalpha() else f'{len(code)}-cijferig')
    output = root / 'data/processed/arbeidsmarkt'
    names = {'SBI_ISCO_matches': 'sbi_isco_matches.csv',
             'Dekking_per_ISCO': 'sbi_isco_dekking.csv',
             'Gemeten_ISCO_SBI': 'sbi_isco_gemeten.csv',
             'Mogelijk_via_brede_BRC': 'sbi_isco_mogelijk_via_brc.csv',
             'Journalisten_alle_observaties': 'cbs_journalisten_sbi_observaties.csv',
             'Broninventaris': 'sbi_isco_broninventaris.csv'}
    for sheet, frame in frames.items():
        frame.to_csv(output / names[sheet], sep=';', index=False)
    return frames
