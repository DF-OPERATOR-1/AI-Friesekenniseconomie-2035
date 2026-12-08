# SBI-koppelregels

Deze map bevat de regels voor beredeneerde SBI-voorstellen bij concrete beroepen.
Het zijn te beoordelen voorstellen, geen officiële ISCO–SBI-crosswalk.

| Bestand | Inhoud |
| --- | --- |
| `sbi_beroepsfamilies.tsv` | Routes per ISCO-beroepsfamilie |
| `sbi_functiespecificaties.tsv` | Uitzonderingen per functie en specialisme |
| `sbi_winkelassortimenten.tsv` | Branchekeuze op basis van winkelassortiment |
| `sbi_beroep_aanvullingen.json` | Afzonderlijk onderbouwde aanvullingen, waaronder Data scientist |
| `sbi2008_secties.json` | Namen van de SBI 2008-secties |

De aangeleverde toelichting staat lokaal onder
`data/raw/cbs/sbi2008/SBI_2008_update_2022_toelichting.md`.
Berekende kandidaten en Excel-overzichten horen in `data/processed/arbeidsmarkt/`.
De centrale paden staan in `research/pipeline/imports/sbi_paths.py`.

Zie de [werkwijze en bronverantwoording](../../../research/arbeidsmarkt/README.md)
voor het uitvoeren van imports, controles en de websitebuild.
