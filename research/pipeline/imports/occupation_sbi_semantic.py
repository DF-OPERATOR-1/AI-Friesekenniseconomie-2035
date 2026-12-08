"""Tekstovereenkomst per concreet beroep met de diepste beschikbare SBI-branches."""
import argparse
import gzip
import importlib.metadata
import json
import logging

import numpy as np

from .isco_sbi_hybrid import ROOT, Embedder, chunks, digest, dump, normalize, write_csv
from .sbi_content import parse_sbi, SOURCE
from .sbi_paths import SBI_SOURCE

LOG = logging.getLogger(__name__)
REVISION = '5617a9f61b028005a4858fdac845db406aefb181'


def leaf_sectors(records):
    """Kies 5 cijfers waar aanwezig; behoud 4 cijfers waar geen subklasse bestaat."""
    detailed = [r for r in records if len(r['sbi_code']) in (4, 5)]
    return [r for r in detailed if not any(other['sbi_code'] != r['sbi_code'] and
            other['sbi_code'].startswith(r['sbi_code']) for other in detailed)]


def member_text(member):
    parts = [member['name'], member.get('description', '')]
    for key in ('tasks', 'knowledge_areas', 'skills'):
        parts.extend(item['name'] for item in member.get(key, []))
    return normalize('\n'.join(parts))


def embed_many(texts, encoder, folder):
    """Batch ook tussen documenten; volledige tokenvensters blijven behouden."""
    folder.mkdir(parents=True, exist_ok=True)
    versions = {k: importlib.metadata.version(k) for k in (
        'sentence-transformers', 'transformers')}
    result = [None] * len(texts)
    missing, flat = [], []
    hits = 0
    input_chunks, long_documents = 0, 0
    for i, text in enumerate(texts):
        identity = dict(schema=1, model=encoder.version, versions=versions,
                        context=encoder.model.max_seq_length, text=normalize(text),
                        method='single_document_token_weighted_chunk_mean')
        path = folder / (digest(json.dumps(identity, sort_keys=True).encode()) + '.npy')
        parts = chunks(text, encoder.model.tokenizer, encoder.model.max_seq_length)
        if not parts:
            raise ValueError(f'Lege tekst bij document {i}')
        input_chunks += len(parts)
        long_documents += len(parts) > 1
        if path.exists():
            v = np.load(path, allow_pickle=False)
            if v.ndim != 1 or not np.isfinite(v).all() or not np.isclose(np.linalg.norm(v), 1, atol=1e-4):
                raise ValueError(f'Ongeldige cache: {path}')
            result[i] = v
            hits += 1
            continue
        start = len(flat)
        flat.extend(p[0] for p in parts)
        missing.append((i, path, start, [p[1] for p in parts]))
    LOG.info('Teksten: %s; cache: %s; te berekenen vensters: %s',
             len(texts), hits, len(flat))
    if flat:
        vectors = encoder.model.encode(flat, batch_size=encoder.batch_size,
                                       normalize_embeddings=True, convert_to_numpy=True,
                                       show_progress_bar=True)
        for i, path, start, weights in missing:
            v = np.average(vectors[start:start+len(weights)], axis=0, weights=weights)
            v /= np.linalg.norm(v)
            np.save(path, v, allow_pickle=False)
            result[i] = v
    return np.asarray(result), dict(documents=len(texts), cache_hits=hits,
                                    computed_documents=len(missing), computed_chunks=len(flat),
                                    input_chunks=input_chunks, long_documents=long_documents)


def select(scores, sectors, threshold, max_links):
    return [j for j in sorted(range(len(sectors)), key=lambda j: (-float(scores[j]), sectors[j]['sbi_code']))
            if scores[j] >= threshold][:max_links]


def task_document(task):
    return normalize(task['name']+' '+task.get('description', ''))


def exclusion_check(included_score, excluded_score, margin=.02):
    if excluded_score is None:
        return 'geen_uitsluitingstekst'
    return 'inhoudelijk_te_controleren' if excluded_score >= included_score-margin else 'geen_signaal_bij_tekstcontrole'


