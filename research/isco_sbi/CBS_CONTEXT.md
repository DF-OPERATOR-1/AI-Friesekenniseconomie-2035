# Aanvullende groepsaanwijzingen uit CBS en bijlage 2

Deze route is uitsluitend bedoeld voor onderzoek en broncontrole. De gegevens
worden niet naar de beroepspagina geëxporteerd. De website gebruikt inhoudelijke
branchekoppelingen en de aanvullende ESCO–NACE-route. De hier bewaarde
CBS-aanwijzingen zijn geen bevestigde relaties voor een concreet beroep.

## Bronnen en uitvoering

- CBS-snapshot 85081NED: oorspronkelijke SBI-code × BRC-code × jaar.
- `data/raw/cbs/brc2014/beroepenindeling-roacbs-2014.pdf`, bijlage 2, pagina 20–41: ISCO-aantallen en
  aandelen binnen BRC-groepen, EBB 2013 kwartaal 2 tot en met 2014 kwartaal 1.
- `data/mappings/isco2008_brc2014.csv`: classificatiecontrole voor ISCO en de
  BRC-groep, het BRC-segment en de BRC-klasse.

```sh
.venv/bin/python -m research.pipeline.imports.cbs_isco_context
```

De opdracht heeft `pdftotext` uit Poppler nodig. De websitebuild is niet afhankelijk
van deze CSV-uitvoer, de pdf of Poppler. De
CBS-snapshot wordt via de bestaande SHA256-controle gelezen. Het uitvoerrapport
bewaart de hashes van de pdf, het schakelschema en de CBS-bestanden.

## Methodiek

1. Lees alle 588 unieke ISCO-regels uit bijlage 2, inclusief de nationale
   vangnetcodes. Controleer de 114 BRC-groepen tegen het lokale schakelschema.
2. Bewaar de oorspronkelijk gedrukte aantallen en percentages als brontekst,
   inclusief `*` en afgeronde nullen.
3. Verbind een positieve CBS-vacaturewaarneming uitsluitend met de
   ISCO-categorieën die volgens de bijlage en het schema in de gemeten BRC-code
   vallen. Null, nul en ongeldige vacaturewaarden leveren geen aanwijzing.
4. Bewaar de oorspronkelijke afzonderlijke SBI-code: een sectie blijft een
   sectie, een divisie blijft een divisie en een gepubliceerde groep blijft een
   groep. Totalen en SBI-bereiken worden niet uitgesplitst en niet weergegeven.
5. Bewaar iedere bronroute afzonderlijk, ook wanneer dezelfde sector via
   meerdere BRC-niveaus of jaren is gevonden. Overlappende routes worden niet
   opgeteld. Eén kandidaatregel per ISCO–SBI-paar verwijst naar alle bronregels.
6. Voeg historische achtergrond toe op **het exacte BRC-niveau van de
   vacaturewaarneming**. Het oorspronkelijke aandeel uit bijlage 2 gaat over
   een BRC-beroepsgroep en mag niet rechtstreeks als aandeel binnen een bredere
   klasse of een breder segment worden gepresenteerd.

Het aanvullende, benaderde aandeel wordt uitsluitend uit gedrukte cijfers
berekend: `100 × historisch ISCO-aantal / historisch totaal van de gemeten BRC-code`.
Door afronding is dit geen exact percentage. Bij `*` of een nulnoemer blijft
het aandeel onbekend. Er worden geen onderdrukte aantallen afgeleid. Een
historische afgeronde nul verwijdert geen classificatierelatie en bewijst
niet dat een beroep afwezig was.

**Voorbeeld:** ISCO 2120 telt in de pdf 5 (× 1.000) werkenden en 16% binnen
BRC-groep 0711. De CBS-vacaturewaarneming kan echter over klasse 07 gaan.
Die klasse telt in de pdf 1.178 (× 1.000). Het passende historische
achtergrondaandeel voor die bronroute is dan ongeveer 0,4%, en niet 16%.
Dit aandeel betreft de hele ISCO-categorie ‘Wiskundigen, actuarissen en
statistici’, niet uitsluitend het concrete beroep Data scientist.

## Gebruik en beperkingen

De CBS-aanwijzingen blijven afzonderlijk van inhoudelijke branchevoorstellen.
Er wordt geen gecombineerde matchscore of kans berekend. De historische
samenstelling is achtergrondinformatie en wordt niet gebruikt om vacatures
of actuele werkgelegenheid over beroepen te verdelen. Alle bronroutes en
SBI-niveaus blijven in de onderzoeksuitvoer staan; bovenliggende en
onderliggende codes mogen niet als disjuncte aantallen worden opgeteld.

