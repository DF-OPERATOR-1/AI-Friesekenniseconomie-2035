"""Controleerbare tekstkandidaten SBI–beroep–ISCO met afzonderlijke CBS-context."""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
import hashlib
import json
import math
from pathlib import Path
import re

import pandas as pd
from .sbi_paths import SBI_SOURCE, SBI_MAPPINGS

ROOT = Path(__file__).resolve().parents[3]
SOURCE = 'https://www.cbs.nl/nl-nl/onze-diensten/methoden/classificaties/activiteiten/standaard-bedrijfsindeling--sbi--/de-toelichting-op-de-sbi-2008-versie-2018-update-2022'
PDF = 'https://www.cbs.nl/-/media/cbs/onze-diensten/methoden/classificaties/documents/2022/2022ep05-sbi-toelichting.pdf'
WEIGHTS = dict(description=.4, tasks=.4, skills=.05, knowledge_areas=.15)
STOP = set('de het een en of van voor in op aan met tot te die dat deze dit niet ook worden wordt zijn als bij door uit om is omvat klasse overige andere meer zoals onder over'.split())
GENERIC = STOP | set('werkzaamheden voorbeelden maken uitvoeren zorgen werken werk informatie gegevens gebruiken geven ontwikkelen ondersteunen beheren onderzoeken gebied activiteiten diensten producten nieuwe verschillende kunnen zowel behulp toepassing gebruik algemeen bedrijven bedrijf instellingen instelling grote kleine geen'.split())
SECTIONS = [('A', 1, 3), ('B', 5, 9), ('C', 10, 33), ('D', 35, 35), ('E', 36, 39), ('F', 41, 43), ('G', 45, 47), ('H', 49, 53), ('I', 55, 56), ('J', 58, 63),
            ('K', 64, 66), ('L', 68, 68), ('M', 69, 75), ('N', 77, 82), ('O', 84, 84), ('P', 85, 85), ('Q', 86, 88), ('R', 90, 93), ('S', 94, 96), ('T', 97, 98), ('U', 99, 99)]


def parse_sbi(text):
    records, current, excluded = [], None, False
    for number, line in enumerate(text.splitlines(), 1):
        heading = re.match(r'^#{2,6} (\d{2,5}) (.+)$', line)
        if heading:
            code, title = heading.groups()
            current = dict(sbi_code=code, title=title, included=[],
                           excluded=[], source_line=number)
            records.append(current)
            excluded = False
        elif line.startswith('#'):
            current = None
        elif current is not None:
            if re.search(r'Deze .* omvat niet', line, re.I):
                excluded = True
            elif re.search(r'Deze .* omvat', line, re.I):
                excluded = False
            elif line.strip():
                current['excluded' if excluded else 'included'].append(
                    line.strip(' -*'))
    codes = [r['sbi_code'] for r in records]
    if len(codes) != len(set(codes)):
        raise ValueError('Dubbele SBI-koppen; controleer Markdown-conversie')
    for row in records:
        for field in ('included', 'excluded'):
            row[field] = '\n'.join(row[field])
    return records


def load_sbi_records(root):
    """Offline publicatie gebruikt de vastgelegde SBI-catalogus, geen download."""
    root = Path(root)
    source = root / SBI_SOURCE
    if source.is_file():
        return parse_sbi(source.read_text())
    snapshot = root / 'data/processed/sbi2008_catalogus.json.gz'
    data = json.loads(gzip.decompress(snapshot.read_bytes()))
    encoded = json.dumps(data['records'], ensure_ascii=False, sort_keys=True).encode()
    if data['schema_version'] != 1 or data['source'] != str(SBI_SOURCE) or hashlib.sha256(encoded).hexdigest() != data['records_sha256']:
        raise ValueError('Ongeldige opgeslagen SBI 2008-catalogus')
    return data['records']


def tokens(text):
    return Counter(t for t in re.findall(r'[^\W\d_]{3,}', text.lower()) if t not in STOP)


def field_text(member, field):
    if field == 'description':
        return member['name'] + ' ' + member.get(field, '')
    return ' '.join(r.get('name', '') + ' ' + r.get('description', '') for r in member.get(field, []))


