# Werkenden in Fryslân

Deze drie aangeleverde CSV-bestanden bevatten geaggregeerde cijfers uit eigen
berekeningen van DataFryslân op basis van CBS-microdata. Het gaat om mensen die
in Fryslân wonen en werken, ingedeeld naar SBI 2008:

- `leeftijdsopbouw_per_sbi_aantal.csv`: aantallen werkenden per leeftijdsgroep, 2018–2025
- `leeftijdsopbouw_per_sbi_uren.csv`: contracturen per leeftijdsgroep, 2018–2025
- `uitstroom_tot_2035_frl.csv`: verwachte uitstroom in 2035

Dit zijn de ongewijzigde, voor publicatie vrijgegeven sectoraggregaten, geen
persoonsbestanden. Afgeschermde waarden en samengevoegde SBI-groepen blijven behouden.
De bestanden horen in Git, zodat GitHub Actions ze zonder lokale bronmappen kan lezen.

`research.pipeline.imports.microcbs_employment` leest deze map. De atlasbuild maakt
hieruit de websitegegevens en kopieert de toegestane downloads naar
`website/public/data/research/`. De openbare downloadnamen blijven gelijk.
Publicatietoestemming en toegestane formaten staan in
`data/published/publication_manifest.json`.
