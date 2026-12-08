# Datadictionary ISCO–SBI

Uitvoermap: `data/processed/isco_sbi_hybrid/`. CSV is UTF-8 met puntkomma; lege cel betekent ontbrekend/niet berekend. Lees codes expliciet als strings, bijvoorbeeld `pandas.read_csv(path, sep=';', dtype=str, keep_default_na=False)`. Spreadsheetsoftware kan anders voorloopnullen verliezen.

## Centraal bestand `isco_sbi_links.csv`

Eén rij per ISCO–SBI-paar; onbekende paren impliciet.

| Kolom | Type | Betekenis |
| --- | --- | --- |
| isco_code | string | Vier posities uit lokaal ISCO 2008-schakelschema, inclusief z.n.d.-codes |
| isco_label | string | Label uit schakelschema |
| sbi_code | string | SBI-code op het gekozen niveau |
| sbi_label | string | SBI-label |
| link_type | enum | `empirisch` (indirect via BRC) of `potentieel` (semantisch voorstel); overige paren onbekend |
| link_method | enum | `cbs_via_brc` of `embedding_cosine` |
| similarity_score | nullable float | Cosine similarity, −1 tot 1; geen kans |
| semantic_rank | nullable integer | Rang binnen alle SBI-doelcodes voor dit ISCO; 1 is hoogste |
| brc_code | nullable string | Gesorteerde unieke BRC-codes, gescheiden door `\|` |
| mapping_ambiguity | nullable string | `eenduidig_via_brc` of `ambigu_via_brede_brc`; meerdere waarden met `\|` |
| observation_status | nullable string | Status van ondersteunende positieve CBS-waarnemingen |
| source | string | CBS-tabel of semantische tekstbronnen |
| reference_period | nullable string | CBS-periodes, gescheiden door `\|` |
| model_version | nullable string | Modelnaam@opgeloste commit; leeg zonder berekende score |
| isco_version | string | ISCO 2008 |
| sbi_version | string | SBI 2008 update 2022; vacaturewaarnemingen gebruiken SBI 2008 |
| sbi_level | string | `section`, `2`, `3`, `4` of `5` |
| evidence_ids | nullable string | Bronregelverwijzingen gescheiden door `\|` |

## Aanvullende bestanden

| Bestand | Inhoud en sleutel |
| --- | --- |
| empirical_evidence.csv | Eén regel per oorspronkelijke positieve CBS-waarneming × ISCO-kandidaat. `evidence_id=85081NED:bron-ID:ISCO`. Bewaart `original_sbi_code`, oorspronkelijke `brc_code`, `isco_candidate_count`, ambiguïteit, status, periode, bron en `source_cell`. Geen naar ISCO toegerekende aantallen. |
| observation_audit.csv | Eén rij per CBS `source_id`; bron-SBI, BRC, doel-SBI, periode, status en `eligible`. `ontbrekend_of_onderdrukt`, `nul_afgerond`, `ongeldig` leveren geen relatie. |
| semantic_scores.csv | Alle berekende paren met score en rang, inclusief niet geselecteerde paren. Leeg bij expliciete empirische uitvoering. |
| coverage_isco.csv | Per eerste ISCO-cijfer: `universe` codes, `linked` codes met relatie en aantallen empirische/potentiële paren. |
| coverage_sbi.csv | Dezelfde telling per SBI-sectie. |
| manual_validation.csv | Steekproef met `stratum`, centrale velden en lege `beoordeling`/`motivatie`. Een paar mag in verschillende strata terugkomen. |
| cross_sector_diagnostics.csv | Concrete ondersteunende functiesectorvoorbeelden, hoogste score bij gekozen sectie, rang en `selected`; geen gevalideerde positieve labels. |
| validation_report.json | Configuratie, bronhashes, softwareversies, universa, tellingen, impliciet onbekende paren, scorekwantielen, embeddingstatistieken en evaluatie. |

`broad_brc_proxy` evalueert de ambigue empirische afleiding; `unambiguous_brc` alleen bronregels met één ISCO-kandidaat. `reference_pairs` omvat alle referentieparen; `evaluated_pairs` alleen die met tekst/score. `recall_at_k` is macro-gemiddelde per geëvalueerd beroep, `mrr` het gemiddelde van 1 gedeeld door de beste referentierang per beroep. Null betekent niet berekenbaar, nooit nulprestatie.


## Actuele beroepspagina en regionale voorbereiding

De concrete inhoudelijke detailmatching bewaart aanvullend `exclusion_similarity`,
`exclusion_check` en `exclusion_text_checked`. De statussen zijn
`geen_uitsluitingstekst`, `geen_signaal_bij_tekstcontrole` en
`inhoudelijk_te_controleren`. De laatste groep staat afzonderlijk in
`exclusion_reviews.csv` en vormt geen negatief bewijs of expertbeoordeling.
De score en rang blijven semantische overeenkomsten, geen kansen.

De publieke gegevens behouden `sectors` en `esco_sector_suggestions` als
afzonderlijke inhoudelijke bronroutes. `vacancy_sector_context` is uitsluitend
onderzoeksuitvoer en wordt niet naar de website geëxporteerd. De frontend combineert
identieke concrete beroeps-URI/SBI-code/bekende editie in één compacte regel en
bewaart de bijdragen van iedere bron. `relationship_kind` beschrijft het soort
inhoudelijke aansluiting; een `supporting_role_hint` bij een landelijke
waarneming is slechts een mogelijke ondersteunende rol, terwijl de bewijssoort
`statistische_aanwijzing` blijft. Er is geen gecombineerde kansscore.

Zie [de actuele methodiek](../research/isco_sbi/BEDRIJFSACTIVITEITEN.md) en het
[regionale dataschema](../data/schemas/regional_employment.schema.json).
De regionale velden staan beschreven in
[Regionale werkgelegenheid](../research/isco_sbi/REGIONALE_WERKGELEGENHEID.md).
Er zijn nog geen regionale waarnemingen of berekende ISCO-werkgelegenheidsaantallen.
