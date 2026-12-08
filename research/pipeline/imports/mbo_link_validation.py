"""Bron- en inhoudscontrole voor één MBO–beroepselectie in beide richtingen.

Een geautomatiseerde controle is geen onafhankelijke menselijke validatie.
De oorspronkelijke kandidaten en beoordelingen blijven ongewijzigd.
"""
from collections import Counter, defaultdict
import csv
import gzip
import hashlib
import json
from functools import lru_cache
from pathlib import Path

from .mbo_esco_quality import checks, decide

POLICY = 'mbo-inhoudelijke-aansluiting-2'
POLICY_FILE = 'research/pipeline/config/mbo_link_validation.json'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read_csv(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream, delimiter=';'))


def candidate_reasons(candidate, course, job, config, policy):
    """Meerdere onafhankelijke velden zijn nodig; een hoge totaalscore is niet genoeg."""
    reasons = []
    if not job or candidate['isco'] != job['isco']:
        return ['beroepsidentificatie of ISCO wijkt af van bron']
    if not course.get('description') or not job.get('description'):
        return ['inhoudelijke bronbeschrijving ontbreekt']
    rule = checks(course, job, config)
    if rule['conflicts']:
        reasons.append('werkcontext of verantwoordelijkheden sluiten niet aan')
    if rule['qualification_review']:
        reasons.append('aanvullende kwalificatie of verantwoordelijkheid niet onderbouwd')
    components = candidate['components']
    if decide(candidate['score'], rule, components, config) not in ('verwant beroep', 'directe beroepsmatch'):
        reasons.append('bestaande inhoudelijke selectieregel niet gehaald')
    if (components.get('description') or 0) < policy['minimum_description']:
        reasons.append('onvoldoende overeenkomst van beroepsbeschrijvingen')
    if (components.get('tasks') or 0) < policy['minimum_work']:
        reasons.append('onvoldoende overeenkomst van werkzaamheden')
    evidence = candidate.get('work_evidence', [])
    if not evidence or not all(e.get('occupation_passage') and e.get('course_passage') for e in evidence):
        reasons.append('vergelijkbare bronpassages ontbreken')
    return reasons


