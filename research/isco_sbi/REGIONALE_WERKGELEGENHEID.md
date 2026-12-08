# Voorbereiding regionale SBI-werkgelegenheid

De aangeleverde microCBS-sectoraggregaten zijn zichtbaar bij beroepen en in
Toekomst 2035. Zij worden als sectorcontext bewaard, afzonderlijk van het
onderstaande strikte observatiecontract. De ontbrekende brondefinities worden
niet ingevuld met aannames. Er worden geen aantallen per ISCO geschat.

## Werkgelegenheid in Fryslân

De navigatietab `#werkgelegenheid` staat na Opleidingen in Fryslân. Het overzicht
bevat sector- en bedrijfstakfilters, zoeken op code/naam en een hiërarchische tabel
met alle officiële SBI-2008-codes uit de broncatalogus. Afzonderlijke en gegroepeerde SBI-bronregels worden meegenomen. Standaard toont
het overzicht uitsluitend de aangeleverde codes en hun bovenliggende navigatieniveaus. Een expliciet groepslid verwijst
naar de samengevoegde bronregel, zonder cijfers aan het afzonderlijke lid toe te kennen. Codes zonder broncijfers blijven zichtbaar, met een melding op de
bijbehorende detailpagina. Ambigue koppelingen worden niet willekeurig gekozen.
Een klik op code of naam opent `#werkgelegenheid/sbi/{broncode}`. Alleen daar
staan aantallen, grafieken, contracturen en broninformatie. Jaar en overzichtsfilters
blijven in de hash-query bewaard. De teruglink herstelt het overzicht met die
filters. De routes zijn statische hash-routes die op GitHub Pages werken. Bovenliggende categorieën zijn navigatie, geen berekende
totalen. Met het jaarfilter bij Werkenden kan 2018–2025 worden gekozen. De leeftijdsfiguur
en de tabel gebruiken uitsluitend de bronregels uit het gekozen jaar. De
uitstroomraming blijft gericht op 2035 en wordt alleen naast precies dezelfde
SBI-groepssamenstelling getoond.
Een uitklapbare lijst onder de naam van een restgroep toont alle oorspronkelijke
codes met officiële namen en, bij nulaanvulling, zowel broncode als bijbehorende officiële code.
De website-uitvoer bevat daarom ook de officiële SBI-hiërarchie en groepsleden.

## Aangeleverde bestanden

`research/pipeline/imports/microcbs_employment.py` importeert de drie CSV-bestanden
in de projecthoofdmap. De website-uitvoer is `atlas/microcbs_werkgelegenheid.json`.
De uitvoer bevat bronbestandsnamen, SHA-256-controlesommen en oorspronkelijke codes.
De hoofdweergave gebruikt de startpopulatie van 2025 en de uitstroomramingen.
De aparte `atlas/microcbs_werkgelegenheid_trend.json` bevat jaarcijfers 2018–2025
en wordt geladen voor de trendlijn naast de leeftijdsverdeling. Op smalle
schermen staan de grafieken onder elkaar. De lijn vergelijkt
alleen bronregels met precies dezelfde lijst oorspronkelijke codes. Een veranderde
restgroep wordt niet als dezelfde populatie behandeld. Ontbrekende jaren blijven
onderbroken; bij `<10` wordt een bereik bewaard, zonder geschat exact aantal.

- Leeftijdsopbouw in aantallen en contracturen: 2018–2025, vier leeftijdsgroepen.
  Beide bestanden bevatten 4.398 bronregels met dezelfde sleutels.
- Uitstroom: 497 ramingen voor de **verwachte uitstroom in 2035**, volgens de nadere toelichting van de gebruiker.
  Deze aantallen worden niet nogmaals met tien vermenigvuldigd.
- `<10` blijft afgeschermd (`null` met oorspronkelijke weergave). Een onvolledig
  totaal wordt als bandbreedte getoond, met 0–9 per afgeschermde leeftijdsgroep,
  nooit als geschat exact totaal.
