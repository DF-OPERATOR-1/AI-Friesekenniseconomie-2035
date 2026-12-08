# Methodiek hybride ISCO–SBI-koppeling

Deze pagina beschrijft de oorspronkelijke hybride ISCO–SBI-sectiekoppeling.
De actuele concrete beroepspagina, aanvullende uitsluitingscontrole en compacte
presentatie staan in [Beroep en bedrijfsactiviteiten](../research/isco_sbi/BEDRIJFSACTIVITEITEN.md).
De onderzoeksbestanden van de oorspronkelijke koppeling blijven behouden.


## Doel en afbakening

Deze pipeline combineert bestaande empirische CBS-context met aanvullende semantische voorstellen. ISCO beschrijft werkzaamheden van personen; SBI de economische hoofdactiviteit van een bedrijf. De relatie is many-to-many. Een overeenkomst tussen teksten is geen kans op voorkomen, aantalsraming of bewijs van afwezigheid. Er vindt geen matrix completion, supervised learning, reconstructie van CBS-cijfers of wijziging van de website plaats.

## Bronnen en classificaties

| Lokale bron | Inhoud en gebruik |
| --- | --- |
| `data/raw/cbs/85081NED/*.json` | CBS ontstane vacatures, BRC 2014 × SBI 2008 × jaar, 2018–2025; voorlopige cijfers. De bestaande `read_snapshot` controleert de SHA256-manifesten. |
| `data/mappings/isco2008_brc2014.csv` | Bestaand CBS-schakelschema met ISCO-codes en BRC-klasse, -segment, -groep. Codes blijven strings, inclusief voorloopnullen. |
| `data/processed/competentnl_occupations.json.gz` | Bestaande, via URI en ISCO voorbereide CompetentNL-inhoud: titel, beschrijvingen, taken, kennisgebieden en vaardigheden. Geen ESCO-aanvulling in deze pipeline. |
| `data/raw/cbs/sbi2008/SBI_2008_update_2022_toelichting.md` | Lokale Markdown-conversie van SBI 2008 versie 2018 update 2022; de bestaande parser scheidt opgenomen en uitgesloten activiteiten. |
| `data/mappings/sbi/sbi2008_secties.json` | Labels voor de 21 secties A–U. |

Het schakelschema bevat **588 codes**, waaronder **151 labels met z.n.d.** Dit universum is dus ruimer dan alleen internationaal volledig gespecificeerde ISCO-unitgroepen. De dekkingspercentages hebben betrekking op deze lokale 588 codes. CompetentNL levert tekst voor 396 daarvan. Zonder tekst wordt geen embedding of score verzonnen. De bronversie van de CompetentNL-export is niet als formele release vastgelegd: de exacte afgeleide inhoud wordt met SHA256 geïdentificeerd. De bewerkingshistorie vóór deze export is daarmee niet volledig reproduceerbaar vanuit deze pipeline alleen.

Standaard vergelijken we SBI-secties. Dat sluit beter aan op de brede vacaturebron en beperkt rekentijd. Alternatieven zijn 2–5 cijfers. Numerieke onderliggende SBI-activiteiten worden naar het gevraagde niveau geaggregeerd. Secties worden nooit over detailcodes verdeeld; bereiken (zoals 10–12 of B–E) en het totaal A–U worden niet uitgesplitst. De audit bewaart ook deze uitgesloten waarnemingen. Er is geen omzetting naar SBI 2025.

De bestaande arbeidsmarktbestanden bevatten daarnaast journalistenonderzoek naar werkenden en beredeneerde branchevoorstellen. Deze worden bewust niet toegevoegd: dit experiment gebruikt de gevraagde vacaturebron en CompetentNL. Bestaande scripts en resultaten blijven intact.

De ruwe CompetentNL-inventaris bevat 3.294 beroepsregels (`beroepen.csv` en `beroepen_isco.csv`), 81.901 taakregels, 45.776 kennisregels en 280.853 vaardigheidsregels. De beroeps-ISCO-tabel bevat `uri`, `naam`, `definitie`, `type`, `kernberoep_uri`, `kernberoep_code`, `kernberoep_naam`, `isco_uri`, `isco_code`, `isco_naam`. De drie inhoudstabellen bevatten beroepsidentificatie en `item_uri`, `item_naam`, `item_code`, `belang`, `item_definitie`. Deze pipeline hergebruikt de bestaande geaggregeerde export: itemlabels blijven behouden, maar belang en itemdefinities uit de concrete ledentabellen worden in deze pragmatische variant niet afzonderlijk gewogen. Het importscript `occupation_content.py` is de bestaande route van bron-URI naar ISCO; de pipeline overschrijft die export niet.