@lru_cache(maxsize=2)
def validation_index(root_string):
    root = Path(root_string)
    quality_path = root / 'data/processed/mbo_esco_quality.json.gz'
    quality = json.loads(gzip.decompress(quality_path.read_bytes()))
    hashes = dict(quality['metadata']['source']['hashes'])
    # Controleer ook de volledige inhoudelijke invoer; nooit een gewijzigd bestand
    # combineren met oude embeddings of bewaarde passages.
    for relative, expected in hashes.items():
        path = root / relative
        if not path.exists() or digest(path) != expected:
            raise ValueError(f'MBO-bron gewijzigd; vernieuw de inhoudelijke vergelijking: {relative}')
    config = json.loads((root / 'research/pipeline/config/mbo_esco_quality.json').read_text())
    if config != quality['metadata']['config']:
        raise ValueError('MBO-modelconfiguratie wijkt af van de berekende onderbouwing')
    policy = json.loads((root / POLICY_FILE).read_text())
    # Beschrijvingen komen uitsluitend uit de opleidingsbron, niet uit voorspelde beroepen.
    descriptions = defaultdict(set)
    for row in read_csv(root / 'data/raw/competentnl/mbo.csv'):
        descriptions[row['code']].update(row[k].strip() for k in ('definitie', 'beschrijving') if row[k].strip())
    esco_path = root / 'data/raw/esco/v1.2.1/nl/occupations_nl.csv'
    with esco_path.open(encoding='utf-8-sig', newline='') as stream:
        esco = {r['conceptUri']: dict(isco=r['iscoGroup'], name=r['preferredLabel'], description=r['description']) for r in csv.DictReader(stream)}
    cnl = {r['uri']: dict(isco=r['isco_code'], name=r['naam'], description=r['definitie'])
           for r in read_csv(root / 'data/raw/competentnl/beroepen_isco.csv')}
    accepted, candidates, counts = {}, {}, Counter()
    for stored in quality['courses']:
        course = dict(stored, description='\n'.join(sorted(descriptions[stored['code']])))
        for candidate in stored['candidates']:
            key = (stored['code'], candidate['uri'], candidate['isco'])
            job = (esco if candidate['source'] == 'ESCO' else cnl).get(candidate['uri'])
            reasons = candidate_reasons(candidate, course, job, config, policy)
            counts.update(reasons or ['inhoudelijk geselecteerd'])
            candidates[key] = dict(reasons=reasons, components=candidate['components'],
                                   work_evidence=candidate.get('work_evidence', []))
            if not reasons:
                accepted[key] = candidates[key]
    content_path = root / 'data/mappings/mbo_inhoudelijke_beoordelingen.json'
    content_reviews = json.loads(content_path.read_text())
    for relative, expected in content_reviews['source_hashes'].items():
        if digest(root / relative) != expected:
            raise ValueError(f'Inhoudelijke MBO-beoordeling heeft gewijzigde bron: {relative}')
    hashes[str(content_path.relative_to(root))] = digest(content_path)
    search_path = root / 'data/processed/controles/mbo_volledige_kandidaten.json'
    search = json.loads(search_path.read_text())
    for relative, expected in search['source_hashes'].items():
        if digest(root / relative) != expected:
            raise ValueError(f'Volledige MBO-kandidaatzoekronde heeft gewijzigde bron: {relative}')
    if {c['code'] for c in search['courses']} != set(descriptions):
        raise ValueError('Volledige zoekronde dekt niet alle mbo-bronopleidingen')
    if len(content_reviews.get('course_assessments', [])) != len(descriptions):
        raise ValueError('Niet alle mbo-bronopleidingen hebben een vastgelegde beoordeling')
    hashes[str(search_path.relative_to(root))] = digest(search_path)
    for code, source in content_reviews.get('historical_course_sources', {}).items():
        descriptions[code] = {source['description']}
    reviews_path = root / 'data/mappings/opleiding_beroep_proef_beoordelingen.json'
    reviews = json.loads(reviews_path.read_text())
    # Een eerder verplaatste bron mag uitsluitend op identieke inhoud worden gevonden.
    for relative, expected in reviews['source_hashes'].items():
        path = root / relative
        if not path.exists() and relative == 'data/mappings/opleiding_beroep.csv':
            path = root / 'data/processed/opleiding_beroep.csv'
        if not path.exists() or digest(path) != expected:
            raise ValueError(f'Bron van MBO-beoordeling gewijzigd: {relative}')
        hashes[str(path.relative_to(root))] = expected
    for relative in (POLICY_FILE, 'research/pipeline/config/mbo_esco_quality.json',
                     'data/processed/mbo_esco_quality.json.gz',
                     'data/mappings/opleiding_beroep_proef_beoordelingen.json'):
        hashes[relative] = digest(root / relative)
    return dict(accepted=accepted, candidates=candidates, counts=dict(counts), cnl=cnl,
                reviews=reviews['reviews'], content_reviews=content_reviews, descriptions=descriptions, search=search, hashes=hashes, courses=len(quality['courses']),
                candidate_count=len(candidates))


