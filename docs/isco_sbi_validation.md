# Validatie hybride ISCO–SBI

Uitvoering: 2 december 2026. Volledige BAAI/bge-m3-berekening op Apple MPS; aansluitend een offline herhaling met alle 1.605 tekstembeddings uit de cache. De modelcommit is `5617a9f61b028005a4858fdac845db406aefb181`. De parameters zijn SBI-sectie, drempel **0,65**, maximaal **5 aanvullende voorstellen per ISCO**, gewichten omschrijving/taken/kennis/vaardigheden **0,40/0,40/0,15/0,05**. De exacte bronnen, softwareversies en tellingen staan in [validation_report.json](../data/processed/isco_sbi_hybrid/validation_report.json).

## Uitvoer en broncontrole

| Grootheid | Berekend resultaat |
| --- | ---: |
| Lokaal ISCO-universum, inclusief z.n.d. | 588 |
| ISCO-codes met CompetentNL-tekst | 396 |
| SBI-secties in vergelijking | 21 |
| CBS-waarnemingen | 15.912 |
| Positief afgeronde bronwaarnemingen, inclusief totalen en bereiken | 3.024 |
| Ontbrekend of onderdrukt | 12.888 |
| Voor afleiding bruikbare positieve bronwaarnemingen | 1.448 |
| Traceerbare bronregels na BRC–ISCO-afleiding | 46.040 |
| Unieke empirisch afgeleide paren | 2.599 |
| Aanvullende potentiële paren | 778 |
| Centraal bestand, unieke paren | 3.377 |
| Impliciet onbekende paren | 8.971 |
| ISCO-codes met minimaal één relatie | 556 / 588 (94,56%) |
| SBI-secties met minimaal één relatie | 20 / 21 |

Alle 2.599 empirische paren zijn ambigu via brede BRC-groepen. Er zijn geen rechtstreeks op ISCO waargenomen relaties en geen eenduidige BRC-referenties in deze vacatureselectie. De hoge dekking bewijst dus geen overeenkomstige nauwkeurigheid. Het lokale universum bevat 151 labels met z.n.d.; 192 codes hebben geen CompetentNL-tekst en krijgen geen fictieve score.

Bereiken en totalen worden niet naar secties of detailcodes uitgesplitst. Ook positieve waarnemingen zonder bruikbare BRC of passende SBI-doelcode blijven alleen in de audit. Er zijn geen nul- of ongeldige waarden in de gecontroleerde snapshot; de tests controleren de afhandeling daarvan afzonderlijk. Onderdrukte en ontbrekende waarden worden niet gereconstrueerd.

## Rangschikking tegen empirische context

Referentie: 2.599 indirect afgeleide paren. Daarvan zijn 1.861 paren over 380 ISCO-codes semantisch evalueerbaar. De overige 738 referentieparen hebben geen berekende score en vallen buiten de metrieknoemer. Er is geen optimalisatie op deze referentie uitgevoerd en daarom geen getrainde ontwikkel/evaluatiesplitsing toegepast.

| Metriek | Macro-gemiddelde per geëvalueerde ISCO-code |
| --- | ---: |
| Recall@5 | 0,5290 |
| Recall@10 | 0,7706 |
| Recall@20 | 0,9964 |
| Mean Reciprocal Rank | 0,7386 |

Recall@k telt per beroep het aandeel van de beschikbare afgeleide referentieparen in de eerste k SBI-rangen en middelt vervolgens over beroepen. MRR gebruikt per beroep de beste referentierang. Dit meet terugvinden van **brede BRC-context**, geen prestaties tegen een onafhankelijk geverifieerde ISCO–SBI-gold-standard. Er zijn maar 21 secties, zodat Recall@20 structureel weinig onderscheidend is. Voor eenduidige BRC-relaties zijn alle metrieken null wegens een lege referentieset. Niet-waargenomen paren zijn niet als foutieve voorspellingen geteld; precision en accuracy worden niet gerapporteerd.

## Scoreverdeling en drempel

Alle 8.316 tekstparen (396 × 21): minimum 0,4073; p10 0,5072; p25 0,5441; mediaan 0,5858; p75 0,6302; p90 0,6747; maximum 0,8316. De mediaan van gescoorde empirische paren is 0,6216; die van de geselecteerde potentiële paren 0,6765. Scores zijn semantische overeenkomsten, geen kansen.

| Drempel | Aanvullende voorstellen bij maximum 5 |
| --- | ---: |
| 0,45 | 1.980 |
| 0,50 | 1.975 |
| 0,55 | 1.879 |
| 0,60 | 1.538 |
| **0,65** | **778** |

0,65 is gekozen als conservatievere werkgrens boven het derde kwartiel van de scoreverdeling, om de beoordelingslast te beperken. Dit is geen statistisch of inhoudelijk bewezen beslisgrens. Ook hoge scores kunnen een verkeerde bedrijfstak voorstellen. Handmatige beoordeling blijft nodig. Empirische relaties blijven bij iedere drempel behouden.

