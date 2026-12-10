import {
  FutureSources,
  FutureSourceLinks,
  StudentRetentionSources,
} from './FutureSources';
import { EducationAccountability } from './EducationAccountability';
import { References } from './References';
import { TopicIcon } from './TopicIcon';
import type { MouseEvent } from 'react';

const applications = [
  [
    'Strategiespellen (abstract strategy games)',
    'Plannen en redeneren in spellen zoals schaken en Go.',
  ],
  [
    'Realtimegames (real-time video games)',
    'Snel reageren op veranderende omstandigheden in computerspellen.',
  ],
  [
    'Beeldherkenning (image recognition)',
    'Objecten en andere informatie in afbeeldingen herkennen.',
  ],
  [
    'Vragen over beelden beantwoorden (visual question answering)',
    'Visuele informatie en taal combineren om vragen over een afbeelding te beantwoorden.',
  ],
  ['Beeldgeneratie (image generation)', 'Nieuwe afbeeldingen maken.'],
  [
    'Begrijpend lezen (reading comprehension)',
    'Geschreven teksten begrijpen en vragen over de inhoud beantwoorden.',
  ],
  [
    'Taalmodellering (language modeling)',
    'Menselijke taal modelleren, voorspellen en genereren.',
  ],
  ['Vertalen (translation)', 'Woorden en teksten tussen talen vertalen.'],
  [
    'Spraakherkenning (speech recognition)',
    'Gesproken taal herkennen en omzetten naar tekst.',
  ],
  [
    'Instrumentale muziek herkennen (instrumental track recognition)',
    'Instrumentale muziekstukken herkennen op basis van geluidsinformatie.',
  ],
];

function jumpToTopic(event: MouseEvent<HTMLAnchorElement>) {
  const target = document.getElementById(event.currentTarget.hash.slice(1));
  if (target) {
    event.preventDefault();
    target.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
      block: 'start',
    });
  }
}

