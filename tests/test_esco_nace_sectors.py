"""Geen bronwisseling, ambigue naamkoppeling of verzonnen vijfde digit."""
from research.pipeline.imports.esco_nace_sectors import translate, resolve_member


def test_data_scientist_sector_conversion_keeps_multiple_sbi_alternatives():
    structure = {'622': {'Niveau': '3', 'Sectie': 'K'},
                 '62200': {'Niveau': '5', 'Sectie': 'K'}}
    bridge = [{'SBI2025': '62200', 'SBI2008': code, 'Omschrijving schakeling': 'IT'}
              for code in ('6202', '6203')]
    result, evidence, status = translate('K62.2', structure, bridge, {
                                         '6202': 'IT-advies', '6203': 'Computerbeheer'}, {})
    assert [r['code'] for r in result] == ['6202', '6203']
    assert len(evidence) == 2
    assert all(len(r['code']) == 4 for r in result)
    assert status == 'mogelijke_versievertaling_geen_vijfde_digit'


def test_national_subclasses_are_not_guessed_from_european_class():
    structure = {'0113': {'Niveau': '4', 'Sectie': 'A'}, '01131': {
        'Niveau': '5', 'Sectie': 'A'}, '01132': {'Niveau': '5', 'Sectie': 'A'}}
    bridge = [{'SBI2025': c, 'SBI2008': c, 'Omschrijving schakeling': 'Groente'}
              for c in ('01131', '01132')]
    result, _, _ = translate('A01.13', structure, bridge, {'0113': 'Groenteteelt'}, {})
    assert [r['code'] for r in result] == ['0113']


def test_mismatching_section_does_not_silently_translate():
    result, _, status = translate(
        'J62.2', {'622': {'Niveau': '3', 'Sectie': 'K'}}, [], {}, {})
    assert not result and status == 'nace_niet_eenduidig_in_sbi2025_structuur'


def test_unique_name_match_is_candidate_and_ambiguity_is_not_resolved_by_guessing():
    member = {'uri': 'urn:cnl', 'name': 'Data scientist'}
    esco = {'urn:esco': {'conceptUri': 'urn:esco',
                         'preferredLabel': 'data scientist', 'iscoGroup': '2511'}}
    result, method = resolve_member(
        member, esco, {'data scientist': [esco['urn:esco']]})
    assert result['iscoGroup'] == '2511' and 'kandidaat' in method
    assert member == {'uri': 'urn:cnl', 'name': 'Data scientist'}
    result, method = resolve_member(
        member, esco, {'data scientist': [esco['urn:esco'], {'conceptUri': 'urn:other'}]})
    assert result is None and method == 'ambigue_naam'
    result, method = resolve_member(
        {'uri': 'urn:esco', 'name': 'Ander label'}, esco, {})
    assert method == 'direct_esco_uri'