def run(root=ROOT, device='cpu', threshold=.65, max_links=3, batch_size=4):
    if not -1 <= threshold <= 1 or max_links < 1:
        raise ValueError('Ongeldige selectieparameters')
    paths = [root / SBI_SOURCE, root/'data/processed/competentnl_members.json.gz',
             root/'data/processed/esco_aanvulling.json.gz']
    grouped = json.loads(gzip.decompress(paths[1].read_bytes()))
    esco = json.loads(gzip.decompress(paths[2].read_bytes()))['members']
    grouped.update({code: ms for code, ms in esco.items() if code not in grouped})
    members = [dict(m, isco_code=c) for c, ms in sorted(grouped.items())
               for m in sorted(ms, key=lambda m: (m['name'], m['uri']))]
    catalogue = parse_sbi(paths[0].read_text())
    by_code = {s['sbi_code']: s for s in catalogue}
    sectors = sorted(leaf_sectors(catalogue), key=lambda s: s['sbi_code'])

    def sector_text(s):
        parent = by_code.get(s['sbi_code'][:4]) if len(s['sbi_code']) == 5 else None
        return normalize((parent['title']+' ' if parent else '')+s['title']+' '+s['included'])

    def exclusions(s):
        parent = by_code.get(s['sbi_code'][:4]) if len(s['sbi_code']) == 5 else None
        return normalize(s['excluded']+' '+(parent['excluded'] if parent else ''))
    encoder = Embedder('BAAI/bge-m3', REVISION, root /
                       'data/processed/models/isco_sbi', batch_size, device)
    texts = [member_text(m) for m in members] + [sector_text(s) for s in sectors]
    vectors, stats = embed_many(
        texts, encoder, root/'data/processed/models/occupation_sbi_semantic')
    description_vectors, description_stats = embed_many(
        [normalize(m['name']+' '+m.get('description', '')) for m in members], encoder,
        root/'data/processed/models/occupation_sbi_semantic')
    task_texts = sorted({task_document(t) for m in members for t in m.get(
        'tasks', []) if t.get('description')})
    task_vectors, task_stats = embed_many(
        task_texts, encoder, root/'data/processed/models/occupation_sbi_semantic')
    task_index = {text: i for i, text in enumerate(task_texts)}
    occupation_vectors = []
    for i, m in enumerate(members):
        tasks = [t for t in m.get('tasks', []) if t.get('description')]
        if tasks:
            task_mean = np.average([task_vectors[task_index[task_document(t)]] for t in tasks], axis=0,
                                   weights=[.4 if t.get('importance') == 'optioneel' else 1 for t in tasks])
            task_mean /= np.linalg.norm(task_mean)
            v = .8*description_vectors[i]+.1*vectors[i]+.1*task_mean
        else:
            v = .85*description_vectors[i]+.15*vectors[i]
        occupation_vectors.append(v/np.linalg.norm(v))
    occupation_vectors = np.asarray(occupation_vectors)
    scores = np.clip(occupation_vectors @ vectors[len(members):].T, -1, 1)
    exclusion_texts = sorted({exclusions(s) for s in sectors if exclusions(s)})
    exclusion_vectors, exclusion_stats = embed_many(
        exclusion_texts, encoder, root/'data/processed/models/occupation_sbi_semantic')
    ex_index = {text: i for i, text in enumerate(exclusion_texts)}
    excluded_scores = np.clip(occupation_vectors @ exclusion_vectors.T, -1, 1)

    def exclusion_score(i, j):
        text = exclusions(sectors[j])
        return float(excluded_scores[i, ex_index[text]]) if text else None
    exclusion_reviews = []
    rows, coverage, ranking = [], [], []
    for i, m in enumerate(members):
        order = sorted(range(len(sectors)),
                       key=lambda j: (-float(scores[i, j]), sectors[j]['sbi_code']))
        ranks = {j: rank for rank, j in enumerate(order, 1)}
        proposed = [j for j in order if scores[i, j] >= threshold]
        chosen = []
        for j in proposed:
            exscore = exclusion_score(i, j)
            if exclusion_check(float(scores[i, j]), exscore) == 'inhoudelijk_te_controleren':
                exclusion_reviews.append(dict(isco_code=m['isco_code'], occupation_uri=m['uri'], occupation=m['name'],
                                              sbi_code=sectors[j]['sbi_code'], similarity_score=float(
                                                  scores[i, j]),
                                              exclusion_similarity=exscore, exclusion_text=exclusions(
                                                  sectors[j]),
                                              status='niet_als_branchevoorstel_getoond_tot_inhoudelijke_controle'))
            elif len(chosen) < max_links:
                chosen.append(j)
        coverage.append(dict(isco_code=m['isco_code'], occupation_uri=m['uri'], occupation=m['name'],
                             candidates=len(chosen), status='te_beoordelen' if chosen else 'onbekend'))
        for rank, j in enumerate(order[:10], 1):
            ranking.append(dict(isco_code=m['isco_code'], occupation_uri=m['uri'], occupation=m['name'],
                                sbi_code=sectors[j]['sbi_code'], similarity_score=float(scores[i, j]), semantic_rank=rank))
        for j in chosen:
            rank = ranks[j]
            s = sectors[j]
            rows.append(dict(isco_code=m['isco_code'], occupation_uri=m['uri'], occupation=m['name'],
                             sbi_code=s['sbi_code'], sbi_label=s['title'],
                             similarity_score=float(scores[i, j]), semantic_rank=rank,
                             model_version=encoder.version, threshold=threshold, source_url=SOURCE,
                             sbi_version='SBI 2008 versie 2018 update 2022',
                             sbi_activities=s['included'], sbi_exclusions=s['excluded'], source_line=s['source_line'],
                             occupation_description=m.get('description', ''),
                             occupation_source=m.get('source', 'CompetentNL'),
                             exclusion_similarity=exclusion_score(i, j),
                             exclusion_check=exclusion_check(
                                 float(scores[i, j]), exclusion_score(i, j)),
                             exclusion_text_checked=exclusions(s)))
    output = root/'data/processed/occupation_sbi_semantic'
    output.mkdir(parents=True, exist_ok=True)
    write_csv(output/'branch_candidates.csv', rows,
              ['isco_code', 'occupation_uri', 'occupation', 'sbi_code', 'sbi_label', 'similarity_score',
               'semantic_rank', 'model_version', 'threshold', 'source_url', 'sbi_version', 'sbi_activities',
               'sbi_exclusions', 'source_line', 'occupation_description', 'occupation_source',
               'exclusion_similarity', 'exclusion_check', 'exclusion_text_checked'])
    write_csv(output/'exclusion_reviews.csv', exclusion_reviews,
              ['isco_code', 'occupation_uri', 'occupation', 'sbi_code', 'similarity_score',
               'exclusion_similarity', 'exclusion_text', 'status'])
    write_csv(output/'occupation_coverage.csv', coverage)
    write_csv(output/'top10_rankings.csv', ranking)
    report = dict(method='bge_m3_per_concrete_occupation', model_version=encoder.version,
                  threshold=threshold, max_links=max_links, device=device, batch_size=batch_size,
                  software_versions={k: importlib.metadata.version(k) for k in (
                      'numpy', 'torch', 'sentence-transformers', 'transformers')},
                  selection='deepest_available_sbi_4_or_5_digits',
                  occupations=len(members), sbi_leaves=len(sectors), candidates=len(rows),
                  matched_occupations=sum(r['candidates'] > 0 for r in coverage),
                  unmatched_occupations=sum(r['candidates'] == 0 for r in coverage),
                  input_fields=['name', 'description', 'tasks.name', 'knowledge_areas.name',
                                'skills.name', 'tasks.description', 'sbi_parent_title', 'sbi_exclusions'],
                  field_weighting='0.80_name_description_plus_0.10_full_document_plus_0.10_task_definition_mean; fallback 0.85/0.15',
                  exclusion_policy='zelfde model; gelijkenis met uitsluitingen binnen 0.02 van positieve score leidt tot controle, niet tot definitief negatief oordeel',
                  exclusion_review_pairs=len(exclusion_reviews),
                  task_embedding_stats=task_stats, exclusion_embedding_stats=exclusion_stats,
                  description_embedding_stats=description_stats,
                  embedding_stats=stats, score_quantiles=dict(zip(['min', 'p25', 'median', 'p75', 'max'],
                                                                  map(float, np.quantile(scores, [0, .25, .5, .75, 1])))),
                  source_sha256={str(p.relative_to(root)): digest(
                      p.read_bytes()) for p in paths},
                  limits='Voorlopige drempel; geen expertvalidatie. Tekstovereenkomst bewijst geen relatie. '
                  'Geen gedwongen matches; uitsluitingscontrole is een conservatieve heuristiek, geen expertvalidatie.')
    dump(output/'report.json', report)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--device', default='cpu')
    parser.add_argument('--threshold', type=float, default=.65)
    parser.add_argument('--max-links', type=int, default=3)
    parser.add_argument('--batch-size', type=int, default=4)
    logging.basicConfig(level=logging.INFO)
    print(json.dumps(run(**vars(parser.parse_args())), ensure_ascii=False, indent=2))
