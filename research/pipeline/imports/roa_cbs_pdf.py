"""Zet de aangeleverde ROA–CBS-pdf om; behoud tabelwaarden en paginaverwijzingen."""
import argparse
import csv
import hashlib
from os.path import relpath
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[3]
PDF_SOURCE = Path('data/raw/cbs/brc2014/beroepenindeling-roacbs-2014.pdf')
BRC = re.compile(r'^\s*(\d{2,4})-(.+?)\s{2,}([\d.]+)\s*$')
ISCO = re.compile(r'^\s*(\d{4})\s+(.+?)\s{2,}(\*|[\d.]+)\s+(\*|\d+)\s*$')


def parse_appendix(pages):
    by_page, observations = {}, []
    group = None
    for number in range(20, 42):
        rows, pending = [], ''
        for line in pages[number-1].splitlines():
            if pending:
                line = pending + '  ' + line.strip()
                pending = ''
            brc, isco = BRC.match(line), ISCO.match(line)
            if brc:
                code, label, amount = brc.groups()
                if len(code) == 4:
                    group = code
                rows.append(dict(kind={2: 'BRC-klasse', 3: 'BRC-segment', 4: 'BRC-groep'}[len(code)],
                                 code=code, label=label, amount=amount, share=''))
            elif isco:
                code, label, amount, share = isco.groups()
                item = dict(kind='ISCO 2008', code=code,
                            label=label, amount=amount, share=share)
                rows.append(item)
                observations.append(dict(item, brc_code=group, pdf_page=number))
            elif re.match(r'^\s*\d{4}\s+\S', line):
                pending = line.strip()
            elif line.strip().startswith('Eindtotaal'):
                parts = re.split(r'\s{2,}', line.strip())
                rows.append(dict(kind='Totaal', code='',
                            label=parts[0], amount=parts[-1], share=''))
        if pending:
            raise ValueError(f'Onverwerkte tabelregel op pagina {number}: {pending}')
        if not rows:
            raise ValueError(f'Bijlage 2 heeft geen tabelregels op pagina {number}')
        by_page[number] = rows
    if len(observations) != 588 or len({r['code'] for r in observations}) != 588:
        raise ValueError(
            'Onverwacht aantal ISCO-regels; controleer documentversie en conversie')
    if len({r['brc_code'] for r in observations}) != 114:
        raise ValueError('Onverwacht aantal BRC-beroepsgroepen')
    return by_page, observations


def table(rows):
    lines = ['| Niveau | Code | Omschrijving | Aantal (× 1.000) | Aandeel (%) |',
             '| --- | --- | --- | ---: | ---: |']
    for r in rows:
        values = [r[k].replace('|', '\\|').replace('*', '\\*')
                  for k in ('kind', 'code', 'label', 'amount', 'share')]
        lines.append('| '+' | '.join(values)+' |')
    return '\n'.join(lines)