## Empirische afleiding

Alleen positieve numerieke vacaturewaarnemingen met een bruikbare SBI-code en een BRC-code in het schakelschema leveren bronrelaties op. Een BRC-klasse of -segment wordt verbonden met alle ISCO-kandidaten in het bestaande schema. Dit krijgt volgens de opdracht `link_type=empirisch`, **uitsluitend in de betekenis van empirische broncontext via BRC**. Het is geen afzonderlijke waarneming van ieder kandidaatberoep. `mapping_ambiguity=ambigu_via_brede_brc` en `isco_candidate_count` maken dit onderscheid expliciet. De validatie rapporteert deze proxyreferentie afzonderlijk van eventuele eenduidige afleidingen.

CBS-nullwaarden zijn in deze TypedDataSet niet afzonderlijk herkenbaar als ontbrekend of onderdrukt en krijgen daarom `ontbrekend_of_onderdrukt`. Null, tekstsymbolen, nul en ongeldige waarden leveren geen empirische relatie. Nul is evenmin een bewijs van afwezigheid. Aantallen worden nooit verdeeld, opgeteld over overlappende BRC-categorieën of gekopieerd naar ISCO. Het centrale bestand bevat geen vacatureaantallen.

De unieke sleutel is `(isco_code, sbi_code)` binnen één run met één SBI-niveau en classificatieversie. Alle onderliggende jaren, CBS-regel-ID's en BRC-routes blijven afzonderlijk in `empirical_evidence.csv` staan; `evidence_ids` verwijst daarnaar. Alle originele bronbestanden staan met hash in het validatierapport.

## Semantische methode

BAAI/bge-m3 is gekozen vanwege meertaligheid, ondersteuning van lange teksten en beschikbaarheid via Sentence Transformers. Het onderzoek van Chen et al. beschrijft meertalige tekstrepresentaties en invoer tot 8.192 tokens; dit is geen validatie van beroeps–bedrijfstakrelaties. We gebruiken uitsluitend dense embeddings.

1. Normaliseer witruimte, behoud inhoud en orden codes deterministisch.
2. Combineer beroepsnaam en omschrijving; embed taken, kennis en vaardigheden als afzonderlijke velden. De vaardigheden uit deze CompetentNL-export omvatten skills; er wordt geen extra ontbrekend vaardighedenveld geconstrueerd.
3. Splits ieder veld op tokenvensters passend binnen de daadwerkelijke modelcontext, inclusief speciale tokens. Decodeer en controleer de tokenlengte opnieuw; splits zo nodig verder. Daardoor vindt geen ongemerkte truncatie plaats.
4. Bereken per tekst het naar tokenaantal gewogen gemiddelde van genormaliseerde chunkembeddings en normaliseer opnieuw. Vorm per beroep een gewogen gemiddelde van de beschikbare veldvectoren en normaliseer opnieuw. Ontbrekende velden krijgen geen fictieve tekst en de beschikbare gewichten worden herverdeeld.
5. SBI-tekst bevat de titel en opgenomen activiteiten van de code en onderliggende codes. Expliciete uitsluitingen worden niet als positieve tekst gebruikt. Dit is geen afzonderlijk uitsluitingsmodel; grensgevallen kunnen nog onjuist scoren. Lange sectieteksten worden op dezelfde manier gechunked.
6. Bereken cosine similarity: het inproduct van de twee eenheidsvectoren, theoretisch tussen −1 en 1. Sorteer aflopend; gelijke scores op SBI-code.
7. Selecteer maximaal vijf **aanvullende** relaties per beroep boven de drempel. Een bestaande empirische relatie verbruikt geen aanvullend slot en behoudt altijd het empirische label, ook bij lage score. De score en rang blijven beschikbaar als ze berekend zijn.

Chunking en middelen zijn een pragmatische benadering: een lange sectie kan relevante nicheactiviteiten verdunnen, en samengestelde ISCO-groepen kunnen verschillende concrete beroepen combineren. Scores zijn semantische overeenkomsten, geen statistische waarschijnlijkheden of aantallen.

## Parameters en cache

Startinstellingen: model `BAAI/bge-m3`, drempel 0,65, maximaal 5 aanvullende relaties, SBI-sectie, gewichten omschrijving 0,40; taken 0,40; kennis 0,15; vaardigheden 0,05. De gewichten sluiten aan op de bestaande inhoudelijke projectmethodiek, maar zijn geen geschatte optimale waarden. Beschrijvingen en taken krijgen voorrang omdat ze werkzaamheden concreter beschrijven dan algemene vaardigheden.