def validate_relations(data, index):
    """Zelfde toelatingsregel voor detailpagina, omgekeerd zoeken en scenario's."""
    selected, held = [], []
    for row in data['relations']:
        key = (row['code'], row['occupation_uri'], row['isco'])
        checked = index['candidates'].get(key)
        reasons = []
        if row['code'] in index['reviews']:
            review = index['reviews'][row['code']]
            job = index['cnl'].get(row['occupation_uri'])
            # Een behouden CBS-groepsnaam bewijst geen specifieke opleidingsrelatie.
            if review.get('keep_baseline'):
                reasons.append('alleen bestaande groepskoppeling; inhoudelijke onderbouwing ontbreekt')
            elif not job or job['isco'] != row['isco']:
                reasons.append('beoordeeld beroep wijkt af van CompetentNL-bron')
            elif not review.get('note') or not review.get('evidence'):
                reasons.append('brongebonden onderbouwing ontbreekt')
            checked = dict(review_note=review['note'], evidence=review.get('evidence', []))
        elif row['code'] in {r['code'] for r in index['content_reviews']['exact_content_reviews']}:
            reasons = ['inhoudelijke beoordeling vervangt modelvoorstellen voor deze opleiding']
        elif row['isco'] not in index['content_reviews']['model_scope'].get(row['code'], []):
            reasons = ['beroepsrichting niet onderbouwd bij beoordeling van werkzaamheden en werkcontext']
        elif key not in index['accepted']:
            reasons = checked['reasons'] if checked else ['modelonderbouwing ontbreekt']
        if reasons:
            held.append(dict(code=row['code'], occupation_uri=row['occupation_uri'],
                             isco=row['isco'], occupation=row['occupation'], reasons=reasons))
            continue
        selected.append(dict(row, status='Inhoudelijke aansluiting',
                             validation=dict(policy=POLICY, type='source_and_content_checks',
                                             independent_human_validation=False, evidence=checked)))
    metadata = dict(data['metadata'], validation=dict(policy=POLICY,
                    source_hashes=index['hashes'], checked_candidates=index['candidate_count'],
                    checked_source_courses=index['courses'], accepted_relations=len(selected),
                    held_relations=len(held), independent_human_validation=False),
                    note='Inhoudelijke aansluiting, geen gemeten beroepsverdeling of toelatingsbewijs.')
    return dict(data, relations=selected, metadata=metadata), held


@lru_cache(maxsize=2)
def qualification_years(root_string):
    """Exacte SBB-code/jaar-relaties, met de bestaande gecontroleerde bronhashes."""
    from .opleidingen import COHORTS, qualifications
    root = Path(root_string)
    snapshot = json.loads(gzip.decompress((root / 'data/processed/mbo_opleidingen.json.gz').read_bytes()))
    expected = {r['file']: r['sha256'] for r in snapshot['sources']}
    by_year, hashes = {}, {}
    for year, (filename, *fields) in COHORTS.items():
        path = root / 'data/raw/crebo' / filename
        if digest(path) != expected[filename]:
            raise ValueError(f'SBB-koppeltabel voor schooljaar gewijzigd: {filename}')
        by_year[str(year)] = qualifications(path, fields)
        hashes[str(path.relative_to(root))] = expected[filename]
    return by_year, hashes


MBO_SNAPSHOT = 'data/processed/mbo_isco_gecontroleerd.json.gz'
MBO_SNAPSHOT_INPUTS = (
    'data/mappings/mbo_inhoudelijke_beoordelingen.json',
    'data/mappings/opleiding_beroep_proef_beoordelingen.json',
    'data/mappings/mbo_codefamilies.json',
    'data/mappings/crebo_codefamilies_bronselectie.csv',
    'data/processed/mbo_opleidingen.json.gz',
    'data/processed/mbo_beroep_matches.csv',
    'data/processed/mbo_esco_quality.json.gz',
    POLICY_FILE, 'research/pipeline/config/mbo_esco_quality.json',
    'research/pipeline/imports/mbo_link_validation.py',
    'research/pipeline/imports/mbo_website_matches.py',
)


