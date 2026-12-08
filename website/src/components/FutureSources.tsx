export function FutureSources() {
  return (
    <aside className="methodology-references" aria-labelledby="references-future">
      <h3 id="references-future">Literatuurlijst</h3>
      <ul className="reference-list">
        <li>
          NHL Stenden. (z.d.).{' '}
          <em>
            AI en de toekomstige Friese arbeidsmarkt: van beroepsimpact naar
            arbeidsmarktscenario’s en handelingsperspectief
          </em>{' '}
          [Concept voor discussie].
        </li>
      </ul>
    </aside>
  );
}

export function FutureSourceLinks() {
  return (
    <p>
      De bronnen voor de gebruikte cijfers en koppelingen staan bij{' '}
      <a href="#methodologie/methodologie-onderwijs-instroom">Onderwijs en instroom</a>,{' '}
      <a href="#methodologie/methodologie-werkgelegenheid">
        Werkgelegenheid en demografie
      </a>{' '}
      en <a href="#methodologie/methodologie-ai">Invloed van AI</a>.
    </p>
  );
}

export const STUDENT_RETENTION_INFO =
  'Standaard 66%, gebaseerd op de Friese ImagoMonitor 2025 (Markteffect, in opdracht van Provincie Fryslân). Dit is het aandeel Friese studenten dat overweegt in Fryslân te blijven werken. Het is geen gemeten blijfkans. De onderzochte studenten zijn niet precies dezelfde groep als de afgestudeerden in onze onderwijsselectie. Je kunt dit scenario-aandeel aanpassen.';
export const STUDENT_ARRIVAL_INFO =
  'Standaard 0%. Dit is een aanpasbare scenario-aanname, geen gemeten instroompercentage. Je kunt zelf instellen welk aandeel van de afgestudeerden buiten Fryslân naar Fryslân komt.';

export function StudentRetentionCitation() {
  return (
    <>
      Bron:{' '}
      <a
        href="https://ebf.frl/wp-content/uploads/2025/10/infographic_imagomonitor2025_def.pdf"
        target="_blank"
        rel="noreferrer"
      >
        Markteffect — Friese ImagoMonitor 2025
      </a>
      , in opdracht van Provincie Fryslân.
    </>
  );
}

export function StudentRetentionSources() {
  return (
    <aside
      className="methodology-references"
      aria-labelledby="references-student-retention"
    >
      <h3 id="references-student-retention">Literatuurlijst</h3>
      <ul className="reference-list">
        <li>
          Markteffect. (2025).{' '}
          <em>
            <a
              href="https://ebf.frl/wp-content/uploads/2025/10/infographic_imagomonitor2025_def.pdf"
              target="_blank"
              rel="noreferrer"
            >
              Friese ImagoMonitor 2025: deelmeting wonen, werken en studeren
            </a>
          </em>{' '}
          [Infographic, p. 2]. In opdracht van Provincie Fryslân. CC BY-SA 4.0.
        </li>
      </ul>
    </aside>
  );
}
