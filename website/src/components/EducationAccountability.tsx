import { EducationSourceList } from './EducationSources';

export function EducationAccountability() {
  return (
    <details className="methodology-disclosure" id="opleiding-beroep-verantwoording">
      <summary>Hoe koppelen wij opleidingen aan beroepen?</summary>
      <div className="methodology-disclosure-content">
        <h3>Hbo en wo koppeling aan ISCO-08</h3>
        <p>
          Om inzicht te geven in de relatie tussen opleidingen en beroepen, koppelen wij
          Nederlandse hbo- en wo-opleidingen aan beroepsgroepen volgens de
          internationale ISCO-08-classificatie.
        </p>
        <p>
          Hiervoor gebruiken wij opleidings- en beroepsgegevens uit de
          Studiekeuzedatabase van Landelijk Centrum Studiekeuze.
        </p>
        <h4>Hoe werkt de koppeling?</h4>
        <p>Wij gebruiken twee onderwijsclassificaties:</p>
        <ul>
          <li>
            <strong>SOI:</strong> de Standaard Onderwijsindeling.
          </li>
          <li>
            <strong>ISCED:</strong> de internationale classificatie van onderwijs.
          </li>
        </ul>
        <p>
          Via deze classificaties zoeken wij naar beroepsgroepen die aan een opleiding
          gekoppeld kunnen worden.
        </p>
        <p>We onderscheiden twee soorten koppelingen:</p>
        <ul>
          <li>
            <strong>Directe koppelingen:</strong> beroepsgroepen die via SOI of ISCED
            overeenkomen met de opleiding, inclusief het opleidingsniveau.
          </li>
          <li>
            <strong>Afgeleide koppelingen:</strong> mogelijke beroepsgroepen die worden
            gevonden via een ander opleidingsniveau binnen dezelfde onderwijsrichting.
            Deze beschouwen wij als kandidaten en niet als directe koppelingen.
          </li>
        </ul>
        <p>Eén opleiding kan aan meerdere beroepsgroepen gekoppeld zijn.</p>
        <h4>Wat betekenen deze koppelingen?</h4>
        <p>
          De koppelingen geven een indicatie van de relatie tussen opleidingen en
          beroepsgroepen. Een koppeling betekent niet automatisch dat een afgestudeerde
          dit beroep gaat uitoefenen.
        </p>
        <p>
          Sommige koppelingen zijn breed of onzeker. Ook kan het voorkomen dat voor een
          opleiding geen geschikte beroepskoppeling beschikbaar is. Dit betekent niet
          dat de opleiding geen arbeidsmarktperspectief biedt.
        </p>
        <h3>Mbo en aansluitende beroepen</h3>
        <p>
          Voor mbo koppelen we de officiële SBB-kwalificatienaam via de erkende
          opleidingscode (CREBO) en het schooljaar. Een kwalificatienaam is niet
          automatisch een ISCO-beroepsgroep.
        </p>
        <p>
          Voor de beroepskoppeling vergelijken we opleidingsbeschrijvingen en
          werkzaamheden met beroepen uit CompetentNL en ESCO. De zoekronde betrekt alle
          beschikbare CompetentNL-beroepen. Voor oudere opleidingen gebruiken we waar
          beschikbaar ook SBB-beroepsbeschrijvingen. We kijken naar de werkcontext,
          vaardigheden, kennis en verantwoordelijkheden. Alleen een overeenkomstige naam
          of algemene vaardigheid is niet genoeg. De ISCO-code wordt overgenomen uit de
          beroepsbron.
        </p>
        <p>
          We controleren de bronbestanden, beroepsidentificaties en ISCO-routes.
          Koppelingen met onvoldoende onderbouwing of een andere beroepsrol worden niet
          getoond. Duidelijke aansluitingen zijn ook rechtstreeks met de opleidings- en
          beroepsbeschrijving vergeleken. Oudere opleidingscodes worden alleen verbonden
          via dezelfde gecontroleerde SBB-kwalificatie en hetzelfde niveau, voor de
          bijbehorende schooljaren.
        </p>
        <p>
          Deze inhoudelijk gecontroleerde koppelingen worden gebruikt voor zowel de
          Friese selectie als de beschikbare landelijke mbo-suggesties. Een overeenkomst
          in werkzaamheden is geen meting van de feitelijke arbeidsmarktinstroom of van
          het aantal afgestudeerden dat een beroep gaat uitoefenen.
        </p>
        <aside
          className="methodology-references"
          aria-labelledby="references-education-mappings"
        >
          <h3 id="references-education-mappings">Literatuurlijst</h3>
          <EducationSourceList />
        </aside>
      </div>
    </details>
  );
}
