# Beroep en bedrijfsactiviteiten

## Centrale indeling en bronroutes

ISCO-08 blijft de centrale classificatie. Concrete bronberoepen blijven via hun
bestaande URI en ISCO-code verbonden aan de beroepspagina. Een andere ISCO-code
in ESCO verandert niet stilzwijgend de CompetentNL-code of de overige indicatoren.

Het onderzoek bewaart drie herleidbare routes. De beroepspagina gebruikt de eerste twee:

| Route                                                             | Betekenis                                                                      | Geen bewijs voor                                                                  |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Concrete beroepsinhoud → SBI 2008-activiteiten                    | Inhoudelijk verwante activiteiten, als te beoordelen voorstel                  | Gemeten verdeling van werkenden of kans op werk                                   |
| ESCO-profiel → NACE Rev. 2.1 → mogelijke SBI 2008-versievertaling | Aanvullende inhoudelijke bron; naamrelaties en versieroutes blijven herkenbaar | Identiteit van naamgelijke beroepen of een gegarandeerde Nederlandse vijfde digit |
| CBS SBI 2008 × BRC 2014, met historische ISCO–BRC-achtergrond     | Landelijke statistische aanwijzing voor een bredere beroepsgroep               | Een rechtstreeks waargenomen sectorrelatie voor een specifiek beroep              |

BRC, SBI en NACE ondersteunen dus de centrale ISCO-indeling; zij vervangen die niet.
De oorspronkelijke bronbestanden en eerdere onderzoeksuitvoer blijven behouden.

## Betekenis en context van de werkzaamheden

`occupation_sbi_semantic.py` vergelijkt met BAAI/bge-m3:

- de concrete naam en omschrijving van het beroep;
- taaknamen én beschikbare taakbeschrijvingen;
- beschikbare kennis- en vaardigheidslabels;
- officiële SBI-titels en opgenomen activiteiten;
- bij een vijf-cijferige eindcode ook de titel van de bovenliggende klasse.

De naam/omschrijvingvector telt voor 80% mee, het volledige document met
kenmerklabels voor 10% en het gemiddelde van de taakbeschrijvingen voor 10%.
Optionele taken wegen binnen dat gemiddelde 0,4; overige aangeleverde taken 1.
Zonder taakbeschrijvingen blijft de bestaande weging 85%/15% van toepassing.
De gewogen vector wordt genormaliseerd. De gewichten zijn pragmatisch en niet
op een onafhankelijke expertset geoptimaliseerd. Generieke taken en onvolkomenheden
in de bron kunnen de uitkomst nog beïnvloeden.

Dit is betekenisgerichte tekstvergelijking, geen selectie op alleen gedeelde
woorden. Herkenbare kernwoorden worden als leeswijzer getoond, niet als basis voor de
koppeling. Ze komen uit de genoemde bedrijfsactiviteit en bestaande brontermen.
De omschrijving begint met een hoofdletter en toont een volledige activiteit,
zonder midden in een zin af te kappen. De volledige officiële tekst blijft
onder de gezamenlijke bronuitleg beschikbaar. De tekstscore wordt daar uitsluitend
als score getoond, nooit als kans of percentage werkenden.

### Uitsluitingen

De officiële uitsluitingen van de eindcode en eventueel de bovenliggende
viercijferige klasse worden met hetzelfde model gecodeerd. Bij een positieve
score boven de werkdrempel 0,65 én een uitsluitingsscore die hoogstens 0,02 lager
is dan die positieve score, gaat het paar naar `exclusion_reviews.csv`.
Het wordt niet als semantisch branchevoorstel geselecteerd totdat het inhoudelijk
is beoordeeld. Dit is een conservatieve signalering: het is geen bewijs dat een
koppeling fout is of een beroep niet binnen die branche voorkomt.

Een ESCO-versievoorstel op exact dezelfde concrete beroeps-URI en SBI-code krijgt
eveneens een controlemarkering. Een voorstel dat alleen via zo'n gemarkeerde
ESCO-route beschikbaar is, verschijnt niet in de compacte hoofdlijst. De Europese
bronroute en de reden blijven onder ‘Bronnen en koppelingen’ bewaard. Er wordt
niet aangenomen dat een signaal voor één vijf-cijferige subklasse automatisch
alle activiteiten van de viercijferige ouder uitsluit.