class TextIndex:
    """Vergelijk concrete taken apart; een lange takenlijst verdunt geen taakmatch."""

    def __init__(self, members):
        documents = defaultdict(list)
        for i, member in enumerate(members):
            for field in WEIGHTS:
                texts = [field_text(member, field)] if field == 'description' else [
                    r.get('name', '') + ' ' + r.get('description', '') for r in member.get(field, [])]
                for text in set(texts):
                    if text.strip():
                        documents[(field, text)].append((i, field))
        counted = [(targets, tokens(text)) for (_, text), targets in documents.items()]
        df = Counter(t for _, counts in counted for t in counts)
        self.idf = {t: math.log((1 + len(counted)) / (1 + n)) +
                    1 for t, n in df.items()}
        self.targets = [targets for targets, _ in counted]
        self.postings = defaultdict(list)
        for document, (_, counts) in enumerate(counted):
            for t, value in self.vector(counts).items():
                self.postings[t].append((document, value))

    def vector(self, counts):
        values = {t: (1 + math.log(n)) * self.idf[t]
                  for t, n in counts.items() if t in self.idf}
        norm = math.sqrt(sum(v*v for v in values.values())) or 1
        return {t: v / norm for t, v in values.items()}

    def query(self, text):
        documents = defaultdict(float)
        for token, value in self.vector(tokens(text)).items():
            for document, weight in self.postings[token]:
                documents[document] += value * weight
        scores = defaultdict(lambda: defaultdict(float))
        for document, score in documents.items():
            for i, field in self.targets[document]:
                scores[i][field] = max(scores[i][field], score)
        return scores


def covers(parent, child):
    """Alleen classificatiecontext; nooit waarneming naar detailniveau verplaatsen."""
    if parent == 'A-U':
        return False
    section = next((s for s, lo, hi in SECTIONS if lo <= int(child[:2]) <= hi), None)
    if parent.isalpha():
        return parent == section
    if '-' in parent:
        lo, hi = parent.split('-')
        if lo.isdigit() and hi.isdigit():
            return int(lo) <= int(child[:2]) <= int(hi)
        return bool(section and lo <= section <= hi)
    return child.startswith(parent)


def read_csv(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream, delimiter=';'))


def direct_occupation_name(sector, member):
    name = re.sub(r'[^a-z0-9]', '', member['name'].lower())
    title = re.sub(r'[^a-z0-9]', '', sector['title'].lower())
    return len(name) > 5 and title in {name, name + 's', name + 'en'}


def supporting_passages(sector, member):
    """Vereis meerdere inhoudelijke woorden in omschrijving of één concrete taak."""
    if direct_occupation_name(sector, member):
        return dict(field='Beroepsnaam', occupation_passage=member['name'], sbi_passage=sector['title'],
                    rationale=f'De SBI-toelichting benoemt deze beroepsactiviteit rechtstreeks: “{sector["title"]}”. '
                    f'Dit sluit aan bij het beroep {member["name"]}.')
    sbi_terms = set(tokens(sector['title'] + ' ' + sector['included'])) - GENERIC
    passages = [('Beroepsomschrijving', sentence) for sentence in
                re.split(r'(?<=[.!?])\s+', member.get('description', '')) if sentence.strip()]
    passages += [('Taken', r.get('name', '') + ': ' + r.get('description', ''))
                 for r in member.get('tasks', [])]
    supported = []
    for field, passage in passages:
        if sector['title'].lower().startswith('vervaardiging') and not re.search(
                r'\b(vervaardig\w*|producer\w*|fabric\w*|assembl\w*|productie\w*|maken|maakt|bouwt|bouwen)\b', passage, re.I):
            continue
        shared = (set(tokens(passage)) - GENERIC) & sbi_terms
        if len(shared) >= 2:
            supported.append((len(shared), field, passage, shared))
    if not supported:
        return None
    _, field, passage, shared = max(
        supported, key=lambda r: (r[0], r[1] == 'Beroepsomschrijving'))
    lines = [sector['title']] + sector['included'].splitlines()
    activity = max(lines, key=lambda line: len(set(tokens(line)) & shared))
    return dict(field=field, occupation_passage=passage, sbi_passage=activity,
                rationale=f'De SBI-toelichting noemt: “{activity}”. Bij {member["name"]} sluit dit aan bij '
                f'{field.lower()}: “{passage}”.')