**0,65 is een voorlopige werkdrempel, geen gevalideerde grens.** De feitelijke verdeling, gevoeligheid en diagnostische voorbeelden staan in het validatierapport. De gemeten mediaan is 0,586 en het derde kwartiel 0,630. De gekozen 0,65 ligt daarboven en reduceert de voorstellen van 1.879 bij 0,55 naar 778; deze conservatievere werklastkeuze is gebaseerd op de ongesuperviseerde scoreverdeling, niet op het maximaliseren van CBS-recall. Een definitieve drempel vraagt beoordeling door vakexperts. Er wordt niet op de CBS-referentie geoptimaliseerd; bij latere optimalisatie moeten ISCO-groepen vooraf in ontwikkel- en evaluatiegroepen worden gesplitst, zodat brede BRC-routes niet ongemerkt beide sets informeren.

De modelreferentie `main` wordt vóór laden opgelost naar een onveranderlijke commit. Gebruik die SHA bij herhaling. Embeddings staan lokaal onder `data/processed/models/isco_sbi/`; cache-identiteit omvat modelcommit, tekst, contextlengte, poolingversie en relevante softwareversies. Gewichten en drempel veranderen de tekstcache niet. Inhoudelijke wijzigingen genereren nieuwe cachebestanden. Het rapport bevat softwareversies en chunkstatistieken. Kleine verschillen tussen CPU/GPU of bibliotheekversies blijven mogelijk.

## Onbekende relaties

Niet uitgevoerde of niet geselecteerde paren zijn impliciet onbekend binnen het expliciete universum van het lokale schakelschema × geselecteerde SBI-codes. `unknown_pairs` telt deze paren. `semantic_scores.csv` bevat ook lage scores; een lage score maakt een onbekende relatie niet negatief. Buiten dit universum wordt geen uitspraak gedaan.

## Validatie en beperkingen

Zie [validatie](isco_sbi_validation.md) en [datadictionary](isco_sbi_data_dictionary.md). Sectoroverstijgende beroepen kunnen bij iedere werkgever voorkomen terwijl hun taken niet in de SBI-omschrijving staan. De diagnostiek toetst expliciet software bij banken, HR in onderwijs, accountancy in industrie en een ISCO-proxy voor data science in zorg. Deze voorbeelden zijn geen gold standard. Bij onvoldoende herkenning worden geen relaties geforceerd.

De belangrijkste onzekerheden zijn de brede BRC-afleiding, onvolledige CBS-waarnemingen, nationale z.n.d.-codes, ontbrekende CompetentNL-inhoud, aggregatie en tekstverdunning, niet volledig tegen PDF gevalideerde Markdown-conversie en nog ontbrekende menselijke beoordeling. Vervolgonderzoek kan een onafhankelijke expertset, fijnere betrouwbare bronrelaties en vergelijking van poolingmethoden toevoegen.

```mermaid
flowchart TD
  A[CBS-snapshot en hashcontrole] --> B[Audit waarnemingen en SBI-niveau]
  C[ISCO 2008–BRC 2014-schakelschema] --> D[Positieve BRC–SBI naar ISCO-kandidaten]
  B --> D
  D --> E[Empirische bronregels met ambiguïteit]
  F[CompetentNL per ISCO] --> H[Normalisatie en tokenchunking]
  G[SBI 2008 opgenomen activiteiten] --> H
  H --> I[Embeddingcache met modelcommit]
  I --> J[Gewogen vectoren en cosine similarity]
  J --> K[Rangschikking en voorlopige drempel]
  E --> L[Unieke ISCO–SBI-paren: empirisch heeft voorrang]
  K --> L
  L --> M[CSV, bronregels en impliciet onbekend]
  J --> N[Scoreverdeling, recall, MRR en sectorvoorbeelden]
  M --> O[Reproduceerbare steekproef voor experts]
```

## Controleerbare bronnen

- [CBS, tabel 85081NED: ontstane vacatures, BRC 2014 en SBI 2008](https://www.cbs.nl/nl-nl/cijfers/detail/85081NED).
- [CBS, toelichting SBI 2008 versie 2018 update 2022](https://www.cbs.nl/nl-nl/onze-diensten/methoden/classificaties/activiteiten/standaard-bedrijfsindeling--sbi--/de-toelichting-op-de-sbi-2008-versie-2018-update-2022).
- [Chen et al., M3-Embedding, arXiv:2402.03216](https://arxiv.org/abs/2402.03216), en [officiële modelkaart BAAI/bge-m3](https://huggingface.co/BAAI/bge-m3).
- [Sentence Transformers: SentenceTransformer API](https://sbert.net/docs/package_reference/sentence_transformer/model.html), voor modelrevision, encode en normalisatie.
