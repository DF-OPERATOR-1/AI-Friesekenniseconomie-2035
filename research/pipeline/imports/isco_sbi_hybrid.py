"""Reproduceerbare hybride ISCO 2008–SBI 2008-koppeling (geen aantalsraming)."""
import argparse
from collections import Counter, defaultdict
import csv
import gzip
import hashlib
import importlib.metadata
import json
import logging
from pathlib import Path
import re

import numpy as np

from .brc_sbi import ROOT, build_cbs, classification_index, read_snapshot
from .sbi_content import SECTIONS, parse_sbi
from .sbi_paths import SBI_SOURCE

LOG = logging.getLogger(__name__)
FIELDS = ['isco_code', 'isco_label', 'sbi_code', 'sbi_label', 'link_type',
          'link_method', 'similarity_score', 'semantic_rank', 'brc_code',
          'mapping_ambiguity', 'observation_status', 'source', 'reference_period',
          'model_version', 'isco_version', 'sbi_version', 'sbi_level', 'evidence_ids']
WEIGHTS = dict(description=.4, tasks=.4, knowledge_areas=.15, skills=.05)


def digest(value):
    return hashlib.sha256(value).hexdigest()


def dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False,
                    indent=2, allow_nan=False) + '\n')


def write_csv(path, records, fields=None):
    with path.open('w', encoding='utf-8', newline='') as stream:
        writer = csv.DictWriter(
            stream, fieldnames=fields or list(records[0]), delimiter=';')
        writer.writeheader()
        writer.writerows(records)


def section(code):
    if code.isalpha() and len(code) == 1:
        return code
    if code[:2].isdigit():
        return next((s for s, lo, hi in SECTIONS if lo <= int(code[:2]) <= hi), None)
    return None


def target_sector(code, level):
    # Wel naar boven aggregeren; nooit een sectie of bereik naar detail verdelen.
    if level == 'section':
        return section(code) if '-' not in code else None
    if code.isdigit() and len(code) >= int(level):
        return code[:int(level)]
    return None


def load_sources(root, level):
    paths = [root / SBI_SOURCE,
             root / 'data/mappings/sbi/sbi2008_secties.json',
             root / 'data/mappings/isco2008_brc2014.csv',
             root / 'data/processed/competentnl_occupations.json.gz']
    index = classification_index(paths[2])
    with paths[2].open(encoding='utf-8-sig') as stream:
        labels = {r['ISCO2008unitgroup']: r['ISCO2008unitgrouplabel']
                  for r in csv.DictReader(stream, delimiter=';')}
    occupations = json.loads(gzip.decompress(paths[3].read_bytes()))
    if set(occupations) - set(labels):
        raise ValueError('CompetentNL bevat ISCO-codes buiten het schakelschema')
    details = parse_sbi(paths[0].read_text())
    names = json.loads(paths[1].read_text())['sections']
    sectors = {}
    for row in details:
        code = target_sector(row['sbi_code'], level)
        if code:
            entry = sectors.setdefault(code, dict(title=names.get(code, ''), texts=[]))
            if row['sbi_code'] == code:
                entry['title'] = row['title']
            entry['texts'].append(row['title'] + '\n' + row['included'])
    for code, entry in sectors.items():
        if not entry['title']:
            raise ValueError(f'SBI-label ontbreekt: {code}')
        entry['text'] = '\n'.join(dict.fromkeys([entry['title']] + entry.pop('texts')))
    snapshot_path = root / 'data/raw/cbs/85081NED'
    snapshot = read_snapshot(snapshot_path)
    title = snapshot['TableInfos'][0]['Title']
    if 'BRC 2014' not in title or 'SBI 2008' not in title:
        raise ValueError('Onverwachte CBS-classificatieversie')
    paths += sorted(snapshot_path.glob('*.json'))
    observations, _ = build_cbs(snapshot, index)
    return labels, occupations, sectors, index, observations, {
        str(p.relative_to(root)): digest(p.read_bytes()) for p in paths}


def observation_status(value):
    if value is None or value in ('', '.', '..', 'x'):
        return 'ontbrekend_of_onderdrukt'
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not np.isfinite(value) or value < 0:
        return 'ongeldig'
    return 'positief_afgerond' if value > 0 else 'nul_afgerond'