def select_per_occupation(candidates, additions, top_k):
    explicit_members = {(r['isco_code'], r['occupation_uri']) for r in additions}
    grouped = defaultdict(list)
    for row in candidates:
        key = (row['isco_code'], row['occupation_uri'])
        if key not in explicit_members:
            grouped[key].append(row)
    result = []
    for key in sorted(grouped):
        direct = [r for r in grouped[key] if r.get(
            'match_method') == 'directe_beroepsnaam']
        result.extend(
            sorted(direct or grouped[key], key=lambda r: (-r['score'], r['sbi_code']))[:top_k])
    return result + additions


def reasoned_candidates(path, sectors, members):
    """Maak expliciete voorstellen zonder ze als woordscore of review te presenteren."""
    source = json.loads(path.read_text())
    by_code = {s['sbi_code']: s for s in sectors}
    by_member = {(m['isco_code'], m['uri']): m for m in members}
    result, seen = [], set()
    for item in source['candidates']:
        key = (item['sbi_code'], item['isco_code'], item['occupation_uri'])
        if key in seen:
            raise ValueError(f'Dubbele beredeneerde SBI-kandidaat: {key}')
        seen.add(key)
        sector = by_code[item['sbi_code']]
        member = by_member[(item['isco_code'], item['occupation_uri'])]
        if len(sector['sbi_code']) not in (4, 5) or member['name'] != item['occupation']:
            raise ValueError(f'Onjuiste SBI-code of beroepsnaam: {key}')
        if item['sbi_anchor'] not in sector['included'] or item['occupation_anchor'] not in member['description']:
            raise ValueError(
                f'Bronpassage ontbreekt voor beredeneerde SBI-kandidaat: {key}')
        row = dict(sbi_code=sector['sbi_code'], sbi_label=sector['title'],
                   sbi_version='SBI 2008 versie 2018 update 2022', isco_code=item['isco_code'],
                   occupation=member['name'], occupation_uri=member['uri'],
                   score=None, exclusion_similarity=None, evidence_type='inhoudelijke_kandidaat',
                   review_status='te_beoordelen', match_method='inhoudelijk_beredeneerd',
                   rationale=item['rationale'], match_fields='|'.join(
                       item['match_fields']),
                   shared_terms='', sbi_activities=sector['included'], sbi_exclusions=sector['excluded'],
                   occupation_description=member['description'], vacancy_context='[]',
                   source_url=SOURCE, source_line=sector['source_line'])
        for field in WEIGHTS:
            row[field+'_score'] = None
            if field != 'description':
                row[field +
                    '_evidence'] = json.dumps(member.get(field, []), ensure_ascii=False)
        result.append(row)
    return result