- De bron vult sommige SBI-2008-codes aan met nullen. Alleen bestaande codes uit
  de lokale officiële SBI-2008-catalogus worden gekoppeld. Bijvoorbeeld broncode
  `62010` correspondeert met SBI `6201`, niet met een nieuwe vijfde verdieping.
- `_overig` is een restgroep met de expliciete lijst oorspronkelijke codes;
  het is niet de volledige bovenliggende SBI-categorie.
- Aantallen en uitstroom worden alleen naast elkaar gezet als hun volledige
  lijsten oorspronkelijke codes gelijk zijn. Verschillende restgroepen worden
  niet als dezelfde populatie behandeld.
- Er worden geen sectorregels opgeteld tot een beroepsaantal. De SBI–ISCO-links
  zijn inhoudelijke relaties en bevatten geen gemeten beroepsverdeling.

Volgens de toelichting van de gebruiker (4 december 2026) gaat het om mensen
die in Fryslân **wonen en werken**. Deze gecombineerde populatie wordt niet als
uitsluitend woonplaats of uitsluitend werkplek geregistreerd. De contracturen zijn volgens de toelichting van 6 december 2026 uitgedrukt in uren.
De referentieperiode van die uren, exacte SBI-editie, bedrijfseenheid, hoofd-/nevenactiviteit en
vestigingsrol zijn nog niet bevestigd. Deze velden blijven expliciet onbekend. Er
wordt daarom geen optelbare, gevalideerde observatie in het onderstaande contract
voorgewend. De beroepsverdeling blijft een eigen scenario-aanname.


De bron moet op het meest gedetailleerde **beschikbare** SBI-niveau worden bewaard.
Een bredere code wordt nooit naar vijf cijfers aangevuld of over onderliggende
branches verdeeld. Classificatiejaar en editie worden expliciet vastgelegd.

## Schema en validatie

- Machineleesbaar contract: `data/schemas/regional_employment.schema.json`.
- Validatie en optelbeveiliging: `research/pipeline/imports/regional_employment.py`.
- Synthetische contracttests: `tests/test_regional_employment.py`.

De tests bevatten fictieve testwaarden; zij zijn geen regionale onderzoeksdata.
Sectorcontext wordt pas als gevalideerde regionale observatie in dit contract
opgenomen nadat meetdefinitie, classificatie-editie en regio zijn vastgesteld.

| Dimensie                   | Verplichte registratie                                                                                                 |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Herkomst                   | Bron-ID en URL, record-ID, datum van ophalen; bronnoot waar nodig                                                      |
| Tijd                       | Begin en einde van de referentieperiode                                                                                |
| Regio                      | Systeem (bijvoorbeeld CBS-provincies, gemeenten of maatwerk), code, naam, grens-/jaarversie                            |
| Geografische grondslag     | Werkplek, woonplaats, geregistreerd adres, hoofdkantooradres of onbekend                                               |
| Classificatie              | SBI, versie, exacte editie, classificatiereferentie, code als string, sectie en niveau                                 |
| Statistische eenheid       | Bedrijf/onderneming, juridische eenheid, afzonderlijke vestiging of onbekend                                           |
| Vestigingsrol              | Hoofdvestiging, nevenvestiging, alle vestigingen, niet van toepassing of onbekend                                      |
| Activiteitsrol             | Hoofdactiviteit, nevenactiviteit, alle activiteiten of onbekend                                                        |
| Grootheid                  | Werkzame personen, werknemers, banen of fte, met exacte brondefinitie                                                  |
| Eenheid                    | Personen, banen of fte; passend bij de grootheid                                                                       |
| Populatie en optelbaarheid | Bronpopulatie-ID en of de bron een exclusieve verdeling, niet-exclusieve telling of onbekende optelbaarheid garandeert |
| Recordniveau               | Aggregaat of individuele bronentiteit; bij individuele records een entiteits-ID                                        |
| Waarde en status           | Waargenomen/geschat getal, of onbekend/onderdrukt met `null`                                                           |

Een **hoofdactiviteit** beschrijft wat de onderneming of vestiging doet. Een
**hoofdvestiging** beschrijft de rol van een locatie. Dat zijn verschillende
velden. Een nevenvestiging kan een eigen hoofdactiviteit hebben. Een activiteit
mag dus niet als vestigingsrol worden gecodeerd of omgekeerd.

