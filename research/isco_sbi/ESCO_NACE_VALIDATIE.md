# Vergelijking van de volledige analyse met ESCO/NACE

De ESCO/NACE-tabel is voor alle 3.387 beschikbare beroepsrecords onderzocht:
CompetentNL plus ESCO-aanvullingen waar een ISCO-groep geen CompetentNL-inhoud had.
De bestaande ISCO-08-indeling blijft leidend. De controle heeft de bestaande
tekstvoorstellen niet automatisch goedgekeurd, afgekeurd of uitgebreid.

## Brondekking

| Uitkomst per beroep | Aantal |
| --- | ---: |
| ESCO/NACE-route beschikbaar | 488 |
| Geen gelijke ESCO-voorkeurstitel gevonden | 2.898 |
| Meerdere naamgelijke ESCO-kandidaten | 1 |
| Totaal onderzocht | 3.387 |

Van de 488 beroepen hebben 93 een directe ESCO-identificatie. De overige 395
zijn naamgelijke CompetentNL–ESCO-kandidaten: dezelfde naam bewijst geen
identieke werkzaamheden of beroepsafbakening. Voor alle niet-gekoppelde beroepen
is de reden vastgelegd. Er zijn geen ontbrekende routes aangevuld op basis van
een brede ISCO-groep of een willekeurige naamkeuze.

## Vergelijking met alle tekstvoorstellen

Alle 6.656 tekstvoorstellen zijn vergeleken met de Europese bronroutes voor
hetzelfde oorspronkelijke beroep binnen dezelfde ISCO-groep.

| Uitkomst per tekstvoorstel | Aantal |
| --- | ---: |
| Dezelfde SBI-code | 150 |
| Overlap tussen bovenliggende en onderliggende SBI-codes | 181 |
| Andere bedrijfsactiviteiten in de Europese route | 583 |
| Alleen een brede sector, geen numerieke SBI-codevergelijking | 4 |
| Geen vergelijkbare Europese bronroute | 5.738 |
| Totaal onderzocht | 6.656 |

Dezelfde code is bronovereenkomst, geen volledige inhoudelijke validatie.
Hiërarchie-overlap onderbouwt geen nationale vijfde digit. Andere activiteiten
of een ontbrekende bronroute betekenen niet dat het beroep niet voorkomt in de
bedrijfsactiviteit uit het tekstvoorstel. Er worden geen percentages werkenden
of kansen op werk aan deze uitkomsten ontleend.

## Versies, beroepsidentiteit en uitsluitingen

De 660 ESCO/NACE-voorstellen leveren 1.305 mogelijke SBI-doelen op. Alle doelen
zijn gecontroleerd op een bestaande SBI 2008-code of sectie. De oorspronkelijke
bronbestanden worden gecontroleerd met SHA-256. De route volgt NACE Rev. 2.1 via
de SBI 2025-structuur en de CBS-versietabel naar SBI 2008. Uit de Europese
indeling wordt geen Nederlandse vijfde digit afgeleid.

De crosswalk gebruikt ESCO 1.2 (metadata), de beroepenexport ESCO 1.2.1. Dit
versieverschil blijft vermeld. Er zijn 200 doelregels waarbij de ESCO-ISCO-code
van de oorspronkelijke ISCO-code verschilt. De oorspronkelijke indeling wordt
niet vervangen. Bij 36 doelregels is een openstaande uitsluitingscontrole op
hetzelfde of een overlappend SBI-niveau gevonden. Ook deze markering blijft
zichtbaar in de analyse; de audit keurt geen kandidaat inhoudelijk goed.

## Bestanden en reproduceerbaarheid

Uitvoer in `data/processed/esco_nace_sectors/`:

- `occupation_coverage.csv`: alle beroepsrecords, inclusief ontbrekende en ambigue routes
- `semantic_crosswalk_comparison.csv`: vergelijking voor elk tekstvoorstel
- `crosswalk_validation.csv`: controle van ieder Europees SBI-doel, met beroepsidentiteit en uitsluitingsmarkeringen
- `validation_report.json`: totalen, interpretatie en hashes van tekstkandidaten en uitsluitingscontroles
- `report.json`: bronversies, bronhashes en samenvatting van de volledige controle

Opnieuw uitvoeren:

```sh
.venv/bin/python -m research.pipeline.imports.esco_nace_sectors
```

De bronlocaties en verwachte hashes staan in `research/isco_sbi/esco_nace_sources.json`.
De website beschrijft de volledige bronvergelijking en vermeldt CompetentNL,
CBS, ESCO en de ESCO/NACE-koppeltabel bij de methode. Dit blijft een controle
met de beschikbare bronroutes, geen claim dat iedere koppeling door een
beroepsdeskundige is gevalideerd.
