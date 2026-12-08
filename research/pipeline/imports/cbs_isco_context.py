"""Aanvullende sectorcontext: CBS-vacatures × historische ISCO–BRC-samenstelling.

Geen vacatures toerekenen aan ISCO of concrete beroepen. Historische aandelen zijn
achtergrondinformatie, geen geschatte sectorverdeling of kans op een vacature.
"""
from collections import defaultdict
import csv
import json
import subprocess

from .brc_sbi import ROOT, build_cbs, classification_index, read_snapshot
from .isco_sbi_hybrid import digest, dump, observation_status, section, write_csv
from .roa_cbs_pdf import PDF_SOURCE, parse_appendix

SOURCE = 'https://www.cbs.nl/nl-nl/cijfers/detail/85081NED'
PERIOD = '2013 kwartaal 2 t/m 2014 kwartaal 1'


def historical_context(rows, totals, index):
    """Koppel de ISCO-regel aan het exacte BRC-niveau van de vacaturewaarneming."""
    result = {}
    for row in rows:
        code, group = row['code'], row['brc_code']
        if index.get(group) is None or code not in index[group]:
            raise ValueError(f'PDF en schakelschema verschillen: {code}/{group}')
        for brc in (group[:2], group[:3], group):
            if code not in index.get(brc, []) or brc not in totals:
                raise ValueError(f'BRC-hiërarchie ontbreekt: {code}/{brc}')
            parent = totals[brc]
            # Alleen geobserveerde, gedrukte aantallen gebruiken. Sterretjes blijven onbekend.
            numerator = None if row['amount'] == '*' else float(
                row['amount'].replace('.', ''))
            denominator = float(parent['amount'].replace('.', ''))
            share = 100*numerator/denominator if numerator is not None and denominator > 0 else None
            result[code, brc] = dict(
                isco_code=code, isco_label=row['label'], brc_code=brc, brc_label=parent['label'],
                original_brc_group=group, original_group_share=row['share'],
                historical_amount_raw=row['amount'], historical_brc_amount_raw=parent['amount'],
                historical_share_approx_percent=share, historical_period=PERIOD,
                pdf_page=row['pdf_page'],
                historical_status='te_klein_voor_betrouwbare_publicatie' if numerator is None else
                'nul_afgerond_geen_afwezigheidsbewijs' if numerator == 0 else 'positief_afgerond')
    return result


def build_context(observations, index, history):
    """Bewaar alle bronroutes; geen totalen/bereiken uitsplitsen of aantallen verdelen."""
    evidence, grouped = [], defaultdict(list)
    totals = {(r['brc_code'], r['Perioden'])              : r for r in observations if r['sbi_code'] == 'A-U'}
    for row in observations:
        sector = row['sbi_code']
        # Alleen echte afzonderlijke SBI-codes; behoud het oorspronkelijke detailniveau.
        if not ((len(sector) == 1 and sector.isalpha()) or sector.isdigit()):
            continue
        if observation_status(row.get('OntstaneVacatures_1')) != 'positief_afgerond':
            continue
        for code in index.get(row['brc_code'], []):
            if (code, row['brc_code']) not in history:
                raise ValueError(
                    f'Geen historische bronroute: {code}/{row["brc_code"]}')
            route = history[code, row['brc_code']]
            total = totals.get((row['brc_code'], row['Perioden']))
            denominator = total.get('OntstaneVacatures_1') if total else None
            share = (100*row['OntstaneVacatures_1']/denominator
                     if observation_status(denominator) == 'positief_afgerond' else None)
            item = dict(evidence_id=f"85081NED:{row['ID']}:{code}",
                        **route, sbi_code=sector, sbi_label=row['sbi_label'],
                        vacancy_period=row['Perioden'], source_cell=f"TypedDataSet ID={row['ID']}",
                        observation_status='positief_afgerond', source_url=SOURCE,
                        sbi_share_of_brc_vacancies_percent=share,
                        share_denominator_cell=f"TypedDataSet ID={total['ID']}" if total else None,
                        share_status='benadering_door_afgeronde_broncijfers' if share is not None else 'totaal_ontbreekt_of_niet_positief')
            evidence.append(item)
            grouped[code, sector].append(item)
    candidates = []
    for (code, sector), items in sorted(grouped.items()):
        routes = {r['brc_code']: dict(history[code, r['brc_code']],
                                      vacancy_shares=[dict(period=item['vacancy_period'],
                                                           percent=item['sbi_share_of_brc_vacancies_percent'],
                                                           denominator_cell=item['share_denominator_cell'],
                                                           numerator_cell=item['source_cell'], status=item['share_status'])
                                                      for item in sorted(items, key=lambda r: r['vacancy_period']) if item['brc_code'] == r['brc_code']])
                  for r in items}
        candidates.append(dict(isco_code=code, isco_label=items[0]['isco_label'],
                               sbi_code=sector, sbi_label=items[0]['sbi_label'],
                               section=section(sector), evidence_type='aanvullende_groepsaanwijzing',
                               classification_scope='brede_beroepsgroep_geen_bevestiging_concreet_beroep',
                               reference_periods='|'.join(
                                   sorted({r['vacancy_period'] for r in items})),
                               evidence_ids='|'.join(
                                   sorted(r['evidence_id'] for r in items)),
                               historical_routes=json.dumps([routes[c] for c in sorted(
                                   routes, key=lambda c: (-len(c), c))], ensure_ascii=False),
                               source_url=SOURCE))
    return candidates, evidence


