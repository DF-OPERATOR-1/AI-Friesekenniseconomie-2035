# SBI, beroepen en arbeidsmarkt

## SBI–ISCO-koppelingen met bronverantwoording

De CBS-import staat in `research/pipeline/imports/brc_sbi.py`; aanvullende
bronnen en bewijsclassificatie staan in `research/pipeline/imports/sbi_isco_sources.py`.
UWV wordt voor deze koppeling niet gebruikt. Vanuit de repositoryroot:

```sh
.venv/bin/python -m research.pipeline.imports.brc_sbi --refresh
.venv/bin/python -m research.pipeline.imports.brc_sbi
```

`--refresh` haalt CBS 85081NED, metadata van acht gecontroleerde StatLine-tabellen
en het openbare CBS-maatwerkbestand voor journalisten op. De tweede opdracht
werkt offline met bronbestanden en SHA-256-controles. Een nieuwe omgeving
installeert eerst `requirements.txt` in `.venv`.
Ruwe bestanden staan onder `data/raw/cbs/85081NED/` en
`data/raw/cbs/sbi_isco_inventaris/`; uitvoer onder `data/processed/arbeidsmarkt/`.

| Uitvoer | Betekenis |
| --- | --- |
| `SBI_BRC_ISCO.xlsx` | Alle resultaten met afzonderlijke tabbladen voor koppelingen, bewijs en broninventaris |
| `sbi_isco_matches.csv` | Eén regel per SBI–ISCO-paar, met sterkste gevonden bewijstype, BRC-routes en bronnen; geen aantallen |
| `sbi_isco_gemeten.csv` | Positieve waarnemingen voor BRC-groepen die in het schakelschema precies één ISCO-code hebben |
| `sbi_isco_mogelijk_via_brc.csv` | Mogelijke relaties binnen een bredere BRC-categorie met een positief vacaturecijfer |
| `sbi_isco_dekking.csv` | Per ISCO-code de aantallen gemeten en mogelijke sectorrelaties; ook codes zonder relatie |
| `cbs_85081_observaties.csv` | Alle originele CBS-vacatureobservaties, inclusief ontbrekende en nulwaarden |
| `cbs_journalisten_sbi_observaties.csv` | Alle 21 SBI-secties uit het journalistenmaatwerk, inclusief afgeronde nullen |
| `sbi_isco_broninventaris.csv` | Dimensies, bronlinks en bruikbaarheid van de negen gecontroleerde bronnen |
| `import_report.json` | Tellingen en herkomst van de CBS-snapshots en het schakelschema |

### Wat is gemeten en wat is afgeleid?