## Sectoroverstijgende voorbeelden

| Voorbeeld | ISCO-proxy | SBI | Score | Rang | Centrale relatie |
| --- | --- | --- | ---: | ---: | --- |
| Data science bij ziekenhuis | 2120 | Q | 0,5857 | 9 | Onbekend |
| Accountancy in industrie | 2411 | C | 0,6153 | 9 | Empirisch via ambigue BRC |
| HR in onderwijs | 2423 | P | 0,6221 | 7 | Empirisch via ambigue BRC |
| Softwareontwikkeling bij bank | 2512 | K | 0,5625 | 8 | Empirisch via ambigue BRC |

Alle vier scores liggen onder de werkdrempel. Drie relaties blijven uitsluitend behouden door de empirische broncontext. Dit toont dat tekstovereenkomst ondersteunende beroepen niet betrouwbaar als zelfstandige voorstellen terugvindt. Er worden geen koppelingen geforceerd. ISCO 2120 is hier een groepsproxy voor data science; de concrete functienaam vraagt controle. De voorbeelden zijn diagnostiek, geen gelabelde testset.

## Dekking en handmatige beoordeling

Dekking per eerste ISCO-cijfer (codes met relatie / lokaal universum): 0: 4/4; 1: 43/44; 2: 115/119; 3: 106/108; 4: 37/40; 5: 55/56; 6: 12/25; 7: 85/86; 8: 56/56; 9: 43/50. De lage dekking bij hoofdgroep 6 vraagt aandacht. Alle SBI-secties behalve U hebben ten minste één relatie; sommige uitsluitend potentiële. De bestanden `coverage_isco.csv` en `coverage_sbi.csv` bevatten ook aantallen naar relatietype.

[manual_validation.csv](../data/processed/isco_sbi_hybrid/manual_validation.csv) bevat 70 beoordelingsregels, met seed 2035: 10 per stratum sectorspecifiek, sectoroverstijgend, specialistisch, zonder empirische relatie en potentiële voorstellen in laag/midden/hoog scoreterciel. Strata kunnen overlappen. Beroepsgroepen voor de eerste drie strata staan expliciet in de code en zijn een pragmatische selectie. Er zijn lege velden `beoordeling` en `motivatie`. Er zijn nog geen menselijke beoordelingen uitgevoerd en dus geen resultaten daarvan gerapporteerd.

## Technische verificatie

32 tests slagen met:

```sh
.venv/bin/python -m pytest tests/test_isco_sbi_hybrid.py tests/test_brc_sbi.py tests/test_sbi_content.py tests/test_sbi_isco_sources.py -q
```

De controles omvatten ontbrekende/onderdrukte/nul/ongeldige waarden, voorloopnullen, aggregatie zonder uitsplitsen, unieke paren, empirische voorrang bij lage scores, ontbrekende embeddings, gelijke scores, maximumaantal voorstellen, recall/MRR, tokenchunking, cachehergebruik en afwijzen van corrupte caches, deterministische steekproef en integriteit van de lokale CBS-snapshot. De volledige modelrun en offline cacheherhaling zijn daadwerkelijk uitgevoerd.

De cacheherhaling leest 1.605 teksten als 1.619 tokenvensters. Zeven teksten overschrijden de modelcontext en worden gesplitst; geen tekst wordt ongemerkt afgekapt. De oorspronkelijke tokenizer kan tijdens de lengtecontrole een waarschuwing over de ongesplitste tokenlijst geven; deze lijst wordt niet als geheel aan het model aangeboden. De definitieve code onderdrukt die misleidende waarschuwing bij de lengtemeting.

Zie [methodiek en bronverwijzingen](isco_sbi_methodology.md) voor de beperkingen van de bronafleiding, tekstaggregatie en voorlopige drempel. De validatie is een beperkte, reproduceerbare verkenning en rechtvaardigt geen conclusies over aantallen werkenden of afwezigheid van beroepen in sectoren.

## Aanvulling: concrete beroepen en gedetailleerde branches op de website

De hierboven gerapporteerde ISCO–SBI-sectiematching blijft als afzonderlijk
onderzoek behouden. Voor de branchekaarten is aanvullend een detailmatching
uitgevoerd met `research.pipeline.imports.occupation_sbi_semantic`.
Deze vergelijkt 3.387 concrete CompetentNL-/ESCO-beroepen met 934 SBI-eindcodes:
478 vijfcijferige en 456 viercijferige codes zonder verdere subklasse.
Een beroep erft geen tekstscore van andere beroepen binnen zijn ISCO-groep.

