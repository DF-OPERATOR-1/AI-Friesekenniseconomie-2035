"""Volledige kandidaatverkenning voor MBO × CompetentNL, zonder publicatiebesluit.

Doorzoek alle beroepen; de ESCO-top-60 beperkt deze verkenning niet. Scores
helpen bij het terugvinden van beschrijvingen en zijn geen beroepskoppelingen.
"""
import csv
import hashlib
import json
from collections import defaultdict
from pathlib import Path
from .opleiding_beroep import TextComparison


def candidates(root):
    root = Path(root)
    files = ['mbo.csv', 'beroepen_isco.csv', 'beroepen_taken.csv']
    tables = {}
    for name in files:
        with (root / 'data/raw/competentnl' / name).open(encoding='utf-8-sig', newline='') as stream:
            tables[name] = list(csv.DictReader(stream, delimiter=';'))
    courses = {}
    for row in tables['mbo.csv']:
        c = courses.setdefault(row['code'], dict(code=row['code'], name=row['naam'], descriptions=set()))
        c['descriptions'].update(row[k].strip() for k in ('definitie', 'beschrijving') if row[k].strip())
    courses = [dict(code=c['code'], name=c['name'], description='\n'.join(sorted(c['descriptions'])))
               for c in sorted(courses.values(), key=lambda c:c['code'])]
    tasks = defaultdict(set)
    for row in tables['beroepen_taken.csv']:
        if row['item_naam'].strip():
            tasks[row['uri']].add(row['item_naam'] + ': ' + row['item_definitie'])
    jobs = [dict(uri=r['uri'], name=r['naam'], description=r['definitie'], isco=r['isco_code'],
                 tasks=sorted(tasks[r['uri']])) for r in tables['beroepen_isco.csv']]
    names = TextComparison([c['name'] for c in courses], [j['name'] for j in jobs], characters=True)
    body = TextComparison([c['name']+' '+c['description'] for c in courses],
                          [j['name']+' '+j['description']+' '+' '.join(j['tasks']) for j in jobs])
    result=[]
    for i,c in enumerate(courses):
        n, b = names.scores(i), body.scores(i)
        top = sorted(range(len(jobs)), key=lambda j:-(.45*n.get(j,0)+.55*b.get(j,0)))[:12]
        # Bewaar ook het eerste resultaat per afzonderlijk kanaal.
        top = list(dict.fromkeys(top + sorted(n, key=n.get, reverse=True)[:4] + sorted(b,key=b.get,reverse=True)[:4]))
        result.append(dict(c, candidates=[dict(jobs[j], retrieval_score=round(.45*n.get(j,0)+.55*b.get(j,0),3)) for j in top]))
    return dict(method='Alle CompetentNL-beroepen doorzocht op naam, beschrijving en taken; alleen kandidaatselectie.',
                source_hashes={str((Path('data/raw/competentnl')/n)):hashlib.sha256((root/'data/raw/competentnl'/n).read_bytes()).hexdigest() for n in files},
                courses=result, occupations=len(jobs))


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[3]
    result = candidates(root)
    target = root/'data/processed/controles/mbo_volledige_kandidaten.json'
    target.write_text(json.dumps(result,ensure_ascii=False)+'\n')
    print(len(result['courses']), 'opleidingen;',result['occupations'],'beroepen doorzocht')