### Inhoudelijke aansluiting, ondersteuning en statistiek

Een inhoudelijke aansluiting wordt als **voorstel** gepresenteerd; er wordt geen
expertbevestiging verzonnen. De bronstatus en het soort verband zijn afzonderlijke
velden. Bestaande, eventueel expliciet vastgelegde ondersteunende inhoudelijke
relaties kunnen als `mogelijke_ondersteuning` worden gepresenteerd.

Voor reeds bestaande CBS-groepsaanwijzingen wordt een beperkte **rolhypothese**
bewaard voor ICT-functies buiten ICT-hoofdactiviteiten, accountancy buiten de
accountancybranche en HR buiten de bijbehorende dienstverleningsactiviteiten.
Deze hypothese ontstaat alleen bij een al aanwezige statistische aanwijzing;
ze maakt geen nieuwe sectorrelatie en wordt niet naar de inhoudelijke lijst
verplaatst. De onderzoeksadapter bewaart dit als statistische aanwijzing met een mogelijke ondersteunende rol; het wordt niet op de beroepspagina getoond.
Andere functies worden niet alsnog als ondersteunend geclassificeerd om dekking
te bereiken. Lage of ontbrekende tekstovereenkomst bewijst geen afwezigheid.

## Officiële sectorbeschrijvingen en versies

De SBI-teksten zijn afkomstig uit de lokale conversie van de officiële toelichting
SBI 2008 versie 2018 update 2022. Deze conversie is niet volledig handmatig tegen
iedere pdf-pagina gevalideerd. Bronbestand, code, passages en modelversie blijven
herleidbaar. Tekstvensters worden op modeltokens gecontroleerd; er wordt niet
ongemerkt afgekapt en de embeddings worden met inhoud-/versiesleutels gecached.

De Europese bron bevat gepubliceerde NACE-titels en de officiële ESCO–NACE-route.
Voor Nederlandse activiteiten worden de SBI-beschrijvingen en uitsluitingen gebruikt.
De volledige NACE Rev. 2.1-toelichting is niet apart als nieuw tekstcorpus ingelezen;
de officiële crosswalk is hier een afzonderlijke bron, geen eigen NACE-tekstmodel.
Zie [ESCO–NACE](ESCO_NACE.md) voor de gecontroleerde code-/sectieaansluiting,
versievertaling en beperkingen door nationale uitzonderingen. Geen conversie
wordt als gemeten of volledig eenduidig voorgesteld.

Identieke concrete beroeps-URI, SBI-code en gelijkwaardige bekende SBI2008-editie
worden in de presentatie samengevoegd. Alle bijbehorende bronrelaties blijven
beschikbaar. Verschillende classificatieversies blijven aparte records.

## Landelijke cijfers

De [CBS-route](CBS_CONTEXT.md) blijft beschikbaar op het daadwerkelijk gepubliceerde
SBI- en BRC-niveau. Er worden geen detailcodes uit een sectie afgeleid. Alleen een
gepubliceerde sectorwaarde en het gepubliceerde totaal voor dezelfde BRC-code en
hetzelfde jaar mogen een sectoraandeel in vacatures opleveren. Onbekende waarden
worden niet als nul behandeld; overlappingen worden niet bij elkaar opgeteld.

Historische werknemersaandelen uit 2013–2014 blijven uitsluitend achtergrond.
Een eventuele ondersteunende rol is mogelijk, niet waargenomen voor het concrete
beroep. De landelijke lijst blijft in de onderzoeksgegevens bewaard en wordt niet op de
beroepspagina getoond, omdat de brede groepsaanwijzingen verwarrend kunnen zijn.
Er zijn in deze bronset geen aanvullende rechtstreeks gemeten concrete ISCO- of
NACE-vacatureaandelen gevonden; de ESCO–NACE-koppeling is geen vacaturestatistiek.

