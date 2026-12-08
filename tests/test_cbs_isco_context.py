"""CBS-context met historische samenstelling: nooit vacatures verdelen naar ISCO."""
import pytest
from research.pipeline.imports.cbs_isco_context import historical_context, build_context


def history_fixture(amount='5', share='16'):
    rows = [dict(code='2120', label='Wiskundigen', amount=amount,
                 share=share, brc_code='0711', pdf_page=27)]
    totals = {c: dict(label=label, amount=n) for c, label, n in [
        ('07', 'Technische beroepen', '1.000'), ('071', 'Onderzoekers', '100'), ('0711', 'Onderzoekers exact', '31')]}
    index = {c: ['2120'] for c in totals}
    return rows, totals, index


def test_historical_share_uses_exact_vacancy_brc_level_not_group_share():
    rows, totals, index = history_fixture()
    result = historical_context(rows, totals, index)
    assert result['2120', '07']['historical_share_approx_percent'] == .5
    assert result['2120', '071']['historical_share_approx_percent'] == 5
    assert result['2120', '07']['original_group_share'] == '16'
    assert result['2120', '0711']['historical_share_approx_percent'] == pytest.approx(
        100*5/31)


def test_suppressed_values_and_zero_denominators_are_not_reconstructed():
    rows, totals, index = history_fixture('*', '*')
    result = historical_context(rows, totals, index)
    assert all(r['historical_share_approx_percent'] is None for r in result.values())
    assert result['2120', '07']['historical_amount_raw'] == '*'
    rows, totals, index = history_fixture()
    totals['07']['amount'] = '0'
    assert historical_context(rows, totals, index)[
        '2120', '07']['historical_share_approx_percent'] is None


def test_zero_historical_count_does_not_remove_structural_candidate():
    rows, totals, index = history_fixture('0', '0')
    history = historical_context(rows, totals, index)
    observations = [dict(ID=1, sbi_code='861', sbi_label='861 Ziekenhuizen', brc_code='07',
                         Perioden='2025JJ00', OntstaneVacatures_1=20)]
    candidates, evidence = build_context(observations, index, history)
    assert len(candidates) == 1
    assert candidates[0]['evidence_type'] == 'aanvullende_groepsaanwijzing'
    assert evidence[0]['historical_status'] == 'nul_afgerond_geen_afwezigheidsbewijs'
    assert 'OntstaneVacatures_1' not in evidence[0]


def test_only_positive_observations_and_original_sbi_codes_with_all_routes():
    rows, totals, index = history_fixture()
    history = historical_context(rows, totals, index)
    observations = [dict(ID=i, sbi_code=code, sbi_label=code+' Sector', brc_code='07',
                         Perioden=period, OntstaneVacatures_1=value) for i, (code, period, value) in enumerate([
                             ('861', '2024JJ00', 10), ('861',
                                                       '2025JJ00', 20), ('Q', '2025JJ00', 30),
                             ('P', '2025JJ00', None), ('C',
                                                       '2025JJ00', 0), ('F', '2025JJ00', -1),
                             ('A-U', '2025JJ00', 100), ('O-Q', '2025JJ00', 40)])]
    candidates, evidence = build_context(observations, index, history)
    assert len(candidates) == 2 and len(evidence) == 3
    hospital = next(r for r in candidates if r['sbi_code'] == '861')
    assert len(hospital['evidence_ids'].split('|')) == 2
    assert hospital['reference_periods'] == '2024JJ00|2025JJ00'
    assert 'value' not in hospital and 'similarity_score' not in hospital
    assert {r['sbi_code'] for r in candidates} == {'Q', '861'}


def test_mismatching_classification_fails_instead_of_guessing():
    rows, totals, index = history_fixture()
    index['0711'] = ['9999']
    with pytest.raises(ValueError, match='verschillen'):
        historical_context(rows, totals, index)


def test_sector_share_uses_all_sbi_total_for_same_group_and_year_only():
    rows, totals, index = history_fixture()
    history = historical_context(rows, totals, index)
    observations = [dict(ID=i, sbi_code=code, sbi_label=code+' Sector', brc_code=brc,
                         Perioden=period, OntstaneVacatures_1=value) for i, (code, brc, period, value) in enumerate([
                             ('A-U', '07', '2024JJ00', 200), ('A-U', '07', '2025JJ00', None),
                             ('A-U', '071', '2025JJ00', 100), ('861', '07', '2024JJ00', 20),
                             ('861', '07', '2025JJ00', 25)])]
    candidates, evidence = build_context(observations, index, history)
    assert len(candidates) == 1
    assert evidence[0]['sbi_share_of_brc_vacancies_percent'] == 10
    assert evidence[0]['share_denominator_cell'] == 'TypedDataSet ID=0'
    # Geen oudere noemer, andere BRC-code of som van sectoren als vervanging.
    assert evidence[1]['sbi_share_of_brc_vacancies_percent'] is None
    import json
    shares = json.loads(candidates[0]['historical_routes'])[0]['vacancy_shares']
    assert shares[-1]['percent'] is None and shares[-1]['period'] == '2025JJ00'


def test_supporting_role_is_only_a_hypothesis_on_existing_statistical_context():
    from research.pipeline.imports.cbs_isco_context import supporting_role_hint
    assert supporting_role_hint('2512', '64') == 'mogelijk_ondersteunend_ict_werk'
    assert supporting_role_hint('2512', '6201') is None
    assert supporting_role_hint('2423', '85') == 'mogelijk_ondersteunend_personeelswerk'
    assert supporting_role_hint('2120', 'C') is None
