# DUO: onderwijs in Friesland

De [mbo-CSV-selectie en plaatsnamencontrole](MBO_CSV_SELECTIE.md) beschrijven de
actuele gefilterde exports: 6.556 studentenrijen en 9.686 afgestudeerdenrijen.
Houten, Ede en Haarlem blijven administratieve instellingsadressen in de bron;
de aanbodselectie bewijst geen exacte regionale telling of historisch campusaanbod.

De aanvullende [handmatige mbo-locatiecontrole](MBO_LOCATIECONTROLE.md) bewaart
het aangeleverde KiesMBO-/Firda-aanbod als CSV en vergelijkt dit met DUO-locaties.
De oorspronkelijke controle verandert de broncijfers niet. De aanvullende
[Friese aanbodselectie](MBO_FRIESE_AANBODSELECTIE.md) wordt inmiddels wel toegepast
op de website: SVO, Nova College en Aeres volgens de bevestigde lijst; Firda behouden.

## In gewone taal

We maken zes selecties van DUO-studenten en afgestudeerden: mbo, hbo en wo.
Voor hbo/wo kiezen we instellingen met provincie Friesland; voor mbo vier
instellingen met Friese onderwijslocaties. Die mbo-aantallen omvatten ook
locaties buiten Fryslân.

We zetten jaar- en geslachtskolommen onder elkaar en controleren iedere cel
tegen de oorspronkelijke bron. De aantallen veranderen niet. Kleine,
afgeschermde aantallen blijven afgeschermd. De bestanden geven geen instroom
per beroep: daarvoor ontbreekt een gevalideerde koppeling tussen opleiding en beroep.
De directe downloads en uitleg over de telwijze staan onder **Downloads** en
**Bronnen en telwijze**.

## ESCO-uitbreiding: analyse en verbeterplan

De [architectuuranalyse en het gefaseerde ESCO-plan](ESCO_ANALYSE_EN_PLAN.md)
inventariseren de nieuwe lokale ESCO-data, officiële relaties, ontbrekende
crosswalks en het ontwerp voor bidirectionele competentiematching. De bestaande
matching is hiervoor nog niet vervangen. De broninventaris is reproduceerbaar
met `python -m research.pipeline.imports.esco_audit`.

## Opleiding–beroepmethodiek

Het volledige [methodiek- en beoordelingsprotocol](METHODIEK_OPLEIDING_BEROEP.md)
beschrijft de bronnen, sleutels, voorbewerking, CBS-naamkoppelingen,
ML-kandidaatselectie, brongebonden assistentbeoordeling, validatie en beperkingen.
Daarin staan uitgevoerde stappen afzonderlijk van aanbevolen vervolgstappen.
Een mogelijke beroepsroute is geen gemeten studentenuitstroom.

## Uitvoeren

Na installatie volgens de hoofd-README:

```bash
python research/onderwijs/onderwijs.py
```

## Vastgesteld uitvoerformaat mbo-studenten

Op 6 november 2026 is gekozen voor de oorspronkelijke broncelindeling,
met behoud van de geografische beperking hieronder. Het bestand
`data/processed/onderwijs/studenten_mbo_friesland.csv` bevat deze 13 kolommen:

`Instellingscode`, `Instellingsnaam`, `Soort instelling`,
`Plaatsnaam instelling`, `Leerweg`, `Niveau`, `Erkende opleiding code`,
`Erkende opleiding naam`, `Sectorkamer naam`, `Hoofdgroep naam`,
`Geslacht`, `Jaar`, `Aantal`.

De instellingsselectie vóór de aanvullende aanbodfilter bevat 1.574 brede rijen
voor 575 unieke CREBO-codes. De actuele export is vervolgens beperkt volgens de
[bevestigde aanbodselectie](MBO_CSV_SELECTIE.md).
Per instelling × CREBO × leerweg × niveau × jaar worden combinaties waarvan
beide geslachten nul studenten hebben uit de uitvoer verwijderd. Als één
geslacht studenten heeft (inclusief `<5`), blijven beide geslachtsrijen
behouden. Onbekende aantallen worden niet als nul behandeld en blijven
behouden. Dit selecteert geregistreerde deelname op de peildatum; het is
geen bewijs van het volledige beschikbare opleidingsaanbod. Gebruik 2025
als hoofdjaar.
`Aantal` bewaart de oorspronkelijke tekst: `0` is exact nul, `<5` is
afgeschermd (1–4), leeg is onbekend en een positief getal is een bekende
telling. Er worden geen aantallen geïmputeerd of geaggregeerd.
De CREBO-koppeltabellen in `data/raw/crebo/` veranderen deze tellingen niet
en bevatten geen CREBO-locatieaantallen.

Alleen mbo-studenten controleren of opnieuw exporteren:

