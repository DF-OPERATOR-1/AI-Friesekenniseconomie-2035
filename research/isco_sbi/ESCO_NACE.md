# Aanvullende branche-ideeën uit ESCO–NACE

De beroepspagina combineert de Europese bron met inhoudelijke tekstvoorstellen.
De bijdragen van beide bronnen blijven afzonderlijk herleidbaar. CBS-groepscontext
blijft uitsluitend beschikbaar als onderzoeksuitvoer. De ISCO-indeling van het bestaande
CompetentNL-beroep wordt niet aangepast. Er worden geen sectorpercentages of
vacatureaantallen aan deze Europese voorstellen toegekend.

## Bronnen en herhaling

```sh
# Eerste keer: de vastgelegde bronversies ophalen en de route berekenen.
.venv/bin/python -m research.pipeline.imports.esco_nace_sectors --download-sources
# Daarna offline met dezelfde lokale bronnen.
.venv/bin/python -m research.pipeline.imports.esco_nace_sectors
.venv/bin/python -m research.pipeline.imports.build_atlas
npm --prefix website run build:pages
```

De URL's en SHA256-hashes staan in `research/isco_sbi/esco_nace_sources.json`.
De download weigert afwijkende bestaande bestanden en afwijkende downloads.
De originele spreadsheets blijven lokaal onder `data/raw/esco_nace/`.
De websitebuild gebruikt uitsluitend de afgeleide uitvoer en heeft geen
live verbinding met CBS of ESCO nodig.

| Bron                                                            | Gebruik                                                                                                                                                                                            |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Europese Commissie, ESCO–NACE Rev. 2.1-crosswalk, februari 2026 | Koppeling ESCO-beroeps-URI naar één of meer NACE-activiteiten, met Nederlandse titels. De spreadsheet vermeldt ESCO-versie 1.2; dit is afzonderlijk vastgelegd van de lokale beroepenexport 1.2.1. |
| Lokale ESCO v1.2.1-export                                       | Beroepsnamen, URI's en ISCO-codes; dubbele URI's gecontroleerd met de bestaande bronadapter.                                                                                                       |
| Lokale CompetentNL-leden en bestaande ESCO-aanvulling           | Concrete beroepen waarvoor de website wordt opgebouwd.                                                                                                                                             |
| CBS, SBI2025 structuur versie 2026                              | Controle van code, hiërarchisch niveau en sectie.                                                                                                                                                  |
| CBS, Schakelschema SBI2025–SBI2008 v2.0                         | Herleidbare versievertaling naar de SBI-2008-indeling van het project, inclusief omschrijving van iedere onderliggende schakeling.                                                                 |
| Lokale SBI2008-toelichting en sectielabels                      | Nederlandse labels voor de weergegeven oude categorieën.                                                                                                                                           |

