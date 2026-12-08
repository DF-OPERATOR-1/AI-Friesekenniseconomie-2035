import json

import pytest

from research.pipeline.imports.esco_nace_validation import comparison_status, validate
from research.pipeline.imports.isco_sbi_hybrid import write_csv


def test_source_comparison_does_not_promote_broad_or_missing_routes():
    assert comparison_status('6201', ['6201']) == 'zelfde_sbi_code'
    assert comparison_status('62011', ['6201']) == 'overlap_in_sbi_hierarchie'
    assert comparison_status('6201', ['62011']) == 'overlap_in_sbi_hierarchie'
    assert comparison_status('6201', ['M']) == 'alleen_brede_sector_geen_sbi_codevergelijking'
    assert comparison_status('6201', []) == 'geen_vergelijkbare_esco_route'
    assert comparison_status('5812', ['6201']) == 'andere_bedrijfsactiviteiten_geen_weerlegging'


def setup_sources(root):
    folder = root / 'data/processed/occupation_sbi_semantic'
    folder.mkdir(parents=True)
    (root / 'data/processed/esco_nace_sectors').mkdir()
    write_csv(folder / 'branch_candidates.csv', [dict(isco_code='2120', occupation_uri='urn:cnl',
        occupation='Data scientist', sbi_code='62011', similarity_score='0.7')])
    write_csv(folder / 'exclusion_reviews.csv', [dict(occupation_uri='urn:cnl', sbi_code='62011')])
    groups = {'2120': [dict(uri='urn:cnl', name='Data scientist'), dict(uri='urn:missing', name='Ander beroep')]}
    routes = [dict(isco_code='2120', occupation_uri='urn:cnl', occupation='Data scientist',
        esco_uri='urn:esco', nace_code='K62.1', nace_version='NACE Rev. 2.1', isco_difference=True,
        occupation_link_method='naamgelijke_kandidaat',
        translations=json.dumps([dict(code='6201', version='SBI 2008 update 2022')]))]
    unmatched = [dict(isco_code='2120', occupation_uri='urn:missing', status='geen_naamgelijke_esco_bron')]
    return groups, routes, unmatched


def test_full_audit_keeps_unmatched_isco_differences_and_exclusions(tmp_path):
    groups, routes, unmatched = setup_sources(tmp_path)
    report = validate(tmp_path, groups, routes, unmatched, {'6201': 'IT', '62011': 'Software'}, {})
    assert report['occupations_checked'] == 2
    assert report['semantic_candidates_checked'] == 1
    assert report['comparison_status'] == {'overlap_in_sbi_hierarchie': 1}
    assert report['isco_difference_targets'] == 1
    assert report['pending_exclusion_targets'] == 1
    assert groups['2120'][0]['uri'] == 'urn:cnl'
    assert report['coverage_status']['geen_naamgelijke_esco_bron'] == 1
    assert len(report['source_sha256']) == 2
    assert (tmp_path / 'data/processed/esco_nace_sectors/occupation_coverage.csv').is_file()
    with pytest.raises(ValueError, match='ontbreekt'):
        validate(tmp_path, groups, routes, [], {'6201': 'IT', '62011': 'Software'}, {})


def test_unknown_translated_codes_and_fifth_digits_fail_validation(tmp_path):
    groups, routes, unmatched = setup_sources(tmp_path)
    routes[0]['translations'] = json.dumps([dict(code='9999', version='SBI 2008')])
    with pytest.raises(ValueError, match='Onbekende SBI'):
        validate(tmp_path, groups, routes, unmatched, {'62011': 'Software'}, {})
    routes[0]['translations'] = json.dumps([dict(code='62011', version='SBI 2008')])
    with pytest.raises(ValueError, match='vijfde digit'):
        validate(tmp_path, groups, routes, unmatched, {'62011': 'Software'}, {})
