"""Kritieke methodologische garanties van de hybride koppeling."""
from pathlib import Path
import numpy as np
import pytest
from research.pipeline.imports.isco_sbi_hybrid import (
    chunks, combine, empirical, evaluate, load_sources, observation_status,
    target_sector, validation_sample, run)


@pytest.mark.parametrize('value,status', [(None, 'ontbrekend_of_onderdrukt'),
                                          ('x', 'ontbrekend_of_onderdrukt'), (0,
                                                                              'nul_afgerond'), (1.2, 'positief_afgerond'),
                                          (-1, 'ongeldig'), (float('nan'), 'ongeldig'), ('foo', 'ongeldig')])
def test_status(value, status):
    assert observation_status(value) == status


def test_aggregation_never_disaggregates():
    assert target_sector('8610', 'section') == 'Q'
    assert target_sector('8610', '2') == '86'
    assert target_sector('Q', '4') is None
    assert target_sector('10-12', 'section') is None
    assert target_sector('A-U', 'section') is None


def test_empirical_positive_only_and_traceable():
    observations = [dict(ID=i, sbi_code='Q', brc_code='01', Perioden='2024JJ00',
                         OntstaneVacatures_1=value) for i, value in enumerate([2, None, 0, -1])]
    pairs, evidence, audit = empirical(
        observations, {'01': ['0110', '2221']}, {'Q': {}}, 'section')
    assert len(pairs) == 2 and len(evidence) == 2
    assert all(r['isco_candidate_count'] == 2 for r in evidence)
    assert all(r['source_cell'] == 'TypedDataSet ID=0' for r in evidence)
    assert sum(r['eligible'] for r in audit) == 1


def test_merge_priority_cap_ties_and_missing_score():
    labels = {'0110': 'Officier', '2221': 'Verpleegkundige'}
    sectors = {c: {'title': c} for c in 'ABC'}
    e = dict(brc_code='01', mapping_ambiguity='ambigu', observation_status='positief_afgerond',
             reference_period='2024', evidence_id='e1')
    pairs = {('0110', 'A'): [e], ('2221', 'B'): [e]}
    rows, scored = combine(labels, sectors, pairs, ['0110'], list(
        'ABC'), np.array([[.1, .8, .8]]), .5, 1, 'model@sha', 'section')
    by_pair = {(r['isco_code'], r['sbi_code']): r for r in rows}
    assert by_pair['0110', 'A']['link_type'] == 'empirisch'
    assert by_pair['0110', 'A']['similarity_score'] == .1
    assert by_pair['2221', 'B']['similarity_score'] is None
    assert by_pair['0110', 'B']['link_type'] == 'potentieel'
    assert ('0110', 'C') not in by_pair
    assert scored['0110', 'B'][1] == 1 and scored['0110', 'C'][1] == 2


def test_recall_macro_and_strict_reference():
    pairs = {('0110', 'A'): [{'isco_candidate_count': 1}],
             ('0110', 'B'): [{'isco_candidate_count': 2}],
             ('2221', 'C'): [{'isco_candidate_count': 2}]}
    scores = {('0110', 'A'): (.6, 2), ('0110', 'B'): (.4, 8), ('2221', 'C'): (.2, 21)}
    report = evaluate(pairs, scores, ['0110', '2221'])
    assert report['broad_brc_proxy']['recall_at_5'] == .25
    assert report['broad_brc_proxy']['mrr'] == pytest.approx((.5+1/21)/2)
    assert report['unambiguous_brc']['recall_at_5'] == 1


class Tokenizer:
    def encode(self, text, add_special_tokens=False, **kwargs):
        return [ord(c) for c in text] + ([0, 0] if add_special_tokens else [])

    def decode(self, ids, skip_special_tokens=True):
        return ''.join(chr(i) for i in ids)

    def num_special_tokens_to_add(self, pair=False):
        return 2


def test_chunks_preserve_all_content_within_limit():
    parts = chunks('abcdefghijklmno', Tokenizer(), 10)
    assert ''.join(text for text, _ in parts) == 'abcdefghijklmno'
    assert all(len(Tokenizer().encode(text, True)) <= 10 for text, _ in parts)


def test_sample_reproducible():
    rows = [dict(isco_code='2411', sbi_code=str(i), similarity_score=i /
                 20, link_type='potentieel') for i in range(20)]
    assert validation_sample(rows, {}) == validation_sample(rows, {})
    assert all(r['beoordeling'] == '' for r in validation_sample(rows, {}))


def test_invalid_parameters(tmp_path):
    with pytest.raises(ValueError):
        run(output=tmp_path, weights={'tasks': -1})


def test_local_source_integrity_and_empirical_invariants():
    root = Path(__file__).resolve().parents[1]
    if not (root/'data/raw/cbs/85081NED/snapshot.json').exists():
        pytest.skip('Lokale CBS-bronnen ontbreken')
    labels, occupations, sectors, index, observations, hashes = load_sources(
        root, 'section')
    pairs, evidence, audit = empirical(observations, index, sectors, 'section')
    rows, _ = combine(labels, sectors, pairs, [], [], None, .55, 5, None, 'section')
    assert len(rows) == len({(r['isco_code'], r['sbi_code'])
                             for r in rows}) == len(pairs)
    assert all(relation['isco_code'] in labels for relation in evidence)
    assert set(occupations) <= set(labels)
    assert len(audit) == len(observations)
    assert all(r['similarity_score'] is None for r in rows)


def test_cache_reuses_vector_and_invalidates_changed_text(tmp_path, monkeypatch):
    from collections import Counter
    from research.pipeline.imports.isco_sbi_hybrid import Embedder

    class Model:
        max_seq_length = 10
        tokenizer = Tokenizer()
        calls = 0

        def encode(self, texts, **kwargs):
            self.calls += 1
            return np.array([[1., 0.] for _ in texts])
    model = Model()
    encoder = object.__new__(Embedder)
    encoder.model, encoder.version = model, 'test@sha'
    encoder.cache, encoder.batch_size, encoder.stats = tmp_path, 2, Counter()
    monkeypatch.setattr(
        'research.pipeline.imports.isco_sbi_hybrid.importlib.metadata.version', lambda name: 'test')
    first = encoder.vector('abcdefghijklmno')
    assert np.allclose(first, encoder.vector('abcdefghijklmno'))
    assert model.calls == 1 and encoder.stats['cache_hits'] == 1
    encoder.vector('changed')
    assert model.calls == 2
    cache_file = next(tmp_path.glob('*.npy'))
    np.save(cache_file, np.array([float('nan'), 0.]))
    # Corrupted cache is never silently accepted.
    for path in tmp_path.glob('*.npy'):
        np.save(path, np.array([float('nan'), 0.]))
    with pytest.raises(ValueError):
        encoder.vector('changed')
