"""Compacte studententellingen uit landelijk minus de bestaande projectselectie."""
import argparse
import json
from collections import defaultdict
from pathlib import Path

from .restgroep import SOURCES, complement, normalize_source, read_table, sha

ROOT = Path(__file__).resolve().parents[2]
SNAPSHOT = 'data/processed/onderwijs/restgroep_studenten_scenario.json'


def summarize(rows):
    lower = upper = 0
    missing = False
    for row in rows:
        value = row[-1]
        if value == '<5':
            # Dezelfde 0–4-bandbreedte als in de Friese onderwijsselectie.
            upper += 4
        elif value.isdigit():
            lower += int(value)
            upper += int(value)
        else:
            missing = True
    if len(set(rows)) != len(rows):
        missing = True
    return dict(lower=None if missing else lower, upper=None if missing else upper,
                status='onvolledig' if missing else 'afgeschermd' if lower != upper else 'exact',
                source_cells=len(rows))


GRADUATES = {
    'mbo': 'gediplomeerden-per-instelling-plaats-sectorkamer-type-mbo-opleiding-niveau-geslacht-instromende-studenten-2021-2025.csv',
    'hbo': '05.-gediplomeerden-hbo-2024.csv',
    'wo': '05.-gediplomeerden-wo-2025.csv',
}


def load(root=ROOT, refresh=False, population='studenten'):
    if population not in ('studenten', 'afgestudeerden'):
        raise ValueError('Onbekende DUO-populatie')
    path = root / SNAPSHOT.replace('studenten', population)
    if not path.exists() or refresh:
        result = dict(schema_version=1, population='Landelijk minus bestaande projectselectie',
                      unit='studentregistraties' if population == 'studenten' else 'diplomaregistraties', periods=[2021, 2022, 2023, 2024, 2025],
                      sources={}, levels={})
        for level, filename in (SOURCES if population == 'studenten' else GRADUATES).items():
            source = root / 'data/raw/onderwijs' / filename
            selection = root / \
                f'data/processed/onderwijs/{population}_{level}_friesland.csv'
            headers, rows = read_table(source)
            target, selected = read_table(selection)
            normalized = normalize_source(headers, rows, target, level)
            rest = complement(normalized, selected)
            code_col = target.index('Erkende opleiding code' if level ==
                                    'mbo' else 'OPLEIDINGSCODE ACTUEEL')
            name_col = target.index('Erkende opleiding naam' if level ==
                                    'mbo' else 'OPLEIDINGSNAAM ACTUEEL')
            by_course, totals = defaultdict(
                lambda: defaultdict(list)), defaultdict(list)
            names = defaultdict(set)
            course_levels = defaultdict(set)
            for row in rest:
                code, year = row[code_col], row[-2]
                by_course[code][year].append(row)
                totals[year].append(row)
                names[code].add(row[name_col])
                if level == 'mbo':
                    course_levels[code].add(row[target.index('Niveau')])
            result['levels'][level] = dict(
                years={year: summarize(part) for year, part in sorted(totals.items())},
                courses=[dict(code=code, name=' / '.join(sorted(names[code])),
                              **(dict(levels=sorted(course_levels[code])) if level == 'mbo' else {}),
                              years={year: summarize(part) for year, part in sorted(years.items())})
                         for code, years in sorted(by_course.items())])
            result['sources'][level] = dict(source=source.relative_to(root).as_posix(), source_sha256=sha(source),
                                            selection=selection.relative_to(root).as_posix(), selection_sha256=sha(selection),
                                            national_cells=len(normalized),
                                            selected_cells=len(selected), rest_cells=len(rest))
        result['periods'] = sorted(
            {int(year) for info in result['levels'].values() for year in info['years']})
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(result, ensure_ascii=False,
                        separators=(',', ':')) + '\n', encoding='utf-8')
    result = json.loads(path.read_text(encoding='utf-8'))
    for info in result['sources'].values():
        for field in ('source', 'selection'):
            local = root / info[field]
            if local.exists() and sha(local) != info[field + '_sha256']:
                raise ValueError(
                    'DUO-restgroepsnapshot verouderd; voer python -m research.onderwijs.restgroep_scenario --refresh uit')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true')
    parser.add_argument('--graduates', action='store_true')
    args = parser.parse_args()
    data = load(refresh=args.refresh,
                population='afgestudeerden' if args.graduates else 'studenten')
    print({level: len(value['courses']) for level, value in data['levels'].items()})