De modelcommit is dezelfde BAAI/bge-m3-commit. Omdat generieke en brede
kenmerklijsten de concrete beroepsomschrijving kunnen verdunnen, telt de
vector van naam en omschrijving voor 85% mee; de vector van het volledige
document met taak-, kennis- en vaardigheidslabels telt voor 15% mee.
Het gewogen gemiddelde wordt opnieuw genormaliseerd. Dit is een pragmatische,
niet door vakexperts geoptimaliseerde weging. De eerste ongewogen verkenning
is gebruikt om dit tekstverdunningsrisico te signaleren; het is geen
onafhankelijke evaluatieset. De drempel van 0,65 blijft voorlopig en
conservatief; de sectiemetrieken hierboven valideren deze detaildrempel niet.

Bij maximaal drie voorstellen per concreet beroep resulteert dit in
**4.746 kandidaten voor 2.282 beroepen**; voor **1.105 beroepen** wordt geen
voldoende hoge tekstmatch geselecteerd. De mediaan van alle detailscores is
0,4576, het derde kwartiel 0,4978 en het maximum 0,8681. Voor Data scientist
voldoet SBI 5812 ‘Databanken’ met score 0,6657. Er worden geen extra matches
geforceerd om een vooraf bepaald aantal te bereiken.

De eindrun heeft alle 4.321 volledige beroeps-/brancheteksten uit de cache
gelezen en 3.386 aanvullende omschrijvingen berekend; één omschrijving was al
gecached. Alle gebruikte detailteksten pasten binnen de modelcontext.
Het tokenvenstermechanisme blijft actief voor toekomstige langere teksten.
Zie `data/processed/occupation_sbi_semantic/report.json` voor bronhashes,
softwareversies, parameters en aantallen, en `top10_rankings.csv` voor ook de
niet geselecteerde hoge rangen. Er heeft nog geen onafhankelijke menselijke
beoordeling van deze detailmatches plaatsgevonden.

De website toont deze concrete, gerangschikte branchevoorstellen eerst, met
score en bronpassages in de uitklapbare toelichting. Daarna volgen alleen de
empirisch afgeleide CBS-secties die nog niet door de branchekaarten worden
vertegenwoordigd, als mogelijke andere sectoren op basis van vacaturedata.
De CBS-bron ondersteunt geen projectie naar detailcodes en blijft expliciet
indirecte, ambigue groepscontext. De oudere beredeneerde branchebestanden
blijven beschikbaar, maar zijn niet als embeddingresultaten gepresenteerd.

Voor deze websiteaanpassing slagen 42 relevante Python-tests en 183
websitetests. De statische build en Pages-controles slagen eveneens.


### Aanvullende groepscontext op de website

De gedetailleerde branchevoorstellen blijven gebaseerd op het concrete beroep.
Een afzonderlijke lijst ‘Extra ideeën uit vacaturegegevens’ combineert nu
positieve CBS-vacaturewaarnemingen met de ISCO–BRC-indeling uit bijlage 2.
De historische samenstelling wordt als achtergrond vermeld op hetzelfde
BRC-niveau als de vacaturewaarneming. Er worden geen vacatures naar ISCO
verdeeld of werkgelegenheidsaandelen als actuele vacatureaandelen behandeld.

De gecontroleerde uitvoering bevat 4.175 kandidaatparen met 46.040 afzonderlijke
bronroutes, voor 540 ISCO-codes en 35 oorspronkelijke SBI-codes. Dit zijn
mogelijke groepsaanwijzingen en geen rechtstreeks waargenomen relaties voor
concrete beroepen. Totalen en bereiken worden niet naar detailcodes verdeeld.
Historische sterretjes blijven onbekend en afgeronde nullen zijn geen
bewijs van afwezigheid. De website houdt tekstmatches en CBS-aanwijzingen apart.

Zie [de volledige methodiek, datadictionary en commando's](../research/isco_sbi/CBS_CONTEXT.md).


### Actuele presentatie en uitsluitingscontrole

De actuele methodiek staat in [Beroep en bedrijfsactiviteiten](../research/isco_sbi/BEDRIJFSACTIVITEITEN.md).
De semantische detailmatching is opnieuw uitgevoerd met taakbeschrijvingen,
context van bovenliggende SBI-klassen en een aanvullende controle tegen officiële
uitsluitingsteksten. Deze uitvoering levert 6.656 voorstellen voor 2.772 van de
3.387 concrete beroepen; voor 615 beroepen blijft de inhoudelijke aansluiting
onbekend. 642 combinaties staan apart voor inhoudelijke controle en worden niet
op basis van de semantische route getoond. Dit is geen getelde foutenset.

De vroegere sectiemetrieken hierboven zijn niet opnieuw geïnterpreteerd als
validatie van de nieuwe concrete detailmatching. Zonder onafhankelijke
vakexpertbeoordeling blijft de inhoudelijke nauwkeurigheid onbekend. De pagina
heeft één gezamenlijk brononderdeel, geen technische trefwoorden in de
standaardweergave en een afzonderlijk blok voor landelijke groepsaanwijzingen.
Er zijn nog geen regionale werknemersaantallen geïmporteerd of naar ISCO verdeeld.
