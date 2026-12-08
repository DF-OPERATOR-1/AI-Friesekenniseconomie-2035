# Bedrijfsactiviteiten op de beroepenpagina

De weergave bevat één tabel, opgebouwd vanuit de oorspronkelijke CSV-bronregels.
Afzonderlijke en samengevoegde regels staan bij elkaar. Er worden geen fictieve
regels voor individuele leden van een bronaggregaat toegevoegd en er is geen
tweede tabel voor samengevoegde activiteiten.

## Beroepskoppeling en bronselectie

Het bij Werkzaamheden gekozen concrete beroep bepaalt welke bestaande SBI-voorstellen
worden gebruikt. Zonder gekozen beroep wordt geen groepsbrede lijst als lijst voor
een specifiek beroep getoond. ISCO-08 blijft de centrale indeling.

De bestaande tekstvoorstellen, ESCO/NACE-routes, versies en BRC-onderzoekgegevens
blijven bewaard. Een tekstvoorstel heeft beide broncontexten nodig. Voor embeddings
moeten score en brongebonden grens aanwezig zijn en moet de grens worden gehaald.
Trefwoordvoorstellen en voorstellen met een openstaande uitsluitingscontrole worden
niet als tekstmatch weergegeven. Europese routes blijven mogelijke versievertalingen:
naamovereenkomst bewijst geen beroepsidentiteit en een Europese code bewijst geen
Nederlandse vijfde digit. BRC-verhoudingen worden niet als beroepsaandelen gebruikt.

Bij overlap tussen een breed en een specifieker voorstel krijgt het specifiekere
voorstel voorrang. Vanuit deze voorstellen worden passende CSV-regels geselecteerd.
Een CSV-code onder een bredere gekoppelde activiteit wordt niet als nieuw inhoudelijk
gevalideerde nationale subklasse gepresenteerd. De tabel vermeldt daarom expliciet
via welke SBI-activiteit de aansluiting is gevonden.

De ESCO/NACE-audit onderzoekt 3.387 beroepsrecords, 6.656 tekstvoorstellen en 1.305
Europese SBI-doelen. Zie `ESCO_NACE_VALIDATIE.md` en de bijbehorende CSV-/JSON-audits
voor brondekking, versieverschillen en openstaande controles. Dit is geen volledige
inhoudelijke beoordeling van iedere beroepskoppeling door een beroepsdeskundige.

## Eén rij per oorspronkelijke bronpopulatie

Een tabelrij behoudt de oorspronkelijke broncode, bronbeschrijving, leden en waarden.
De volledige groepsnaam blijft beschikbaar; lange opsommingen staan bij de
bijbehorende SBI-codes. Iedere oorspronkelijke bronregel wordt één keer verwerkt.

Werkenden en uitstroom worden alleen op dezelfde rij getoond als de volledige,
gesorteerde lijsten oorspronkelijke SBI-codes gelijk zijn. Een identieke broncode
of groepsnaam is onvoldoende. Verschillende ledenlijsten krijgen afzonderlijke
rijen in dezelfde tabel. Bij meerdere broncodes voor dezelfde populatie worden
beide broncodes vermeld. Cijfers worden niet over losse codes verdeeld.

De tabel laat cijfers per bronpopulatie zien, zonder een totaal voor het beroep te
berekenen. De cijfers omvatten alle beroepen binnen de bronregel. Werkenden zijn
personen die in Fryslân wonen en werken, met de werkregio geselecteerd via de
gemeente van de hoofdvestiging (GEMVHJJJ). Nevenactiviteiten, afzonderlijke
werkvestigingen en de precieze bedrijfseenheid worden niet uit de koppeling afgeleid.

## Rechtstreekse CSV-controle

De import koppelt de aantallen- en urenbestanden op jaar, aggregatiecode en de
oorspronkelijke SBI-codes. De resultaatbestanden gebruiken SBI 2008. De brondefinitie
is verwachte uitstroom in 2035; de tabel maakt hiervan geen jaarlijkse of cumulatieve
reeks.

De regressiecontrole `test_every_2025_population_and_forecast_cell_matches_original_csv`
controleert alle 555 bronregels voor werkenden in 2025 en alle 497 uitstroomregels
tegen de oorspronkelijke bestanden. Dit omvat broncode, beschrijving, alle vier
leeftijdscellen, contracturen, uitstroom en verlies aan contracturen. De uren worden
in deze tabel niet getoond, maar de oorspronkelijke koppeling en waarden blijven
in de data behouden.

Nul blijft nul; `<10` blijft afgeschermd. Bij een totaal met afgeschermde leeftijdscellen
blijven onder- en bovengrens behouden. Ontbrekende cijfers blijven onbekend en worden
niet als nul ingevuld. Er is geen fictieve individuele CSV-regel voor een groepslid.
De actuele bronbestanden bevatten binnen ieder meetbestand geen overlappende
originele SBI-codes. Eventuele overlappende records worden niet tot een numeriek
totaal opgeteld.

## Controleerbaarheid

De methodologische toelichting staat bij `methodologie-beroepsactiviteiten`.
De link onder de tabel verwijst daarheen. De reeds gepubliceerde
`data/atlas/profiles.json` bewaart de onderbouwing per beroepskoppeling, waaronder
bronteksten, score, model, versie, uitsluitingscontrole en Europese routes.
Geen oorspronkelijke CSV of classificatiekoppeling is verwijderd.