def convert(pdf, output, root=ROOT):
    text = subprocess.run(['pdftotext', '-layout', str(pdf), '-'],
                          check=True, capture_output=True, text=True).stdout
    pages = text.split('\f')
    if not pages[-1].strip():
        pages.pop()
    if len(pages) != 65 or 'Bijlage 2 Aantal werkenden' not in pages[19]:
        raise ValueError('Onverwachte pdf-versie of pagina-indeling')
    tables, observations = parse_appendix(pages)
    with (root/'data/mappings/isco2008_brc2014.csv').open(encoding='utf-8-sig') as stream:
        existing = {r['ISCO2008unitgroup']: r['BRC2014beroepsgroep']
                    for r in csv.DictReader(stream, delimiter=';')}
    pdf_codes = {r['code'] for r in observations}
    conflicts = [r for r in observations if existing.get(r['code']) != r['brc_code']]
    sha = hashlib.sha256(pdf.read_bytes()).hexdigest()
    pdf_link = Path(relpath(pdf.resolve(), output.resolve())).as_posix()
    intro = f'''# Beroepenindeling ROA–CBS 2014

ROA en CBS · Maastricht, Den Haag/Heerlen · december 2014.

## Over deze omzetting

- Bron: [{pdf.name}]({pdf_link}); 65 pdf-pagina's.
- SHA-256 van het oorspronkelijke pdf-bestand: `{sha}`.
- Tekstconversie met `pdftotext -layout` (Poppler).
- De volledige tekst is opgenomen per pdf-pagina. Witregels en regelafbrekingen zijn technisch overgenomen; vetdruk, kleur, illustratieve opmaak en lettertypen zijn niet gereconstrueerd.
- Bijlage 2 (pagina 20–41) is omgezet naar Markdown-tabellen. De overige tabellen blijven in vaste kolommen staan om hun oorspronkelijke uitlijning te behouden. Voetnoten en bronverwijzingen blijven bij hun pagina staan.
- Sterretjes en weergegeven nullen zijn ongewijzigd behouden; er zijn geen aantallen berekend, opgeteld of aangevuld.
- [Bijlage 2 afzonderlijk, met korte duiding](beroepenindeling-roacbs-2014_bijlage2.md).

## Inhoud

- [Inleiding](#pdf-pagina-5)
- [Overgang SBC 1992 op ISCO 2008](#pdf-pagina-7)
- [Uitgangspunten BRC 2014](#pdf-pagina-10)
- [Verwijzingen](#pdf-pagina-15)
- [Bijlage 1: BRC-structuur](#pdf-pagina-16)
- [Bijlage 2: ISCO binnen BRC](#pdf-pagina-20)
- [Bijlage 3a: oude en nieuwe beroepsgroepen](#pdf-pagina-42)
- [Bijlage 3b: nieuwe en oude beroepsgroepen](#pdf-pagina-53)
'''
    full = [intro]
    for number, page in enumerate(pages, 1):
        full.append(f'\n## PDF-pagina {number}\n')
        if number in tables:
            if number == 20:
                full.append('Bijlage 2. Aantal werkenden en aandeel ISCO2008 in BRC2014 beroepsgroep, EBB 2013 kwartaal 2 t/m 2014 kwartaal 1.\n\n\\* Omvang beroepsgroep te klein om betrouwbare uitspraken te kunnen doen over omvang van onderliggende ISCO2008.\n')
            full.append(table(tables[number]))
        elif not page.strip():
            full.append('*Lege pagina in het oorspronkelijke document.*')
        elif number >= 16 or number == 3:
            full.append('```text\n'+page.strip('\n')+'\n```')
        else:
            full.append(page.strip())
    output.mkdir(parents=True, exist_ok=True)
    (output/'beroepenindeling-roacbs-2014.md').write_text('\n'.join(full)+'\n')
    annex = f'''# Bijlage 2 — ISCO 2008 binnen BRC 2014

Bron: *Beroepenindeling ROA–CBS 2014*, ROA en CBS, december 2014, pdf-pagina 20–41.
[Volledige Markdown-omzetting](beroepenindeling-roacbs-2014.md) · [Oorspronkelijke pdf]({pdf_link}).

## Wat staat hierin?

Deze bijlage laat zien welke ISCO-08-codes binnen iedere BRC-beroepsgroep vallen,
met het aantal werkenden (× 1.000) en het aandeel binnen de BRC-beroepsgroep.
De waarnemingen betreffen **EBB 2013 kwartaal 2 tot en met 2014 kwartaal 1**.
Het publicatiejaar 2014 is dus niet hetzelfde als één kalenderjaar aan waarnemingen.

Een sterretje (`*`) betekent volgens de bron dat de beroepsgroep te klein is om
betrouwbare uitspraken over de omvang van onderliggende ISCO-categorieën te doen.
Sterretjes blijven sterretjes. Een weergegeven nul wordt niet opgevat als bewijs
dat een beroep niet voorkomt. Percentages en aantallen zijn overgenomen zoals
ze zijn gedrukt; er zijn geen percentages herberekend.

## Nut voor het onderzoek

- **ISCO-classificatie en controle:** de bijlage bevat {len(observations)} verschillende ISCO-codes binnen 114 BRC-beroepsgroepen, inclusief nationale vangnetcodes. Niet iedere rij is dus een internationaal volledig gespecificeerde ISCO-unitgroep.
- **Aansluiting op de repository:** de lokale tabel `data/mappings/isco2008_brc2014.csv` bevat {len(existing)} codes. Er zijn {len(pdf_codes-set(existing))} extra pdf-codes, {len(set(existing)-pdf_codes)} lokale codes die ontbreken in de pdf en {len(conflicts)} afwijkende BRC–ISCO-toewijzingen.
- **Historische samenstelling:** de aantallen en aandelen kunnen helpen begrijpen hoe breed of gemengd een BRC-groep destijds was. Ze beschrijven geen actuele situatie.
- **Geen SBI-koppeling:** deze bijlage bevat geen verdeling van ISCO-beroepen over SBI-sectoren. De aandelen mogen niet worden gebruikt om vacatureaantallen naar specifieke beroepen of sectoren te verdelen.
- **Website:** de bijlage kan de samenstelling van een brede beroepsgroep verduidelijken. Gecombineerde vacaturegegevens blijven uitsluitend als onderzoeksgegevens beschikbaar en worden niet op de beroepspagina getoond. Zie [de werkwijze](../isco_sbi/CBS_CONTEXT.md).

De tabel is gecontroleerd op 588 unieke ISCO-codes, 114 BRC-groepen en aansluiting
op het bestaande schakelschema. Pagina 20 is daarnaast visueel vergeleken met de
pdf. Dit is geen onafhankelijke handmatige controle van iedere getalswaarde.

## Tabel uit de bijlage
'''
    blocks = [annex]
    for number, rows in tables.items():
        blocks.extend([f'\n### PDF-pagina {number}\n', table(rows)])
    (output/'beroepenindeling-roacbs-2014_bijlage2.md').write_text('\n'.join(blocks)+'\n')
    return dict(pages=len(pages), isco_codes=len(observations), brc_groups=114,
                suppressed_isco_rows=sum(r['amount'] == '*' for r in observations),
                different_assignments=len(conflicts), pdf_only=len(pdf_codes-set(existing)),
                local_only=len(set(existing)-pdf_codes))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pdf', type=Path, default=ROOT / PDF_SOURCE)
    parser.add_argument('--output', type=Path, default=ROOT/'research/arbeidsmarkt')
    print(convert(**vars(parser.parse_args())))