export function Methodology() {
  return (
    <section className="container section methodology-page" id="methodologie">
      <header className="methodology-header">
        <p className="eyebrow">Over AI Index Fryslân</p>
        <h1>Wat onderzoeken we?</h1>
        <p>
          Kunstmatige intelligentie verandert de manier waarop mensen werken.
          Tegelijkertijd verandert de Friese arbeidsmarkt door vergrijzing en de
          uitstroom van werknemers. We onderzoeken wat deze ontwikkelingen samen kunnen
          betekenen voor de vraag naar kennisintensieve professionals.
        </p>
      </header>
      <div className="methodology-question">
        <p>Onze onderzoeksvraag</p>
        <p>
          Hoe veranderen de gecombineerde effecten van AI-ontwikkeling en demografie de
          vraag naar kennisintensieve professionals in Fryslân tot 2035?
        </p>
      </div>
      <p className="methodology-intro">
        Om dit in beeld te brengen, verbinden we drie onderzoeksgebieden:
      </p>
      <div className="methodology-research-grid">
        <article className="methodology-research-card">
          <TopicIcon name="ai" />
          <h2>Invloed van AI</h2>
          <p>Hoe kan AI het werk en de vaardigheden binnen beroepen veranderen?</p>
        </article>
        <article className="methodology-research-card">
          <TopicIcon name="werk" />
          <h2>Werkgelegenheid en demografie</h2>
          <p>
            Hoeveel mensen werken in Fryslân en hoeveel professionals zullen naar
            verwachting uitstromen?
          </p>
        </article>
        <article className="methodology-research-card">
          <TopicIcon name="onderwijs" />
          <h2>Onderwijs en instroom</h2>
          <p>
            Hoeveel nieuwe professionals kunnen vanuit het onderwijs beschikbaar komen?
          </p>
        </article>
      </div>
      <p className="methodology-connection">
        Samen vormen deze drie thema’s de basis voor ons onderzoek naar de toekomst van
        de Friese arbeidsmarkt richting 2035.
      </p>
      <nav className="methodology-contents" aria-label="Onderwerpen methodologie">
        {[
          ['methodologie-ai', 'Invloed van AI'],
          ['methodologie-werkgelegenheid', 'Werkgelegenheid en demografie'],
          ['methodologie-onderwijs-instroom', 'Onderwijs en instroom'],
          ['methodologie-samenhang', 'Toekomst 2035'],
        ].map(([id, label]) => (
          <a className="button primary" key={id} onClick={jumpToTopic} href={`#${id}`}>
            {label}
          </a>
        ))}
      </nav>
      <section className="methodology-topic" id="methodologie-ai">
        <h2>Invloed van AI</h2>
        <div className="methodology-main-explanation">
          <div>
            <h3>AI-blootstelling</h3>
            <p>
              AI-blootstelling laat zien in hoeverre de vaardigheden van een beroep
              aansluiten bij wat AI kan. We gebruiken hiervoor de onderzoeksindicatoren
              van Felten, Raj en Seamans (2021, 2023), met afzonderlijke scores voor
              algemene AI, taalmodellen en beeldgeneratie.
            </p>
          </div>
          <div>
            <h3>Complementariteit</h3>
            <p>
              Complementariteit laat zien in hoeverre kenmerken van het werk menselijke
              inzet belangrijk maken naast AI. Hiervoor berekent DataFryslân een score
              op basis van zes onderdelen uit de methode van Pizzinelli et al. (2023),
              waaronder communicatie, verantwoordelijkheid, beslissingen en vereiste
              voorbereiding.
            </p>
            <p>
              Een hoge AI-blootstelling betekent niet automatisch dat banen verdwijnen.
              De scores beschrijven kenmerken van beroepen, geen voorspellingen over
              baanverlies of productiviteitswinst.
            </p>
          </div>
          <div>
            <h3>Van Amerikaanse beroepen naar ISCO-08</h3>
            <p>
              De oorspronkelijke onderzoeken gebruiken Amerikaanse beroepsindelingen. We
              koppelen deze aan de internationale indeling ISCO-08, die ook in Nederland
              wordt gebruikt. Wanneer meerdere Amerikaanse beroepen aan één ISCO-groep
              gekoppeld zijn, nemen we het gemiddelde van de beschikbare scores.
            </p>
            <p>
              Voor 422 van de 436 beroepsgroepen zijn scores beschikbaar. Ontbrekende
              waarden worden niet als nul behandeld.
            </p>
          </div>
        </div>
        <details className="methodology-disclosure" id="methodologie-exposure">
          <summary>Hoe wordt AI-blootstelling berekend?</summary>
          <div className="methodology-disclosure-content">
            <h3>AI en beroepen: wat betekent AI-blootstelling?</h3>
            <p>
              AI-blootstelling laat zien hoeveel overlap er is tussen de vaardigheden
              die een beroep vraagt en wat AI kan. Een hogere score betekent meer
              overlap.
            </p>
            <p>
              Daarnaast kijken we welke kenmerken van het werk menselijke inzet
              belangrijk maken, zoals persoonlijk contact, keuzes maken en
              verantwoordelijkheid dragen. Dat noemen we complementariteit.
            </p>
            <p>
              De scores helpen om beroepen te vergelijken. Ze zijn geen percentages en
              voorspellen niet of banen verdwijnen. Een hoge score betekent dus niet dat
              AI het werk overneemt. Bij een lage of negatieve score kan AI nog steeds
              invloed hebben.
            </p>
            <h4>Drie varianten</h4>
            <dl className="methodology-definitions">
              <div>
                <dt>Algemene AI</dt>
                <dd>
                  De oorspronkelijke indicator van Felten et al. (2021) combineert tien
                  AI-toepassingen met 52 menselijke vermogens uit O*NET.
                </dd>
              </div>
              <div>
                <dt>Taalmodellen</dt>
                <dd>
                  De variant van Felten et al. (2023a) richt zich op taalmodellering: AI
                  die menselijke taal verwerkt en genereert.
                </dd>
              </div>
              <div>
                <dt>Beeldgeneratie</dt>
                <dd>
                  De afzonderlijke variant richt zich op AI die afbeeldingen maakt. De
                  latere publicatie uit 2023 behandelt zowel taalmodellen als
                  beeldgeneratie.
                </dd>
              </div>
            </dl>

            <details>
              <summary>De tien AI-toepassingen en 52 menselijke vermogens</summary>
              <p>
                De oorspronkelijke indicator gebruikt de volgende tien toepassingen:
              </p>
              <ol>
                {applications.map(([name, description]) => (
                  <li key={name}>
                    <strong>{name}.</strong> {description}
                  </li>
                ))}
              </ol>
              <p>
                De onderzoekers koppelen deze toepassingen aan alle 52 menselijke
                vermogens uit O*NET. Voorbeelden zijn informatie begrijpen, logisch
                redeneren, problemen herkennen, visuele informatie verwerken en
                nauwkeurige handelingen uitvoeren. O*NET beschrijft per beroep het
                belang en het vereiste niveau. DataFryslân maakt geen eigen selectie uit
                deze 52 vermogens.
              </p>
              <p>
                De tien toepassingen weerspiegelen de selectie in het oorspronkelijke
                onderzoek. Ze vormen geen volledig overzicht van wat AI nu kan.
              </p>
            </details>
            <details>
              <summary>Hoe komt de oorspronkelijke exposure-score tot stand?</summary>
              <ol>
                <li>
                  Felten en medeauteurs gebruiken enquêtebeoordelingen om de samenhang
                  tussen iedere AI-toepassing en ieder menselijk vermogen te bepalen.
                </li>
                <li>
                  Ze combineren die beoordelingen tot een exposure-score per vermogen.
                  Voor de taalmodelvariant telt alleen de toepassing taalmodellering
                  mee.
                </li>
                <li>
                  Ze combineren de uitkomsten met O*NET: vermogens wegen mee naar hun
                  belang en het vereiste niveau binnen een beroep.
                </li>
              </ol>
            </details>
            <h4>Wat doet DataFryslân zelf?</h4>
            <p>
              We nemen de gepubliceerde beroepsscores over en koppelen ze aan ISCO-08.
              We hebben de oorspronkelijke enquête niet opnieuw uitgevoerd. Voor de
              algemene AI-variant reconstrueren we daarnaast de ongestandaardiseerde
              AIOE uit de oorspronkelijke invoer en constructiecode. Die reconstructie
              sluit vrijwel volledig aan op de gepubliceerde scores. De perceptuele
              kaart, de grafiek AI-blootstelling per beroep en de beroepsprofielen
              gebruiken dezelfde oorspronkelijke schaal voor algemene AI. De taalmodel-
              en beeldgeneratie-indices hebben hun eigen schaal.
            </p>
            <References topic="exposure" />
          </div>
        </details>
        <details className="methodology-disclosure" id="methodologie-complementariteit">
          <summary>Hoe wordt complementariteit berekend?</summary>
          <div className="methodology-disclosure-content">
            <h3>AI-complementariteit: kenmerken van het werk</h3>
            <p>
              Een beroep kan sterk aan AI zijn blootgesteld en tegelijk veel menselijke
              inbreng vragen. Daarom berekent DataFryslân een complementariteitsscore
              volgens de componentmethode van Pizzinelli et al. (2023). We gebruiken elf
              werkcontexten en de opleidings- en ervaringseisen uit O*NET 24.3 (mei
              2020).
            </p>
            <h4>Zes onderdelen die even zwaar meetellen</h4>
            <dl className="methodology-definitions">
              <div>
                <dt>Communicatie</dt>
                <dd>Persoonlijk contact en spreken voor groepen.</dd>
              </div>
              <div>
                <dt>Verantwoordelijkheid</dt>
                <dd>
                  Verantwoordelijkheid voor resultaten en voor de gezondheid en
                  veiligheid van anderen.
                </dd>
              </div>
              <div>
                <dt>Fysieke omstandigheden</dt>
                <dd>Buiten werken en fysieke nabijheid van anderen.</dd>
              </div>
              <div>
                <dt>Kritieke beslissingen</dt>
                <dd>
                  De gevolgen van fouten, beslisvrijheid en de frequentie van
                  beslissingen.
                </dd>
              </div>
              <div>
                <dt>Niet-routinematig werk</dt>
                <dd>
                  De mate van automatisering en de vrijheid om taken, prioriteiten en
                  doelen te bepalen.
                </dd>
              </div>
              <div>
                <dt>Vereiste voorbereiding</dt>
                <dd>
                  Opleiding, ervaring en voorbereiding die voor het beroep nodig zijn,
                  uitgedrukt in O*NET Job Zones.
                </dd>
              </div>
            </dl>

            <details>
              <summary>Hoe berekenen we de complementariteitsscore?</summary>
              <ol>
                <li>We selecteren de elf werkcontexten en Job Zones uit O*NET 24.3.</li>
                <li>
                  We zetten de werkcontextwaarden van 1–5 om naar 0–100. Alleen de mate
                  van automatisering wordt omgekeerd: minder automatisering geeft een
                  hogere score. Meer vrijheid in het werk scoort al hoger en wordt niet
                  omgekeerd.
                </li>
                <li>
                  Job Zones 1, 2, 3, 4 en 5 worden respectievelijk 20, 40, 60, 80 en
                  100.
                </li>
                <li>
                  We nemen het gemiddelde van de kenmerken binnen ieder onderdeel.
                  Daarna nemen we het gemiddelde van de zes onderdelen en delen dit door
                  100. Zo ontstaat een score tussen 0 en 1.
                </li>
                <li>
                  Voor ieder detailberoep zijn alle benodigde kenmerken vereist. We
                  middelen beschikbare detailberoepen naar SOC en vervolgens naar
                  ISCO-08.
                </li>
              </ol>
              <p>
                In formulevorm: de som van de zes componentscores, elk op schaal 0–100,
                gedeeld door 600. Ieder onderdeel telt even zwaar, ook als het meer
                onderliggende kenmerken bevat.
              </p>
            </details>

            <References topic="complementarity" />
          </div>
        </details>
        <details className="methodology-disclosure" id="methodologie-basis">
          <summary>Hoe koppelen we Amerikaanse beroepen aan ISCO-08?</summary>
          <div className="methodology-disclosure-content">
            <h3>Van Amerikaanse beroepen naar ISCO-08</h3>
            <p>
              De onderzoeksgegevens gebruiken Amerikaanse beroepscodes uit SOC en O*NET.
              Voor AI Index Fryslân koppelen we die aan ISCO-08: de internationale
              beroepsindeling van de International Labour Organization (ILO). We
              gebruiken de Nederlandse codelijst van het Centraal Bureau voor de
              Statistiek (CBS), met 436 beroepsgroepen.
            </p>
            <ol>
              <li>
                We koppelen SOC-2010-codes aan viercijferige ISCO-08-groepen met de
                koppeltabel van het Amerikaanse Bureau of Labor Statistics (BLS).
                Daarbij controleren we de versie en dubbele relaties.
              </li>
              <li>
                Bij meerdere gekoppelde beroepen nemen we het gemiddelde van de
                beschikbare scores. Ieder gekoppeld beroep telt even zwaar.
              </li>
              <li>
                Voor 422 van de 436 groepen zijn scores beschikbaar; voor 14 ontbreken
                ze. Bij 50 beschikbare groepen is niet voor ieder gekoppeld bronberoep
                een exposure-score beschikbaar.
              </li>
            </ol>
            <p>
              Zo kunnen we onderzoeken wat AI kan betekenen voor beroepen in Fryslân. We
              kijken daarbij naar de werkzaamheden en vaardigheden die bij een beroep
              horen, niet naar hoeveel AI er al wordt gebruikt.
            </p>
            <p>
              In de perceptuele kaart vergelijken we AI-blootstelling en
              complementariteit met de medianen van de beroepsgroepen waarvoor beide
              scores beschikbaar zijn. Deze referentie blijft gelijk bij zoeken en
              filteren. De vlakken geven relatieve posities aan en zijn geen gemeten
              kansen op baanverlies.
            </p>
            <References topic="classification" />
          </div>
        </details>
        <details className="methodology-disclosure" id="methodologie-validatie">
          <summary>Hoe hebben we de resultaten gecontroleerd?</summary>
          <div className="methodology-disclosure-content">
            <h3>Validatie: wat hebben we gecontroleerd?</h3>
            <p>
              We hebben de bronnen, verwerking en berekeningen gecontroleerd en opnieuw
              nagerekend. Daarbij onderscheiden we overgenomen exposure-scores, zelf
              berekende complementariteit en de eigen koppeling naar ISCO-08.
            </p>
            <h4>AI-blootstelling</h4>
            <p>
              De verwerking van de gepubliceerde scores en de ISCO-koppeling zijn
              reproduceerbaar. Ook de 774 taalmodelscores komen op de gepubliceerde
              decimalen overeen met de aangeleverde paper.
            </p>
            <h4>AI-complementariteit</h4>
            <p>
              De kenmerken, schaalomzettingen en zescomponentenweging sluiten aan bij de
              beschreven methode van Pizzinelli et al. (2023). De eigen scores zijn
              reproduceerbaar vanuit de gebruikte O*NET-bestanden. Ze zijn echter niet
              numeriek gelijk aan de IMF-referentiewaarden.
            </p>
            <details>
              <summary>Waarom wijken de complementariteitsscores af?</summary>
              <p>
                We onderzochten bronversies, schaalverwerking, weging, ontbrekende
                gegevens, aggregatie en beroepsselectie. De precieze oorzaak is nog niet
                bewezen. De oorspronkelijke IMF-constructiecode en volledige auteursdata
                zijn in de geraadpleegde bronnen niet gevonden. Sommige technische
                keuzes worden in de paper niet volledig gespecificeerd.
              </p>
              <p>
                Daarom presenteren we de uitkomsten als een eigen berekening volgens de
                beschreven componentmethode, niet als een exacte IMF-replicatie. We
                hebben de berekening niet aangepast om alleen de gepubliceerde
                referentiewaarden beter te benaderen.
              </p>
            </details>
            <References topic="validation" />
          </div>
        </details>
      </section>
      <section className="methodology-topic" id="methodologie-werkgelegenheid">
        <h2>Werkgelegenheid en demografie</h2>
        <p>
          We gebruiken CBS-microdata om te laten zien hoeveel mensen in Fryslân wonen en
          werken, wat de leeftijdsopbouw is en hoeveel contracturen zij hebben. Ook
          schatten we hoeveel werkenden tussen 2026 en 2035 naar verwachting de
          AOW-leeftijd bereiken. De cijfers zijn ingedeeld naar bedrijfsactiviteit.
        </p>
        <details className="methodology-disclosure" id="methodologie-arbeidsmarkt">
          <summary>
            Hoe zijn de werkgelegenheidsgegevens geselecteerd en verwerkt?
          </summary>
          <div className="methodology-disclosure-content">
            <h3>Welke werkenden zijn meegenomen?</h3>
            <p>
              De cijfers gaan over mensen die in Fryslân wonen en werken. We bepalen de
              werkregio aan de hand van de gemeente van de hoofdvestiging van hun
              werkgever. Met de woonplaatsgegevens selecteren we vervolgens de werkenden
              die ook in Fryslân wonen.
            </p>
            <p>
              Hiervoor koppelen we drie CBS-bestanden voor 2018–2025: SPOLISBUS (banen
              en contracturen), BETAB (bedrijfsgegevens) en WoonbasePopulatiePersonen
              (woonplaats). De gemeente van de hoofdvestiging komt uit BETAB, via het
              gegeven GEMVHJJJ.
            </p>
            <h3>Wat betekenen de aantallen en uren?</h3>
            <p>
              Binnen de CBS-microdataomgeving zijn twee datasets samengesteld: één met
              het aantal werkenden per leeftijdscategorie en SBI-code en één met het
              totale aantal contracturen voor dezelfde indeling. Alle beschikbare jaren
              van 2018 tot en met 2025 zijn behouden om de ontwikkeling van de
              leeftijdsopbouw te kunnen volgen. In de grafieken kun je de totale
              contracturen of het gemiddelde per persoon bekijken.
            </p>
            <p>
              We sluiten aan bij de CBS-leeftijdscategorieën: jonger dan 20 jaar, 20 tot
              40 jaar, 40 tot 65 jaar en 65 jaar en ouder. De oorspronkelijke
              categorieën 65 tot 80 jaar en 80 jaar en ouder zijn samengevoegd. Het
              aantal werkenden in de leeftijdscategorie van 80 jaar en ouder is zo klein
              dat afzonderlijke cijfers vrijwel altijd zouden moeten worden afgeschermd.
              Door samenvoeging kunnen waar mogelijk wel cijfers worden gepubliceerd.
            </p>
            <h3>Welke SBI-indeling gebruiken we?</h3>
            <p>
              De werkenden- en uitstroomcijfers en de getoonde Nederlandse
              bedrijfsactiviteiten zijn ingedeeld volgens <strong>SBI 2008</strong>,
              niet volgens SBI 2025. Met een SBI-code kies je bijvoorbeeld een
              activiteit binnen de landbouw, zorg of ICT. De drie resultaatbestanden
              zijn in 2026 gepubliceerd en staan als CSV, Excel en Stata bij{' '}
              <a href="#open-data/werkgelegenheid-microcbs">Bronnen en open data</a>.
            </p>
            <h3 id="methodologie-uitstroom">Hoe is de uitstroom in 2035 geschat?</h3>
            <p>
              De verwachte demografische uitstroom is het aantal werkenden dat tussen
              2026 en 2035 naar verwachting de AOW-leeftijd bereikt. Dit is een
              cumulatief aantal over die hele periode, geen uitstroom in alleen het
              kalenderjaar 2035. Het bereiken van de AOW-leeftijd is een benadering voor
              demografische uitstroom en betekent niet dat iedereen op dat moment
              daadwerkelijk stopt met werken.
            </p>
            <h4>Waarom gebruiken we de AOW-leeftijd?</h4>
            <p>
              We gebruiken de vastgestelde en verwachte AOW-leeftijden van de Sociale
              Verzekeringsbank (SVB). De AOW-leeftijd is gebaseerd op de geboortedatum
              en biedt een eenduidige basis. De ingangsdatum van het werkgeverspensioen
              kan per sector en pensioenregeling verschillen en kan doorgaans worden
              vervroegd of uitgesteld. Nationale Nederlanden licht dit onderscheid
              tussen AOW en werkgeverspensioen toe.
            </p>
            <p>
              Voor de aangeleverde berekening zijn voor jaren na 2031 de toen
              gepubliceerde verwachte AOW-leeftijden van de SVB gebruikt, omdat die nog
              niet definitief waren vastgesteld. Het verwachte AOW-jaar is berekend door
              het geboortejaar en de bijbehorende vastgestelde of verwachte AOW-leeftijd
              op te tellen en de uitkomst af te ronden op een heel jaar. Latere
              wijzigingen in de SVB-verwachtingen zijn niet automatisch in deze
              aangeleverde berekening verwerkt.
            </p>
            <h4>Hoe voorkomen we dubbeltellingen?</h4>
            <p>
              De brongegevens bevatten de jaren 2018–2025. Een persoon kan daardoor in
              acht verschillende jaren voorkomen. Voor de uitstroom is per persoon
              uitsluitend de meest recente waarneming behouden. Vervolgens is
              geselecteerd wie naar verwachting tussen 2026 en 2035 de AOW-leeftijd
              bereikt. Deze personen zijn per SBI-code opgeteld, zodat iedere persoon
              één keer meetelt in de verwachte uitstroom. De meerjarige bestanden voor
              de leeftijdsopbouw blijven wel alle beschikbare jaren bevatten.
            </p>
            <p>
              De uitstroomdata zijn gebaseerd op de cumulatieve groei van het aantal
              personen met 2025 als basisjaar. Met deze groei is al rekening gehouden
              bij het berekenen van de uitstroom voor 2035. De aangeleverde raming wordt
              daarom één keer verwerkt en niet opnieuw verhoogd met de ingestelde
              werkgelegenheidsgroei.
            </p>
            <h3 id="methodologie-sbi-detail">
              Waarom zijn sommige SBI-codes samengevoegd?
            </h3>
            <p>
              We tonen bedrijfsactiviteiten zo gedetailleerd mogelijk, liefst met een
              vijfcijferige SBI-code. Zijn er binnen een code minder dan tien werkenden
              in totaal? Dan voegen we activiteiten samen binnen een hoger SBI-niveau.
              Dat gebeurt totdat er minimaal tien werkenden zijn, waar nodig tot het
              SBI-bedrijfstakniveau (tweecijferige SBI-code). Bij de leeftijdsopbouw
              wordt voor deze grens eerst het aantal werkenden over alle
              leeftijdscategorieën opgeteld. Dezelfde stapsgewijze aggregatiemethode is
              afzonderlijk op de uitstroom toegepast. Daardoor kan het beschikbare
              detailniveau per bedrijfsactiviteit en resultaatbestand verschillen.
            </p>
            <h3>Waarom staat er soms ‘&lt;10’?</h3>
            <p>
              We schermen kleine aantallen af om groepsonthulling te voorkomen. Na het
              samenvoegen worden resterende aantallen onder tien weergegeven als
              ‘&lt;10’. Zijn er binnen een leeftijdsgroep en SBI-code minder dan tien
              werkenden? Dan worden ook de contracturen afgeschermd, ongeacht of er
              nulurencontracten zijn.
            </p>
            <p>
              Bij tien of meer werkenden kunnen nul contracturen wel zichtbaar zijn. Het
              gaat hierbij om werkenden met een nulurencontract. Een nulwaarde is dus
              iets anders dan een afgeschermde waarde.
            </p>
            <p>
              Voor afgeschermde aantallen personen gebruiken we een bandbreedte van 0
              tot en met 9 per cel met ‘&lt;10’. Ontbrekende cijfers zonder zo’n
              afschermingscode blijven onbekend. We verzinnen geen exact aantal.
            </p>
            <References topic="labour" />
          </div>
        </details>
        <details
          className="methodology-disclosure"
          id="methodologie-beroepsactiviteiten"
        >
          <summary>Hoe koppelen we SBI-bedrijfsactiviteiten aan beroepen?</summary>
          <div className="methodology-disclosure-content">
            <p>
              Bij één bedrijfsactiviteit kunnen mensen met verschillende beroepen
              werken. We vergelijken daarom beroepsbeschrijvingen en werkzaamheden uit
              CompetentNL met de SBI 2008-beschrijvingen van het CBS. Voor een deel van
              de koppelingen gebruiken we ook ESCO-beroepsinformatie en de
              ESCO/NACE-koppeltabel. Zo vinden we beroepen die inhoudelijk aansluiten.
              We kijken naar de betekenis en context van de werkzaamheden, niet alleen
              naar trefwoorden. Ook controleren we welke werkzaamheden volgens de
              SBI-beschrijving buiten een activiteit vallen. Iedere aansluitende
              ISCO-beroepsgroep telt één keer mee. De herkomst en onderbouwing blijven
              bewaard in de brongegevens.
            </p>
            <p>
              Alle beschikbare beroepen en tekstkoppelingen zijn vergeleken met de
              ESCO/NACE-tabel. We controleren de beroepskoppeling, de indelingsversies
              en de aansluiting bij SBI 2008. Niet elk beroep heeft een eenduidige
              ESCO-koppeling. De vergelijking geeft daarom een aanvullende onderbouwing.
            </p>
            <p>
              De koppeling is gebaseerd op overeenkomsten tussen de werkzaamheden van
              een beroep en de hoofdactiviteiten van bedrijven. Een beroep kan ook
              voorkomen bij bedrijven met andere hoofdactiviteiten. De getoonde
              bedrijfsactiviteiten geven daarom geen volledig beeld van waar mensen met
              dit beroep werken. Een ontbrekende koppeling betekent niet dat het beroep
              daar niet voorkomt. De cijfers vertellen niet hoeveel mensen binnen een
              bedrijfsactiviteit een bepaald beroep hebben. In een scenario kun je zelf
              een beroepsaandeel invullen. Daarmee berekenen we een schatting van de
              werkenden en uitstroom voor dat beroep.
            </p>
            <h3>Welke indelingen gebruiken we?</h3>
            <p>
              ISCO-08 deelt beroepen in en blijft de centrale indeling van AI Index
              Fryslân. SBI beschrijft de hoofdactiviteiten van bedrijven. Een SBI-code
              zegt dus niet welk beroep iedere werknemer heeft.
            </p>
            <p>
              ESCO beschrijft Europese beroepen en hun vaardigheden. NACE deelt Europese
              bedrijfsactiviteiten in. We gebruiken SBI 2008. De ESCO/NACE-tabel
              gebruikt NACE Rev. 2.1 en ESCO 1.2; de gebruikte ESCO-beroepenexport is
              versie 1.2.1.
            </p>
            <h3>Hoe beoordelen we tekstovereenkomst?</h3>
            <p>
              De inhoudelijke tekstvergelijking gebruikt beroepsbeschrijvingen,
              werkzaamheden, taken, vaardigheden en kennisgebieden, naast de
              SBI-beschrijvingen van bedrijfsactiviteiten. Algemene woorden zoals ICT,
              software of gegevens zijn op zichzelf onvoldoende voor een sterke
              koppeling. Kernwoorden kunnen helpen de tekst te herkennen, maar bepalen
              de koppeling niet zelfstandig.
            </p>
            <p>
              We bewaren de gebruikte teksten, modelversie, score, bron en
              uitsluitingscontrole per voorstel. Ook de overige tekstvoorstellen blijven
              mogelijke aansluitingen: zij zijn niet allemaal afzonderlijk door een
              beroepsdeskundige beoordeeld. Een vastgelegde inhoudelijke controle kan
              een tekstvoorstel of Europese vertaling uitsluiten als alleen
              ondersteunende werkzaamheden overeenkomen. Beroepenpagina’s, aansluitende
              beroepsgroepen bij Werkenden in Fryslân, zoeksuggesties en scenario’s
              gebruiken dezelfde selectie.
            </p>
            <h3>Hoe gebruiken we de Europese koppeltabel?</h3>
            <p>
              We onderscheiden inhoudelijke tekstmatches, Europese
              classificatiekoppelingen en statistische aanwijzingen via BRC in de
              achterliggende data. Voor ESCO gebruiken we een directe
              beroepsidentificatie of een unieke gelijke naam als kandidaat. Een gelijke
              naam garandeert geen gelijke werkzaamheden. Bij meerdere kandidaten kiezen
              we niet willekeurig.
            </p>
            <p>
              NACE Rev. 2.1 wordt via de SBI 2025-structuur en het CBS-schakelschema SBI
              2025–SBI 2008 naar mogelijke SBI 2008-activiteiten vertaald. We
              controleren bestaande codes, secties en versieroutes. Uit een Europese
              code leiden we geen Nederlandse vijfde digit af. Brede en specifiekere
              voorstellen voor dezelfde activiteit worden in het overzicht niet dubbel
              getoond; de specifiekere codes krijgen voorrang.
            </p>
            <aside
              className="methodology-references"
              aria-labelledby="references-occupation-activities"
            >
              <h3 id="references-occupation-activities">Literatuurlijst</h3>
              <ul className="reference-list">
                <li>
                  Centraal Bureau voor de Statistiek. (2022).{' '}
                  <em>
                    <a href="https://www.cbs.nl/nl-nl/onze-diensten/methoden/classificaties/activiteiten/standaard-bedrijfsindeling--sbi--/de-toelichting-op-de-sbi-2008-versie-2018-update-2022">
                      Toelichting SBI 2008 (versie 2018, update 2022)
                    </a>
                  </em>
                  .
                </li>
                <li>
                  CompetentNL. (z.d.).{' '}
                  <em>
                    <a href="https://www.competentnl.nl/">CompetentNL</a>
                  </em>
                  .{' '}
                  <a href="https://creativecommons.org/licenses/by/4.0/deed.nl">
                    CC BY 4.0
                  </a>
                  . Bewerkt.
                </li>
                <li>
                  Europese Commissie. (z.d.).{' '}
                  <em>
                    <a href="https://esco.ec.europa.eu/en/classification">
                      ESCO — beroepsinformatie
                    </a>
                  </em>{' '}
                  (versie 1.2.1).
                </li>
                <li>
                  Europese Commissie. (z.d.).{' '}
                  <em>
                    <a href="https://esco.ec.europa.eu/en/use-esco/other-crosswalks">
                      ESCO/NACE-koppeltabel
                    </a>
                  </em>{' '}
                  (ESCO 1.2 en NACE Rev. 2.1).
                </li>
              </ul>
            </aside>
          </div>
        </details>
      </section>
      <section className="methodology-topic" id="methodologie-onderwijs-instroom">
        <h2>Onderwijs en instroom</h2>
        <p>
          We gebruiken zes bestanden van Dienst Uitvoering Onderwijs (DUO) over
          studenten en afgestudeerden in mbo, hbo en wo. Ze geven zicht op het
          onderwijsaanbod en mogelijke toekomstige instroom op de arbeidsmarkt.
        </p>
        <details className="methodology-disclosure" id="methodologie-onderwijs">
          <summary>Hoe zijn de onderwijsgegevens geselecteerd en verwerkt?</summary>
          <div className="methodology-disclosure-content">
            <h3>Welke opleidingen zijn meegenomen?</h3>
            <p>
              We brengen het opleidingsaanbod in Fryslân in beeld. Voor hbo en wo
              selecteren we de DUO-bronregels waarin de provincie als Friesland is
              geregistreerd.
            </p>
            <p>
              Voor mbo zijn Firda, Aeres, SVO en ROC Nova College geselecteerd. Bij
              Aeres, SVO en ROC Nova College is alleen het geïnventariseerde Friese
              opleidingsaanbod meegenomen. Omdat de mbo-gegevens van DUO geen informatie
              bevatten over de locatie waar een opleiding wordt gegeven, is aanvullend
              handmatig onderzoek gedaan via KiesMBO. Daarbij is gekeken welke
              opleidingen op Friese schoollocaties worden aangeboden. Zo is geprobeerd
              een zo volledig mogelijk beeld te geven van het Friese mbo-aanbod.
            </p>
            <p>De handmatige inventarisatie omvat de volgende locaties:</p>
            <ul>
              <li>Aeres MBO Buitenpost</li>
              <li>Aeres MBO Heerenveen</li>
              <li>Aeres MBO Leeuwarden</li>
              <li>Aeres MBO Sneek</li>
              <li>Nova Scheepvaart Harlingen</li>
              <li>SVO Leeuwarden</li>
            </ul>
            <p>
              Firda is volledig meegenomen. Dit betekent dat ook de locaties Emmeloord
              en Urk zijn opgenomen, hoewel deze buiten Fryslân liggen. Omdat DUO geen
              gegevens per onderwijslocatie beschikbaar stelt, konden deze locaties niet
              afzonderlijk uit de cijfers worden verwijderd.
            </p>
            <h3>Friese cijfers en landelijke opleidingssuggesties</h3>
            <p>
              Opleidingen in Fryslân toont de Friese onderwijsselectie. Bij Beroepen
              tonen we daarnaast landelijke opleidingssuggesties voor mbo, hbo en wo uit
              de beschikbare bronjaren, voor zover er een onderbouwde beroepskoppeling
              beschikbaar is. Met het filter kun je de lijst tot de Friese selectie
              beperken. Alleen opleidingen uit die selectie hebben een link naar lokale
              opleidingscijfers.
            </p>
            <p>
              Gelijke mbo-opleidingsnamen met hetzelfde niveau worden in de suggesties
              bij beroepen één keer getoond, met de bijbehorende CREBO-codes. Voor het
              combineren van historische aantallen gebruiken we alleen codefamilies die
              via SBB zijn gecontroleerd, met de bijbehorende schooljaren en
              geldigheidsperioden. Een bundeling voor weergave is dus niet automatisch
              een reden om aantallen op te tellen.
            </p>
            <h3>Wat betekenen de aantallen?</h3>
            <p>
              De aantallen studenten en afgestudeerden zijn gebaseerd op de beschikbare
              jaren in de DUO-bronbestanden. De beschikbare jaren kunnen per bestand
              verschillen. Voor studenten en afgestudeerden zijn dezelfde
              selectiecriteria voor onderwijsinstellingen en opleidingen gebruikt. Voor
              mbo wordt de selectie via de SBB-kwalificaties aan de opleidingscodes per
              schooljaar gekoppeld. De inventarisatie vormt geen bewijs dat een
              opleiding in elk beschikbaar bronjaar op een Friese locatie werd
              aangeboden.
            </p>
            <p>
              De DUO-gegevens voor mbo laten niet zien hoeveel studenten een opleiding
              op een specifieke schoollocatie volgen. Daardoor kunnen we niet precies
              vaststellen hoeveel studenten of afgestudeerden hun opleiding in Fryslân
              volgen.
            </p>
            <p>
              De cijfers geven dus een beeld van de studenten en afgestudeerden bij
              onderwijsinstellingen en opleidingen die aan het Friese opleidingsaanbod
              zijn gekoppeld. Dit betekent dat de aantallen ook studenten en
              afgestudeerden van locaties buiten Fryslân kunnen bevatten.
            </p>
            <h3>Hoe zijn de cijfers geschat?</h3>
            <p>
              DUO schermt bij mbo, hbo en wo sommige aantallen studenten en
              afgestudeerden af wanneer het om kleine groepen gaat. In de bestanden
              staat dan ‘&lt;5’ (minder dan vijf). Daardoor zijn niet alle aantallen
              exact bekend.
            </p>
            <p>
              Voor de Friese onderwijsselectie gebruiken we bij mbo, hbo en wo een
              bandbreedte tussen 0 en 4 per cel met ‘&lt;5’. Voor het minimum tellen we
              alleen de bekende aantallen op. Voor het maximum tellen we daar 4 bij op
              voor elke afgeschermde cel. Grafieken en totalen tonen deze bandbreedte.
              Als alle aantallen bekend zijn, tonen we het exacte totaal. De landelijke
              restgroep heeft een afzonderlijke verwerking; die lichten we hieronder toe
              bij Toekomst 2035.
            </p>
            <h3>Wat zeggen de cijfers over werk in Fryslân?</h3>
            <p>
              De cijfers laten zien hoeveel studenten een opleiding volgen en hoeveel
              studenten afstuderen. Ze geven niet aan hoeveel afgestudeerden
              daadwerkelijk in Fryslân gaan werken.
            </p>
            <p>
              De koppeling tussen opleidingen en beroepen laat zien voor welke beroepen
              een opleiding relevant kan zijn. Dit betekent niet dat afgestudeerden
              automatisch in dat beroep of in Fryslân aan het werk gaan.
            </p>

            <References topic="education" />
          </div>
        </details>
        <EducationAccountability />
      </section>
      <section className="methodology-topic" id="methodologie-samenhang">
        <h2 id="methodologie-scenario">Toekomst 2035</h2>
        <p>
          De door NHL Stenden ontwikkelde toekomstscenario’s vormen het uitgangspunt
          voor Toekomst 2035. Deze scenario’s beschrijven mogelijke ontwikkelingen van
          de arbeidsmarkt richting 2035 en hebben richting gegeven aan de selectie en
          verzameling van gegevens.
        </p>
        <p>
          Binnen de AI Index Fryslân worden gegevens over onderwijs, werkgelegenheid,
          verwachte uitstroom en de invloed van AI in samenhang gebracht. Met behulp van
          brongegevens, modelberekeningen en aannames worden de toekomstscenario’s op
          beroepsniveau verkend. Deze verkenning biedt een basis voor verdere analyses
          en het ontwikkelen van prognoses.
        </p>
        <details className="methodology-disclosure" id="scenario-beschrijvingen">
          <summary>Welke toekomstscenario’s onderscheiden we?</summary>
          <div className="methodology-disclosure-content">
            <h3>De vijf toekomstscenario’s</h3>
            <h4>Verdringing en overschot</h4>
            <p>
              Er zijn mogelijk meer mensen beschikbaar voor een beroep dan nodig.
              Tegelijkertijd kan AI een deel van het werk overnemen. Begeleiding naar
              ander werk en omscholing kunnen dan belangrijker worden.
            </p>
            <h4>Versterking bij krapte</h4>
            <p>
              De vraag naar mensen is groter dan het beschikbare aanbod. AI kan
              medewerkers ondersteunen en helpen om meer werk te verzetten. Instroom en
              behoud van personeel blijven belangrijk.
            </p>
            <h4>Transformatie zonder groot banenverlies</h4>
            <p>
              Vraag en aanbod zijn precies in evenwicht en de benodigde personeelsomvang
              blijft gelijk aan 2025. Bij hoge AI-blootstelling kunnen vooral de taken
              en benodigde vaardigheden veranderen. Bijscholing en aanpassing van
              opleidingen en functies kunnen helpen om daarop aan te sluiten.
            </p>
            <h4>De startersparadox</h4>
            <p>
              AI neemt mogelijk werkzaamheden over waarmee starters normaal ervaring
              opdoen. Nieuwe leerwerkplekken en begeleiding kunnen helpen om de toegang
              tot een beroep open te houden.
            </p>
            <h4>Regionale mobiliteit als kans</h4>
            <p>
              In het ene beroep zijn mensen beschikbaar, terwijl in een verwant beroep
              tekorten ontstaan. Overstappen en omscholen kunnen helpen om vraag en
              aanbod in Fryslân beter op elkaar aan te laten sluiten.
            </p>
            <h4>Welke scenario’s worden automatisch gekoppeld?</h4>
            <p>
              Verdringing en overschot sluit aan bij een berekend overschot en het
              AI-profiel hoger substitutierisico. Versterking bij krapte sluit aan bij
              een berekend tekort. Transformatie zonder groot banenverlies vereist exact
              evenwicht, een ongewijzigde personeelsvraag en hoge AI-blootstelling.
            </p>
            <p>
              De startersparadox en regionale mobiliteit blijven inhoudelijke
              verkenningen. Automatische toewijzing vereist aanvullende aannames over
              het verdwijnen van instaptaken of een tekort in een verwant beroep. Deze
              aanvullende invoer is in de huidige rekentool niet beschikbaar; deze twee
              scenario’s worden daarom niet automatisch toegewezen. Niet iedere
              berekende balans krijgt een scenario.
            </p>
            <FutureSources />
          </div>
        </details>
        <details className="methodology-disclosure" id="scenario-gegevens">
          <summary>Welke cijfers gebruiken we en hoe rekenen we?</summary>
          <div className="methodology-disclosure-content">
            <h3>Welke beroepsgroepen kun je verkennen?</h3>
            <p>
              De keuzelijst bevat concrete beroepsgroepen met gekoppelde opleidingen en
              werkendencijfers voor inhoudelijk aansluitende bedrijfsactiviteiten. Een
              ontbrekende AI-score sluit een beroep niet uit. Een beroep kunnen kiezen
              betekent nog niet dat alle onderdelen van de berekening compleet zijn. Een
              arbeidsmarktbalans verschijnt pas als er bruikbare instroom, vergelijkbare
              werkenden- en uitstroomcijfers en geldige aannames zijn.
            </p>
            <h3>Instroom vanuit het onderwijs</h3>
            <p>
              De potentiële onderwijsinstroom wordt berekend uit DUO-cijfers over
              afgestudeerden, niet uit studentenaantallen. Het basisjaar is het laatste
              beschikbare diplomajaar per onderwijssoort: 2025 voor mbo en 2024 voor hbo
              en wo. Als een opleiding in dat basisjaar geen bruikbare cijfers heeft,
              vervangen we die niet stilzwijgend door een ander jaar.
            </p>
            <p>
              Op basis van de gekoppelde opleidingen wordt geschat hoeveel
              afgestudeerden beschikbaar kunnen komen voor een beroep in Fryslân.
              Hierbij wordt rekening gehouden met:
            </p>
            <ul>
              <li>De jaarlijkse ontwikkeling van het aantal afgestudeerden.</li>
              <li>Het aandeel afgestudeerden dat voor het betreffende beroep kiest.</li>
              <li>
                Het aandeel afgestudeerden dat in Fryslân blijft of vanuit andere
                regio’s naar Fryslân komt.
              </li>
            </ul>
            <p>
              Standaard verdelen we de afgestudeerden van een opleiding gelijk over de
              gekoppelde beroepen. Je kunt deze beroepsaandelen aanpassen. De expliciet
              ingevulde aandelen mogen samen niet boven 100% komen; de resterende ruimte
              wordt verdeeld over de overige gekoppelde beroepen. Dit is een
              scenario-aanname, geen gemeten beroepskeuze.
            </p>
            <p>
              Voor blijven werken in Fryslân gebruiken we standaard 66%, gebaseerd op de
              Friese ImagoMonitor 2025. Dit percentage gaat over Friese studenten die
              overwegen hier te werken, niet over daadwerkelijk behouden afgestudeerden.
              De onderzochte groep komt niet precies overeen met onze onderwijsselectie.
              Voor instroom van buiten Fryslân blijft de aanname 0%. Beide percentages
              zijn aanpasbaar voor het verkennen van scenario’s.
            </p>
            <h4>Hoe rekenen we de instroom door?</h4>
            <p>
              Per opleiding gebruiken we de ontwikkeling tussen 2021 en het basisjaar om
              een gemiddeld samengesteld jaarlijks groeipercentage te berekenen. Dit
              doen we apart voor de Friese onderwijsselectie en de rest van Nederland.
              Die restgroep bestaat uit de landelijke bronregels die niet in de Friese
              projectselectie zitten. Door de geografische beperkingen van de
              mbo-selectie is dit geen exacte verdeling naar woonplaats of
              onderwijslocatie.
            </p>
            <p>
              Daarmee ramen we voor ieder jaar van 2025 tot en met 2035 het aantal
              nieuwe afgestudeerden. De groei of afname werkt ieder jaar verder door. Op
              elk jaaraantal passen we vervolgens het beroepsaandeel en het aandeel dat
              in Fryslân blijft of daarheen komt toe. Zo ontstaat per opleiding en per
              jaar een potentiële bijdrage aan het beroep. We tellen de instroom van
              2025 tot en met 2035 op: elf jaarlijkse bijdragen. Het is dus een
              cumulatief totaal, geen instroom van uitsluitend het jaar 2035.
            </p>
            <p>
              De bijdragen van alle geselecteerde opleidingen uit de Friese
              onderwijsselectie en de rest van Nederland worden daarna opgeteld. Bij
              afgeschermde aantallen gebruiken we voor de historische groei het midden
              van de bandbreedte. De onder- en bovengrens van de broncijfers blijven in
              de berekende instroom zichtbaar. De instroomkaart, grafiek en
              scenarioberekening gebruiken dezelfde totalen.
            </p>
            <p>
              Voor de Friese onderwijsselectie en de landelijke restgroep gebruiken we
              dezelfde bandbreedte: 0 tot en met 4 per cel met ‘&lt;5’. Voor de
              historische groeiaanname gebruiken we het midden van de toepasselijke
              bronbandbreedte. De bandbreedtes geven de onzekerheid in de afgeschermde
              broncijfers weer, niet alle onzekerheid over toekomstige groei,
              beroepskeuze of behoud.
            </p>
            <p>
              Als een historische groeivoet niet kan worden afgeleid, bijvoorbeeld door
              een ontbrekend vergelijkingsjaar of een nulbasis, kan een eigen
              groeiaanname nodig zijn. Beschikbare bijdragen blijven meetellen als een
              andere bijdrage ontbreekt; dat wordt bij het resultaat vermeld. Zo’n
              totaal kan dus onvolledig zijn. Een gemeten nul of een geldig ingesteld
              instroomaandeel van nul blijft onderscheiden van ontbrekende gegevens.
            </p>
            <h3>Werkgelegenheid en verwachte uitstroom</h3>
            <p>
              Voor de scenarioberekening gebruiken we een selectie van
              bedrijfsactiviteiten (SBI) die inhoudelijk aansluiten bij het betreffende
              beroep. De herkomst en selectie van de cijfers zijn toegelicht bij{' '}
              <a href="#methodologie/methodologie-werkgelegenheid">
                Werkgelegenheid en demografie
              </a>
              .
            </p>
            <p>
              Omdat niet bekend is hoeveel mensen binnen deze bedrijfsactiviteiten het
              betreffende beroep uitoefenen, wordt gewerkt met een aanpasbaar
              beroepsaandeel. Dit aandeel staat standaard op 100%, waarbij alle
              werkenden binnen de geselecteerde bedrijfsactiviteiten worden meegenomen.
              Door dit percentage aan te passen, kunnen verschillende inschattingen van
              het aantal werkenden en de verwachte uitstroom op beroepsniveau worden
              verkend.
            </p>
            <p>
              De verwachte uitstroom voor 2035 is vooraf berekend op basis van de
              cumulatieve groei van het aantal personen vanaf basisjaar 2025. Deze groei
              is al in de uitstroomraming verwerkt. We trekken de raming één keer af en
              vermenigvuldigen deze niet opnieuw met tien of met de ingestelde
              werkgelegenheidsgroei. Bedrijfsactiviteiten zonder bijpassende
              uitstroomdata tellen niet mee. De werkenden uit die activiteiten blijven
              ook buiten de berekening, zodat werkenden en uitstroom dezelfde
              SBI-selectie betreffen. Groepen tellen alleen mee als alle oorspronkelijke
              SBI-codes worden gedekt. Activiteiten die één uitstroomgroep delen, worden
              samen geselecteerd of uitgesloten. Overlappende broncodes worden niet
              dubbel opgeteld.
            </p>
            <p>
              De standaardgroei van de werkgelegenheid volgt uit het eerste en laatste
              vergelijkbare jaar van de geselecteerde werkendencijfers. We gebruiken de
              gemiddelde samengestelde jaarlijkse groei. Je kunt dit percentage
              aanpassen. Als er geen bruikbare historische groei beschikbaar is, start
              dit onderdeel met de aanname 0% groei.
            </p>
            <h3>Samenhang tussen de gegevens</h3>
            <p>
              Het potentiële arbeidsaanbod in 2035 wordt berekend door de verwachte
              uitstroom af te trekken van het aantal werkenden in 2025 en de cumulatieve
              onderwijsinstroom hierbij op te tellen. De toekomstige arbeidsvraag wordt
              geschat op basis van de werkgelegenheid in 2025 en de ingestelde
              jaarlijkse groei of afname.
            </p>
            <ol>
              <li>
                Benodigde werkenden in 2035 = werkenden in 2025 × (1 + jaarlijkse
                werkgelegenheidsgroei / 100)¹⁰. De groei of afname werkt tien jaar
                samengesteld door.
              </li>
              <li>
                Verandering in personeelsvraag = benodigde werkenden in 2035 min
                werkenden in 2025. Bij groei zijn extra werkenden nodig; bij afname zijn
                minder werkenden nodig.
              </li>
              <li>
                Balans = cumulatieve instroom min cumulatieve uitstroom min de
                verandering in personeelsvraag. Een tekort ontstaat dus door uitstroom
                en extra personeelsvraag, verminderd met de instroom.
              </li>
            </ol>
            <p>
              De KPI’s en de rekentabel gebruiken dezelfde ongeronde waarden. Exacte
              aantallen worden voor de weergave afgerond; bij een bandbreedte ronden we
              de ondergrens naar beneden en de bovengrens naar boven af. Het verband
              tussen dezelfde startaantallen in vraag en aanbod blijft in de berekening
              behouden. De uitkomst geldt voor de meegerekende bedrijfsactiviteiten en
              het ingestelde beroepsaandeel.
            </p>
            <p>
              We gebruiken geen procentuele evenwichtsmarge. Een volledig negatieve
              balans geeft een mogelijk tekort, een volledig positieve balans een
              mogelijk overschot. Alleen een exact saldo van nul is in evenwicht. Als
              een bandbreedte nul en andere uitkomsten omvat, blijft de balans onzeker.
            </p>
            <p>
              Door het berekende arbeidsaanbod en de arbeidsvraag te vergelijken,
              ontstaat inzicht in een mogelijk tekort, overschot of evenwicht. In
              combinatie met het AI-profiel van het beroep wordt verkend welk
              toekomstscenario hierbij aansluit. De scenario’s bieden aanknopingspunten
              voor onderwijs, werkgevers en beleid, bijvoorbeeld op het gebied van
              instroom, personeelsbehoud, bijscholing en regionale arbeidsmobiliteit.
            </p>
            <p>
              De uitkomsten zijn indicatief en afhankelijk van de beschikbare
              brongegevens, de gemaakte koppelingen en de gehanteerde aannames. Ze
              vormen geen vaststaande voorspelling van de toekomstige arbeidsmarkt.
            </p>
            <p>
              De koppeling tussen beroepen en bedrijfsactiviteiten geeft geen gemeten
              verdeling van werkenden naar beroep. Ook worden AI-scores niet
              rechtstreeks vertaald naar aantallen banen die verdwijnen of ontstaan. In
              de huidige berekening wordt geen afzonderlijk kwantitatief AI-effect op de
              personeelsvraag toegepast; het AI-profiel wordt gebruikt bij de
              interpretatie en scenarioselectie.
            </p>
            <p>
              Wanneer aantallen niet precies bekend zijn, worden waar mogelijk
              bandbreedtes weergegeven. Ontbrekende gegevens en bijdragen worden bij de
              uitkomsten vermeld.
            </p>
            <StudentRetentionSources />
            <FutureSourceLinks />
          </div>
        </details>
      </section>
    </section>
  );
}