def run(root=ROOT):
    pdf = root/PDF_SOURCE
    text = subprocess.run(['pdftotext', '-layout', str(pdf), '-'],
                          check=True, capture_output=True, text=True).stdout
    tables, rows = parse_appendix(text.split('\f'))
    totals = {r['code']: r for page in tables.values()
              for r in page if r['kind'].startswith('BRC-')}
    mapping = root/'data/mappings/isco2008_brc2014.csv'
    index = classification_index(mapping)
    # Controleer alle oorspronkelijke groepsrelaties, niet alleen positieve aantallen.
    if {r['code'] for r in rows} != {c for cs in index.values() for c in cs}:
        raise ValueError('PDF en schakelschema hebben verschillende ISCO-universa')
    history = historical_context(rows, totals, index)
    raw = root/'data/raw/cbs/85081NED'
    snapshot = read_snapshot(raw)
    title = snapshot['TableInfos'][0]['Title']
    if 'SBI 2008' not in title or 'BRC 2014' not in title:
        raise ValueError(
            'Onverwachte vacatureclassificatie; geen automatische versievervanging')
    observations, _ = build_cbs(snapshot, index)
    candidates, evidence = build_context(observations, index, history)
    output = root/'data/processed/cbs_isco_context'
    output.mkdir(parents=True, exist_ok=True)
    write_csv(output/'historical_isco_brc.csv', list(history.values()))
    write_csv(output/'candidate_context.csv', candidates)
    write_csv(output/'source_evidence.csv', evidence)
    paths = [pdf, mapping]+sorted(raw.glob('*.json'))
    report = dict(method='cbs_vacaturecontext_met_pdf_bijlage2',
                  sbi_version='2008', brc_version='2014',
                  candidates=len(candidates), evidence_rows=len(evidence),
                  isco_with_context=len({r['isco_code'] for r in candidates}),
                  sbi_codes=len({r['sbi_code'] for r in candidates}),
                  historical_isco_codes=len(rows), historical_period=PERIOD,
                  sector_share_method='100 × CBS-vacatures in SBI / CBS-vacatures A-U; zelfde BRC-code en jaar; geen optelling van sectoren',
                  evidence_with_sector_share=sum(
                      r['sbi_share_of_brc_vacancies_percent'] is not None for r in evidence),
                  original_pdf_group_shares='ongewijzigd_bewaard',
                  contextual_share='100 × gedrukt ISCO-aantal / gedrukt totaal van exacte CBS-BRC-code; benadering door afronding',
                  missing_values='sterretjes en nulnoemers blijven zonder berekend aandeel; null/nul/ongeldige vacatures geven geen context',
                  source_sha256={str(p.relative_to(root)): digest(
                      p.read_bytes()) for p in paths},
                  limitations='Geen directe ISCO–SBI-waarneming. Historische werknemersaandelen zijn geen actuele vacatureaandelen. '
                  'Geen aantallen toerekenen, geen overlappende BRC-routes optellen, geen onderdrukte aantallen reconstrueren.')
    dump(output/'report.json', report)
    return report


def supporting_role_hint(isco, sbi):
    """Alleen rolhypothese bij reeds gevonden vacaturecontext, geen nieuwe relatie."""
    division = sbi[:2] if sbi.isdigit() else None
    if isco.startswith('25') and division not in ('58', '61', '62', '63') and sbi != 'J':
        return 'mogelijk_ondersteunend_ict_werk'
    if isco == '2411' and division != '69' and sbi != 'M':
        return 'mogelijk_ondersteunend_financieel_werk'
    if isco == '2423' and division not in ('70', '78') and sbi not in ('M', 'N'):
        return 'mogelijk_ondersteunend_personeelswerk'
    return None


def load_context_profiles(root):
    """Lees de herleidbare uitvoer, los van de semantische branchematches."""
    folder = root/'data/processed/cbs_isco_context'
    report = json.loads((folder/'report.json').read_text())
    if report['method'] != 'cbs_vacaturecontext_met_pdf_bijlage2' or report.get('sbi_version') != '2008' or report.get('brc_version') != '2014':
        raise ValueError('Onbekende methode voor CBS-groepsaanwijzingen')
    # Bouw kan daarna ook zonder pdf/Poppler draaien; de bronhash blijft in het rapport.
    result = defaultdict(list)
    with (folder/'candidate_context.csv').open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream, delimiter=';'):
            result[row['isco_code']].append(dict(
                code=row['sbi_code'], label=row['sbi_label'], section_code=row['section'],
                isco_label=row['isco_label'], evidence_type=row['evidence_type'],
                vacancy_periods=row['reference_periods'].split('|'),
                evidence_kind='statistische_aanwijzing',
                supporting_role_hint=supporting_role_hint(
                    row['isco_code'], row['sbi_code']),
                historical_routes=json.loads(row['historical_routes']), source_url=row['source_url']))
    return dict(result)


if __name__ == '__main__':
    print(json.dumps(run(), ensure_ascii=False, indent=2))