def empirical(observations, index, sectors, level):
    evidence, audit, pairs = [], [], defaultdict(list)
    for row in observations:
        status = observation_status(row.get('OntstaneVacatures_1'))
        target = target_sector(row['sbi_code'], level)
        codes = index.get(row['brc_code'], [])
        audit.append(dict(source_id=str(row['ID']), brc_code=row['brc_code'],
                          sbi_code=row['sbi_code'], target_sbi=target,
                          reference_period=row['Perioden'], observation_status=status,
                          eligible=bool(status == 'positief_afgerond' and target in sectors and codes)))
        if status != 'positief_afgerond' or target not in sectors or not codes:
            continue
        for code in codes:
            item = dict(evidence_id=f"85081NED:{row['ID']}:{code}", isco_code=code,
                        sbi_code=target, original_sbi_code=row['sbi_code'], brc_code=row['brc_code'],
                        isco_candidate_count=len(codes),
                        mapping_ambiguity='eenduidig_via_brc' if len(
                            codes) == 1 else 'ambigu_via_brede_brc',
                        observation_status=status, reference_period=row['Perioden'],
                        source='CBS 85081NED', source_cell=f"TypedDataSet ID={row['ID']}")
            evidence.append(item)
            pairs[(code, target)].append(item)
    return pairs, evidence, audit


def normalize(text):
    return re.sub(r'\s+', ' ', text).strip()


def chunks(text, tokenizer, limit):
    """Snijd op tokenvensters; controleer hercodering zodat encode niet stil afkapt."""
    ids = tokenizer.encode(normalize(text), add_special_tokens=False, verbose=False)
    budget = limit - tokenizer.num_special_tokens_to_add(pair=False)
    if budget < 8:
        raise ValueError('Modelcontext te klein')
    output = []

    def split(part):
        decoded = tokenizer.decode(part, skip_special_tokens=True)
        if len(tokenizer.encode(decoded, add_special_tokens=True)) <= limit:
            output.append((decoded, len(part)))
        elif len(part) > 1:
            mid = len(part) // 2
            split(part[:mid])
            split(part[mid:])
        else:
            raise ValueError('Token kan niet zonder afkappen gecodeerd worden')
    for start in range(0, len(ids), budget):
        split(ids[start:start + budget])
    return output


class Embedder:
    def __init__(self, model, revision, cache, batch_size=4, device='cpu'):
        from sentence_transformers import SentenceTransformer
        from huggingface_hub import model_info
        # Los main eenmalig op naar een onveranderlijke commit; offline is --revision SHA bruikbaar.
        self.revision = revision if re.fullmatch(
            r'[0-9a-f]{40}', revision) else model_info(model, revision=revision).sha
        self.model = SentenceTransformer(model, revision=self.revision, device=device)
        self.version = f'{model}@{self.revision}'
        self.cache = cache
        cache.mkdir(parents=True, exist_ok=True)
        self.batch_size = batch_size
        self.stats = Counter()

    def vector(self, text):
        text = normalize(text)
        identity = dict(schema=1, model=self.version, text=text,
                        max_length=self.model.max_seq_length,
                        sentence_transformers=importlib.metadata.version(
                            'sentence-transformers'),
                        transformers=importlib.metadata.version('transformers'), pooling='token_weighted_chunk_mean')
        path = self.cache / \
            (digest(json.dumps(identity, sort_keys=True).encode()) + '.npy')
        parts = chunks(text, self.model.tokenizer, self.model.max_seq_length)
        if not parts:
            raise ValueError('Lege embeddingtekst')
        self.stats['documents'] += 1
        self.stats['chunks'] += len(parts)
        self.stats['long_documents'] += len(parts) > 1
        if path.exists():
            value = np.load(path, allow_pickle=False)
            if value.ndim != 1 or not np.isfinite(value).all() or not np.isclose(np.linalg.norm(value), 1, atol=1e-4):
                raise ValueError(f'Ongeldige embeddingcache: {path}')
            self.stats['cache_hits'] += 1
            return value
        self.stats['computed_documents'] += 1
        vectors = self.model.encode([p[0] for p in parts], batch_size=self.batch_size,
                                    normalize_embeddings=True, convert_to_numpy=True,
                                    show_progress_bar=False)
        value = np.average(vectors, axis=0, weights=[p[1] for p in parts])
        value /= np.linalg.norm(value)
        np.save(path, value, allow_pickle=False)
        return value