De meetdefinitie bepaalt of bijvoorbeeld zelfstandigen en meewerkende gezinsleden
zijn inbegrepen. ‘Werkzame personen’, ‘werknemers’, ‘banen’ en ‘fte’ worden nooit
onder dezelfde noemer gemengd. Ook een nationaal afgerond aantal in duizendtallen
mag niet zonder een expliciete bronconversie als losse personen worden geladen.

## Wat de code blokkeert

`validate_observation` toetst de verplichte velden, gegevenstypen, categorieën,
datumvolgorde, voorloopnullen/codevorm, niveau, meeteenheid en ontbrekende waarden.
Een bedrijfsrecord wordt niet als hoofd- of nevenvestiging behandeld. Een code
moet bij de echte import ook tegen de opgegeven broncatalogus worden gecontroleerd;
de contractvalidator alleen bewijst niet dat een broncode inhoudelijk geldig is.

`sum_comparable_sbi` is bewust een beperkte optelhulp voor bronaggregaten naar
**hoofdactiviteit en werkplek**. Zij weigert:

- verschillen in bron, periode, meetdefinitie, statistische eenheid, populatie,
  geografische afbakening of classificatieversie/editie;
- een bovenliggende SBI-code naast één van haar onderliggende codes, een sectie
  naast een onderliggende branche, en dubbele codes;
- onbekende of onderdrukte waarden als nul te behandelen;
- nevenactiviteiten, alle-activiteiten-tellingen of reeksen waarvan de bron
  niet garandeert dat de categorieën elkaar uitsluiten;
- een geregistreerd bedrijfsadres, hoofdkantooradres of woonplaats te gebruiken
  alsof het een werkplekafbakening is;
- individuele entiteitsrecords op te tellen zonder een afzonderlijke aanpak
  voor unieke entiteiten en bronpopulaties.

Een hoofdkantoor in Fryslân is dus geen reden om alle werknemers van het bedrijf
als Friese werkgelegenheid te tellen. Records met zo'n adresgrondslag kunnen wel
worden bewaard; deze optelhulp maakt er geen regionaal werkplektotaal van.

## Geen automatische beroepsverdeling

SBI geeft de hoofdactiviteit van een bedrijf of vestiging aan, niet het beroep
van alle werkenden daar. Een inhoudelijke ISCO–SBI-match, ESCO–NACE-crosswalk of
BRC-vacatureaanwijzing is geen verdeelsleutel voor regionale werkgelegenheid.

Er bestaat in dit contract geen veld voor berekende ISCO-werkgelegenheid en geen
functie die SBI-werkenden aan ISCO toerekent. Zo'n berekening vereist eerst een
inhoudelijk geschikte beroepsverdeling met passende populatie, regio, jaar,
meeteenheid, statistische eenheid en classificatieversies, plus afzonderlijke
validatie en verantwoording van onzekerheid. Historische BRC-aandelen en
semantische scores worden daarvoor niet stilzwijgend gebruikt.

## SBI-selectie in Toekomst 2035

De weergave bevat alleen de opgetelde broncijfers voor werkenden in 2025 en
verwachte uitstroom in 2035. Alle gekoppelde SBI-bronregels met werkendencijfers
zijn standaard geselecteerd. De gebruiker kan ze afzonderlijk aan- en uitzetten.
De selectie bevat bronregels eenmaal, ook als meerdere beroepskoppelingen naar
dezelfde activiteit wijzen. Restgroepen behouden hun oorspronkelijke codelijst.
De optelhulp weigert dubbele oorspronkelijke broncodes. Voor uitstroom worden
alleen volledige bronregels meegenomen die geheel binnen de geselecteerde set
vallen; ontbreekt dekking, dan is het totaal onbekend, nooit nul. Een lege selectie
heeft expliciet een lege som van nul.

