"""CBS SBI–BRC–ISCO: onderscheid gemeten relaties en afgeleide mogelijkheden."""
import argparse
import csv
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
import requests


ROOT = Path(__file__).resolve().parents[3]
BASE = 'https://opendata.cbs.nl/ODataApi/OData/85081NED'
ENDPOINTS = ('TableInfos', 'DataProperties', 'Beroepenindeling',
             'BedrijfstakkenBranchesSBI2008', 'Perioden', 'TypedDataSet')
SBI = 'BedrijfstakkenBranchesSBI2008'


def download_snapshot(folder):
    """Bewaar complete API-antwoorden; pagineer ook bij een serverlimiet."""
    folder.mkdir(parents=True, exist_ok=True)
    payload = {}
    with requests.Session() as session:
        for endpoint in ENDPOINTS:
            records, skip = [], 0
            seen_pages = set()
            while True:
                base = BASE.replace(
                    '/ODataApi/', '/ODataFeed/') if endpoint == 'TypedDataSet' else BASE
                response = session.get(f'{base}/{endpoint}',
                                       params={'$top': 1000, '$skip': skip, '$format': 'json'} if endpoint == 'TypedDataSet' else None, timeout=120)
                response.raise_for_status()
                batch = response.json()['value']
                if not batch:
                    break
                fingerprint = hashlib.sha256(json.dumps(
                    batch, sort_keys=True).encode()).hexdigest()
                if fingerprint in seen_pages:
                    raise ValueError(f'CBS herhaalt dezelfde pagina: {endpoint}')
                seen_pages.add(fingerprint)
                records.extend(batch)
                print(f'{endpoint}: {len(records)} records', flush=True)
                skip += len(batch)
                if endpoint != 'TypedDataSet' or len(batch) < 1000:
                    break
            payload[endpoint] = records
    # Vervang pas nadat alle endpoints succesvol zijn opgehaald.
    for endpoint, records in payload.items():
        (folder / f'{endpoint}.json').write_text(
            json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (folder / 'snapshot.json').write_text(json.dumps({
        'source': BASE, 'retrieved_at': datetime.now(timezone.utc).isoformat(),
        'sha256': {e: hashlib.sha256((folder / f'{e}.json').read_bytes()).hexdigest()
                   for e in ENDPOINTS}}, indent=2) + '\n', encoding='utf-8')


def read_snapshot(folder):
    manifest = json.loads((folder / 'snapshot.json').read_text(encoding='utf-8'))
    result = {}
    for endpoint in ENDPOINTS:
        content = (folder / f'{endpoint}.json').read_bytes()
        if hashlib.sha256(content).hexdigest() != manifest['sha256'][endpoint]:
            raise ValueError(f'Gewijzigde CBS-snapshot: {endpoint}')
        result[endpoint] = json.loads(content)
    return result


def classification_index(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        rows = list(csv.DictReader(stream, delimiter=';'))
    index = {}
    for row in rows:
        isco = row['ISCO2008unitgroup']
        if not re.fullmatch(r'\d{4}', isco):
            raise ValueError(f'Ongeldige ISCO-code: {isco}')
        for level in ('klasse', 'segment', 'groep'):
            code = row[f'BRC2014beroeps{level}']
            index.setdefault(code, set()).add(isco)
    return {key: sorted(value) for key, value in index.items()}


def brc_code(title):
    """Lees classificatiecode uit het bronlabel, nooit uit de API-sleutel."""
    match = re.match(r'^(\d{2,4})\s', title)
    return match.group(1) if match else None


def sbi_code(title):
    """Behoud secties en bereiken; maak van 10-12 geen afzonderlijke SBI 10."""
    return title.split(' ', 1)[0]


def build_cbs(snapshot, index):
    brc = {r['Key'].strip(): r['Title'] for r in snapshot['Beroepenindeling']}
    sbi = {r['Key'].strip(): r['Title'] for r in snapshot[SBI]}
    observations, relations = [], {}
    for source in snapshot['TypedDataSet']:
        row = dict(source)
        bk, sk = row['Beroepenindeling'].strip(), row[SBI].strip()
        title, sector = brc[bk], sbi[sk]
        code = brc_code(title)
        candidates = index.get(code, [])
        if code and not candidates:
            raise ValueError(f'BRC-code niet in schakelschema: {code}')
        row.update(brc_code=code, brc_label=title, sbi_key=sk,
                   sbi_code=sbi_code(sector), sbi_label=sector,
                   geography='Nederland', measure='Ontstane vacatures', unit='x 1 000',
                   isco_candidates='|'.join(candidates),
                   link_status='classificatie' if candidates else 'totaal_geen_isco')
        observations.append(row)
        # Alleen classificatiecontext: geen vacatureaantallen naar ISCO kopiëren.
        value = source.get('OntstaneVacatures_1')
        if value is None or value <= 0:
            continue
        for isco in candidates:
            relations[(sk, bk, isco)] = dict(
                sbi_key=sk, sbi_code=sbi_code(sector), sbi_label=sector,
                brc_key=bk, brc_code=code, brc_label=title, isco_code=isco,
                evidence_type='mogelijk_via_brc',
                source_table='85081NED',
                brc_level={2: 'klasse', 3: 'segment', 4: 'groep'}[len(code)])
    return observations, list(relations.values())


def run(root=ROOT, refresh=False):
    from .sbi_isco_sources import refresh_sources, build_evidence

    raw = root / 'data/raw/cbs/85081NED'
    output = root / 'data/processed/arbeidsmarkt'
    if refresh:
        download_snapshot(raw)
        refresh_sources(root)
    index = classification_index(root / 'data/mappings/isco2008_brc2014.csv')
    snapshot = read_snapshot(raw)
    observations, relations = build_cbs(snapshot, index)
    output.mkdir(parents=True, exist_ok=True)
    pd.DataFrame(observations).to_csv(
        output / 'cbs_85081_observaties.csv', sep=';', index=False)
    pd.DataFrame(relations).to_csv(
        output / 'sbi_brc_isco_context.csv', sep=';', index=False)
    evidence = build_evidence(root, observations, relations, index)
    with pd.ExcelWriter(output / 'SBI_BRC_ISCO.xlsx', engine='openpyxl') as writer:
        for sheet, records in evidence.items():
            records.to_excel(writer, sheet_name=sheet, index=False)
        pd.DataFrame(observations).to_excel(
            writer, sheet_name='CBS_vacatureobservaties', index=False)
    report = dict(cbs_observations=len(observations), classification_relations=len(relations),
                  measured_relations=len(evidence['Gemeten_ISCO_SBI']),
                  measured_isco_groups=int(
                      (evidence['Dekking_per_ISCO']['measured_sbi_relations'] > 0).sum()),
                  unique_sbi_isco_pairs=len(evidence['SBI_ISCO_matches']),
                  directly_measured_isco_relations=0,
                  additional_sources=json.loads(
                      (root / 'data/raw/cbs/sbi_isco_inventaris/sources.json').read_text()),
                  cbs_source=BASE, cbs_snapshot=json.loads(
                      (raw / 'snapshot.json').read_text()),
                  classification_sha256=hashlib.sha256(
                      (root / 'data/mappings/isco2008_brc2014.csv').read_bytes()).hexdigest(),
                  note='Gemeten: positieve CBS-waarneming via BRC met precies één ISCO. Mogelijk: positieve waarneming voor bredere BRC. Geen UWV-verwerking.')
    (output / 'import_report.json').write_text(json.dumps(report,
                                                          ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true',
                        help='Download openbare CBS-data; anders werk offline')
    args = parser.parse_args()
    try:
        report = run(refresh=args.refresh)
    except FileNotFoundError as error:
        parser.exit(
            1, f'Bronbestand ontbreekt: {error.filename}. Haal CBS-data eerst op met --refresh.\n')
    print(json.dumps({k: v for k, v in report.items() if k not in (
        'cbs_snapshot', 'additional_sources')}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