De oude EBB-samenstelling kan afwijken van de huidige samenstelling en
beschrijft niet de sectorverdeling van de beroepen. De bronnen leveren
geen rechtstreeks waargenomen beroep–sectorrelatie voor een specifiek beroep.

## Uitvoer en controle

`data/processed/cbs_isco_context/` bevat:

| Bestand                   | Betekenis                                                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `historical_isco_brc.csv` | ISCO-regels verbonden met klasse, segment en groep; gedrukte bronwaarden, benaderd aandeel, status en pdf-pagina.                        |
| `candidate_context.csv`   | Unieke mogelijke groepsaanwijzingen met oorspronkelijke SBI-code, bronperioden en alle bronroutes.                                       |
| `source_evidence.csv`     | Afzonderlijke CBS-regel × ISCO-classificatieroute met bron-ID en historische achtergrond. Geen naar ISCO toegerekende vacatureaantallen. |
| `report.json`             | Methode, tellingen, beperkingen en bronhashes.                                                                                           |

De uitvoering levert **4.175 kandidaatparen**, **46.040 bronroutes**,
**540 ISCO-codes met context** en **35 afzonderlijke SBI-codes** op.
Dit zijn classificatie-aanwijzingen met vacaturecontext, geen bewezen
relaties voor 540 concrete beroepen. De onderzoeksadapter kan deze context
structureren, maar de website-export bevat geen `vacancy_sector_context`.

De tests controleren onder meer de juiste noemer per BRC-niveau,
sterretjes en nulnoemers, behoud van historische nullen, uitsluiting van
ontbrekende/nul/ongeldige vacatures, originele SBI-niveaus en bronherleidbaarheid.
Webtests controleren de gescheiden presentatie en dat een brede categorie
niet naast dezelfde diepere categorie wordt herhaald.

## Aandeel van een SBI-sector in de vacatures van een beroepsgroep

Waar zowel de sectorwaarneming als het totaal A–U voor **dezelfde BRC-code en
hetzelfde jaar** positief zijn gepubliceerd, wordt aanvullend berekend:

`sectoraandeel = 100 × vacatures (SBI, BRC, jaar) / vacatures (A–U, BRC, jaar)`.

Dit is het aandeel van die sector binnen de vacatures voor de brede BRC-groep,
niet het aandeel voor een specifiek ISCO-beroep. Het wordt niet vermenigvuldigd
met de historische werknemersaandelen. De CBS-broncijfers zijn afgerond;
daarom is het aandeel een benadering. Een ontbrekend of nul-totaal wordt niet
vervangen door de som van beschikbare sectoren, door een ander jaar of door een
ander BRC-niveau. Er worden geen ontbrekende totalen gereconstrueerd.

`source_evidence.csv` bewaart `sbi_share_of_brc_vacancies_percent`,
`share_denominator_cell` en `share_status`. Per bronroute in `candidate_context.csv`
staat de reeks `vacancy_shares`, met numerator-/denominator-broncellen. De reeks bewaart het jaar van iedere sectorwaarneming. Ontbreekt het
bijbehorende totaal, dan blijft dat aandeel onbekend. Er wordt niet ongemerkt
een ouder percentage gebruikt. De gegevens worden niet op de beroepspagina getoond.

De huidige positieve groepswaarnemingen bevatten **16 secties, 13 tweecijferige
codes en 6 driecijferige codes**. De tabel kent ook een vijfcijferige categorie
78201, maar zonder bruikbare waarnemingen voor de betreffende beroepsgroepen;
deze wordt daarom niet als groepsaanwijzing gebruikt. Een fijnere code is niet
uit een grovere code af te leiden. De semantische branchevoorstellen erboven
blijven afzonderlijk op vier of vijf cijfers staan en krijgen geen gefingeerd
CBS-percentage.

Voorbeeld: SBI 64 (bankwezen) bevat in 2025 ongeveer 5,1% van de ontstane vacatures
voor BRC-segment 081 (ICT-specialisten). Dit zegt niet dat 5,1% van de vacatures
voor softwareontwikkelaars bij banken is: die afzonderlijke verdeling is niet
waargenomen. Voor de brede groep technische beroepen, waaraan ISCO 2120 is
gekoppeld, ontbreekt het gepubliceerde totaal A–U; daar kan het aandeel niet
worden berekend.