def load_mbo_snapshot(root, courses):
    """Publiceer gecontroleerde relaties in CI, zonder lokale brondata te vereisen."""
    root = Path(root)
    payload = json.loads(gzip.decompress((root / MBO_SNAPSHOT).read_bytes()))
    if payload['schema_version'] != 1 or payload['policy'] != POLICY:
        raise ValueError('Onbekende MBO-publicatiesnapshot')
    for relative, expected in payload['input_hashes'].items():
        if digest(root / relative) != expected:
            raise ValueError(f'MBO-publicatiesnapshot vernieuwen; invoer gewijzigd: {relative}')
    encoded = json.dumps(payload['relations'], ensure_ascii=False, sort_keys=True).encode()
    if hashlib.sha256(encoded).hexdigest() != payload['relations_sha256']:
        raise ValueError('MBO-publicatiesnapshot bevat gewijzigde relaties')
    requested = {c['code']: c for c in courses['courses'] if c['education_type']=='mbo'}
    for code, course in requested.items():
        if code not in payload['catalogue'] or set(course['years']) - set(payload['catalogue'][code]):
            raise ValueError(f'MBO-publicatiesnapshot vernieuwen voor opleidingscode/jaar: {code}')
    relations = []
    for row in payload['relations']:
        course = requested.get(row['code'])
        if not course:
            continue
        years = sorted(set(row['years']) & set(course['years']))
        if years:
            relations.append(dict(row, years=years, course_name=' / '.join(course['years'][years[-1]]['names'])))
    metadata = dict(payload['metadata'])
    metadata['coverage'] = dict(metadata['coverage'], website_mbo_courses=len(requested),
        matched_website_courses=len({r['code'] for r in relations}), published_relations=len(relations))
    metadata['validation'] = dict(metadata['validation'], accepted_relations=len(relations),
        publication_snapshot=MBO_SNAPSHOT)
    return dict(relations=relations, pending={c:n for c,n in payload['pending'].items() if c in requested}, metadata=metadata)