def semantic(occupations, sectors, embedder, weights):
    codes, scodes = sorted(occupations), sorted(sectors)
    vectors = []
    for i, code in enumerate(codes):
        fields = dict(occupations[code])
        fields['description'] = fields.get(
            'title', '') + ' ' + fields.get('description', '')
        weighted = []
        for field, weight in weights.items():
            value = fields.get(field, '')
            text = ' '.join(value) if isinstance(value, list) else value
            if weight and normalize(text):
                weighted.append((embedder.vector(text), weight))
        if not weighted:
            raise ValueError(f'Geen bruikbare tekst voor ISCO {code}')
        vector = np.average([v for v, _ in weighted], axis=0,
                            weights=[w for _, w in weighted])
        vector /= np.linalg.norm(vector)
        vectors.append(vector)
        if i % 25 == 0:
            LOG.info('ISCO-embeddings: %s/%s', i + 1, len(codes))
    sector_vectors = [embedder.vector(sectors[c]['text']) for c in scodes]
    scores = np.clip(np.asarray(vectors) @ np.asarray(sector_vectors).T, -1, 1)
    return codes, scodes, scores


def combine(labels, sectors, pairs, codes, scodes, scores, threshold, max_links, version, level):
    scored, selected = {}, set()
    if scores is not None:
        for i, code in enumerate(codes):
            order = sorted(range(len(scodes)),
                           key=lambda j: (-float(scores[i, j]), scodes[j]))
            count = 0
            for rank, j in enumerate(order, 1):
                key = (code, scodes[j])
                scored[key] = (float(scores[i, j]), rank)
                if key not in pairs and scores[i, j] >= threshold and count < max_links:
                    selected.add(key)
                    count += 1
    output = []
    for key in sorted(set(pairs) | selected):
        code, sector_code = key
        evidence = pairs.get(key, [])
        score, rank = scored.get(key, (None, None))

        def joined(field):
            return '|'.join(sorted({str(r[field]) for r in evidence})) or None
        output.append(dict(isco_code=code, isco_label=labels[code], sbi_code=sector_code,
                           sbi_label=sectors[sector_code]['title'],
                           link_type='empirisch' if evidence else 'potentieel',
                           link_method='cbs_via_brc' if evidence else 'embedding_cosine',
                           similarity_score=score, semantic_rank=rank, brc_code=joined(
                               'brc_code'),
                           mapping_ambiguity=joined('mapping_ambiguity'),
                           observation_status=joined('observation_status'),
                           source='CBS 85081NED' if evidence else 'CompetentNL + CBS SBI-toelichting',
                           reference_period=joined('reference_period'),
                           model_version=version if score is not None else None,
                           isco_version='ISCO 2008', sbi_version='SBI 2008 update 2022',
                           sbi_level=level, evidence_ids=joined('evidence_id')))
    return output, scored


def evaluate(pairs, scored, codes):
    result = {}
    for name, strict in [('broad_brc_proxy', False), ('unambiguous_brc', True)]:
        ranks = defaultdict(list)
        eligible_pairs = 0
        for key, evidence in pairs.items():
            if strict and not any(e['isco_candidate_count'] == 1 for e in evidence):
                continue
            eligible_pairs += 1
            if key in scored:
                ranks[key[0]].append(scored[key][1])
        result[name] = dict(reference_pairs=eligible_pairs, evaluated_pairs=sum(map(len, ranks.values())),
                            evaluated_isco=len(ranks),
                            mrr=float(np.mean([1 / min(rs)
                                      for rs in ranks.values()])) if ranks else None,
                            **{f'recall_at_{k}': float(np.mean([sum(r <= k for r in rs) / len(rs)
                                                                for rs in ranks.values()])) if ranks else None
                               for k in (5, 10, 20)})
    return result


def distribution(values):
    return dict(zip(['min', 'p10', 'p25', 'median', 'p75', 'p90', 'max'],
                    map(float, np.quantile(values, [0, .1, .25, .5, .75, .9, 1])))) if len(values) else None


def validation_sample(rows, pairs, seed=2035):
    rng = np.random.default_rng(seed)
    strata = defaultdict(list)
    specific = {'2221', '2310', '6111', '7112'}
    crossing = {'2411', '2423', '2512', '2529', '2120'}
    specialist = {'2111', '2144', '2212', '2632'}
    empirical_codes = {c for c, s in pairs}
    potential_scores = [r['similarity_score']
                        for r in rows if r['link_type'] == 'potentieel']
    cuts = np.quantile(potential_scores, [1/3, 2/3]) if potential_scores else []
    for row in rows:
        code = row['isco_code']
        for name, group in [('sectorspecifiek', specific), ('sectoroverstijgend', crossing), ('specialistisch', specialist)]:
            if code in group:
                strata[name].append(row)
        if code not in empirical_codes:
            strata['zonder_empirische_koppeling'].append(row)
        if row['link_type'] == 'potentieel':
            strata['potentieel_' + ['laag', 'midden', 'hoog']
                   [int(np.searchsorted(cuts, row['similarity_score']))]].append(row)
    sample = []
    for name, candidates in sorted(strata.items()):
        for i in sorted(rng.choice(len(candidates), min(10, len(candidates)), replace=False)):
            sample.append(
                dict(stratum=name, **candidates[i], beoordeling='', motivatie=''))
    return sample


