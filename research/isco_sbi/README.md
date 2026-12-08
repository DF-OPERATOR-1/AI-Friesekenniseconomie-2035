# ISCO en bedrijfsactiviteiten

ISCO-08 is de centrale classificatie. De beroepspagina toont inhoudelijk verwante
SBI-activiteiten uit beroepsbeschrijvingen en een aanvullende ESCO–NACE-route.
De bronroutes blijven herkenbaar onder één onderdeel **Bronnen en koppelingen**.
CBS/BRC-vacaturegegevens blijven beschikbaar voor onderzoek en worden niet naar
de beroepspagina geëxporteerd. De oorspronkelijke bronnen blijven behouden.

## Documentatie

| Onderdeel                                       | Werkwijze                                                                                                                                                   |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actuele koppeling en presentatie                | [Beroep en bedrijfsactiviteiten](BEDRIJFSACTIVITEITEN.md)                                                                                                   |
| Europese sectorbron en SBI-versies              | [ESCO–NACE](ESCO_NACE.md)                                                                                                                                   |
| Landelijke groepsaanwijzingen, alleen onderzoek | [CBS en bijlage 2](CBS_CONTEXT.md)                                                                                                                          |
| Voorbereiding Friese werkgelegenheid            | [Regionale werkgelegenheid](REGIONALE_WERKGELEGENHEID.md)                                                                                                   |
| Oorspronkelijke ISCO–SBI-sectiestudie           | [Methodiek](../../docs/isco_sbi_methodology.md), [validatie](../../docs/isco_sbi_validation.md) en [datadictionary](../../docs/isco_sbi_data_dictionary.md) |

## Website bouwen en controleren

Vanuit de repositoryroot, met de bestaande verwerkte bronnen:

```sh
.venv/bin/python -m research.pipeline.imports.build_atlas
npm --prefix website test
npm --prefix website run build:pages
.venv/bin/python -m pytest -q
```

De normale websitebuild heeft geen embeddingmodel of live classificatiedienst
nodig. `build:pages` controleert de statische uitvoer en synchroniseert die naar
`docs/`; het publiceert niets online. Ruwe bronnen staan lokaal onder `data/raw/`
en worden niet in de website gekopieerd.

## Inhoudelijke matching opnieuw berekenen

Gebruik een afzonderlijke omgeving voor de modeldependencies. Het geteste pakket
staat in `requirements.txt` in deze map; laat de gewone onderzoeksomgeving intact.

```sh
python3 -m venv .venv-isco-sbi
.venv-isco-sbi/bin/pip install -r research/isco_sbi/requirements.txt
HF_HOME="$PWD/data/processed/models/huggingface" \
  .venv-isco-sbi/bin/python -m research.pipeline.imports.occupation_sbi_semantic --device cpu
```

Op geschikte Apple-apparaten kan `--device mps` worden gebruikt. De modelcommit
staat vast; contextcontrole en inhoud-/versiegebonden caches voorkomen stille
afkapping en onnodige herberekening. Configureerbare parameters zijn onder meer
`--threshold`, `--max-links` en `--batch-size`.

De standaard is 0,65 en maximaal drie voorstellen per concreet beroep. Alleen
SBI-eindcodes worden vergeleken: vijf cijfers waar de bron die kent, anders vier.
De weging is 80% naam/omschrijving, 10% volledige beroepsinhoud en 10%
taakbeschrijvingen, met een 85%/15%-terugval wanneer taakbeschrijvingen ontbreken.
Officiële SBI-uitsluitingen worden afzonderlijk gecontroleerd. De drempel en
gewichten zijn werkkeuzes, geen onafhankelijk gevalideerde optimale waarden.

Uitvoer onder `data/processed/occupation_sbi_semantic/`:
`branch_candidates.csv`, `occupation_coverage.csv`, `top10_rankings.csv`,
`exclusion_reviews.csv` en `report.json`. Scores zijn geen kansen of percentages
werkenden. Ontbrekende en ter controle gehouden relaties worden niet negatief
ingevuld. De volledige methodiek staat in de hierboven genoemde documentatie.

## Europese sectorroute vernieuwen

```sh
# Eerste keer: officiële bronversies met vastgelegde hashes ophalen.
.venv/bin/python -m research.pipeline.imports.esco_nace_sectors --download-sources
# Daarna offline opnieuw verwerken.
.venv/bin/python -m research.pipeline.imports.esco_nace_sectors
```

De bronversies staan in `esco_nace_sources.json`. De koppeling gebruikt een
bestaande ESCO-URI of een unieke naamgelijke kandidaat; naamgelijkheid is geen
gevalideerde CompetentNL–ESCO-crosswalk. Een afwijkende ESCO-ISCO-code wordt
apart vastgelegd en vervangt niet de bestaande code. NACE Rev. 2.1 wordt via de
gecontroleerde nationale hiërarchie en het CBS-schakelschema naar mogelijke
SBI2008-categorieën vertaald. Er wordt geen Nederlandse vijfde digit verzonnen.

Uitvoer: `data/processed/esco_nace_sectors/`, met voorstellen, niet-gekoppelde
beroepen, versieroutes en bronrapport.

## Afzonderlijke onderzoeksroutes

Deze opdrachten veranderen de bedrijfsactiviteiten op de website niet:

```sh
# Controlelijst met naamgelijke CompetentNL-/ESCO-beroepen en ISCO-verschillen.
.venv/bin/python -m research.pipeline.imports.occupation_source_comparison
# Landelijke CBS-groepscontext met historische bijlage 2; vereist pdftotext.
.venv/bin/python -m research.pipeline.imports.cbs_isco_context
# Omzetting van de aangeleverde pdf, met behoud van paginaverwijzingen.
.venv/bin/python -m research.pipeline.imports.roa_cbs_pdf
# Oorspronkelijke brede ISCO–SBI-studie, zonder model/netwerk.
.venv/bin/python -m research.pipeline.imports.isco_sbi_hybrid \
  --empirical-only --output /private/tmp/isco-sbi-empirical
```

Voor de semantische variant van de oorspronkelijke sectiestudie wordt de
modelomgeving gebruikt. Kies een aparte uitvoermap voor verschillende
experimenten; `--model`, `--revision`, `--sbi-level`, `--threshold`, `--max-links`
en `--weights` blijven configureerbaar. De oorspronkelijke beredeneerde
branchevoorstellen blijven in hun onderzoeksbestanden beschikbaar en zijn via
`load_rule_sector_profiles` te inspecteren.

## Bronvergelijking

De lokale exports bevatten 3.294 unieke CompetentNL-beroepen en 3.039 unieke
ESCO-beroepen. Bij 397 naamparen (396 CompetentNL-URI's) zijn 326 ISCO-codes gelijk
en 71 verschillend. Dit is geen foutpercentage: gelijke namen kunnen andere
beroepsafbakeningen hebben. De controlelijst staat onder
`data/processed/occupation_source_comparison/`.

Voor Data scientist gebruikt CompetentNL ISCO 2120 en ESCO ISCO 2511. De Europese
sectorbron noemt NACE 62.1 en 62.2, met mogelijke SBI2008-vertalingen 6201, 6202
en 6203. Dit levert geen gemeten verdeling van werkenden of vacatures op.