Dit is een som van sectortellingen. Deze wordt niet als een beroepsaantal of als
gevalideerd aantal unieke personen gepubliceerd: personen kunnen in meer dan één
SBI-activiteit voorkomen. De strikte regionale observatie-opteller blijft hiervan
gescheiden en eist nog steeds een bevestigde meetdefinitie en optelbaarheid.
Een beroepsaandeel wordt niet automatisch ingevuld. Voor de herstelde scenario’s
moet de gebruiker expliciet een aandeel opgeven of eigen beroepsaantallen invoeren.
De gezamenlijke SBI-selectie levert via een callback de actuele bronintervallen en
het aantal gekozen bronregels aan de rekentool. Een lege selectie of ontbrekende
uitstroomdekking wordt niet als voldoende bronbasis voor een scenario gebruikt.
De balans gebruikt startpopulatie min uitstroom plus de volledige opleidingsinstroom,
vergeleken met de benodigde werkgelegenheid volgens groei- en AI-aannames. Alle
vijf scenario’s behouden hun voorwaarden; starters en mobiliteit vereisen expliciete
aanvullende invoer. Handmatige aantallen blijven beschikbaar bij onvolledige bronnen.

Contracturen per leeftijdsgroep staan bij Werkgelegenheid in Fryslân, gekoppeld
aan het geselecteerde jaar en de oorspronkelijke SBI-populatie. De historische
website-uitvoer bevat de oorspronkelijke urenvelden. Er worden geen fte of
weekuren uit afgeleid zolang de tijdseenheid niet is bevestigd.

## Beschikbaarheid uit beide bronnen

De catalogus zoekt eerst naar werkendencijfers en daarna naar uitstroomcijfers.
SBI 0899, 45191 en 85322 zijn voor 2025 niet expliciet teruggevonden in de
werkendenregels, maar wel als lid van een samengevoegde uitstroomgroep; 85323
heeft een afzonderlijke uitstroomraming. Hun links tonen deze bron nu ook.
Een uitstroomlink gebruikt `bron=uitstroom` in de hash-query. Dat voorkomt dat een
gelijknamige werkenden-restgroep met een andere samenstelling wordt getoond.
Werkenden worden op die pagina alleen gebruikt bij exact dezelfde oorspronkelijke
codelijst. Er worden geen groepsleden aan een bovenliggende restgroep toegevoegd
uitsluitend omdat hun code dezelfde eerste cijfers heeft.

## Inklapbaar overzicht

De SBI 2008-catalogus uit de toelichting versie 2018, update 2022 wordt in één
hiërarchische tabel weergegeven. Inklapknoppen op sector- en bedrijfstakregels
vervangen de geneste accordeons. Beide niveaus zijn afzonderlijk te bedienen; alles
kan tegelijk in- of uitgeklapt worden. Zoeken of een filter opent de relevante
niveaus. De teller telt alleen de 934 detailactiviteiten in de lokale catalogus,
niet de 1.434 regels met bovenliggende niveaus samen. De 555 werkendenbronregels
voor 2025 zijn een andere telling, omdat deze lokale en samengevoegde groepen
bevatten. SBI 2025 wordt voor deze tabel niet gebruikt. Alle codes en links naar
samengevoegde groepen blijven behouden. Tabeltekst en bedieningsknoppen gebruiken
hetzelfde Poppins-lettertype als de overige pagina’s.

## Actuele selectie: afzonderlijke en gegroepeerde bronregels

`isUsableSbiRecord` in `employmentEligibility.ts` laat afzonderlijke en gegroepeerde
bronregels toe met bekende SBI-codes op niveau 2–5. De bron bepaalt het beschikbare
niveau; groepscijfers worden niet over afzonderlijke codes verdeeld. Er zijn voor
2025 555 werkendenbronregels en 497 uitstroomregels. Samen verwijzen deze naar 782
expliciet aangeleverde oorspronkelijke SBI-codes. Daarvan liggen 776 op het diepste
niveau van de lokale catalogus; de landelijke catalogus heeft 934 detailactiviteiten.
De extra landelijke codes worden niet automatisch bij een restgroep ingedeeld.