```bash
python research/onderwijs/onderwijs.py --check
python research/onderwijs/onderwijs.py --mbo-studenten-only
```

De gerichte verwerking controleert unieke instelling/CREBO/leerweg/niveau-
sleutels en vergelijkt alle uitgevoerde aantallen en bronkenmerken met de
bron vóór het CSV wordt vervangen. De export wordt tijdelijk geschreven,
teruggelezen en bij gelijkheid atomair vervangen. `--check` schrijft niets.
De DUO-bronnen en het bestaande bronmanifest blijven ongewijzigd.

## Afbakening mbo

**De mbo-bestanden bevatten Firda, Aeres, SVO en ROC Nova College: vier
instellingen met onderwijslocaties in Friesland. De aantallen per opleiding
betreffen de hele instelling en bevatten ook locaties buiten Friesland.
Het zijn geen uitsluitend Friese studentenaantallen.**

Deze keuze geldt voor zowel studenten als afgestudeerden. Ook Firda heeft
locaties buiten Friesland (Emmeloord en Urk). De plaatsnaam in de
opleidingsbestanden is de instellingsplaats, geen bewezen onderwijslocatie
van elke opleiding. De bestandsnamen met `friesland` verwijzen bij mbo dus
naar de selectie van instellingen met Friese locaties.

De selectie gebruikt instellingscodes: Firda `08PG`, Aeres `25GV`, SVO
`17WH`, ROC Nova College `25PX`. Alle oorspronkelijke rijen voor deze vier
codes blijven behouden, inclusief opleiding, sectorkamer, hoofdgroep,
niveau, leerweg en aantallen per geslacht voor 2021–2025. Jaar- en
geslachtskolommen worden omgezet naar rijen zoals hieronder beschreven.

## Uitvoer

Zes CSV-bestanden en `DUO_Friesland.xlsx` met dezelfde zes tabellen:

| CSV | Selectie en periode |
|---|---|
| `afgestudeerden_hbo_friesland.csv` | `PROVINCIE = Friesland`; 2020–2024 |
| `studenten_hbo_friesland.csv` | `01a`, `PROVINCIE = Friesland`; 2021–2025 |
| `afgestudeerden_wo_friesland.csv` | `PROVINCIE = Friesland`; 2020–2024 |
| `studenten_wo_friesland.csv` | `01b`, `PROVINCIE = Friesland`; 2021–2025 |
| `afgestudeerden_mbo_friesland.csv` | Oorspronkelijke opleidingsrijen van de vier instellingen; 2021–2025; inclusief locaties buiten Friesland |
| `studenten_mbo_friesland.csv` | Oorspronkelijke opleidingsrijen van de vier instellingen; 2021–2025; inclusief locaties buiten Friesland |

## Indeling: Geslacht, Jaar en Aantal

Alle zes tabellen bevatten dezelfde drie tellingkolommen:

| Kolom | Inhoud |
|---|---|
| `Geslacht` | `man` of `vrouw`, afkomstig uit de bronrij of mbo-kolomnaam |
| `Jaar` | Het oorspronkelijke verslagjaar uit de kolomnaam |
| `Aantal` | De oorspronkelijke celwaarde, inclusief `0` en `<5` |

Iedere behouden broncel met een aantal wordt één uitvoerrij. Bij mbo-studenten vervallen jaargroepen met uitsluitend nul studenten.
Bij HBO/WO worden de jaarkolommen onder elkaar gezet en wordt de bestaande
kolom `GESLACHT` als `Geslacht` weergegeven. Bij mbo worden bijvoorbeeld
`MAN2025` en `DIPVROUW2025` omgezet naar respectievelijk `man, 2025`
en `vrouw, 2025`. Het voorvoegsel `DIP` duidt op afgestudeerden; deze staan
al in een afzonderlijk bestand. Andere bronkenmerken blijven per rij behouden.

Dit verandert alleen de tabelindeling. Er worden geen aantallen opgeteld,
geschat, omgerekend of aan locaties toegewezen. Nullen en afgeschermde
waarden blijven behouden; er worden geen bandbreedtes berekend. 

`data/raw/onderwijs/` bevat de ongewijzigde downloads. De selecties in `data/processed/onderwijs/` zijn
opnieuw opgeslagen als CSV met puntkomma en UTF-8 met BOM. Excel bewaart
bronwaarden, `Jaar` en `Aantal` als tekst, zodat codes en afgeschermde aantallen behouden blijven. Lees codes ook bij CSV-import als tekst.

## HBO en WO

De geografische selectie gebruikt de oorspronkelijke provinciekolom.
HBO `01a` telt één hoofdinschrijving binnen het hele hoger onderwijs.
WO `01b` telt eenmaal per persoon per WO-type; een student kan in meerdere
typen meetellen. Tel deze bestanden niet zonder meer op als unieke personen.
Aangewezen instellingen zijn volgens DUO uitgesloten.
De WO-diplomabestandsnaam eindigt op 2025, maar de jaarkolommen lopen tot 2024.

