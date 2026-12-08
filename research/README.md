# Research

Onderzoekscode staat hier; brondata en resultaten staan centraal onder `data/`.

| Map                   | Inhoud                                                        |
| --------------------- | ------------------------------------------------------------- |
| `ai_exposure/`        | Bestaande ISCO–AIOE-berekening                                |
| `ai_complementarity/` | Reconstructie complementariteit en C-AIOE                     |
| `arbeidsmarkt/`      | SBI–ISCO-methodiek en bronverantwoording                    |
| `onderwijs/`          | DUO-bronselectie en omzetting                                 |
| `pipeline/`           | Imports, beroepsinhoud en publicatiecontroles voor de website |

Voer scripts uit vanuit de repositoryroot. `pipeline` gebruikt Python-modules:
`python3 -m research.pipeline.imports.build_atlas`.

## Methode en bronverantwoording

De lokale methodedocumentatie onder `docs/methodology/` blijft buiten Git.
De README per onderwerp begint met een korte werkwijze en verwijst naar de
gebruikte bronnen. Daaronder staan de exacte rekenregels en uitvoercommando’s.

## Arbeidsmarkt en SBI

De [werkwijze voor SBI–ISCO-koppelingen](arbeidsmarkt/README.md) beschrijft de
bronnen, beredeneerde regels, onderzoeksuitvoer en websiteweergave.

## Offline websitebuild in CI

Installeer `requirements-ci.txt` voor de publicatiebuild en tests. Voer alle
Python-tests uit met `python3 -m pytest tests -q`; dit voert ook de unittest-klassen uit. `requests`
is ook nodig voor de CBS-bronlezer en de tests van de API-paginering.
De publicatiebuild downloadt geen bronnen en traint geen modellen.

Oorspronkelijke bronnen onder `data/raw/` blijven lokaal. De build gebruikt bij
ontbrekende bronnen de vastgelegde SBI-catalogus
`data/processed/sbi2008_catalogus.json.gz` en de gecontroleerde mbo-relaties in
`data/processed/mbo_isco_gecontroleerd.json.gz`. Deze bevatten de bronverwijzingen,
onderbouwing en integriteitscontroles. De mbo-snapshot controleert ook de hashes
van de gebruikte koppelregels en verwerkte invoer. Gewijzigde invoer of onbekende
opleidingsjaren vereisen een vernieuwde snapshot; de build voegt geen koppelingen toe.

Vernieuw de mbo-publicatiesnapshot na een inhoudelijke wijziging vanuit de
volledige lokale bronset:

```sh
python3 -c 'from pathlib import Path; from research.pipeline.imports.mbo_link_validation import refresh_mbo_snapshot; print(refresh_mbo_snapshot(Path.cwd()))'
```

De lokale broncontroles blijven actief wanneer de oorspronkelijke bronnen aanwezig
zijn. De offline tests controleren de gepubliceerde relaties en het afwijzen van
verouderde invoer. De SBI-snapshot is een ongewijzigde uitvoer van `parse_sbi` op
de CBS-toelichting; de oorspronkelijke bronhash is erin opgenomen.