def run(root=ROOT, output=None, level='section', model='BAAI/bge-m3', revision='main',
        threshold=.65, max_links=5, weights=None, empirical_only=False, batch_size=4, device='cpu'):
    if not -1 <= threshold <= 1 or max_links < 0 or level not in ('section', '2', '3', '4', '5'):
        raise ValueError('Ongeldige drempel, maximum of SBI-niveau')
    weights = WEIGHTS if weights is None else weights
    if set(weights) - set(WEIGHTS) or not weights or any(not np.isfinite(w) or w < 0 for w in weights.values()) or sum(weights.values()) <= 0:
        raise ValueError('Ongeldige veldgewichten')
    output = output or root / 'data/processed/isco_sbi_hybrid'
    output.mkdir(parents=True, exist_ok=True)
    labels, occupations, sectors, index, observations, hashes = load_sources(
        root, level)
    pairs, evidence, audit = empirical(observations, index, sectors, level)
    codes, scodes, scores, version, stats = [], [], None, None, {}
    if not empirical_only:
        encoder = Embedder(model, revision, root /
                           'data/processed/models/isco_sbi', batch_size, device)
        codes, scodes, scores = semantic(occupations, sectors, encoder, weights)
        version, stats = encoder.version, dict(encoder.stats)
    rows, scored = combine(labels, sectors, pairs, codes, scodes, scores,
                           threshold, max_links, version, level)
    write_csv(output / 'isco_sbi_links.csv', rows, FIELDS)
    write_csv(output / 'empirical_evidence.csv', evidence,
              ['evidence_id', 'isco_code', 'sbi_code', 'original_sbi_code', 'brc_code',
               'isco_candidate_count', 'mapping_ambiguity', 'observation_status',
               'reference_period', 'source', 'source_cell'])
    write_csv(output / 'observation_audit.csv', audit)
    sample_candidates = list(rows)
    observed_codes = {c for c, _ in pairs}
    linked_codes = {r['isco_code'] for r in rows}
    for (c, s), (score, rank) in sorted(scored.items()):
        if c not in observed_codes and c not in linked_codes and rank == 1:
            item = dict.fromkeys(FIELDS)
            item.update(isco_code=c, isco_label=labels[c], sbi_code=s, sbi_label=sectors[s]['title'],
                        link_type='onbekend', link_method='geen_vastgestelde_koppeling',
                        similarity_score=score, semantic_rank=rank, model_version=version,
                        isco_version='ISCO 2008', sbi_version='SBI 2008 update 2022', sbi_level=level,
                        source='CompetentNL + CBS SBI-toelichting')
            sample_candidates.append(item)
    sample = validation_sample(sample_candidates, pairs)
    write_csv(output / 'manual_validation.csv', sample,
              ['stratum'] + FIELDS + ['beoordeling', 'motivatie'])
    counts = Counter(r['link_type'] for r in rows)
    linked = {r['isco_code'] for r in rows}
    report = dict(status='empirical_only' if empirical_only else 'semantic_complete',
                  config=dict(model=model, revision=revision, resolved_model=version, threshold=threshold,
                              threshold_status='voorlopig_niet_geoptimaliseerd', max_links=max_links,
                              sbi_level=level, weights=weights, seed=2035, device=device),
                  source_sha256=hashes, isco_universe=len(labels), competentnl_isco=len(occupations),
                  sbi_universe=len(sectors), counts=dict(counts),
                  unknown_pairs=len(labels)*len(sectors)-len(rows),
                  coverage_percent=100*len(linked)/len(labels),
                  observations=dict(Counter(r['observation_status'] for r in audit)),
                  excluded_observations=sum(not r['eligible'] for r in audit),
                  evidence_rows=len(evidence), embeddings=stats,
                  evaluation=evaluate(pairs, scored, codes),
                  similarity_distribution=distribution(
                      scores.ravel()) if scores is not None else None,
                  empirical_score_distribution=distribution(
                      [scored[k][0] for k in pairs if k in scored]),
                  potential_score_distribution=distribution(
                      [r['similarity_score'] for r in rows if r['link_type'] == 'potentieel']),
                  manual_sample_rows=len(sample))
    for name, universe, group, field in [
        ('coverage_isco', labels, lambda c: c[0], 'isco_code'),
            ('coverage_sbi', sectors, section, 'sbi_code')]:
        grouped = defaultdict(list)
        for code in sorted(universe):
            grouped[group(code)].append(code)
        coverage = [dict(group=g, universe=len(cs), linked=len({r[field] for r in rows if r[field] in cs}),
                         coverage_percent=100 *
                         len({r[field] for r in rows if r[field] in cs})/len(cs),
                         empirical_pairs=sum(
                             r['link_type'] == 'empirisch' and r[field] in cs for r in rows),
                         potential_pairs=sum(r['link_type'] == 'potentieel' and r[field] in cs for r in rows))
                    for g, cs in sorted(grouped.items())]
        write_csv(output / f'{name}.csv', coverage)
    # Volledige rangschikking inclusief onbekende en lage scores, zonder ze als negatief te labelen.
    write_csv(output / 'semantic_scores.csv', [dict(isco_code=c, sbi_code=s, similarity_score=v, semantic_rank=r)
                                               for (c, s), (v, r) in sorted(scored.items())],
              ['isco_code', 'sbi_code', 'similarity_score', 'semantic_rank'])
    cross = []
    for c, s, example in [('2120', 'Q', 'Data scientist bij ziekenhuis (ISCO-proxy; controleer concrete functienaam)'),
                          ('2411', 'C', 'Accountant in industrie'), ('2423',
                                                                     'P', 'HR in onderwijs'),
                          ('2512', 'K', 'Softwareontwikkelaar bij bank')]:
        targets = [k for k in scored if k[0] == c and section(k[1]) == s]
        if targets:
            best = max(targets, key=lambda k: scored[k][0])
            cross.append(dict(example=example, isco_code=c, sbi_code=best[1],
                              similarity_score=scored[best][0], semantic_rank=scored[best][1],
                              selected=any(
                                  r['isco_code'] == c and r['sbi_code'] == best[1] for r in rows),
                              interpretation='diagnostisch_voorbeeld_geen_gold_standard'))
    write_csv(output / 'cross_sector_diagnostics.csv', cross,
              ['example', 'isco_code', 'sbi_code', 'similarity_score', 'semantic_rank', 'selected', 'interpretation'])
    report['cross_sector_diagnostics'] = cross
    strata = Counter(r['stratum'] for r in sample)
    report['manual_sample_strata'] = {name: strata[name] for name in (
        'sectorspecifiek', 'sectoroverstijgend', 'specialistisch',
        'zonder_empirische_koppeling', 'potentieel_laag', 'potentieel_midden', 'potentieel_hoog')}
    report['threshold_sensitivity'] = [dict(threshold=t, additional_pairs=sum(
        r['link_type'] == 'potentieel' for r in combine(labels, sectors, pairs, codes, scodes, scores,
                                                        t, max_links, version, level)[0]))
        for t in (.45, .50, .55, .60, .65)] if scores is not None else []
    report['software_versions'] = {name: importlib.metadata.version(name) for name in
                                   (['numpy'] if empirical_only else ['numpy', 'sentence-transformers', 'torch', 'transformers'])}
    dump(output / 'validation_report.json', report)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=ROOT)
    parser.add_argument('--output', type=Path)
    parser.add_argument(
        '--sbi-level', choices=['section', '2', '3', '4', '5'], default='section')
    parser.add_argument('--model', default='BAAI/bge-m3')
    parser.add_argument('--revision', default='main')
    parser.add_argument('--threshold', type=float, default=.65)
    parser.add_argument('--max-links', type=int, default=5)
    parser.add_argument('--weights', type=json.loads, default=WEIGHTS)
    parser.add_argument('--batch-size', type=int, default=4)
    parser.add_argument('--device', default='cpu')
    parser.add_argument('--empirical-only', action='store_true')
    args = vars(parser.parse_args())
    args['level'] = args.pop('sbi_level')
    logging.basicConfig(level=logging.INFO, format='%(levelname)s %(message)s')
    try:
        report = run(**args)
    except (OSError, ValueError, ImportError) as error:
        LOG.error('Pipeline niet voltooid: %s', error)
        raise SystemExit(1) from error
    print(json.dumps({k: v for k, v in report.items() if k !=
          'source_sha256'}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