## Compacte presentatie en GitHub Pages

De sectie heet **Beroep en bedrijfsactiviteiten**. Standaard staan maximaal vijf
inhoudelijk verwante activiteiten open, in compacte regels met officiële naam,
SBI-code, volledige activiteitomschrijving en herkenbare kernwoorden. De tekstgrootte
sluit aan op de werkzaamheden elders op de beroepspagina. De selectie
heeft geen quotum: ontbrekende koppelingen worden niet aangevuld. Alle inhoudelijke
koppelingen, kernwoorden, uitsluitingen, bronversies en bronscores staan
in precies één gezamenlijk onderdeel **Bronnen en koppelingen**. Er zijn geen
geneste uitklapmenu's. Overige beroepsonderdelen en de huisstijl blijven behouden.

De verplichte afbakening is letterlijk opgenomen:

> De koppeling is gebaseerd op overeenkomsten tussen de werkzaamheden van een beroep en de hoofdactiviteiten van bedrijven. Een beroep kan ook voorkomen bij bedrijven met andere hoofdactiviteiten. De getoonde bedrijfsactiviteiten geven daarom geen volledig beeld van waar mensen met dit beroep werken.

De pagina gebruikt vooraf gegenereerde JSON, native HTML-details en bestaande
React/CSS. Er is geen server-, model- of netwerkverzoek naar een classificatiedienst
nodig bij het openen van een beroepspagina. De statische GitHub Pages-build blijft
het bestaande uitvoerpad gebruiken.

## Berekende resultaten bij deze wijziging

De bijgewerkte inhoudelijke run verwerkt 3.387 concrete beroepen en 934
SBI-eindcodes en levert 6.656 voorstellen voor 2.772 beroepen op. Voor 615
beroepen blijft een inhoudelijke koppeling onbekend. Er zijn 642 combinaties
apart gezet vanwege mogelijke aansluiting bij uitsluitingsteksten. Dit zijn
geen 642 bewezen fouten. De getallen zeggen iets over dekking en selectie,
niet over de inhoudelijke nauwkeurigheid; die vraagt vakexpertbeoordeling.

Herhalen:

```sh
HF_HOME="$PWD/data/processed/models/huggingface" \
  .venv-isco-sbi/bin/python -m research.pipeline.imports.occupation_sbi_semantic --device mps
.venv/bin/python -m research.pipeline.imports.cbs_isco_context
.venv/bin/python -m research.pipeline.imports.esco_nace_sectors
.venv/bin/python -m research.pipeline.imports.build_atlas
npm --prefix website test
npm --prefix website run build:pages
```

Gebruik `--device cpu` waar geen MPS beschikbaar is. De extra regio-voorbereiding
staat in [Regionale werkgelegenheid](REGIONALE_WERKGELEGENHEID.md). Er zijn nog
geen Friese SBI-aantallen geïmporteerd of naar ISCO verdeeld.

## Verificatie en actuele presentatie

De Python-suite controleert de bronkoppelingen, uitsluitingen, versieroutes en de
regionale datastructuur. Webtests bewaken onder meer de compacte weergave,
volledige zinnen met hoofdletters, kernwoorden, bronbehoud en één gezamenlijk
uitklaponderdeel. De statische build controleert de GitHub Pages-routes en het
publicatieregister. De modelrun is offline herhaald met uitsluitend gecachte
embeddings; bronrangen en de gescheiden controlelijst zijn gecontroleerd.

De beroepspagina toont geen vacaturecijfers, ook niet in de gezamenlijke
bronuitleg. De oorspronkelijke onderzoeksgegevens blijven beschikbaar. Het
hoofdlabel is ‘Inhoudelijke aansluiting’, zonder de toevoeging ‘· voorstel’.
Kernwoorden staan zowel bij de activiteiten als onder ‘Bronnen en koppelingen’.
Een browserpreview was niet beschikbaar; de component is via serverrendering,
regressietests, typecontrole en de statische build gecontroleerd. Inhoudelijke
vakexpertvalidatie blijft een afzonderlijke onderzoeksstap.
