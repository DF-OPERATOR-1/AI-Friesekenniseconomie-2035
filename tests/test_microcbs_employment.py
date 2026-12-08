"""Broncijfers, afscherming en het ramingsjaar mogen niet veranderen."""
from pathlib import Path
import pytest
from research.pipeline.imports.microcbs_employment import build, cell, SOURCE_DIR

ROOT = Path(__file__).resolve().parents[1]


def test_source_cells_preserve_suppression():
    assert cell('<10') == {'value': None, 'display': '<10', 'status': 'suppressed'}
    assert cell('0')['value'] == 0
    with pytest.raises(ValueError):
        cell('-1')


def test_sector_import_keeps_scope_and_source_values():
    data = build(ROOT)
    stock = next(r for r in data['records'] if r.get('year') == 2025 and r['source_code'] == '62010')
    assert stock['codes'] == ['6201']  # nulaanvulling is geen fijnere SBI-klasse
    assert stock['count'] == 766
    assert stock['hours']['20-40']['value'] == 14786
    suppressed = next(r for r in data['records'] if r.get('year') == 2025 and r['source_code'] == '62090')
    assert suppressed['count'] is None
    assert suppressed['known_count'] == 238
    assert suppressed['ages']['<20']['value'] is None
    outflow = next(r for r in data['records'] if r.get('outflow') and r['source_code'] == '01110')
    assert outflow['outflow']['status'] == 'estimated'
    assert outflow['outflow']['value'] == 15  # bronraming ongewijzigd
    assert (outflow['baseline_year'], outflow['reference_year']) == (2025, 2035)
    residual = next(r for r in data['records'] if r['source_code'] == '0130_overig')
    assert residual['grouped']
    assert set(residual['original_codes']) == {'01301', '01304', '01305'}
    assert residual['codes'] != ['0130']  # restgroep is niet de hele bovenliggende klasse
    assert data['hours_unit'] == 'hours'
    assert data['hours_reference_period'] == 'unknown'
    assert data['measure'] == 'employed_persons'
    assert data['geography_basis'] == 'residence_and_workplace'
    assert data['statistical_unit'] == 'unknown'
    assert len(data['records']) == 4398 + 497
    assert not any('isco' in row for row in data['records'])
    assert len({(row['source'], row['id']) for row in data['records']}) == len(data['records'])


def test_official_hierarchy_and_exact_residual_members_are_published():
    data = build(ROOT)
    hierarchy = {row['code']: row for row in data['hierarchy']}
    assert hierarchy['6201']['parent'] == '620'
    assert hierarchy['620']['parent'] == '62'
    assert hierarchy['62']['section'] == 'J'
    assert data['sections']['J'] == 'Informatie en communicatie'
    assert all(row['parent'] is None or row['parent'] in hierarchy for row in hierarchy.values())
    residual = next(row for row in data['records'] if row['source_code'] == '0130_overig')
    assert {member['source_code'] for member in residual['members']} == set(residual['original_codes'])
    assert {member['code'] for member in residual['members']} == {'01301', '01304', '01305'}
    assert all(member['label'] == hierarchy[member['code']]['label'] for member in residual['members'])


def test_history_export_keeps_all_source_years_and_unknown_totals(tmp_path):
    import json
    from research.pipeline.imports.microcbs_employment import publish
    current = publish(ROOT, tmp_path)
    history = json.loads((tmp_path / 'microcbs_werkgelegenheid_trend.json').read_text())
    assert history['years'] == list(range(2018, 2026))
    assert len(history['records']) == 4398
    old_hours = next(row for row in history['records'] if row['year'] == 2018 and row['source_code'] == '01110')
    assert old_hours['hours']['20-40']['value'] == 991
    previous = next(row for row in history['records'] if row['year'] == 2018 and row['source_code'] == '62010')
    assert previous['codes'] == ['6201']
    assert previous['members'][0]['label'] == previous['label']
    assert previous['id'] != next(row['id'] for row in current['records'] if row.get('year') == 2025 and row['source_code'] == '62010')
    assert {row['year'] for row in current['records'] if 'year' in row} == {2025}
    suppressed = next(row for row in history['records'] if row['year'] == 2025 and row['source_code'] == '62090')
    assert suppressed['count'] is None
    assert suppressed['ages']['<20']['display'] == '<10'
    assert suppressed['original_codes'] == ['62090']
    assert current['population_definition'] == 'Mensen die in Fryslân wonen en werken.'


def test_every_2025_population_and_forecast_cell_matches_original_csv():
    import csv
    from research.pipeline.imports.microcbs_employment import AGES
    data = build(ROOT)
    stocks = {tuple(row['original_codes']): row for row in data['records'] if row.get('year') == 2025}
    forecasts = {tuple(row['original_codes']): row for row in data['records'] if row.get('outflow')}
    def read(name):
        with (ROOT / SOURCE_DIR / name).open(encoding='utf-8-sig', newline='') as stream:
            return list(csv.DictReader(stream))
    def identity(row):
        return tuple(sorted(set(part.strip() for part in row['sbi_oorspronkelijk'].split(','))))
    counts = [row for row in read('leeftijdsopbouw_per_sbi_aantal.csv') if row['jaar'] == '2025']
    hours = {identity(row): row for row in read('leeftijdsopbouw_per_sbi_uren.csv') if row['jaar'] == '2025'}
    raw_outflow = read('uitstroom_tot_2035_frl.csv')
    assert len(stocks) == len(counts) == 555
    assert len(forecasts) == len(raw_outflow) == 497
    assert set(stocks) == set(hours) == {identity(row) for row in counts}
    for raw in counts:
        record = stocks[identity(raw)]
        assert record['source_code'] == raw['sbi_aggregatie']
        assert record['label'] == raw['sbi_beschrijving']
        for age in AGES:
            assert record['ages'][age] == cell(raw[age])
            assert record['hours'][age] == cell(hours[identity(raw)][age])
        known = [cell(raw[age])['value'] for age in AGES]
        assert record['count'] == (sum(known) if all(value is not None for value in known) else None)
    for raw in raw_outflow:
        record = forecasts[identity(raw)]
        assert record['source_code'] == raw['sbi_aggregatie']
        assert record['label'] == raw['sbi_beschrijving']
        assert record['outflow'] == cell(raw['verwacht_aantal_uitstromers_tot_2035'], 'estimated')
        assert record['lost_hours'] == cell(raw['verwacht_verlies_contracturen_tot_2035'], 'estimated')
