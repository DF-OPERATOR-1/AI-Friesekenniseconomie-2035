"""Aanvullende ESCO–NACE-sectorideeën, met herleidbare SBI-2008-vertaling."""
from collections import defaultdict
import csv
import gzip
import json
import re

import openpyxl

from .esco import canonical
from .isco_sbi_hybrid import ROOT, digest, dump, section, write_csv
from .occupation_source_comparison import name_key, read
from .sbi_content import parse_sbi
from .sbi_paths import SBI_SOURCE

SOURCE = 'https://esco.ec.europa.eu/en/use-esco/other-crosswalks'


def download_sources(root=ROOT):
    """Haal vastgelegde bronversies op; vervang geen afwijkend bestaand bestand."""
    import requests
    metadata = json.loads((root/'research/isco_sbi/esco_nace_sources.json').read_text())
    folder = root/'data/raw/esco_nace'
    folder.mkdir(parents=True, exist_ok=True)
    for name, item in metadata.items():
        path = folder/name
        if path.exists():
            if digest(path.read_bytes()) != item['sha256']:
                raise ValueError(f'Bestaande bron wijkt af: {name}')
            continue
        response = requests.get(item['url'], timeout=120)
        response.raise_for_status()
        if digest(response.content) != item['sha256']:
            raise ValueError(f'Download wijkt af van vastgelegde bronversie: {name}')
        path.write_bytes(response.content)
    dump(folder/'sources.json', metadata)


def xlsx_rows(path, sheet):
    book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    rows = book[sheet].values
    headers = next(rows)
    return [dict(zip(headers, row)) for row in rows if any(v is not None for v in row)]


def translate(nace, structure, bridge, old_names, sections):
    """Voorstellen via nationale hiërarchie en officiële CBS-versietabel; geen SBI-5 gokken."""
    match = re.fullmatch(r'([A-V])([0-9.]*)', nace)
    if not match:
        return [], [], 'ongeldig_nace_formaat'
    letter, numeric = match.groups()
    prefix = numeric.replace('.', '')
    key = prefix or letter
    if key not in structure or structure[key]['Sectie'] != letter:
        return [], [], 'nace_niet_eenduidig_in_sbi2025_structuur'
    leaves = {c for c, r in structure.items() if r['Niveau'] == '5'
              and (c.startswith(prefix) if prefix else r['Sectie'] == letter)}
    routes = [r for r in bridge if r['SBI2025'] in leaves]
    if not routes:
        return [], [], 'geen_cbs_versieroute'
    # De Europese bron specificeert geen Nederlandse vijfde digit. Toon mogelijke
    # oude klassen (4), divisies (2) of secties, niet alle nationale subklassen.
    candidates = {}
    for r in routes:
        old = r['SBI2008']
        code = old[:4] if len(prefix) >= 3 else old[:2] if prefix else section(old)
        label = sections.get(code) if not prefix else old_names.get(code)
        if label:
            candidates[code] = dict(code=code, label=label,
                                    version='SBI 2008 update 2022')
    evidence = [dict(sbi2025=r['SBI2025'], sbi2008=r['SBI2008'],
                     activity=r['Omschrijving schakeling']) for r in routes]
    return [candidates[c] for c in sorted(candidates)], evidence, 'mogelijke_versievertaling_geen_vijfde_digit'


def resolve_member(member, esco, by_name):
    if member['uri'] in esco:
        return esco[member['uri']], 'direct_esco_uri'
    options = by_name.get(name_key(member['name']), [])
    if len(options) == 1:
        return options[0], 'naamgelijke_kandidaat_geen_officiele_cnl_esco_crosswalk'
    return None, 'ambigue_naam' if options else 'geen_naamgelijke_esco_bron'