def run(root=ROOT):
    from .sbi_reasoning import generate, RULE_FILES

    output = root / 'data/processed/arbeidsmarkt'
    markdown = root / SBI_SOURCE
    member_path = root / 'data/processed/competentnl_members.json.gz'
    esco_path = root / 'data/processed/esco_aanvulling.json.gz'
    existing_path = output / 'sbi_isco_matches.csv'
    vacancy_path = output / 'sbi_isco_mogelijk_via_brc.csv'
    sectors = parse_sbi(markdown.read_text())
    member_groups = json.loads(gzip.decompress(member_path.read_bytes()))
    esco = json.loads(gzip.decompress(esco_path.read_bytes()))['members']
    member_groups.update(
        {code: rows for code, rows in esco.items() if code not in member_groups})
    members = [dict(m, isco_code=code)
               for code, rows in member_groups.items() for m in rows]
    candidates, audit, reasoning = generate(root, sectors, members)
    vacancies = defaultdict(list)
    for row in read_csv(vacancy_path):
        vacancies[row['isco_code']].append(row)
    # Behoud vacaturecontext uitsluitend in de afzonderlijke onderzoeksuitvoer.
    for row in candidates:
        contexts = [dict(sbi_code=r['sbi_code'], brc_code=r['brc_code'],
                         years=r['positive_observation_years'], source_url=r['source_url'],
                         scope='zelfde_sbi' if r['sbi_code'] == row['sbi_code'] else 'bredere_sector_geen_detailbewijs')
                    for r in vacancies[row['isco_code']] if covers(r['sbi_code'], row['sbi_code'])]
        row['vacancy_context'] = json.dumps(contexts, ensure_ascii=False)
    member_counts = Counter((r['isco_code'], r['occupation_uri']) for r in candidates)
    occupation_coverage = [dict(isco_code=m['isco_code'], occupation_uri=m['uri'], occupation=m['name'],
                                candidates=member_counts[(m['isco_code'], m['uri'])], status='te_beoordelen') for m in members]
    counts = Counter(r['sbi_code'] for r in candidates)
    coverage = [dict(sbi_code=s['sbi_code'], sbi_label=s['title'], candidates=counts[s['sbi_code']],
                     status='te_beoordelen' if counts[s['sbi_code']] else 'geen_beroep_toegewezen')
                for s in sectors if len(s['sbi_code']) in (4, 5)]
    frames = {'SBI_beschrijvingen': pd.DataFrame(sectors), 'Inhoudelijke_kandidaten': pd.DataFrame(candidates),
              'Dekking_SBI': pd.DataFrame(coverage), 'Dekking_beroepen': pd.DataFrame(occupation_coverage),
              'Redeneerroute_per_beroep': pd.DataFrame(audit),
              'Bestaande_CBS_relaties': pd.DataFrame(read_csv(existing_path))}
    frames['Gecombineerd'] = pd.concat(
        [frames['Bestaande_CBS_relaties'], frames['Inhoudelijke_kandidaten']], ignore_index=True)
    output.mkdir(parents=True, exist_ok=True)
    for sheet, name in [('SBI_beschrijvingen', 'sbi_beschrijvingen'), ('Inhoudelijke_kandidaten', 'sbi_isco_inhoudelijk'),
                        ('Dekking_SBI', 'sbi_inhoudelijk_dekking'), ('Dekking_beroepen',
                                                                     'sbi_beroepen_dekking'),
                        ('Redeneerroute_per_beroep', 'sbi_beroepen_redeneerroutes'), ('Gecombineerd', 'sbi_isco_gecombineerd')]:
        frames[sheet].to_csv(output / (name+'.csv'), sep=';', index=False)
    with pd.ExcelWriter(output / 'SBI_ISCO_gecombineerd.xlsx', engine='openpyxl') as writer:
        for sheet, frame in frames.items():
            frame.to_excel(writer, sheet_name=sheet, index=False)
    inputs = [markdown, member_path, esco_path, existing_path, vacancy_path]
    inputs += [root / SBI_MAPPINGS / name for name in RULE_FILES]
    report = dict(method=reasoning['method'], reasoning=reasoning,
                  sbi_descriptions=len(sectors), detailed_sbi=len(coverage), members=len(members),
                  isco_groups=len({m['isco_code'] for m in members}), candidates=len(candidates),
                  candidates_with_vacancy_context=sum(
                      r['vacancy_context'] != '[]' for r in candidates),
                  reasoned_candidates=len(candidates), matched_occupations=len(member_counts),
                  unmatched_occupations=len(members)-len(member_counts),
                  source_url=SOURCE, pdf_url=PDF, conversion='Door gebruiker aangeleverde Markdown-conversie; niet volledig tegen PDF gevalideerd',
                  sha256={str(p.relative_to(root)): hashlib.sha256(
                      p.read_bytes()).hexdigest() for p in inputs},
                  limitations='Volledige dekking van de concrete bronberoepen met beredeneerde voorstellen; geen gemeten '
                  'werkgelegenheidsrelaties of individuele vakexpertvalidatie. De branche van de werkgever en '
                  'de genoemde voorwaarden blijven bepalend. Geen algemene restbranche als ontbrekende regel. '
                  'BRC uitsluitend in onderzoeksuitvoer. ISCO-groepen zonder concreet bronberoep worden niet verzonnen.')
    (output / 'sbi_inhoudelijk_report.json').write_text(json.dumps(report,
                                                                   ensure_ascii=False, indent=2)+'\n')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    print(json.dumps(run(), ensure_ascii=False, indent=2))