Officiële bronnen: [ESCO-crosswalks](https://esco.ec.europa.eu/en/use-esco/other-crosswalks),
[methoderapport](https://esco.ec.europa.eu/system/files/2025-12/ESCO-NACE_mapping_technical_report.docx)
en [CBS SBI](https://www.cbs.nl/sbi). De Europese crosswalk is opgebouwd met
geautomatiseerde ondersteuning, handmatige beoordeling en consultatie.
Zij is geen gemeten verdeling van vacatures of werkenden.

## Welke beroepen krijgen deze aanvulling?

Een bestaand ESCO-beroep wordt rechtstreeks via zijn URI gekoppeld. Voor een
CompetentNL-beroep wordt uitsluitend een unieke gelijke ESCO-voorkeurstitel
gebruikt, na normalisatie van hoofdletters, Unicode en witruimte. Meerdere
naamgelijke ESCO-profielen worden niet willekeurig gekozen.

Een naamgelijke relatie is **een te beoordelen kandidaat** en geen officiële
CompetentNL–ESCO-crosswalk of bewijs dat beide profielen hetzelfde beroep
beschrijven. De pagina zegt dat een ESCO-profiel met dezelfde naam is gevonden
én dat de werkzaamheden gecontroleerd moeten worden. De bronnen en hun
ISCO-codes blijven afzonderlijk herleidbaar. Afwijkende ISCO-codes worden
zichtbaar toegelicht; zij worden niet stilzwijgend overschreven.

## Vertaling naar SBI 2008

De Europese bron bevat NACE Rev. 2.1, terwijl de bestaande pagina SBI 2008
gebruikt. Een code uit de ene versie wordt daarom nooit alleen van een nieuw
label voorzien.

1. Lees de gepubliceerde NACE-code inclusief sectie en cijferniveau.
2. Controleer dat de code en sectie in de nationale SBI2025-hiërarchie bestaan.
3. Zoek de onderliggende SBI2025-eindcodes en hun routes in het officiële
   CBS-schakelschema naar SBI2008.
4. Bewaar alle onderliggende versieroutes. Toon mogelijke oudere klassen
   (hoogstens vier cijfers), divisies bij een tweecijferige bron of secties
   bij een bron op sectieniveau.
5. Houd meerdere mogelijke oude branches naast elkaar; maak geen keuze die
   de bron niet ondersteunt. Een onopgeloste code blijft als zodanig herkenbaar.

De eerste stap tussen NACE en de nationale hiërarchie gebruikt de gedeelde
codestructuur, gecontroleerd op bestaande code en sectie. Dit is geen afzonderlijk
gevalideerde volledige NACE–SBI-crosswalk: nationale uitzonderingen en gedeeltelijke
versierelaties blijven een inhoudelijk controlepunt. De uitkomst wordt daarom
expliciet als **mogelijke versievertaling** getoond. Er wordt geen Nederlandse
vijfde digit uit de Europese bron afgeleid. De bestaande tekstmatching kan
wel afzonderlijk vijfcijferige voorstellen geven.

## Voorbeeld Data scientist

De bestaande CompetentNL-code blijft ISCO 2120. Het naamgelijke ESCO-profiel
heeft ISCO 2511 en twee Europese sectorrelaties:

| NACE Rev. 2.1                                                  | Mogelijke vertaling naar SBI 2008                                                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| K62.1 — Ontwerpen van computerprogramma's                      | 6201 — Ontwikkelen, produceren en uitgeven van software                                                            |
| K62.2 — Computerconsultancy en beheer van computerfaciliteiten | 6202 — Advisering en ondersteuning op het gebied van informatietechnologie; 6203 — Beheer van computerfaciliteiten |

Deze route gebruikt geen BRC en geen historische werknemersaandelen. De drie
SBI-codes zijn aanvullende branche-ideeën en geen bewijs dat een bepaald aandeel
van de data scientists of vacatures in deze branches zit.

## Uitvoer en controle

`data/processed/esco_nace_sectors/` bevat:

- `occupation_sector_suggestions.csv`: concrete beroeps-URI, ESCO-URI en
  ISCO-code, afwijkingsvlag, NACE-code en versie, mogelijke SBI-doelen en alle
  onderliggende CBS-versieroutes.
- `unmatched_occupations.csv`: beroepen zonder unieke naamkandidaat of
  zonder beschikbare sectorcrosswalk; hiervoor wordt niets verzonnen.
- `report.json`: parameters, versies, tellingen, beperkingen en bronhashes.

De gecontroleerde uitvoering levert **660 beroeps–NACE-voorstellen voor
488 concrete beroepen** op. Bij 109 voorstellen wijkt de ESCO-ISCO-code af
van de bestaande broncode. Alle 660 voorstellen hebben een mogelijke
SBI2008-vertaling; voor 2.899 concrete beroepen is geen unieke bronkoppeling
beschikbaar. Dat is geen bewijs dat zij niet in die sectoren voorkomen.

De afzonderlijke export naar `esco_sector_suggestions` bewaart brononderscheid.
De frontend filtert op het gekozen concrete beroep en combineert inhoudelijke
en Europese bronrelaties voor dezelfde SBI-code en editie in één regel. De
oorspronkelijke bijdragen staan onder ‘Bronnen en koppelingen’. De website
importeert geen CBS-groepsaanwijzingen.
De tests controleren onder meer meerdere versiedoelen, voorloopnullen, het
weglaten van ongefundeerde nationale subklassen, sectie-/versieconsistentie,
ambigue namen, onveranderde ISCO-indeling en de presentatie van Data scientist.
