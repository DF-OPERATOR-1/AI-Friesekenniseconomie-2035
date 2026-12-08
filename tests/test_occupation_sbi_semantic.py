"""Semantische detailmatching: hiërarchie, eigen beroepsinhoud en geen dwangmatches."""
import csv
import json

import numpy as np
import pytest
from research.pipeline.imports.occupation_sbi_semantic import leaf_sectors, member_text, select
from research.pipeline.imports.sector_profiles import load_sector_profiles
from research.pipeline.imports.sbi_paths import SBI_MAPPINGS, SBI_SOURCE


def test_selects_deepest_available_codes_without_forcing_five_digits():
    records = [dict(sbi_code=c) for c in ['01', '011', '0113',
                                          '01131', '01132', '6201', '6202', '62021']]
    assert [r['sbi_code'] for r in leaf_sectors(records)] == [
        '01131', '01132', '6201', '62021']


def test_match_threshold_and_ties_are_deterministic():
    sectors = [dict(sbi_code=c) for c in ['6202', '6201', '01131']]
    assert select(np.array([.7, .7, .5]), sectors, .65, 3) == [1, 0]
    assert select(np.array([.64, .6, .5]), sectors, .65, 3) == []
    assert select(np.array([.8, .7, .9]), sectors, .65, 2) == [2, 0]


def test_document_uses_concrete_occupation_content():
    member = dict(name='Data scientist', description='Onderzoekt gegevens',
                  tasks=[dict(name='Modellen ontwikkelen')],
                  skills=[dict(name='Rekenen')], knowledge_areas=[dict(name='Statistiek')])
    text = member_text(member)
    assert all(value in text for value in [
               'Data scientist', 'Modellen ontwikkelen', 'Rekenen', 'Statistiek'])
    assert 'Wiskundige' not in text


def test_semantic_profile_preserves_score_source_and_specific_occupation(tmp_path):
    source = tmp_path/SBI_SOURCE
    source.parent.mkdir(parents=True)
    source.write_text('## 62 IT\n#### 6201 Software\n- software ontwikkelen')
    folder = tmp_path/SBI_MAPPINGS
    folder.mkdir(parents=True)
    (folder /
     'sbi2008_secties.json').write_text(json.dumps(dict(sections={'J': 'Informatie'})))
    output = tmp_path/'data/processed/occupation_sbi_semantic'
    output.mkdir(parents=True)
    (output/'report.json').write_text(json.dumps(dict(method='bge_m3_per_concrete_occupation', threshold=.65)))
    row = dict(isco_code='2512', occupation='Programmeur', occupation_uri='urn:programmeur',
               sbi_code='6201', sbi_label='Software', sbi_version='SBI 2008', source_url='https://cbs.nl',
               similarity_score='.71', semantic_rank='1', model_version='model@sha', threshold='.65',
               sbi_activities='Software ontwikkelen', sbi_exclusions='', source_line='2',
               occupation_description='Ontwikkelt software')
    with (output/'branch_candidates.csv').open('w', newline='') as stream:
        writer = csv.DictWriter(stream, list(row), delimiter=';')
        writer.writeheader()
        writer.writerow(row)
    candidate = load_sector_profiles(tmp_path)['2512'][0]
    assert candidate['occupation'] == 'Programmeur'
    assert candidate['similarity_score'] == .71
    assert candidate['match_method'] == 'embedding_cosine'
    assert candidate['section']['code'] == 'J'
    assert 'vacancy_context' not in candidate
    with (output/'branch_candidates.csv').open('a', newline='') as stream:
        csv.DictWriter(stream, list(row), delimiter=';').writerow(row)
    with pytest.raises(ValueError, match='Dubbele'):
        load_sector_profiles(tmp_path)


def test_batched_embedding_cache_reuses_all_documents_and_rejects_corruption(tmp_path, monkeypatch):
    from types import SimpleNamespace
    from research.pipeline.imports.occupation_sbi_semantic import embed_many

    class Tokenizer:
        def encode(self, text, add_special_tokens=False, **kwargs):
            return list(map(ord, text)) + ([0, 0] if add_special_tokens else [])

        def decode(self, ids, **kwargs):
            return ''.join(map(chr, ids))

        def num_special_tokens_to_add(self, **kwargs):
            return 2

    class Model:
        tokenizer = Tokenizer()
        max_seq_length = 10
        calls = 0

        def encode(self, texts, **kwargs):
            self.calls += 1
            return np.array([[1., 0.] for _ in texts])
    model = Model()
    encoder = SimpleNamespace(model=model, version='test@sha', batch_size=2)
    monkeypatch.setattr(
        'research.pipeline.imports.occupation_sbi_semantic.importlib.metadata.version', lambda _: 'test')
    values, stats = embed_many(['abcdefghijklmno', 'other'], encoder, tmp_path)
    assert values.shape == (2, 2) and stats['computed_chunks'] == 3
    assert stats['long_documents'] == 1
    cached, stats = embed_many(['abcdefghijklmno', 'other'], encoder, tmp_path)
    assert np.allclose(values, cached) and model.calls == 1 and stats['cache_hits'] == 2
    for path in tmp_path.glob('*.npy'):
        np.save(path, np.array([float('nan'), 0.]))
    with pytest.raises(ValueError, match='Ongeldige cache'):
        embed_many(['other'], encoder, tmp_path)


def test_exclusion_check_sends_uncertain_candidates_to_review_not_false_negatives():
    from research.pipeline.imports.occupation_sbi_semantic import exclusion_check
    assert exclusion_check(.7, .69) == 'inhoudelijk_te_controleren'
    assert exclusion_check(.7, .8) == 'inhoudelijk_te_controleren'
    assert exclusion_check(.7, .3) == 'geen_signaal_bij_tekstcontrole'
    assert exclusion_check(.7, None) == 'geen_uitsluitingstekst'
