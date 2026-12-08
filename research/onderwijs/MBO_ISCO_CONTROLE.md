# Mbo-opleidingen en ISCO-08

## Afbakening

De publicatie gebruikt één inhoudelijke selectie voor opleiding → beroep,
beroep → opleiding, de zoekfunctie en Toekomst 2035. De opleiding–beroeprelatie
is door DataFryslân samengesteld. Het is geen gemeten verdeling van
schoolverlaters en geen bewijs van toegang tot een gereglementeerd beroep.

## Bronnen en onderscheid tussen relaties

- Aangeleverde CompetentNL-opleidingsbeschrijvingen en competenties:
  `data/raw/competentnl/mbo.csv`.
- CompetentNL-beroepen, werkzaamheden, vaardigheden, kennisgebieden en expliciete
  ISCO-codes: de bijbehorende CSV-bestanden in dezelfde map.
- ESCO v1.2.1: Nederlandstalige beroepsbeschrijvingen, competenties en de
  bronrelatie naar ISCO-08. Alle hiërarchieroutes worden door de bestaande
  bronlezer gecontroleerd. De opleiding–ESCO-relatie is een eigen vergelijking,
  niet een door ESCO geleverde opleidingencrosswalk.
- SBB-koppeltabellen per schooljaar en het gecontroleerde CREBO-register:
  opleidingscode, kwalificatiecode en niveau. Een SBB-kwalificatienaam is
  op zichzelf geen ISCO-code.
- De gedeeltelijke TNO-vaardighedenmapping naar ESCO, gebruikt in de bestaande
  inhoudelijke modelvergelijking. Een vaardigheidsrelatie bewijst op zichzelf
  geen beroepsovereenkomst.

Uitleg van de primaire bronnen:
[SBB kwalificatiedossiers](https://www.s-bb.nl/onderwijs/kwalificatiestructuur/kwalificatiedossier),
[CompetentNL](https://www.competentnl.nl/),
[ESCO beroepsclassificatie](https://esco.ec.europa.eu/en/classification/occupation-main),
[TNO vaardighedenmapping](https://publications.tno.nl/publication/34645227/Jd08KjsX/competentNL-2025-vaardigheden-bijl1.pdf).

## Uitgevoerde controle

`python -m research.pipeline.imports.mbo_link_validation` controleert alle 438
inhoudelijk beschreven bronopleidingen en 26.280 bewaarde modelkandidaten.
Bronbestanden moeten overeenkomen met de vastgelegde SHA-256-waarden. Bij een
wijziging stopt de export, zodat oude tekstvergelijkingen niet met nieuwe
broninhoud worden gecombineerd.

Voor modelvoorstellen worden werkzaamheden en beschrijvingen afzonderlijk
getoetst aan de bestaande sterke-werkzaamhedendrempels (0,78 en 0,72), naast de
bestaande totaalscore, rol- en kwalificatiecontroles. Die getallen zijn
selectiedrempels, geen onafhankelijk gevalideerde nauwkeurigheid of kansen.
Daarbovenop staat een brongebonden beoordeling van werkcontext en beroepsrol.
Een hoge tekstscore alleen volstaat dus niet. Voorbeelden van geweigerde
routes: doktersassistent → ziekenhuisapotheker, retailmedewerker → winkelmanager
en autoschadehersteller → garagebedrijfsmanager.

De zoekronde doorzoekt alle 3.294 CompetentNL-beroepen, dus niet uitsluitend
beroepen in de ESCO-top-60. Zij gebruikt naam, beschrijving en gekoppelde taken
als zoekingangen. De gevonden kandidaten zijn geen automatische koppelingen.
Deze verkenning is reproduceerbaar met
`python -m research.pipeline.imports.mbo_content_candidates`.

Alle 438 beschreven bronopleidingen hebben een vastgelegde uitkomst. Voor 408
opleidingen zijn 431 concrete opleiding–beroeprelaties brongebonden inhoudelijk
beoordeeld. Voor de overige opleidingen is vastgelegd welke bestaande route
nog bruikbaar is of waarom de bron niet voldoende specifiek is. Voorstellen
met een onderbouwde inhoudelijke beoordeling vervangen de modelvoorstellen
voor dezelfde opleiding; de oorspronkelijke scores blijven bewaard. De volledige bronpassages, specifieke
beroeps-URI, ISCO-code en korte motivering staan in
`data/mappings/mbo_inhoudelijke_beoordelingen.json`. Naamovereenkomst diende
als zoekingang; de werkzaamheden en werkcontext bepalen de keuze. Zo worden
onder meer verpleegkundige (3221), glaszetter, apothekersassistent en
researchinstrumentmaker via hun eigen CompetentNL-beroep ontsloten. Ook de
verkoop- en relatiebeheertaken van Junior accountmanager zijn beoordeeld;
de aansluiting op ISCO 3322 wordt via kwalificatie b0896 tevens bij de oudere
codes 25132 en 93802 gebruikt. Een gelijknamig ESCO-beroep met code 1420
(winkelmanagement) wordt hierdoor niet automatisch overgenomen.

Bestaande brongebonden assistentbeoordelingen blijven afzonderlijk herkenbaar.
Een oude CBS-groepsnaam zonder inhoudelijke onderbouwing is onvoldoende.
Een doorgroeifunctie blijft in de onderbouwing als zodanig beschreven.

Aanvullend zijn de SBB-certificaatsupplementen voor Allround kapper (25399)
en Manager/ondernemer horeca (25184) opgehaald en inhoudelijk vergeleken met
CompetentNL. PDF, tekstextractie, URL en bronhash zijn lokaal vastgelegd.
Een beschikbaar oud opleidingsnummer wordt hierdoor niet automatisch als een
identieke vernieuwde kwalificatie behandeld.

Oudere codes worden uitsluitend overbrugd via gecontroleerde codefamilies
met dezelfde SBB-kwalificatie en hetzelfde opleidingsniveau. Bovendien moet de
kwalificatie voorkomen in de koppeltabel van het getoonde schooljaar. Dit geldt ook voor landelijke
scenario-opleidingen buiten de Friese selectie; alle vijf SBB-cohorttabellen
worden op hun bestaande bronhash gecontroleerd. Een
gelijke opleidingsnaam is geen grond voor zo’n overbrugging. Diploma- en
aantallencijfers worden hierdoor niet aangepast of dubbelgeteld.

## Herhaalbaarheid en grenzen

De volledige kandidaatcontrole en de brongebonden inhoudelijke beoordelingen
zijn geautomatiseerd respectievelijk door de assistent uitgevoerd. Er is geen
onafhankelijke menselijke referentieset; precisie en recall zijn daarom niet
als gevalideerde kwaliteit gepubliceerd. Ook de beschikbare beschrijvingen
dekken niet alle oude of nieuwe opleidingscodes. Een ontbrekende koppeling
blijft onbekend en betekent niet dat het beroep niet mogelijk is.

Het rapport bevat de dekking voor iedere websiteopleiding en alle specifieke
CompetentNL-beroepen, naast de bronbeoordelingen en geweigerde modelroutes.
Het reproduceerbare rapport staat in
`data/processed/controles/mbo_isco_broncontrole.json`. De website toont voor de
geselecteerde relaties ‘Inhoudelijke aansluiting’ en bronvermelding, in plaats
van een algemene melding dat alles nog gecontroleerd moet worden.
Oorspronkelijke modellen, CSV-bestanden, scores en afgewezen voorstellen blijven
behouden. Voor hbo en wo blijft de route via de Studiekeuzedatabase ongewijzigd.
