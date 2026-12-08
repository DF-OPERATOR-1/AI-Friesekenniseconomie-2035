"""Synthetische contracttests; geen feitelijke regionale werkgelegenheidscijfers."""
from copy import deepcopy
import pytest
from research.pipeline.imports.regional_employment import validate_observation, sum_comparable_sbi


def observation(code='6201', **changes):
    row = dict(record_id=code, source_id='test_fixture', source_url='urn:test', retrieved_at='2026-12-03',
               reference_start='2025-01-01', reference_end='2025-12-31',
               geography_system='CBS_provincie', geography_code='PV21', geography_name='Fryslân',
               geography_version='2025', geography_basis='workplace', classification_system='SBI',
               classification_version='2008', classification_edition='2018 update 2022',
               classification_reference='urn:test:classification', sbi_code=code, sbi_section='J', sbi_level=len(code),
               statistical_unit='establishment', establishment_role='all_establishments', activity_role='principal',
               measure='jobs', measure_definition='synthetische testdefinitie', unit='jobs', population_id='test',
               record_scope='aggregate', entity_id=None, observation_status='observed', value=10,
               additivity='exclusive_partition')
    row.update(changes)
    return row


def test_codes_are_strings_and_original_geography_and_measure_are_preserved():
    row = observation('01131', sbi_section='A')
    assert validate_observation(row)['sbi_code'] == '01131'
    with pytest.raises(ValueError):
        validate_observation(observation(sbi_code=6201))


def test_only_disjoint_comparable_principal_activity_aggregates_are_additive():
    a, b = observation('6201'), observation('6202', value=4)
    original = deepcopy([a, b])
    assert sum_comparable_sbi([a, b]) == 14
    assert [a, b] == original
    for change in [dict(classification_version='2025'), dict(geography_basis='residence'),
                   dict(geography_code='PV20'), dict(geography_version='2026'),
                   dict(measure='fte', unit='fte'), dict(
                       establishment_role='head_office'),
                   dict(reference_end='2026-12-31'), dict(statistical_unit='enterprise', establishment_role='not_applicable')]:
        with pytest.raises(ValueError):
            sum_comparable_sbi([a, observation('6202', **change)])


def test_parent_child_duplicate_and_section_counts_never_get_summed():
    for pair in [(observation('62'), observation('6201')),
                 (observation('6201'), observation('6201')),
                 (observation('J', sbi_level=1), observation('6201'))]:
        with pytest.raises(ValueError, match='overlappende'):
            sum_comparable_sbi(pair)


def test_secondary_activities_and_nonexclusive_people_are_not_silently_summed():
    for change in [dict(activity_role='secondary'), dict(activity_role='all_activities'),
                   dict(additivity='unknown'), dict(additivity='nonexclusive')]:
        with pytest.raises(ValueError):
            sum_comparable_sbi([observation(**change)])


def test_suppressed_missing_values_are_never_zero_filled_or_allocated_to_isco():
    row = observation(value=None, observation_status='suppressed')
    validate_observation(row)
    with pytest.raises(ValueError):
        sum_comparable_sbi([row])
    with pytest.raises(ValueError):
        validate_observation(observation(value=0, observation_status='suppressed'))
    with pytest.raises(ValueError):
        validate_observation(observation(isco_code='2512'))


def test_company_and_head_office_are_different_dimensions():
    with pytest.raises(ValueError, match='bedrijf'):
        validate_observation(observation(
            statistical_unit='enterprise', establishment_role='head_office'))
    validate_observation(observation(statistical_unit='enterprise',
                         establishment_role='not_applicable', geography_basis='head_office_address'))
    with pytest.raises(ValueError):
        validate_observation(observation(measure='fte', unit='persons'))
    with pytest.raises(ValueError):
        sum_comparable_sbi([observation(record_scope='unit_record', entity_id='one')])


def test_head_office_or_residence_address_is_not_a_workplace_total():
    for basis in ('residence', 'registered_address', 'head_office_address'):
        row = observation(geography_basis=basis)
        validate_observation(row)
        with pytest.raises(ValueError, match='werkplekgegevens'):
            sum_comparable_sbi([row])
