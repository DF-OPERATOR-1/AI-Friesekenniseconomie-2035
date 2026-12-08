"""Validatievoorbereiding voor toekomstige regionale SBI-cijfers. Geen ISCO-raming."""
from datetime import date
import json
import math
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[3]
SCHEMA = ROOT/'data/schemas/regional_employment.schema.json'


def validate_observation(row):
    """Valideer het projectcontract en de relevante samenhang tussen dimensies."""
    schema = json.loads(SCHEMA.read_text())
    missing = set(schema['required'])-set(row)
    unknown = set(row)-set(schema['properties'])
    if missing or unknown:
        raise ValueError(
            f'Ontbrekende of onbekende velden: {sorted(missing)}, {sorted(unknown)}')
    for key, value in row.items():
        rule = schema['properties'][key]
        if 'enum' in rule and value not in rule['enum']:
            raise ValueError(f'Ongeldige {key}: {value}')
        types = rule.get('type', [])
        types = [types] if isinstance(types, str) else types
        if types:
            ok = (value is None and 'null' in types or isinstance(value, str) and 'string' in types or
                  isinstance(value, (int, float)) and not isinstance(value, bool) and 'number' in types)
            if not ok:
                raise ValueError(f'Ongeldig type voor {key}')
        if isinstance(value, str):
            if len(value) < rule.get('minLength', 0) or 'pattern' in rule and not re.fullmatch(rule['pattern'], value):
                raise ValueError(f'Ongeldige {key}')
            if rule.get('format') == 'date':
                date.fromisoformat(value)
    if row['reference_start'] > row['reference_end']:
        raise ValueError('Referentieperiode is omgekeerd')
    if isinstance(row['sbi_level'], bool):
        raise ValueError('SBI-niveau moet een classificatieniveau zijn')
    code = row['sbi_code']
    if row['sbi_level'] != (1 if code.isalpha() else len(code)):
        raise ValueError('SBI-niveau past niet bij code')
    if code.isalpha() and code != row['sbi_section']:
        raise ValueError('SBI-sectie verschilt van sectiecode')
    if row['statistical_unit'] in ('enterprise', 'legal_unit') and row['establishment_role'] != 'not_applicable':
        raise ValueError(
            'Een bedrijf is niet hetzelfde als een hoofd- of nevenvestiging')
    if row['statistical_unit'] == 'establishment' and row['establishment_role'] == 'not_applicable':
        raise ValueError('Vestigingsrol moet expliciet zijn')
    if row['record_scope'] == 'unit_record' and not row['entity_id']:
        raise ValueError('Unieke entiteitsidentificatie ontbreekt')
    if row['record_scope'] == 'aggregate' and row['entity_id'] is not None:
        raise ValueError('Een aggregaat is geen individuele entiteit')
    expected = {'employed_persons': 'persons', 'employees': 'persons',
                'jobs': 'jobs', 'fte': 'fte'}[row['measure']]
    if row['unit'] != expected:
        raise ValueError('Eenheid en maat verschillen')
    value = row['value']
    if row['observation_status'] in ('missing', 'suppressed'):
        if value is not None:
            raise ValueError('Ontbrekend/onderdrukt moet zonder getalswaarde blijven')
    elif value is None or not math.isfinite(value) or value < 0:
        raise ValueError('Waargenomen waarde ontbreekt of is ongeldig')
    return row


def sum_comparable_sbi(rows):
    """Alleen vergelijkbare, disjuncte SBI-aggregaten sommeren; nooit naar ISCO verdelen."""
    if not rows:
        raise ValueError('Geen waarnemingen')
    for r in rows:
        validate_observation(r)
    keys = [k for k in rows[0] if k not in (
        'record_id', 'sbi_code', 'sbi_section', 'sbi_level', 'value', 'source_note')]
    if any(any(r.get(k) != rows[0].get(k) for k in keys) for r in rows):
        raise ValueError(
            'Niet-vergelijkbare bron, periode, populatie, regio, eenheid of classificatieversie')
    for row in rows:
        if row['additivity'] != 'exclusive_partition':
            raise ValueError('Bron garandeert geen disjuncte telling; niet optellen')
        if row['record_scope'] != 'aggregate' or row['activity_role'] != 'principal':
            raise ValueError(
                'Alleen aggregaten naar hoofdactiviteit zijn hier optelbaar')
        if row['geography_basis'] != 'workplace':
            raise ValueError(
                'Alleen werkplekgegevens vormen hier een regionaal werkgelegenheidstotaal; woon- of hoofdkantooradres niet verplaatsen')
        if row['statistical_unit'] == 'unknown' or row['establishment_role'] == 'unknown':
            raise ValueError('Onbekende meeteenheid of afbakening')
        if row['value'] is None:
            raise ValueError('Ontbrekende cijfers mogen niet als nul worden opgeteld')
    for i, a in enumerate(rows):
        for b in rows[i+1:]:
            if a['sbi_code'] == b['sbi_code'] or a['sbi_code'].startswith(b['sbi_code']) or b['sbi_code'].startswith(a['sbi_code']) or (
                a['sbi_level'] == 1 and a['sbi_code'] == b['sbi_section'] or
                    b['sbi_level'] == 1 and b['sbi_code'] == a['sbi_section']):
                raise ValueError(
                    'Dubbele of overlappende SBI-codes; bovenliggende en onderliggende waarden niet optellen')
    return sum(r['value'] for r in rows)
