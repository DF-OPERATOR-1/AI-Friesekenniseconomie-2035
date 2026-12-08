"""Inhoudelijke SBI-branches en hun classificatiehiërarchie voor beroepspagina's."""
import csv
import json
from collections import defaultdict
from .sbi_content import parse_sbi, SECTIONS, tokens, GENERIC
from .sbi_paths import SBI_SOURCE, SBI_MAPPINGS


def candidate_keywords(row, explicit=None):
    if explicit:
        return explicit[:4]
    if row.get('match_keywords'):
        return row['match_keywords'].split('|')[:4]
    if row.get('match_method') == 'directe_beroepsnaam':
        return [row['occupation']]
    passage = row.get('sbi_passage', '')
    shared = set(tokens(passage)) & set(tokens(row.get('occupation_passage', '')))
    return [word for word in tokens(passage) if word in shared and word not in GENERIC][:4]


def candidate_explanation(row, explicit=None):
    if explicit or row.get('explanation'):
        return dict(explanation=explicit or row['explanation'], branch_activity='', work_activity='')
    if row.get('match_method') == 'directe_beroepsnaam':
        return dict(explanation='Dit beroep wordt rechtstreeks genoemd in de beschrijving van deze branche.',
                    branch_activity='', work_activity='')

    def short(text):
        text = ' '.join(text.split())
        return text if len(text) <= 220 else text[:220].rsplit(' ', 1)[0] + '…'

    work = row.get('occupation_passage', '')
    # De taaknaam is een korte, zelfstandige beschrijving van de werkzaamheid.
    if ': ' in work:
        work = work.split(': ', 1)[0]
    return dict(explanation='De aansluiting zit in de overeenkomst tussen deze activiteiten:',
                branch_activity=short(row.get('sbi_passage', '')), work_activity=short(work))


def hierarchy_index(root):
    records = parse_sbi((root / SBI_SOURCE).read_text())
    names = {r['sbi_code']: r['title'] for r in records}
    sections = json.loads(
        (root / SBI_MAPPINGS / 'sbi2008_secties.json').read_text())['sections']
    return records, names, sections


def branch_hierarchy(code, names, sections):
    if not code.isdigit() or len(code) not in (4, 5):
        raise ValueError(f'Geen gedetailleerde SBI-code: {code}')
    division = code[:2]
    section = next(s for s, low, high in SECTIONS if low <= int(division) <= high)
    return dict(division=dict(code=division, label=names[division]),
                section=dict(code=section, label=sections[section]))


def load_rule_sector_profiles(root):
    path = root / 'data/processed/arbeidsmarkt/sbi_isco_inhoudelijk.csv'
    if not path.exists():
        raise FileNotFoundError('Inhoudelijke SBI-kandidaten ontbreken. Voer eerst '
                                'python -m research.pipeline.imports.sbi_content uit.')
    _, names, sections = hierarchy_index(root)
    additions_path = root / SBI_MAPPINGS / 'sbi_beroep_aanvullingen.json'
    additions = json.loads(additions_path.read_text())[
        'candidates'] if additions_path.exists() else []
    keywords = {(r['sbi_code'], r['occupation_uri']): r.get('keywords', [])
                for r in additions}
    explanations = {(r['sbi_code'], r['occupation_uri'])                    : r.get('explanation') for r in additions}
    result = defaultdict(list)
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream, delimiter=';'):
            if row['evidence_type'] != 'inhoudelijke_kandidaat' or row['review_status'] != 'te_beoordelen':
                raise ValueError(
                    'Onbekende bewijsstatus in inhoudelijke SBI-kandidaten')
            fields = row['match_fields'].split('|') if row.get('match_fields') else [
                field for field, column in [('Beroepsomschrijving', 'description_score'),
                                            ('Taken', 'tasks_score'), ('Vaardigheden',
                                                                       'skills_score'),
                                            ('Kennisgebieden', 'knowledge_areas_score')] if float(row[column] or 0) > 0]
            result[row['isco_code']].append(dict(
                code=row['sbi_code'], label=row['sbi_label'], version=row['sbi_version'],
                evidence='inhoudelijke_kandidaat', sources=[row['source_url']],
                occupation=row['occupation'], occupation_uri=row['occupation_uri'],
                review_status=row['review_status'], activities=row['sbi_activities'],
                exclusions=row['sbi_exclusions'], match_fields=fields,
                match_method=row.get('match_method', 'woord_tfidf'), rationale=row.get('rationale', ''),
                reasoning_route=row.get('reasoning_route', ''),
                occupation_excerpt=row.get('member_anchor', ''),
                source_line=int(row['source_line']) if row.get('source_line') else None,
                match_keywords=candidate_keywords(row, keywords.get(
                    (row['sbi_code'], row['occupation_uri']))),
                **candidate_explanation(row, explanations.get((row['sbi_code'], row['occupation_uri']))),
                **branch_hierarchy(row['sbi_code'], names, sections)))
    return dict(result)


