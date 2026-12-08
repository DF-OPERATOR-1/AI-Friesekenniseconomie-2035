"""Beredeneerde SBI-voorstellen voor alle concrete beroepen, met bronspoor.

De assistent heeft de routes en functie-uitzonderingen inhoudelijk opgesteld.
De toepassing op beroepsprofielen is reproduceerbaar, geen onafhankelijke
vakexpertvalidatie en geen gemeten verdeling van beroepen over bedrijfstakken.
"""
import csv
from collections import Counter, defaultdict
import hashlib
import json
import re
import unicodedata

from .sbi_content import SOURCE, WEIGHTS, reasoned_candidates
from .sbi_paths import SBI_MAPPINGS

RULE_FILES = ('sbi_beroepsfamilies.tsv', 'sbi_functiespecificaties.tsv',
              'sbi_winkelassortimenten.tsv', 'sbi_beroep_aanvullingen.json')


def read_table(path):
    with path.open(encoding='utf-8', newline='') as stream:
        return list(csv.DictReader(stream, delimiter='\t'))


def terms(text):
    text = ''.join(c for c in unicodedata.normalize(
        'NFKD', text.casefold()) if not unicodedata.combining(c))
    stop = set('van het een voor door met niet geen deze overige werk werkt werkzaamheden voorbeelden bedrijf medewerker manager hoofd leiding ondernemer bedrijfsleider zowel bijvoorbeeld maken werken'.split())
    return {t for t in re.findall(r'[a-z]{4,}', text) if t not in stop}


def overlap(left, right):
    """Alleen ordening binnen de inhoudelijk afgebakende branchekeuze."""
    return sum(any(a == b or (len(a) >= 5 and len(b) >= 5 and (a.startswith(b) or b.startswith(a)))
                   for b in right) for a in left)


def source_anchor(sector, member):
    lines = [line for line in sector['included'].splitlines() if line.strip()]
    reference = terms(member['name'] + ' ' + member.get('description', ''))
    if lines:
        anchor = max(lines, key=lambda line: overlap(terms(line), reference))
        return anchor, 'included'
    return sector['title'], 'title'


def member_anchor(member):
    if member.get('description', '').strip():
        return re.split(r'(?<=[.!?])\s+', member['description'].strip())[0], 'description'
    return member['name'], 'name'


def load_rules(root, sectors):
    folder = root / SBI_MAPPINGS
    families = read_table(folder / RULE_FILES[0])
    specific = read_table(folder / RULE_FILES[1])
    retail = read_table(folder / RULE_FILES[2])
    by_isco = {}
    for rule in families:
        for code in rule['isco_codes'].split(','):
            if code in by_isco:
                raise ValueError(f'Dubbele beroepsfamilie: {code}')
            by_isco[code] = rule
    for name, rows in [(RULE_FILES[0], families), (RULE_FILES[1], specific), (RULE_FILES[2], retail)]:
        for line, row in enumerate(rows, 2):
            for code in row.get('sbi_codes', row.get('sbi_code', '')).split(','):
                if code not in sectors or len(code) not in (4, 5):
                    raise ValueError(f'Ongeldige detailbranche {code} in {name}:{line}')
            if row.get('pattern'):
                re.compile(row['pattern'], re.I)
    return by_isco, specific, retail


def choose_rule(member, by_isco, specific, retail):
    if member['isco_code'] not in by_isco:
        raise ValueError(f'Geen inhoudelijke route voor ISCO {member["isco_code"]}')
    name = member['name']
    if member['isco_code'] in ('5221', '5222', '5223'):
        for line, rule in enumerate(retail, 2):
            if re.search(rule['pattern'], name, re.I):
                return (dict(sbi_codes=rule['sbi_code'],
                             explanation=f'Je helpt klanten met {rule["activity"]} of organiseert die dienstverlening. '
                             'Dat past bij bedrijven die deze producten of diensten aanbieden.',
                             keywords=('Verkoop|' if rule['sbi_code'].startswith(('45', '46', '47')) else 'Dienstverlening|') + rule['activity'].capitalize()),
                        f'{RULE_FILES[2]}:{line}', True)
    ordered = sorted(enumerate(specific, 2), key=lambda pair: -
                     int(pair[1].get('priority') or 0))
    for line, rule in ordered:
        if member['isco_code'] in rule['isco_codes'].split(',') and re.search(rule['pattern'], name, re.I):
            return rule, f'{RULE_FILES[1]}:{line}', True
    rule = by_isco[member['isco_code']]
    return rule, f'{RULE_FILES[0]}:ISCO={member["isco_code"]}', False