De tabel toont uitsluitend codes met een expliciete bronkoppeling plus hun
bovenliggende navigatieniveaus. De keuze voor de volledige landelijke indeling is verwijderd.
Bovenliggende navigatiekoppen zonder eigen bronregel krijgen geen cijferlink.
Werkenden- en uitstroomgroepen met dezelfde naam kunnen verschillende leden hebben;
`bron=uitstroom` en controle op volledige ledenlijsten voorkomen onjuiste combinaties.

De afzonderlijke bronregels blijven herkenbaar met `isIndividualSbiRecord`; deze
hulpfunctie bepaalt niet de huidige website-selectie. Ruwe groepen en herkomst
blijven bewaard. Elke oorspronkelijke broncode telt hoogstens eenmaal in een som.

## Visualisatie contracturen

De contracturentabel is vervangen door horizontale balken per leeftijdsgroep.
De standaardweergave deelt de contracturen door het aantal personen uit precies
dezelfde SBI-bronregel, hetzelfde jaar en dezelfde leeftijdsgroep. Er is ook een
weergave met totale contracturen. Bij nul personen, ontbrekende waarden of `<10`
in teller/noemer wordt geen exact gemiddelde geschat. Een bandbreedte wordt alleen
berekend als de ondergrens van het aantal personen positief is; anders blijft het
gemiddelde onbekend. Een totale urenwaarde `<10`
blijft als bronlabel zichtbaar zonder balk. De tijdseenheid wordt niet als week of
jaar ingevuld zolang de brondefinitie niet is bevestigd.
De onzekerheidsband en zijn legenda gebruiken dezelfde SVG-patroondefinitie.

## Detailpagina zoals opleidingen

De SBI-detailpagina gebruikt dezelfde profielkop en overzichtskaarten als de
opleidingsdetailpagina: werkenden, uitstroom, verwacht verlies van contracturen
(in uren, één decimaal) en het aantal aansluitende ISCO-beroepsgroepen. Daarna volgen de grafieken en een doorzoekbare beroepentabel.
De omgekeerde koppeling gebruikt bestaande inhoudelijke en ESCO/NACE-routes,
alleen voor SBI 2008 en zonder openstaande uitsluitingscontrole. Per ISCO-groep
worden alleen de daadwerkelijk passende specifieke beroepen getoond. Dubbele
koppelroutes verhogen het aantal beroepsgroepen niet. De volledige bronroutes
blijven in de bestaande profieldata beschikbaar en de gebruikte bronverwijzingen
staan in het gezamenlijke bronnenonderdeel. De tabel bevat geen aan beroepen
toebedeelde werknemersaantallen of percentages. Bij een samengevoegde SBI-bronregel
worden de inhoudelijke aansluitingen van de expliciete groepsleden gecombineerd;
de werkgelegenheidscijfers blijven op het niveau van die groep.

## Open urenweergave en trendlijn

Aantal werkenden en Contracturen werkenden vormen twee zichtbare onderdelen van
de detailpagina. Beide hebben een leeftijdsverdeling en trendlijn naast elkaar.
De urenweergave (gemiddelde per persoon of totaal) wordt gedeeld door beide
urengrafieken. Het gemiddelde voor alle leeftijden is totale uren / totale personen,
niet het ongewogen gemiddelde van de leeftijdsgemiddelden. Historische reeksen
vergelijken uitsluitend identieke oorspronkelijke codelijsten. De jaarselectie
stuurt de leeftijdsbalken en de gemarkeerde positie in beide trendlijnen aan.
Dezelfde SVG-arcering wordt gebruikt in de onzekerheidsbanden en legenda’s.

## Jaarselectie en afronding

Het jaarfilter staat bij Cijfers voor in de profielkop, zoals bij opleidingen.
Het stuurt KPI’s, leeftijdsbalken, contracturen en de jaarmarkering in de trendlijnen
gezamenlijk aan. De tabellen met jaarwaarden onder de grafieken zijn verwijderd.
Contracturen worden overal met één decimaal weergegeven; de berekeningen bewaren
de volledige precisie. Intervalgrenzen worden naar buiten afgerond. Uren zijn de
bevestigde eenheid; er wordt geen week-/jaarperiode of fte-conversie verondersteld.