def load_hybrid_sector_profiles(root):
    """Publiceer sectierelaties op ISCO-niveau, nooit als concrete beroepsmatch."""
    folder = root / 'data/processed/isco_sbi_hybrid'
    report = json.loads((folder / 'validation_report.json').read_text())
    if report['status'] != 'semantic_complete' or report['config']['sbi_level'] != 'section':
        raise ValueError(
            'Website vereist een voltooide hybride koppeling op SBI-sectieniveau')
    result = defaultdict(list)
    seen = set()
    with (folder / 'isco_sbi_links.csv').open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream, delimiter=';'):
            key = row['isco_code'], row['sbi_code']
            if key in seen or row['link_type'] not in ('empirisch', 'potentieel'):
                raise ValueError(f'Ongeldige of dubbele hybride sectorrelatie: {key}')
            seen.add(key)
            result[row['isco_code']].append(dict(
                code=row['sbi_code'], label=row['sbi_label'],
                isco_label=row['isco_label'], link_type=row['link_type'],
                mapping_ambiguity=row['mapping_ambiguity'] or None,
                similarity_score=float(row['similarity_score']
                                       ) if row['similarity_score'] else None,
                semantic_rank=int(row['semantic_rank']
                                  ) if row['semantic_rank'] else None,
                reference_period=row['reference_period'] or None,
                model_version=row['model_version'] or None,
                threshold=report['config']['threshold'],
                source_url='https://www.cbs.nl/nl-nl/cijfers/detail/85081NED' if row['link_type'] == 'empirisch'
                else 'https://www.cbs.nl/nl-nl/onze-diensten/methoden/classificaties/activiteiten/standaard-bedrijfsindeling--sbi--/de-toelichting-op-de-sbi-2008-versie-2018-update-2022'))
    for items in result.values():
        items.sort(key=lambda r: (
            r['link_type'] != 'empirisch', -(r['similarity_score'] or 0), r['code']))
    return dict(result)


def load_sector_profiles(root):
    """Semantische kandidaten op het diepste SBI-niveau per concreet beroep."""
    folder = root / 'data/processed/occupation_sbi_semantic'
    report = json.loads((folder / 'report.json').read_text())
    if report['method'] != 'bge_m3_per_concrete_occupation':
        raise ValueError('Onbekende methode voor gedetailleerde branchevoorstellen')
    _, names, sections = hierarchy_index(root)
    result = defaultdict(list)
    seen = set()
    with (folder / 'branch_candidates.csv').open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream, delimiter=';'):
            key = row['isco_code'], row['occupation_uri'], row['sbi_code']
            if key in seen:
                raise ValueError(f'Dubbele semantische branchekandidaat: {key}')
            seen.add(key)
            score = float(row['similarity_score'])
            if score < report['threshold']:
                raise ValueError(f'Score onder selectiedrempel: {key}')
            keywords = candidate_keywords(dict(sbi_passage=row['sbi_activities'],
                                               occupation_passage=row['occupation_description']))
            result[row['isco_code']].append(dict(
                code=row['sbi_code'], label=row['sbi_label'], version=row['sbi_version'],
                evidence='inhoudelijke_kandidaat', sources=[row['source_url']],
                occupation=row['occupation'], occupation_uri=row['occupation_uri'],
                review_status='te_beoordelen', activities=row['sbi_activities'],
                exclusions=row['sbi_exclusions'], match_method='embedding_cosine',
                match_fields=['Beroepsomschrijving', 'Taken',
                              'Kennisgebieden', 'Vaardigheden'],
                match_keywords=keywords, similarity_score=score,
                semantic_rank=int(row['semantic_rank']), model_version=row['model_version'],
                threshold=float(row['threshold']),
                exclusion_similarity=float(row['exclusion_similarity']) if row.get(
                    'exclusion_similarity') else None,
                exclusion_check=row.get('exclusion_check', 'niet_gecontroleerd'),
                checked_exclusions=row.get(
                    'exclusion_text_checked', row['sbi_exclusions']),
                relationship_kind='inhoudelijke_aansluiting',
                relationship_status='voorstel_niet_door_vakexpert_beoordeeld',
                explanation='De beschrijving van dit beroep lijkt op wat bedrijven in deze branche doen.',
                rationale='Semantisch voorstel op basis van BAAI/bge-m3; geen empirisch bewezen relatie.',
                branch_activity=row['sbi_activities'][:350],
                work_activity=row['occupation_description'][:350],
                occupation_excerpt=row['occupation_description'],
                source_line=int(row['source_line']),
                **branch_hierarchy(row['sbi_code'], names, sections)))
    for items in result.values():
        items.sort(key=lambda r: (r['occupation'], -r['similarity_score'], r['code']))
    return dict(result)