CBS [85081NED](https://www.cbs.nl/nl-nl/cijfers/detail/85081NED) meet ontstane
vacatures per SBI 2008 en brede BRC-klasse/-segment in Nederland, jaarlijks,
in duizenden. Het [bewaarde schakelschema](../../data/mappings/isco2008_brc2014.csv)
verbindt BRC met ISCO 2008. Bij meerdere onderliggende ISCO-codes is een
positief BRC-cijfer geen bewijs dat elke ISCO-groep in die sector voorkomt.
Deze relaties krijgen `mogelijk_via_brc`. Ontbrekende of nulcijfers leveren
geen relatiebewijs op, maar blijven in de observatie-uitvoer behouden.

Het CBS-maatwerk [Bedrijfstak journalisten, 2023](https://www.cbs.nl/nl-nl/maatwerk/2024/14/bedrijfstak-journalisten-2023)
meet werkenden in BRC 2014-groep Journalisten per SBI 2008-sectie. Volgens het
lokale schakelschema omvat die groep (`0213`) alleen ISCO `2642`. Daarom kunnen
positieve waarnemingen via deze eenduidige classificatierelatie worden
gebruikt: `gemeten_via_eenduidige_brc`. Dit is geen tabel met rechtstreeks in
het bronbestand vermelde ISCO-codes. De import controleert de toelichting,
periode, eenheid en eenduidigheid voordat deze relaties worden overgenomen.

Resultaat van de gecontroleerde bronset: **9 gemeten sectorrelaties voor één
ISCO-groep**, Journalisten (`2642`). Dit zijn werkenden in 2023, afgerond op
1000, geen vacatures. Afgeronde nullen bewijzen geen afwezigheid. Beide
soorten metingen blijven apart; ze worden niet bij elkaar opgeteld.
SBI-secties, cijfercodes, aggregaten en het totaal blijven onderscheiden via
`sbi_level`; totalen en bereiken worden niet uitgebreid naar onderliggende
sectoren. Er zijn 7.212 unieke SBI–ISCO-paren in de gecombineerde lijst; de overige
paren blijven mogelijke relaties via brede BRC, geen bewezen matches.

De aanvullende algemene tabellen 86320NED/85276NED (beroep) en
86309NED/85272NED (bedrijf) bevatten geen gezamenlijke beroep–SBI-verdeling.
Losse totalen samenvoegen zou een verband veronderstellen dat niet is gemeten.
Historische vacaturetabellen 70236ned/70237ned en beroepstabel 84435NED geven
ook geen directe ISCO 2008–SBI 2008-koppeling. SBI 2025 en SBI'93 worden niet
zonder een expliciet schakelschema met SBI 2008 samengevoegd.

Dit is een inventaris van acht geselecteerde API-tabellen plus één
maatwerkbron, geen bewijs dat nergens anders een gedetailleerde bron bestaat.
Een volledige gemeten koppeling voor alle ISCO-groepen is hiermee niet
beschikbaar. Daarvoor is een gezamenlijke ISCO–SBI-bron nodig, bijvoorbeeld
aanvullend CBS-maatwerk of toegankelijke microdata met beide kenmerken.
De uitvoer bevat ook aanvullende/z.n.d.-codes uit het schakelschema; de
rijtelling van de dekkingslijst is geen telling van reguliere ISCO-unitgroepen.

Gerichte controles:

```sh
.venv/bin/python -m unittest discover -s tests -p 'test_brc_sbi.py'
.venv/bin/python -m unittest discover -s tests -p 'test_sbi_isco_sources.py'
```

### Sectoren per beroepsprofiel

`sector_profiles.py` voegt de bestaande `sbi_isco_matches.csv` toe aan ieder
beroepsprofiel als `sectors`. De website toont SBI 2008-sectoren voor Nederland,
met gemeten relaties apart van mogelijke relaties via brede BRC-groepen. Het landelijke totaal wordt weggelaten; samengestelde sectoren worden getoond
onder meer sectoren en bedrijfstakken, met een toelichting dat sectoren overlappen; er worden geen werkgelegenheidsaandelen
of Friese sectorverdelingen afgeleid. Ontbrekende relaties worden expliciet getoond.

### Beredeneerde branches voor alle concrete beroepen

```sh
.venv/bin/python -m research.pipeline.imports.sbi_content
npm --prefix website run build
```

De import leest `data/raw/cbs/sbi2008/SBI_2008_update_2022_toelichting.md`,
de aangeleverde Markdown-conversie van de
[CBS-toelichting SBI 2008 versie 2018, update 2022](https://www.cbs.nl/nl-nl/onze-diensten/methoden/classificaties/activiteiten/standaard-bedrijfsindeling--sbi--/de-toelichting-op-de-sbi-2008-versie-2018-update-2022),
de concrete CompetentNL-beroepen en de aanvullende Nederlandstalige ESCO-beroepen.
Alle 3.387 concrete beroepen in 429 ISCO-groepen krijgen minimaal één beredeneerd
SBI-voorstel op vier- of vijfcijferniveau. De zeven ISCO-groepen zonder concrete
beroepsbron worden niet met verzonnen beroepen aangevuld. Dit is volledige
dekking van de bronberoepen, geen volledige inventaris van elke mogelijke
werkgever of bedrijfstak voor ieder beroep.

#### Hoe de inhoudelijke voorstellen ontstaan

De assistent heeft inhoudelijke routes opgesteld per beroepsfamilie, met
functie- en assortimentuitzonderingen. `sbi_reasoning.py` past deze herleidbaar
toe op elk concreet beroep. Dit is een beredeneerde regeltoepassing en geen
individuele beoordeling door een vakexpert. Er is geen tekstscoredrempel waarmee
ontbrekende beroepen alsnog een willekeurige scorematch krijgen.

De regels staan in drie leesbare bronbestanden:

- `data/mappings/sbi/sbi_beroepsfamilies.tsv`: inhoudelijke routes voor alle 429
  bron-ISCO-groepen, met mogelijke detailbranches, gewone-taaluitleg en trefwoorden.
- `data/mappings/sbi/sbi_functiespecificaties.tsv`: uitzonderingen voor concrete
  functies en specialismen. ISCO-code en beroepsnaam moeten beide passen.
  Expliciete prioriteit gaat voor; bij gelijke prioriteit geldt de bronvolgorde.
- `data/mappings/sbi/sbi_winkelassortimenten.tsv`: onderscheid tussen onder meer
  kleding, computers, voeding, voertuigen en verhuur binnen verkoopberoepen.

`data/mappings/sbi/sbi_beroep_aanvullingen.json` houdt de drie afzonderlijk beredeneerde
Data-scientistvoorstellen in stand. Die hebben voorrang op de familieroute.
Een functiespecificatie kan maximaal drie passende alternatieven geven. Zonder
specificatie volgt het beroep de vooraf opgestelde voorkeursroute van de familie;
een los woord in een lange SBI-tekst verandert die route niet.

Per voorstel worden de concrete beroeps-URI, ISCO-code, SBI-code, gebruikte
regel, exacte passage uit de beroepsbron en exacte SBI-inclusie bewaard. Heeft
een SBI-klasse geen eigen inclusietekst, dan wordt de classificatietitel als
bronanker gebruikt en als zodanig aangeduid. Een ontbrekende familie, onbekende
SBI-code, dubbel bronberoep of ontbrekend bronanker laat de import stoppen.
Er is geen algemene restbranche als nooduitgang voor ontbrekende regels.
Restbranches komen alleen voor bij expliciete routes, met hun voorwaarden.

De activiteit van de werkgever blijft bepalend: een interne accountant maakt
een fabriek niet tot een accountantskantoor. Voor brancheoverstijgende functies
staat deze voorwaarde in de uitleg. De voorstellen houden allemaal
`review_status=te_beoordelen` en krijgen geen fictieve kans of tekstscore.
Een beredeneerde koppeling is geen gemeten vacature- of werkgelegenheidsrelatie.

#### Uitvoer en controles

Onder `data/processed/arbeidsmarkt/` staan:

- `SBI_ISCO_gecombineerd.xlsx`: voorstellen, bronbeschrijvingen, dekking per SBI,
  dekking en redeneerroute per beroep, en de bestaande CBS-onderzoeksrelaties.
- `sbi_isco_inhoudelijk.csv`: ieder voorstel met uitleg, bronankers en regelreferentie.
- `sbi_beroepen_dekking.csv`: alle bronberoepen en hun aantallen voorstellen.
- `sbi_beroepen_redeneerroutes.csv`: de gebruikte route voor ieder concreet beroep.
- `sbi_beschrijvingen.csv` en `sbi_inhoudelijk_dekking.csv`: de SBI-bron en dekking.
- `sbi_inhoudelijk_report.json`: aantallen, beperkingen en SHA-256 van alle bronnen
  en regelbestanden. De import eist dat de gedekte beroeps-URI’s exact overeenkomen
  met de volledige set concrete bronberoepen.

`tests/test_sbi_reasoning.py` controleert de volledige dekking, geldige
bronpassages, het ontbreken van fictieve scores en inhoudelijke contrastgevallen:
onder andere greenkeeper versus paddenstoelenkweker, verpleegkundige versus
hulpmiddelenproductie, officier van justitie versus advocatuur, en dierenambulance
versus taxivervoer. Deze controles vervangen geen onafhankelijke vakexpertvalidatie.

#### Website

`sector_profiles.py` publiceert alleen inhoudelijke voorstellen. BRC- en
vacaturecontext blijven buiten de beroepenpagina. De brancheblokken staan onder
elkaar, met detailcode, naam, trefwoorden en de sectieletter en sectornaam als
ondertitel. De tweecijferige afdeling blijft alleen in de classificatiegegevens.

De korte uitleg staat onder ‘Waarom sluit deze branche aan?’. De volledige
SBI-inclusies, uitsluitingen, beroepspassage en bronlinks zijn afzonderlijk
uitklapbaar. Bij het kiezen van een specifiek beroep worden alleen de eigen
koppelingen getoond. Een integratietest controleert dit voor alle 3.387 bronberoepen.

## Aangeleverde ROA–CBS-publicatie uit 2014

De oorspronkelijke pdf staat onder
`data/raw/cbs/brc2014/beroepenindeling-roacbs-2014.pdf` en is omgezet naar
[volledige Markdown](beroepenindeling-roacbs-2014.md) en een
[afzonderlijke bijlage 2](beroepenindeling-roacbs-2014_bijlage2.md).
De bron-pdf blijft ongewijzigd. Herhaal de omzetting met:

```sh
.venv/bin/python -m research.pipeline.imports.roa_cbs_pdf
```

Hiervoor is `pdftotext` uit Poppler nodig. Bijlage 2 bevat historische EBB-aantallen
en ISCO-aandelen binnen BRC-groepen voor 2013 kwartaal 2 tot en met 2014 kwartaal 1.
Alle 588 ISCO-codes en hun BRC-groep komen overeen met het bestaande lokale
schakelschema. Deze bijlage controleert de classificatie en illustreert de breedte
van BRC-groepen; zij levert geen nieuwe ISCO–SBI-relaties. De beroepspagina's tonen deze informatie uitsluitend als afzonderlijke
aanvullende groepsaanwijzing, naast de tekstuele branchevoorstellen. Zie
[de werkwijze](../isco_sbi/CBS_CONTEXT.md).