## Bestanden en controles

Alle zes invoerbestanden voor de huidige verwerking staan in `data/raw/onderwijs/`.
De oorspronkelijke mbo-locatietellingen (2021–2025), het adressenbestand
van instellingen en andere referentiebronnen blijven daar ook bewaard.
`data/raw/onderwijs/sources.json` bevat voor elke bewaarde CSV de downloadlink en
SHA-256-vingerafdruk. Alle bronlinks staan hieronder in deze README.

Het script controleert kolommen en rijlengtes, de aanwezigheid van alle
vier mbo-instellingen, draait de omzetting naar rijen terug en vergelijkt iedere
broncel met het origineel. Ook worden CSV en Excel teruggelezen om
exportverschillen uit te sluiten.

## Downloads

De zes bestanden die `onderwijs.py` gebruikt:

| Gegevens | Download |
|---|---|
| HBO afgestudeerden | [05.-gediplomeerden-hbo-2024.csv](https://duo.nl/open_onderwijsdata/images/05.-gediplomeerden-hbo-2024.csv) |
| HBO studenten | [01a.-ingeschrevenen-hbo-2025.csv](https://duo.nl/open_onderwijsdata/images/01a.-ingeschrevenen-hbo-2025.csv) |
| WO afgestudeerden | [05.-gediplomeerden-wo-2025.csv](https://duo.nl/open_onderwijsdata/images/05.-gediplomeerden-wo-2025.csv) |
| WO studenten | [01b.-ingeschrevenen-wo-domein-wo-2025.csv](https://duo.nl/open_onderwijsdata/images/01b.-ingeschrevenen-wo-domein-wo-2025.csv) |
| MBO afgestudeerden | [gediplomeerden-per-instelling-plaats-sectorkamer-type-mbo-opleiding-niveau-geslacht-instromende-studenten-2021-2025.csv](https://duo.nl/open_onderwijsdata/images/gediplomeerden-per-instelling-plaats-sectorkamer-type-mbo-opleiding-niveau-geslacht-instromende-studenten-2021-2025.csv) |
| MBO studenten | [03.-studenten-per-instelling-plaats-sectorkamer-type-mbo-opleiding-niveau-geslacht-2021-2025.csv](https://duo.nl/open_onderwijsdata/images/03.-studenten-per-instelling-plaats-sectorkamer-type-mbo-opleiding-niveau-geslacht-2021-2025.csv) |

Aanvullende referentiebestanden die in `data/raw/onderwijs/` bewaard blijven:

- [01.-adressen-mbo-instellingen.csv](https://duo.nl/open_onderwijsdata/images/01.-adressen-mbo-instellingen.csv)
- [01.-studenten-per-instelling-bestuur-plaats-gemeente-provincie-type-mbo-2021-2025.csv](https://duo.nl/open_onderwijsdata/images/01.-studenten-per-instelling-bestuur-plaats-gemeente-provincie-type-mbo-2021-2025.csv)
- [01a.-ingeschrevenen-wo-2025.csv](https://duo.nl/open_onderwijsdata/images/01a.-ingeschrevenen-wo-2025.csv)
- [02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2021.csv](https://duo.nl/open_onderwijsdata/images/02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2021.csv)
- [02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2022.csv](https://duo.nl/open_onderwijsdata/images/02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2022.csv)
- [02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2023.csv](https://duo.nl/open_onderwijsdata/images/02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2023.csv)
- [02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2024.csv](https://duo.nl/open_onderwijsdata/images/02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2024.csv)
- [02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2025.csv](https://duo.nl/open_onderwijsdata/images/02.-onderwijslocaties-mbo-met-inschrijvingen-en-geografische-gegevens-per-1-oktober-2025.csv)
- [studenten-per-sectorkamer-type-mbo-niveau-provincie-deelnemer-2021-2025.csv](https://duo.nl/open_onderwijsdata/images/studenten-per-sectorkamer-type-mbo-niveau-provincie-deelnemer-2021-2025.csv)

## Bronnen en telwijze

- [HBO-studenten](https://duo.nl/open_onderwijsdata/hoger-onderwijs/aantal-studenten/studenten-hbo.jsp)
- [HBO-afgestudeerden](https://duo.nl/open_onderwijsdata/hoger-onderwijs/aantal-studenten/afgestudeerden-hbo.jsp)
- [WO-afgestudeerden](https://duo.nl/open_onderwijsdata/hoger-onderwijs/aantal-studenten/afgestudeerden-wo.jsp)
- [WO-studenten](https://duo.nl/open_onderwijsdata/hoger-onderwijs/aantal-studenten/studenten-wo.jsp)
- [Mbo-studenten per instelling en opleiding](https://duo.nl/open_onderwijsdata/middelbaar-beroepsonderwijs/aantal-studenten/aantal-studenten-mbo-per-instelling.jsp)
- [Mbo-afgestudeerden per instelling en opleiding](https://duo.nl/open_onderwijsdata/middelbaar-beroepsonderwijs/aantal-studenten/aantal-gediplomeerden-mbo.jsp)
- [Mbo-locaties](https://duo.nl/open_onderwijsdata/middelbaar-beroepsonderwijs/aantal-studenten/studenten-mbo-rio.jsp)
- [Afgeschermde aantallen](https://duo.nl/open_onderwijsdata/statistische-beveiliging.jsp)

Laatst gecontroleerd: 6 november 2026.

## Opleidingstab: bronnen en mbo-uitzondering

De opleidingstab combineert de bovengenoemde DUO-studentenbestanden met
[SBB CREBO-koppeltabellen](https://www.s-bb.nl/onderwijs/erkende-opleidingscode/)
voor de mbo-kwalificatienamen. De exacte schooljaarbestanden staan beschreven
in [de CREBO-broninventaris](../../data/raw/crebo/README.md); de koppelstappen
staan in [de mappingverantwoording](../../data/mappings/README.md).
Hbo en wo gebruiken de oorspronkelijke provinciekolom Friesland en krijgen
geen beroepskoppeling op basis van uitsluitend de opleidingsnaam.

De gebruikte openbare mbo-locatiebestanden bevatten aantallen per locatie,
maar geen CREBO. De opleidingsbron bevat CREBO-aantallen per instelling,
maar geen onderwijslocatiecode. Daarom kunnen we **per opleiding en jaar
geen exact studentenaantal op Friese onderwijslocaties vaststellen**.
Regionale mbo-totalen ontbreken niet per definitie; de gezamenlijke
opleiding-locatieverdeling ontbreekt in de gebruikte bronnen.
De instellingsselectie blijft daarom de expliciete mbo-uitzondering en
omvat ook locaties buiten Friesland. Studentenaantallen worden niet
gepresenteerd als aantallen toekomstige beoefenaars van een beroep.

## ESCO-aanvulling voor ontbrekende beroepsinhoud

This publication uses the ESCO classification of the European Commission.

Bron: Europese Commissie, **ESCO v1.2.1, Nederlands (nl)**, lokaal aangeleverde CSV-export.
De website gebruikt de voorgeschreven toepassingsvermelding:
“This service uses the ESCO classification of the European Commission.”
Zie de [officiële ESCO-gebruiksvoorwaarden en bronvermelding](https://esco.ec.europa.eu/en/about-esco/faq?page=1).
ESCO-hergebruik valt onder Besluit 2011/833/EU; de CompetentNL-vermelding CC BY 4.0
wordt niet aan ESCO toegekend.

De adapter `research/pipeline/imports/esco.py` vult uitsluitend ISCO-groepen zonder
CompetentNL-beroepsinhoud aan: 33 extra groepen, samen 429 van de 436 groepen.
Bestaande CompetentNL-inhoud en AI-scores blijven behouden. De officiële viercijferige
ESCO–ISCO-relatie wordt gecontroleerd tegen de classificatiehiërarchie.
De Nederlandse beroepsnamen, beschrijvingen, vaardigheden en kennisgebieden zijn
broninhoud; essentieel/optioneel volgt de officiële competentierelaties.
ESCO levert in deze bestanden geen afzonderlijke takenlijst. Die wordt niet afgeleid
of verzonnen. De resterende zeven groepen (1113, 4414, 6310, 6320, 6330, 6340, 9624)
hebben in beide bronnen geen gekoppeld beroepsprofiel.

Bewerking: selectie van ontbrekende groepen, ontdubbeling van URI-records die alleen
in wijzigingsdatum verschillen en groepering van beroepen per officiële ISCO-code.
Dit zijn geen officiële ISCO-groepsdefinities en geen nieuwe MBO–beroepvoorspellingen.
De reproduceerbare cache `data/processed/esco_aanvulling.json.gz` bevat bronversie,
taal, SHA-256-bestandshashes en herkomst per beroep; hiermee werkt de build zonder
ruwe ESCO-bestanden. Verversen: `npm run data:refresh` vanuit `website/` (vereist ook
de overige ruwe projectbronnen). De bredere semantische MBO–ESCO-matching blijft een
apart verbeterplan.

## Nieuwe MBO–ESCO–ISCO-pipeline

De hybride uitbreiding staat in `research/pipeline/imports/mbo_esco.py`.
Zie [MBO_ESCO_UITVOERING.md](MBO_ESCO_UITVOERING.md) voor bronverwerking,
veldembeddings, directionele competentiedekking, gewichten, reranking,
referentiebeoordeling, uitvoerbestanden en reproduceerbare CLI-instructies.
Bestaande koppelingen en studentenaantallen blijven behouden. Nieuwe voorspellingen
zijn geen officiële opleidingsrelaties en vereisen menselijke controle.

## Actuele kwaliteitsverbetering

De oorzaakanalyse, het vooraf vastgelegde verbeterplan, de regressiecontroles en
de volledige vergelijking staan in
[MBO_ESCO_KWALITEITSANALYSE.md](MBO_ESCO_KWALITEITSANALYSE.md).
De actuele gecombineerde uitvoer is `data/processed/mbo_beroep_matches.csv` en
`data/processed/mbo_isco_matches.csv`. De oorspronkelijke modeluitvoer is behouden;
ESCO- en CompetentNL-identifiers blijven onderscheiden. De ontwikkelcijfers zijn
geen onafhankelijke nauwkeurigheidsmeting.

## Restgroep naast de bestaande Friese selectie

`research/onderwijs/restgroep.py` gebruikt de bestaande drie studentenexports
als vast uitgangspunt. De restgroep is exact: **landelijke DUO-studentenbron
minus de huidige geselecteerde broncellen**. De filters en bestaande exports
worden niet aangepast of opnieuw geïnterpreteerd. Voor wo wordt net als bij de
huidige selectie bron `01b` gebruikt; `01a` wordt niet erbij opgeteld.

```sh
.venv/bin/python -m research.onderwijs.restgroep
.venv/bin/python -m research.onderwijs.restgroep --check
```

De uitvoer staat in `data/processed/onderwijs/restgroep/`:

- `studenten_mbo_restgroep.csv`, `studenten_hbo_restgroep.csv` en
  `studenten_wo_restgroep.csv`, elk met dezelfde kolommen als de bestaande selectie;
- `DUO_studenten_restgroep.xlsx`, met tabbladen MBO, HBO en WO;
- `restgroep_controle.json`, met bron- en selectiehashes en een sluitende
  controle van landelijke broncellen = geselecteerde cellen + restgroepcellen.

De vergelijking gebruikt alle bronkenmerken, geslacht, jaar en de ongewijzigde
tekst van het aantal. Afgeschermde `<5`-waarden, onbekende waarden en nulcellen
blijven intact. Ook nulcellen die de bestaande mbo-selectie weglaat staan dus
in de restgroep: het aantal uitvoerrijen is geen studentenaantal. Dubbele
bronrijen worden met hun multipliciteit gecontroleerd. Een gewijzigde telwaarde
of selectie die niet uit de bron komt wordt geweigerd. CSV en Excel worden na
schrijven volledig teruggelezen en met de berekende restgroep vergeleken.
`--check` controleert de CSV's opnieuw tegen de actuele bronnen en selectie en
schrijft niets. Maak de restgroep opnieuw nadat je de huidige selectie vernieuwt.

De restgroep volgt precies de gekozen projectafbakening. Zij wordt niet opnieuw
als geografische selectie berekend en bevat geen bewijs van nationaliteit,
woonplaats of bereidheid om later naar Friesland te komen. De bestaande atlas
en website worden niet gewijzigd; dit is een aanvullende lokale studentenexport.


## Restgroep in Toekomst 2035

`restgroep_scenario.py` maakt uit dezelfde broncellen een compacte snapshot met
studentregistraties per onderwijsniveau, opleidingscode en jaar. De volledige
restgroep-CSV's worden niet als websitegegevens geladen. De snapshot staat in
`data/processed/onderwijs/restgroep_studenten_scenario.json` en wordt door de
atlasbuild gekopieerd naar `atlas/restgroep_studenten.json`. De gewone build
werkt offline, ook zonder ruwe DUO-bestanden. Aanwezige bron- en selectiebestanden
worden op SHA-256 gecontroleerd; bij wijzigingen moet de snapshot worden vernieuwd.

```sh
.venv/bin/python -m research.onderwijs.restgroep_scenario --refresh
```

`npm run data:refresh` vernieuwt de snapshot eveneens vanuit de lokale bronnen.
`<5` wordt als interval 1–4 doorgegeven; onbekende tellingen en identieke dubbele
broncellen blokkeren een volledig totaal. De website toont registraties, geen
gegarandeerd unieke personen, en telt mbo/hbo/wo niet bij elkaar op.
Binnen ‘Instroom vanuit opleidingen’ in Toekomst 2035 kiest de gebruiker een
beroepsgroep. De twee aanvullende invoervelden zijn jaarlijkse studentengroei en
het aandeel dat naar Fryslân komt in 2035. Alleen de exacte opleidingscodes van
de gekoppelde, meetellende opleidingen worden uit de restgroep geselecteerd;
nooit het totale mbo-, hbo- of wo-bestand. Geldigheidsperioden van bestaande
codefamilies worden toegepast. Ontbrekende cijfers voor 2025 blijven onbekend.
Dezelfde toedelingspercentages richting het gekozen beroep worden toegepast op
het studentenpotentieel, en uitschakelen van een opleiding verwijdert die bijdrage.
Per opleiding: telling 2025 × (1 + groei/100)^10 × aandeel naar Fryslân/100 ×
beroepsaandeel/100. De tabel onder ‘Verdeling aanpassen’ toont de restgroepbasis
en het berekende potentieel per opleiding. Percentages worden gecontroleerd
op −100 tot 100 voor groei en 0 tot 100 voor het aandeel. Het aandeel begint op 0%.
De jaarstanden worden niet cumulatief opgeteld; het studentenpotentieel wordt niet
opgeteld bij de bestaande arbeidsmarktinstroom uit afgestudeerden.


### Landelijke opleidingen bij de gekozen beroepsgroep

Toekomst 2035 combineert de Friese opleidingsselectie met de landelijke
Studiekeuzedatabase-koppelingen voor hbo/wo. Voor mbo worden dezelfde bestaande
modelvoorstellen en bronbeoordelingen gebruikt als elders in de atlas, met
dezelfde beoordelingsvoorrang, maar toegepast op de landelijke opleidingscodes
in de studentenrestgroep. Er worden geen nieuwe beroepsrelaties voorspeld.
De afgeleide lijst staat in `atlas/scenario_opleidingen_landelijk.json` en wordt
bij iedere atlasbuild opnieuw uit de bestaande projectbronnen samengesteld.

De beroepskeuze en opleidingstabel zijn daardoor niet meer beperkt tot opleidingen
in de Friese selectie. Landelijke opleidingen zonder lokale route krijgen geen
verzonnen Friese detailpagina en geen Friese afgestudeerdenbasis. Hun exacte
DUO-opleidingscode wordt wel gebruikt voor het studentenpotentieel naar Fryslân.
De oorspronkelijke instroom uit afgestudeerden blijft uitsluitend gebaseerd op
de lokale selectie; landelijke opleidingen zonder lokale cijfers blokkeren die
berekening niet. Bij ontbrekende studentencijfers wordt het berekenbare deel
getoond met een melding van de onvolledige dekking. Bestaande mbo-codefamilies
worden ook over de landelijke en lokale lijsten heen ontdubbeld.

Controlevoorbeeld ISCO 2149: de landelijke HO-bron bevat 248 opleidingskoppelingen,
waarvan 226 zonder Friese opleidingsroute. HBO Engineering, code 30107, heeft in
2025 in de studentenrestgroep een bandbreedte van 1950–1953 registraties.
KANDIDAAT-relaties en MBO-voorstellen blijven als zodanig herkenbaar; dit zijn
geen gegarandeerde uitstroomrelaties of verhuisintenties.


### Aantallen en historische trend bij Toekomst 2035

De twee studententellingen voor 2025 staan naast elkaar: de ongewijzigde Friese
selectie en haar landelijke aanvulling. Beide totalen volgen uitsluitend de
gekoppelde, meetellende opleidingen, vóór beroepsaandeel; dekking in aantallen
opleidingen staat erbij. Landelijke opleidingen zonder lokale selectie hebben
binnen die selectie nul registraties; ontbrekende cijfers van een wél geselecteerde
opleiding blijven onbekend. De opleidingstabel toont beide aantallen afzonderlijk.

De top drie rangschikt positieve gemiddelde jaarlijkse groei van 2021–2025
(CAGR), niet absolute aantallen. Begin- en eindtellingen staan erbij. Groei wordt
per exacte opleiding/codefamilie berekend als (2025/2021)^(1/4)−1. Voor `<5`-cellen
worden intervalmiddens gebruikt om één trendpercentage voor het scenario te
verkrijgen; intervalgrenzen van de tellingen blijven behouden. Er wordt geen
statistische voorspellingszekerheid aan dit percentage toegekend. Een ontbrekende
of nul-beginstand wordt niet als oneindige groei gerangschikt of geïmputeerd.
Standaard gebruikt het studentenscenario de trend per opleiding; een keuzelijst
laat de gebruiker omschakelen naar één eigen jaarlijks groeipercentage. De
instroom uit afgestudeerden behoudt zijn eigen aannames en telwijze.


Studententellingen en studentenpotentieel worden uitsluitend per gekoppelde
opleiding getoond, niet als een opgeteld studentenaantal bij een beroepsgroep.
De opleidingstabel is standaard zichtbaar bij het kiezen van een beroepsgroep;
zij toont per opleiding de aantallen binnen en buiten Fryslân, de jaarlijkse
groei en het potentieel voor 2035. De top drie blijft per opleiding. De bestaande
geaggregeerde instroom uit afgestudeerden is een afzonderlijke berekening.


De keuzelijst ‘Volg trend per opleiding’ is vervangen door een numeriek historisch
groeipercentage (CAGR 2021–2025) voor dezelfde meetellende opleidingen met een
berekenbare trend. Dit overzicht gebruikt de som van dezelfde opleidingsgroepen
in beide jaren en past dat gemiddelde niet stilzwijgend op alle opleidingen toe.
In de opleidingstabel staat per opleiding het eigen historische groeipercentage
vooraf ingevuld. De gebruiker kan dat percentage per opleiding aanpassen en met
‘Herstel’ terugzetten; uitsluitend die opleiding wordt dan opnieuw doorgerekend.

De vormgeving van ‘Instroom vanuit opleidingen’ volgt weer het oorspronkelijke
ontwerp: het grote jaarlijkse instroomgetal en de knop ‘Verdeling aanpassen’.
De opleidingstabel is standaard ingeklapt. De extra historische studentengroei
en het aandeel naar Fryslân staan bij de oorspronkelijke invoervelden; aantallen
en aanpasbare groeipercentages buiten Fryslân blijven per gekoppelde opleiding
in de uitklapbare tabel beschikbaar. De verbeterde grafiekschaal blijft behouden.


### Twee afzonderlijke studentenscenario's

Binnen Instroom vanuit opleidingen staat bovenaan het blok studenten in Fryslân,
met historische studentengroei uit de bestaande Friese selectie en een eigen
aandeel dat in Fryslân blijft. Daaronder staat studenten buiten Fryslân
(Nederland exclusief Friesland, volgens de bestaande complementselectie), met
zijn eigen historische groei en het veld ‘Aandeel dat naar Fryslân komt (%)’.
De historische gemiddelden gebruiken in beide gevallen dezelfde berekenbare
opleidingen in 2021 en 2025. Elke opleiding behoudt vervolgens haar eigen
jaarlijkse groei, afzonderlijk aanpasbaar voor beide populaties.
De tabel toont apart de beide groeipercentages en potentiëlen voor 2035.
De instellingen voor afgestudeerden staan los van deze studentenscenario's.

Op verzoek staan bovenaan ‘Instroom vanuit opleidingen’ drie KPI's: jaarlijkse
instroom uit afgestudeerden in 2035, studenten in Fryslân in bronjaar 2025 en
studenten buiten Fryslân in bronjaar 2025. De twee studententotalen tellen alleen
de gekoppelde, meetellende opleidingen mee en worden niet met het beroepsaandeel
vermenigvuldigd. Wanneer cijfers ontbreken, wordt het berekenbare deel expliciet
als deeltotaal met de opleidingsdekking aangeduid. De individuele opleidingen
blijven beschikbaar onder ‘Verdeling aanpassen’.


## Toekomst 2035: afgestudeerden vervangen studenten

De scenariopagina gebruikt voortaan diplomaregistraties voor zowel de Friese
selectie als het landelijke complement. De studentensnapshot blijft beschikbaar
voor de bestaande onderwijsfuncties, maar is geen invoer meer van Toekomst 2035.
Nieuwe snapshot: `data/processed/onderwijs/restgroep_afgestudeerden_scenario.json`;
webbestand: `atlas/restgroep_afgestudeerden.json`. Vernieuwen:

```sh
.venv/bin/python -m research.onderwijs.restgroep_scenario --graduates --refresh
```

De bron is de landelijke gediplomeerdenbron per niveau minus de bestaande,
ongewijzigde `afgestudeerden_*_friesland.csv`. Voor mbo worden DIPMAN-/DIPVROUW-
broncellen verwerkt; voor hbo/wo de oorspronkelijke jaarkolommen. De landelijke
MBO-scenariolijst gebruikt de vereniging van studenten- en diplomacodes met
bestaande beroepsvoorstellen/beoordelingen; er worden geen nieuwe matches verzonnen.

Bronjaren: mbo 2025, hbo/wo 2024. Bij gemengde niveaus staat `2024–2025` op de KPI's.
Historische groei is per opleiding en populatie gebaseerd op 2021 tot het werkelijke
laatste bronjaar. Het samenvattende groeipercentage is gewogen naar de beginstand;
het model gebruikt de afzonderlijke groeipercentages per opleiding. De KPI-aantallen
zijn onverdeelde diplomaregistraties van gekoppelde, meetellende opleidingen.
Jaarlijkse beroepsinstroom gebruikt daarnaast het gedeelde beroepsaandeel en de
regionale percentages. Per jaar worden de twee afzonderlijke populatiebijdragen
opgeteld; dezelfde uitkomst voedt de instroom-KPI, grafieken en arbeidsmarktbalans.
Bekende nulcohorten en expliciet nul regionaal aandeel leveren nul op zonder een
groeitrend te imputeren. Ontbrekende broncijfers blijven onbekend. De voorgaande
studentenbeschrijvingen hierboven zijn hiermee voor de scenariopagina vervangen.

Standaard tellen in Toekomst 2035 alleen opleidingen met een directe bronkoppeling
naar de gekozen beroepsgroep mee. KANDIDAAT-relaties en MBO-VOORSTEL-relaties zijn
standaard uitgeschakeld en blijven in de opleidingstabel zichtbaar; de gebruiker
kan ze expliciet selecteren. De keuze geldt tegelijk voor KPI's, historische groei,
jaarprognoses en cumulatieve grafiek. Een expliciete gebruikerskeuze blijft
behouden per opleiding en beroepsgroep. ‘Direct’ beschrijft de bronrelatie en is
geen garantie dat alle afgestudeerden daadwerkelijk dit beroep gaan uitoefenen.

Kandidaat-koppelingen en MBO-voorstellen zijn op verzoek volledig uit Toekomst
2035 verwijderd. De scenariopagina en beroepskeuze gebruiken uitsluitend directe
bronrelaties. Ook de beroepsverdeling van een opleiding bevat in dit scenario
alleen directe routes: kandidaten beïnvloeden dus niet indirect de noemer van
het beroepsaandeel. De oorspronkelijke koppeltabellen voor andere onderzoeksonderdelen
blijven ongewijzigd; de strikte selectie wordt in de scenariorekentool toegepast.


### Geen automatische gelijke beroepsverdeling

De aangeleverde HO-koppeltabel bevat classificatierelaties, geen gemeten
uitstroomaandelen per opleiding/cohort naar ISCO. Daarom vereist Toekomst 2035
een expliciet beroepsaandeel per opleiding en geselecteerde beroepsgroep.
Er wordt geen 100/n-verdeling meer gebruikt, ook niet als slechts één directe
route bekend is. Ontbrekend blijft onbekend en wordt niet als nul ingevuld;
expliciet nul is wel een geldige scenario-aanname. Beroepsaandelen mogen samen
niet boven 100% komen. Eigen invoer is zichtbaar als scenario-aanname en wordt
niet als empirische meting gepresenteerd. De afgestudeerden-KPI's en historische
groei blijven wel op de oorspronkelijke DUO-cijfers gebaseerd.
Een empirisch aandeel vereist het aantal afgestudeerden dat binnen een vaste
termijn daadwerkelijk in de ISCO-groep werkt, gedeeld door hetzelfde volledige
afgestudeerdencohort, met consistente populatie/jaar/noemer en bronvermelding.
Een breed percentage ‘werk in eigen vakgebied’ is geen aandeel per ISCO-groep.

### Afgesproken startscenario

Op expliciet verzoek gebruikt Toekomst 2035 een gelijk beroepsaandeel over de
direct gekoppelde beroepen, 66% behoud binnen Fryslân en 0% aantrekking van buiten
Fryslân. Dit vervangt de eerdere verplichting om ieder beroepsaandeel eerst zelf
in te vullen. Het betreft transparante rekenaannames, geen empirisch gemeten
uitstroompercentages. Kandidaten blijven uitgesloten. Alle percentages blijven
aanpasbaar; expliciete beroepskeuzes gebruiken het gedeelde budget van maximaal
100% per opleiding en de rest wordt over de overige directe beroepen verdeeld.
De historische groei per opleiding blijft ongewijzigd.

### Mbo in Toekomst 2035

De bestaande mbo-modelkoppelingen tellen mee in de rekentool en in de beschikbare
beroepsgroepen. Ze behouden bronstatus `VOORSTEL`; hbo/wo-relaties met status
`KANDIDAAT` blijven uitgesloten. Het standaard beroepsaandeel wordt gelijk
verdeeld over de toegelaten beroepen, inclusief deze mbo-koppelingen.


Het blijfaandeel van 66% is vanaf de ImagoMonitor 2025 gebaseerd op werkintentie:
Markteffect, *Friese ImagoMonitor 2025: deelmeting wonen, werken en studeren*,
in opdracht van Provincie Fryslân, infographic p. 2 (CC BY-SA 4.0):
https://ebf.frl/wp-content/uploads/2025/10/infographic_imagomonitor2025_def.pdf.
De 66% betreft Friese studenten die overwegen te blijven werken, geen gemeten
arbeidsmarktstroom. De onderzoekspopulatie is niet identiek aan de DUO-selectie.
Het startscenario van buiten blijft 0%, als aanpasbare aanname.
