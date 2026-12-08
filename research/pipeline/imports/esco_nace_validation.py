"""Volledige brondekkings- en consistentiecontrole, geen automatische inhoudelijke goedkeuring."""
from collections import Counter, defaultdict
import json
import re

from .isco_sbi_hybrid import digest, dump, write_csv
from .occupation_source_comparison import read


def comparison_status(code, candidates):
    """Een bredere code bevestigt nooit een nationale subklasse."""
    numeric = [c for c in candidates if re.fullmatch(r"[0-9]{2,5}", c)]
    if code in numeric:
        return 'zelfde_sbi_code'
    if any(code.startswith(c) or c.startswith(code) for c in numeric):
        return 'overlap_in_sbi_hierarchie'
    if not candidates:
        return 'geen_vergelijkbare_esco_route'
    if not numeric:
        return 'alleen_brede_sector_geen_sbi_codevergelijking'
    return 'andere_bedrijfsactiviteiten_geen_weerlegging'


def validate(root, groups, european, unmatched, catalogue, sections):
    output = root / 'data/processed/esco_nace_sectors'
    semantic_path = root / 'data/processed/occupation_sbi_semantic/branch_candidates.csv'
    review_path = root / 'data/processed/occupation_sbi_semantic/exclusion_reviews.csv'
    semantic = read(semantic_path, ';')
    reviews = {(r['occupation_uri'], r['sbi_code']) for r in read(review_path, ';')}
    by_member = defaultdict(list)
    for row in european:
        by_member[(row['isco_code'], row['occupation_uri'])].append(row)
    absent = {(r['isco_code'], r['occupation_uri']): r['status'] for r in unmatched}
    coverage, comparisons, checks = [], [], []
    for isco, members in sorted(groups.items()):
        for member in members:
            key = (isco, member['uri'])
            routes = by_member.get(key, [])
            if not routes and key not in absent:
                raise ValueError(f'Beroep ontbreekt in ESCO-dekkingscontrole: {key}')
            coverage.append(dict(isco_code=isco, occupation_uri=member['uri'],
                occupation=member['name'], status='esco_route_beschikbaar' if routes else absent[key],
                route_count=len(routes), isco_difference=any(r['isco_difference'] for r in routes),
                identity_status='|'.join(sorted({r['occupation_link_method'] for r in routes}))))
    for row in semantic:
        key = (row['isco_code'], row['occupation_uri'])
        routes = by_member.get(key, [])
        codes = sorted({t['code'] for r in routes for t in json.loads(r['translations'])})
        if row['sbi_code'] not in catalogue:
            raise ValueError(f'Onbekende SBI 2008-tekstcode: {row["sbi_code"]}')
        comparisons.append(dict(isco_code=row['isco_code'], occupation_uri=row['occupation_uri'],
            occupation=row['occupation'], sbi_code=row['sbi_code'],
            similarity_score=row['similarity_score'], esco_sbi_codes='|'.join(codes),
            comparison=comparison_status(row['sbi_code'], codes),
            esco_coverage_status='esco_route_beschikbaar' if routes else absent.get(key, 'geen_esco_route'),
            esco_isco_difference=any(r['isco_difference'] for r in routes),
            exclusion_review_pending=(row['occupation_uri'], row['sbi_code']) in reviews,
            interpretation='Bronvergelijking; geen gevalideerde beroepsidentiteit of werknemersverdeling.'))
    for row in european:
        for target in json.loads(row['translations']):
            code = target['code']
            if code not in catalogue and code not in sections:
                raise ValueError(f'Onbekende SBI 2008-versievertaling: {code}')
            if code.isdigit() and len(code) > 4:
                raise ValueError('Nationale vijfde digit afgeleid uit Europese crosswalk')
            semantic_codes = [s['sbi_code'] for s in semantic if
                (s['isco_code'], s['occupation_uri']) == (row['isco_code'], row['occupation_uri'])]
            checks.append(dict(isco_code=row['isco_code'], occupation_uri=row['occupation_uri'],
                occupation=row['occupation'], esco_uri=row['esco_uri'], nace_code=row['nace_code'],
                nace_version=row['nace_version'], sbi_code=code, sbi_version=target['version'],
                occupation_link_method=row['occupation_link_method'], isco_difference=row['isco_difference'],
                comparison=comparison_status(code, semantic_codes),
                exclusion_review_pending=any(uri == row['occupation_uri'] and
                    (sbi.startswith(code) or code.startswith(sbi)) for uri, sbi in reviews),
                status='bronroute_gecontroleerd_inhoudelijke_beoordeling_blijft_nodig'))
    write_csv(output / 'occupation_coverage.csv', coverage)
    write_csv(output / 'semantic_crosswalk_comparison.csv', comparisons)
    write_csv(output / 'crosswalk_validation.csv', checks)
    report = dict(scope='Alle beschikbare CompetentNL-beroepen en ESCO-aanvullingen, alle tekstkandidaten en alle ESCO/NACE-SBI-routes.',
        occupations_checked=len(coverage), coverage_status=dict(Counter(r['status'] for r in coverage)),
        semantic_candidates_checked=len(comparisons), comparison_status=dict(Counter(r['comparison'] for r in comparisons)),
        crosswalk_targets_checked=len(checks), isco_difference_targets=sum(r['isco_difference'] for r in checks),
        pending_exclusion_targets=sum(r['exclusion_review_pending'] for r in checks),
        source_sha256={str(p.relative_to(root)): digest(p.read_bytes()) for p in (semantic_path, review_path)},
        interpretation='Volledige controle op beschikbare bronroutes en overeenkomsten; geen volledige inhoudelijke validatie. Naamgelijke CompetentNL–ESCO-kandidaten blijven onzeker. Hiërarchie-overlap bewijst geen vijfde digit. Ontbrekende of andere bronactiviteiten weerleggen een tekstkoppeling niet. ISCO blijft ongewijzigd; geen automatische promotie of nieuwe koppelingen.')
    dump(output / 'validation_report.json', report)
    return report