def refresh_mbo_snapshot(root):
    """Eenmalig vanuit de volledige lokale bronset; geen model opnieuw trainen."""
    root = Path(root)
    from .opleidingen import build_courses
    from research.onderwijs.restgroep_scenario import load
    courses = {c['code']: c for c in build_courses(root)['courses'] if c['education_type']=='mbo'}
    for population in ('studenten', 'afgestudeerden'):
        rest = load(root, population=population)
        for c in rest['levels']['mbo']['courses']:
            item = courses.setdefault(c['code'], dict(code=c['code'], education_type='mbo', years={}))
            for year in c['years']:
                item['years'].setdefault(year, dict(names=[c['name']]))
    result = build_validated_mbo_matches(root, dict(courses=list(courses.values())))
    payload = dict(schema_version=1, policy=POLICY,
        catalogue={code:sorted(c['years']) for code,c in courses.items()},
        input_hashes={p:digest(root/p) for p in MBO_SNAPSHOT_INPUTS}, **result)
    payload['relations_sha256'] = hashlib.sha256(json.dumps(result['relations'], ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    (root/MBO_SNAPSHOT).write_bytes(gzip.compress((json.dumps(payload,ensure_ascii=False)+'\n').encode(),mtime=0))
    return len(result['relations'])


def build_validated_mbo_matches(root, courses):
    from .mbo_website_matches import build_mbo_matches
    from .opleiding_families import load_code_families
    root = Path(root)
    if not (root/'data/raw/competentnl/mbo.csv').is_file():
        return load_mbo_snapshot(root, courses)
    index = validation_index(str(root.resolve()))
    requested = {c['code']: c for c in courses['courses'] if c['education_type'] == 'mbo'}
    # Neem ook de inhoudelijk beschreven broncodes mee als startpunt. Oudere codes
    # worden alleen via een gecontroleerde kwalificatiecode én niveau verbonden.
    raw = json.loads(gzip.decompress((root / 'data/processed/mbo_esco_quality.json.gz').read_bytes()))
    source_courses = {c['code']: dict(code=c['code'], education_type='mbo',
                      years={'bron': dict(names=[c['name']])}) for c in raw['courses']}
    for code, source in index['content_reviews'].get('historical_course_sources', {}).items():
        source_courses[code] = dict(code=code, education_type='mbo', years={'bron': dict(names=[source['name']])})
    source_courses.update(requested)
    result, _ = validate_relations(build_mbo_matches(root, dict(courses=list(source_courses.values()))), index)
    by_pair = {(r['code'], r['occupation_uri'], r['isco']): r for r in result['relations']}
    for review in index['content_reviews']['exact_content_reviews'] + index['content_reviews'].get('historical_content_reviews', []):
        code = review['code']
        if code not in source_courses:
            continue
        job = index['cnl'].get(review['occupation_uri'])
        if not job or job['isco'] != review['isco'] or job['description'] != review['occupation_passage']:
            raise ValueError('Bronpassage of ISCO van inhoudelijke MBO-beoordeling gewijzigd')
        normalize = lambda text: ' '.join(text.split())
        fragments = sorted(index['descriptions'][code])
        allowed_passages = [normalize('\n'.join(fragments)), normalize('\n'.join(reversed(fragments)))]
        if not review.get('rationale') or normalize(review['course_passage']) not in allowed_passages:
            raise ValueError(f'Opleidingspassage van inhoudelijke MBO-beoordeling wijkt af: {code}')
        course = source_courses[code]
        key = (code, review['occupation_uri'], review['isco'])
        historical = index['content_reviews'].get('historical_course_sources', {}).get(code)
        references = [dict(title='CompetentNL: opleidings- en beroepsbeschrijving', url='https://www.competentnl.nl/')]
        if historical:
            references.insert(0, dict(title='SBB: '+historical['name'], url=historical['url']))
        by_pair[key] = dict(code=code, course_name=' / '.join(course['years'][max(course['years'])]['names']),
            years=sorted(course['years']), occupation_uri=review['occupation_uri'],
            occupation=review['occupation'], isco=review['isco'], source='CompetentNL',
            status='Inhoudelijke aansluiting', score=None, note=review['rationale'],
            method='Brongebonden inhoudelijke vergelijking',
            evidence=references,
            validation=dict(policy=POLICY, type='source_content_review', independent_human_validation=False,
                            evidence=review))
    snapshot = json.loads(gzip.decompress((root / 'data/processed/mbo_opleidingen.json.gz').read_bytes()))
    known_years = {c['code']: c['years'] for c in snapshot['courses']}
    # Ook landelijke scenario-opleidingen buiten de Friese selectie krijgen alleen
    # een familieverbinding wanneer de SBB-tabel van dat schooljaar die bevestigt.
    cohort_qualifications, cohort_hashes = qualification_years(str(root.resolve()))
    result['metadata']['validation']['source_hashes'].update(cohort_hashes)
    families = load_code_families(root)
    # De gewone onderwijsfamilies zijn beperkt tot de DUO-selectie. De inhoudelijke
    # bron bevat ook vernieuwde codes uit 2026–2027. Verbind deze alleen via het
    # volledige, op hash gecontroleerde register; nooit via overeenkomstige namen.
    reference = json.loads((root / 'data/mappings/mbo_codefamilies.json').read_text())['families'][0]
    registry_path = root / reference['registry_file']
    if digest(registry_path) != reference['registry_sha256']:
        raise ValueError('Volledige CREBO-register wijkt af van gecontroleerde bron')
    index['hashes'][reference['registry_file']] = digest(registry_path)
    registry_groups = defaultdict(list)
    for row in read_csv(registry_path):
        if row['Erkende opleidingscode'] not in source_courses:
            continue
        qualification, level = row['Beroep code'], row['Niveau']
        if qualification not in ('', 'b0000', 'b9999') and level in ('1', '2', '3', '4'):
            registry_groups[(qualification, level)].append(row['Erkende opleidingscode'])
    families += [dict(id=f'bron-{q}-niveau-{level}', qualification=q,
                    codes=[dict(code=code) for code in codes], sources=[reference['sources'][1]])
                 for (q, level), codes in registry_groups.items() if len(codes) > 1]
    for family in families:
        codes = {entry['code'] for entry in family['codes']}
        seeds = [r for r in list(by_pair.values()) if r['code'] in codes and 'qualification_route' not in r]
        for code in codes & set(requested):
            # Een afzonderlijk beoordeeld geval wordt nooit via een familie overschreven.
            if code in index['reviews']:
                continue
            course = requested[code]
            years = [year for year, details in course['years'].items()
                     if any(q['code'] == family['qualification'] for q in
                            details.get('qualifications', known_years.get(code, {}).get(year, {}).get('qualifications', cohort_qualifications.get(year, {}).get(code, []))))]
            if not years:
                continue
            for seed in seeds:
                key = (code, seed['occupation_uri'], seed['isco'])
                if key in by_pair:
                    continue
                by_pair[key] = dict(seed, code=code, years=sorted(years),
                    course_name=' / '.join(course['years'][max(years)]['names']),
                    qualification_route=dict(source_code=seed['code'], qualification=family['qualification'],
                        family=family['id'], sources=family['sources']),
                    note=seed['note']+' Gekoppeld via dezelfde gecontroleerde SBB-kwalificatie en hetzelfde opleidingsniveau.')
    for relative in ('data/mappings/mbo_codefamilies.json', 'data/mappings/crebo_codefamilies_bronselectie.csv',
                     'data/processed/mbo_opleidingen.json.gz'):
        result['metadata']['validation']['source_hashes'][relative] = digest(root / relative)
    result['relations'] = sorted((r for r in by_pair.values() if r['code'] in requested),
                                key=lambda r:(r['code'], r['isco'], r['occupation_uri']))
    result['metadata']['coverage'].update(website_mbo_courses=len(requested), matched_website_courses=len({r['code'] for r in result['relations']}),
                                         published_relations=len(result['relations']))
    result['metadata']['validation']['accepted_relations'] = len(result['relations'])
    return result


def audit(root):
    root = Path(root)
    from .mbo_website_matches import build_mbo_matches
    from .mbo_esco import load_data
    # Deze bestaande bronlezer controleert ook alle ESCO–ISCO-hiërarchieroutes.
    courses, _, _ = load_data(root)
    website = json.loads((root / 'website/public/data/atlas/opleidingen.json').read_text())
    all_courses = dict(courses=[dict(code=c['code'], education_type='mbo', years={'bron': dict(names=[c['name']])}) for c in courses])
    index = validation_index(str(root.resolve()))
    selected, held = validate_relations(build_mbo_matches(root, all_courses), index)
    _, web_held = validate_relations(build_mbo_matches(root, website), index)
    web = build_validated_mbo_matches(root, website)
    all_source = build_validated_mbo_matches(root, all_courses)
    report = dict(policy=POLICY, sources=index['hashes'], checked_courses=index['courses'],
                  checked_candidates=index['candidate_count'], candidate_checks=index['counts'],
                  selected_source_relations=len(all_source['relations']), held_source_relations=held,
                  website_courses=sum(c['education_type']=='mbo' for c in website['courses']),
                  website_matched_courses=len({r['code'] for r in web['relations']}),
                  website_relations=len(web['relations']), held_website_relations=web_held,
                  added_content_reviews=len(index['content_reviews']['exact_content_reviews']),
                  qualification_routes=sum('qualification_route' in r for r in web['relations']),
                  historical_source_courses=len(index['content_reviews'].get('historical_course_sources', {})),
                  full_cnl_search=dict(courses=len(index['search']['courses']),
                      occupations=index['search']['occupations'],
                      searched_pairs=len(index['search']['courses'])*index['search']['occupations']),
                  source_course_assessments=index['content_reviews']['course_assessments'],
                  website_course_coverage=[dict(code=c['code'],
                      names=sorted({n for y in c['years'].values() for n in y['names']}),
                      matched=any(r['code']==c['code'] for r in web['relations']))
                      for c in website['courses'] if c['education_type']=='mbo'],
                  occupation_coverage=[dict(uri=uri, name=j['name'], isco=j['isco'],
                      source_courses=sorted({r['code'] for r in all_source['relations']
                                             if r['occupation_uri']==uri})) for uri,j in index['cnl'].items()],
                  independent_human_validation=False,
                  note='Volledige geautomatiseerde bron- en consistentiecontrole; geen onafhankelijk gemeten precisie/recall. Ontbrekende inhoud is geen negatieve beroepskoppeling.')
    target = root / 'data/processed/controles/mbo_isco_broncontrole.json'
    target.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if isinstance(v, int)}, ensure_ascii=False))


if __name__ == '__main__':
    audit(Path(__file__).resolve().parents[3])
