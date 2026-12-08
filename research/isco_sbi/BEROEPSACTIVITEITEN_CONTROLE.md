# Controle van beroeps- en bedrijfsactiviteitskoppelingen

Datum: 7 december 2026

## Bevindingen

De beroepenpagina controleerde inhoudelijke tekstvoorstellen strenger dan de omgekeerde koppeling bij Werkenden in Fryslân en de scenarioselectie. Die routes accepteerden ook voorstellen zonder voldoende tekstcontext. Alle routes gebruiken nu `relevantActivityRows` met dezelfde controles voor tekstcontext, modeldrempel, SBI-versie, uitsluitingen en vastgelegde inhoudelijke beoordelingen.

Data scientist heeft in CompetentNL ISCO 2120; deze classificatie blijft behouden. ESCO gebruikt voor het gelijknamige beroep ISCO 2511. De Europese SBI-kandidaten veranderen de oorspronkelijke ISCO-code niet.

De tekstmatch met SBI 5812 (Databanken) scoorde 0,689 bij een drempel van 0,65. Die overeenkomst maakt verwerking en modellering van data nog niet tot het samenstellen en beschikbaar stellen van databanken als bedrijfsactiviteit. Deze kandidaat is als ondersteunend beoordeeld en wordt niet als directe aansluiting getoond. Ook computerbeheer (6203), afkomstig uit een brede NACE-vertaling naar zowel consultancy als beheer, is voor deze beroepsomschrijving onvoldoende onderbouwd als directe aansluiting. De oorspronkelijke voorstellen en hun beoordeling blijven in `profiles.json` bewaard; de beoordelingen zijn reproduceerbaar vastgelegd in `data/mappings/sbi/occupation_activity_reviews.json`.

De overgebleven mogelijke aansluitingen zijn softwareontwikkeling (6201) en IT-advisering (6202). Er zijn geen nieuwe branchekoppelingen toegevoegd. Fotografie (74201–74203) komt in de huidige bronvoorstellen voor dit specifieke beroep niet voor en levert ook via de omgekeerde selectie geen match op. Die waarneming kan met deze bronversie niet worden gereproduceerd.

Een cijferregel uit een samengevoegde CSV-groep zegt niet dat elk groepslid bij het beroep aansluit. De aansluiting wordt uitsluitend bepaald door de daadwerkelijk overlappende SBI-code; de cijfers blijven gelden voor de hele oorspronkelijke groep. Sommige oorspronkelijke CSV-omschrijvingen noemen SBI 2025, hoewel de aangeleverde bestanden volgens de bronverantwoording SBI 2008 gebruiken. Deze omschrijvingen zijn niet gebruikt als nieuwe inhoudelijke beroepskoppeling en niet stilzwijgend aangepast. De numerieke codes worden gekoppeld aan de vastgelegde SBI-2008-catalogus.

## Controle

De regressiecontrole gebruikt alle 436 gepubliceerde ISCO-profielen. De 7.687 geselecteerde beroepsactiviteitsparen sluiten in beide richtingen op elkaar aan. De 4.563 combinaties van ISCO en oorspronkelijke CSV-populatie bewaren de originele codeverzameling voor aantallen en uitstroom. De gehele CSV-bronregel blijft intact: geen verdeling over groepsleden of beroepen en geen vervanging van ontbrekende cijfers door nul.

Machineleesbaar verslag: `occupation_activity_consistency_report.json`.

Deze controle bevestigt de consistentie van de selectie en bronpopulaties. Zij is geen inhoudelijke vakexpertvalidatie van alle modelvoorstellen. De resterende tekstmatches en classificatiekoppelingen blijven mogelijke aansluitingen; een gedeelde selectieregel maakt een tekstscore niet tot bewezen beroepsverdeling.