def generate(root, sector_records, members):
    member_keys = [(m['isco_code'], m['uri']) for m in members]
    if len(member_keys) != len(set(member_keys)):
        raise ValueError('Dubbel concreet bronberoep in de SBI-toewijzing')
    sectors = {s['sbi_code']: s for s in sector_records}
    by_isco, specific, retail = load_rules(root, sectors)
    explicit = reasoned_candidates(
        root / SBI_MAPPINGS / 'sbi_beroep_aanvullingen.json', sector_records, members)
    explicit_by_member = defaultdict(list)
    for row in explicit:
        explicit_by_member[(row['isco_code'], row['occupation_uri'])].append(row)
    rows, audit = [], []
    for member in sorted(members, key=lambda m: (m['isco_code'], m['uri'])):
        member_key = (member['isco_code'], member['uri'])
        if member_key in explicit_by_member:
            for row in explicit_by_member[member_key]:
                row['reasoning_route'] = 'individuele_aanvulling'
                row['rule_reference'] = RULE_FILES[3]
                row['member_anchor'], row['member_anchor_field'] = member_anchor(member)
                row['sbi_anchor'], row['sbi_anchor_field'] = source_anchor(
                    sectors[row['sbi_code']], member)
                rows.append(row)
            audit.append(dict(isco_code=member['isco_code'], occupation_uri=member['uri'], occupation=member['name'],
                              route='individuele_aanvulling', candidates=len(explicit_by_member[member_key])))
            continue
        rule, reference, specific_match = choose_rule(member, by_isco, specific, retail)
        codes = rule['sbi_codes'].split(',')
        # Bij een brede functienaam geldt de opgestelde voorkeursroute. Een losse
        # woordovereenkomst in een lange SBI-toelichting mag die niet vervangen.
        selected = codes[:3] if specific_match else codes[:1]
        occupation_passage, occupation_field = member_anchor(member)
        for code in selected:
            sector = sectors[code]
            anchor, anchor_field = source_anchor(sector, member)
            if anchor not in sector[anchor_field] or occupation_passage not in member[occupation_field]:
                raise ValueError(f'Bronankers ontbreken bij {member_key} → {code}')
            row = dict(sbi_code=code, sbi_label=sector['title'],
                       sbi_version='SBI 2008 versie 2018 update 2022', isco_code=member['isco_code'],
                       occupation=member['name'], occupation_uri=member['uri'], score=None,
                       exclusion_similarity=None, evidence_type='inhoudelijke_kandidaat', review_status='te_beoordelen',
                       match_method='inhoudelijk_beredeneerd', reasoning_route='functiespecificatie' if specific_match else 'beroepsfamilie',
                       rule_reference=reference, explanation=rule['explanation'],
                       match_keywords=rule['keywords'], match_fields='Beroepsomschrijving|Beroepsfamilie', shared_terms='',
                       rationale=f'{rule["explanation"]} Beroepsbron: “{occupation_passage}”. '
                       f'SBI-bron: “{anchor}”. Beredeneerde route: {reference}.',
                       sbi_activities=sector['included'], sbi_exclusions=sector['excluded'],
                       occupation_description=member.get('description', ''), occupation_passage=occupation_passage,
                       sbi_passage=anchor, member_anchor=occupation_passage, member_anchor_field=occupation_field,
                       sbi_anchor=anchor, sbi_anchor_field=anchor_field, vacancy_context='[]',
                       source_url=SOURCE, source_line=sector['source_line'])
            for field in WEIGHTS:
                row[field + '_score'] = None
                if field != 'description':
                    row[field +
                        '_evidence'] = json.dumps(member.get(field, []), ensure_ascii=False)
            rows.append(row)
        audit.append(dict(isco_code=member['isco_code'], occupation_uri=member['uri'], occupation=member['name'],
                          route='functiespecificatie' if specific_match else 'beroepsfamilie',
                          candidates=len(selected), rule_reference=reference))
    covered = {(r['isco_code'], r['occupation_uri']) for r in rows}
    expected = {(m['isco_code'], m['uri']) for m in members}
    if covered != expected:
        raise ValueError(
            f'Onvolledige inhoudelijke SBI-toewijzing: {len(expected - covered)} beroepen ontbreken')
    metadata = dict(method='Assistent-opgestelde inhoudelijke beroepsfamilies met functie- en assortimentuitzonderingen; '
                    'automatisch en herleidbaar toegepast op alle concrete bronberoepen. Geen individuele vakexpertvalidatie.',
                    rules_folder=str(SBI_MAPPINGS),
                    rules_sha256={name: hashlib.sha256(
                        (root / SBI_MAPPINGS / name).read_bytes()).hexdigest() for name in RULE_FILES},
                    rule_groups=len(by_isco), individual_occupations=len(explicit_by_member),
                    occupation_routes=dict(Counter(a['route'] for a in audit)))
    return rows, audit, metadata
