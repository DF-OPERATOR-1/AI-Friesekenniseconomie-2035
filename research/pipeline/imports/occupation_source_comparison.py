"""Vergelijk lokale CompetentNL en ESCO: naamgelijke kandidaten, geen officiële crosswalk."""
from collections import defaultdict
import csv
import json
import unicodedata

from .esco import canonical
from .isco_sbi_hybrid import ROOT, digest, dump, write_csv


def name_key(value):
    return ' '.join(unicodedata.normalize('NFKC', value).casefold().split())


def read(path, delimiter):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream, delimiter=delimiter))


def run(root=ROOT):
    cnl_path = root/'data/raw/competentnl/beroepen_isco.csv'
    esco_path = root/'data/raw/esco/v1.2.1/nl/occupations_nl.csv'
    mapping_path = root/'data/mappings/isco2008_brc2014.csv'
    cnl = read(cnl_path, ';')
    raw_esco = read(esco_path, ',')
    esco = list(canonical(raw_esco).values())
    mapping = {r['ISCO2008unitgroup']: r for r in read(mapping_path, ';')}
    by_name = defaultdict(list)
    for row in esco:
        by_name[name_key(row['preferredLabel'])].append(row)
    pairs = []
    for c in cnl:
        for e in by_name[name_key(c['naam'])]:
            cc, ec = c['isco_code'], e['iscoGroup']
            pairs.append(dict(cnl_label=c['naam'], esco_label=e['preferredLabel'],
                              cnl_uri=c['uri'], esco_uri=e['conceptUri'], cnl_isco=cc, esco_isco=ec,
                              same_isco=cc == ec,
                              cnl_brc_class=mapping.get(cc, {}).get(
                                  'BRC2014beroepsklasse', ''),
                              esco_brc_class=mapping.get(ec, {}).get(
                                  'BRC2014beroepsklasse', ''),
                              cnl_description=c['definitie'], esco_description=e['description'],
                              esco_nace_codes=e.get('naceCode', '').replace('\n', '|'),
                              match_basis='gelijke_voorkeursnaam_na_case_en_witruimtenormalisatie',
                              review_status='te_beoordelen_geen_officiele_beroepscrosswalk'))
    pairs.sort(key=lambda r: (name_key(r['cnl_label']), r['cnl_uri'], r['esco_uri']))
    different = [r for r in pairs if not r['same_isco']]
    data_scientist = next(r for r in pairs if name_key(
        r['cnl_label']) == 'data scientist')
    report = dict(scope='uitsluitend_de_aanwezige_lokale_exports',
                  cnl_rows=len(cnl), cnl_unique_occupations=len({r['uri'] for r in cnl}),
                  cnl_isco_groups=len({r['isco_code'] for r in cnl}),
                  esco_version='1.2.1', esco_raw_rows=len(raw_esco), esco_unique_occupations=len(esco),
                  esco_isco_groups=len({r['iscoGroup'] for r in esco}),
                  exact_label_pairs=len(pairs), same_isco_pairs=len(pairs)-len(different),
                  different_isco_pairs=len(different),
                  matched_unique_cnl=len({r['cnl_uri'] for r in pairs}),
                  matched_unique_esco=len({r['esco_uri'] for r in pairs}),
                  esco_occupations_with_nace_codes=sum(
                      bool(r.get('naceCode')) for r in esco),
                  data_scientist=data_scientist,
                  website_policy='CompetentNL-groepen leidend; ESCO alleen voor ontbrekende ISCO-groepen. Geen wijziging uitgevoerd.',
                  caveats=['Gelijke naam is slechts een kandidaatrelatie; omschrijvingen kunnen anders zijn afgebakend.',
                           '71 afwijkende codes zijn geen bewezen fouten en geen foutpercentage voor de volledige bronnen.',
                           'Verschillen worden niet automatisch overschreven of als dubbele beroepen samengevoegd.',
                           'ESCO-NACE is een afzonderlijke sectorcrosswalk; versieverschil NACE 2.1 versus SBI 2008 vereist controle.'],
                  sources=dict(esco_occupations='https://esco.ec.europa.eu/en/classification/occupation-main',
                               esco_nace='https://esco.ec.europa.eu/en/use-esco/other-crosswalks',
                               esco_nace_method='https://esco.ec.europa.eu/system/files/2025-12/ESCO-NACE_mapping_technical_report.docx'),
                  source_sha256={str(p.relative_to(root)): digest(p.read_bytes()) for p in (cnl_path, esco_path, mapping_path)})
    output = root/'data/processed/occupation_source_comparison'
    output.mkdir(parents=True, exist_ok=True)
    write_csv(output/'same_name_candidates.csv', pairs)
    write_csv(output/'different_isco_review.csv', different)
    dump(output/'report.json', report)
    return report


if __name__ == '__main__':
    report = run()
    print(json.dumps({k: v for k, v in report.items() if k not in (
        'data_scientist', 'source_sha256')}, ensure_ascii=False, indent=2))