def run(root=ROOT):
    folder = root/'data/raw/esco_nace'
    manifest = json.loads((folder/'sources.json').read_text())
    for name, meta in manifest.items():
        if digest((folder/name).read_bytes()) != meta['sha256']:
            raise ValueError(f'Gewijzigde sectorbron: {name}')
    esco_path = root/'data/raw/esco/v1.2.1/nl/occupations_nl.csv'
    esco = canonical(read(esco_path, ','))
    by_name = defaultdict(list)
    for e in esco.values():
        by_name[name_key(e['preferredLabel'])].append(e)
    structure = {r['CODE_zonder_puntjes']: r for r in xlsx_rows(
        folder/'sbi2025_structure_2026.xlsx', 'Structuur SBI2025 versie 2026')}
    bridge = xlsx_rows(folder/'sbi2025_sbi2008_v20.xlsx', 'SBI2025-SBI2008 v2.0')
    if any(not isinstance(r['SBI2025'], str) or not isinstance(r['SBI2008'], str) for r in bridge):
        raise ValueError('CBS-codes moeten strings zijn')
    metadata_book = openpyxl.load_workbook(
        folder/'esco_nace_rev21.xlsx', read_only=True, data_only=True)
    versions = {r[0]: r[1]
                for r in metadata_book['ESCO and NACE versions used'].values if r[0]}
    if versions.get('NACE revision:') != 2.1 or versions.get('ESCO version:') != 1.2:
        raise ValueError('Onverwachte ESCO/NACE-versie in crosswalk')
    crosswalk = xlsx_rows(folder/'esco_nace_rev21.xlsx', 'ESCO-NACE crosswalk')
    by_esco = defaultdict(list)
    for row in crosswalk:
        by_esco[row['ESCO URI']].append(row)
    old_names = {r['sbi_code']: r['title']
                 for r in parse_sbi((root/SBI_SOURCE).read_text())}
    sections = json.loads(
        (root/'data/mappings/sbi/sbi2008_secties.json').read_text())['sections']
    member_path = root/'data/processed/competentnl_members.json.gz'
    esco_cache = root/'data/processed/esco_aanvulling.json.gz'
    groups = json.loads(gzip.decompress(member_path.read_bytes()))
    supplements = json.loads(gzip.decompress(esco_cache.read_bytes()))['members']
    groups.update({c: ms for c, ms in supplements.items() if c not in groups})
    translations = {}
    for row in crosswalk:
        nace = row['NACE code']
        if nace not in translations:
            translations[nace] = translate(nace, structure, bridge, old_names, sections)
    rows, audit = [], []
    for code, members in sorted(groups.items()):
        for member in members:
            e, method = resolve_member(member, esco, by_name)
            if not e:
                audit.append(dict(
                    isco_code=code, occupation_uri=member['uri'], occupation=member['name'], status=method))
                continue
            sources = by_esco.get(e['conceptUri'], [])
            if not sources:
                audit.append(dict(
                    isco_code=code, occupation_uri=member['uri'], occupation=member['name'], status='geen_officiele_sectorcrosswalk'))
            for source in sources:
                nace = source['NACE code']
                targets, evidence, status = translations[nace]
                rows.append(dict(isco_code=code, occupation_uri=member['uri'], occupation=member['name'],
                                 esco_uri=e['conceptUri'], esco_label=e['preferredLabel'], esco_isco=e['iscoGroup'],
                                 isco_difference=code != e['iscoGroup'], occupation_link_method=method,
                                 nace_code=nace, nace_label=source['NL title'] or source['NACE title'], nace_version='NACE Rev. 2.1',
                                 translations=json.dumps(targets, ensure_ascii=False), translation_status=status,
                                 conversion_routes=json.dumps(
                                     evidence, ensure_ascii=False),
                                 source_url=SOURCE, review_status='aanvullende_suggestie_geen_gemeten_sectorrelatie'))
    output = root/'data/processed/esco_nace_sectors'
    output.mkdir(parents=True, exist_ok=True)
    write_csv(output/'occupation_sector_suggestions.csv', rows)
    write_csv(output/'unmatched_occupations.csv', audit)
    paths = [esco_path, member_path, esco_cache, root /
             SBI_SOURCE]+[folder/name for name in manifest]
    report = dict(method='esco_nace_met_mogelijke_sbi2008_versievertaling',
                  crosswalk_esco_version='1.2.0 (metadata: 1.2)', occupation_export_esco_version='1.2.1', nace_version='2.1',
                  occupation_sector_suggestions=len(rows), occupations_with_suggestions=len({r['occupation_uri'] for r in rows}),
                  isco_difference_suggestions=sum(r['isco_difference'] for r in rows),
                  suggestions_with_sbi_translation=sum(
                      bool(json.loads(r['translations'])) for r in rows),
                  unmatched_or_ambiguous_members=len(audit),
                  classification_policy='Bestaande ISCO-indeling blijft behouden; afwijkende ESCO-code afzonderlijk vastgelegd.',
                  occupation_link_policy='Directe ESCO-URI of unieke gelijke voorkeurstitel. Naamovereenkomst is kandidaat, geen gevalideerde identiteit.',
                  translation_policy='NACE/SBI2025-hiërarchie gecontroleerd op bestaande code en sectie; CBS-versietabel naar SBI2008; maximaal vier cijfers, grovere bron behoudt bredere kandidaten.',
                  limitations='Mogelijke sectoren, geen vacature- of werknemersaandelen. Nationale uitzonderingen en gedeeltelijke versieroutes vragen inhoudelijke beoordeling. Geen nationalere vijfde digit afgeleid.',
                  sources=manifest, source_sha256={str(p.relative_to(root)): digest(p.read_bytes()) for p in paths})
    from .esco_nace_validation import validate
    report['validation'] = validate(root, groups, rows, audit, old_names, sections)
    dump(output/'report.json', report)
    return report


def load_esco_sector_profiles(root):
    result = defaultdict(list)
    folder = root/'data/processed/esco_nace_sectors'
    report = json.loads((folder/'report.json').read_text())
    if report['nace_version'] != '2.1':
        raise ValueError('Onverwachte NACE-versie; vertaling niet toegepast')
    catalogue = {r['sbi_code']: r for r in parse_sbi((root/SBI_SOURCE).read_text())}
    review_path = root/'data/processed/occupation_sbi_semantic/exclusion_reviews.csv'
    reviews = {(r['occupation_uri'], r['sbi_code'])
               for r in read(review_path, ';')} if review_path.exists() else set()
    path = folder/'occupation_sector_suggestions.csv'
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for r in csv.DictReader(stream, delimiter=';'):
            targets = json.loads(r['translations'])
            for target in targets:
                content = catalogue.get(target['code'], {})
                target['activities'] = content.get('included', '')
                target['exclusions'] = content.get('excluded', '')
                target['needs_exclusion_review'] = (
                    r['occupation_uri'], target['code']) in reviews
                target['relationship_kind'] = 'inhoudelijke_aansluiting'
                target['review_status'] = 'mogelijke_versievertaling_te_beoordelen'
            result[r['isco_code']].append(dict(
                occupation=r['occupation'], occupation_uri=r['occupation_uri'],
                esco_uri=r['esco_uri'], esco_label=r['esco_label'], esco_isco=r['esco_isco'],
                isco_difference=r['isco_difference'] == 'True', occupation_link_method=r['occupation_link_method'],
                nace_code=r['nace_code'], nace_label=r['nace_label'],
                sbi_candidates=targets, translation_status=r['translation_status'],
                source_url=r['source_url']))
    return dict(result)


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--download-sources', action='store_true')
    if parser.parse_args().download_sources:
        download_sources()
    print(json.dumps(run(), ensure_ascii=False, indent=2))