De gebruiker heeft bevestigd dat alle drie de CSV-bestanden SBI 2008 gebruiken.
Het detailniveau is zo laag mogelijk; waar nodig zijn codes samengevoegd.
Aantallen die daarna onder tien lagen zijn als `<10` opgenomen. De uitstroom is
het verwachte aantal mensen dat in 2035 de arbeidsmarkt in Fryslân verlaat.

## Toelichting op de uitstroomraming

Volgens de toelichting van de gebruiker is de potentiële uitstroom in 2035 bepaald op basis van de vastgestelde en verwachte AOW-leeftijden.
Contracturen uit SPOLISBUS worden gebruikt om de bijbehorende vrijkomende
arbeidsuren per SBI-code in te schatten. Dit is toelichting op de aangeleverde
raming; de website berekent de AOW-uitstroom niet opnieuw. Een vertaling naar
beroepsgroepen blijft afhankelijk van een onderbouwde beroepsverdeling of een
expliciet gekozen beroepsaandeel in de scenario’s.

## Koppeling en bronbescherming (toelichting gebruiker)

Bronbestanden: WoonbasePopulatiePersonen, SPOLISBUS en BETAB, elk 2018–2025.
SPOLISBUS is via BETAB op Fryslân geselecteerd met GEMVHJJJ, de gemeente van de
hoofdvestiging. Dit is de regionale selectiemethode, niet een bevestiging van de
feitelijke afzonderlijke werkvestiging van iedere persoon. Via WoonbasePopulatiePersonen
is de woonplaats gekoppeld, om werkenden die in Fryslân wonen in beeld te brengen.

SBI 2008 is zoveel mogelijk op vijf cijfers behouden. Bij minder dan tien werkenden
over alle leeftijdscategorieën samen zijn codes op hogere niveaus samengevoegd;
herhaald tot minimaal tien, met twee cijfers als ondergrens. Resterende kleine
waarden zijn vervangen door `<10`, met behoud van nulwaarden. Aanvullend zijn
aantallen en contracturen samen onderdrukt wanneer het aantal werkenden binnen
leeftijd/SBI onder tien ligt, ongeacht nulurencontracten, om groepsonthulling te voorkomen. Nul contracturen bij minimaal tien werkenden zijn behouden
(nulurencontracten). Volgens de bronverantwoording vormen die nulwaarden op
zichzelf geen aanvullend onthullingsrisico. De website reconstrueert geen
onderdrukte waarden en verdeelt gegroepeerde cijfers niet over leden.

## Vereenvoudigde scenario-invoer (7 december 2026)

Werkenden en uitstroom toont de optelsom van aangevinkte SBI-bronregels met
behoud van bandbreedtes. Het beroepsaandeel is expliciete gebruikersinvoer en
schaalt beide sommen. De jaarlijkse groei komt aanvankelijk uit de historie
van dezelfde oorspronkelijke SBI-populaties en is aanpasbaar; ontbrekende
historie krijgt 0% als zichtbare startwaarde. Bij onzekere eindpunten wordt
CAGR berekend op hun middelpunten; de grafiek behoudt de bandbreedte in aantallen.

De prognose gebruikt de jaarlijkse factor tienmaal vanaf 2025 tot 2035, niet
eens als totale procentuele verandering. De uitstroomraming telt eenmaal mee.
Aanbod = startvoorraad − uitstroom + bestaande opleidingsinstroom. Het
AI-effect wordt niet als numeriek banenverlies toegepast; bestaande AI-klassen
sturen de scenariokeuze. Evenwichtsmarge 5%. Het uitgebreide instellingenblok
met eigen aantallen, AI-effect en tolerantievelden is vervallen. Beroepsaandeel
en jaarlijkse groei staan direct bij de SBI-selectie. De vijf scenario’s
blijven beschikbaar; opties voor starters en omscholing staan apart onder de
resultaten. Zonder de benodigde brondekking of beroepsaandeel wordt geen
beroepsraming verzonnen.
