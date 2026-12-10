"""Bouw de bijgewerkte PDF met behoud van oorspronkelijke AI- en bronhoofdstukken."""
from pathlib import Path
from io import BytesIO
from xml.sax.saxutils import escape
import json
from pypdf import PdfReader, PdfWriter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'Technische documentatie AI, Demografie en de Friese kenniseconomie 2035-2.pdf'
OUTPUT = ROOT / 'Technische documentatie AI, Demografie en de Friese kenniseconomie 2035 - bijgewerkt.pdf'
sections = json.loads((Path(__file__).with_name('aanvullingen.json')).read_text())
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='BodyNL', fontName='Helvetica', fontSize=10, leading=14, spaceAfter=8))
styles['Heading1'].textColor = colors.HexColor('#154950')
styles['Heading1'].fontSize = 21
styles['Heading1'].leading = 26
styles['Heading2'].textColor = colors.HexColor('#154950')
styles['Heading2'].fontSize = 12
styles['Heading2'].leading = 17

def render(title, content):
    stream = BytesIO()
    story = [Paragraph(escape(title), styles['Heading1']), Spacer(1, 15)]
    for heading, paragraphs in content:
        if heading:
            story.append(Paragraph(escape(heading), styles['Heading2']))
        for paragraph in paragraphs:
            story.append(Paragraph(escape(paragraph), styles['BodyNL']))
    def footer(canvas, doc):
        canvas.setFont('Helvetica', 8)
        canvas.setFillColor(colors.HexColor('#154950'))
        canvas.drawString(45, 28, 'DATAFRYSLÂN | Technische actualisatie | 10 december 2026')
    SimpleDocTemplate(stream, pagesize=(595.28, 841.89), leftMargin=45, rightMargin=45,
                      topMargin=46, bottomMargin=48).build(story, onFirstPage=footer, onLaterPages=footer)
    stream.seek(0)
    return PdfReader(stream)

original = PdfReader(SOURCE)
parts = [
 ('1. Inleiding', [original.pages[2]]),
 ('2. Brondata', list(original.pages[3:6])),
 ('3. Verwerking van de AI-indicatoren', list(original.pages[6:9])),
]
for key in ['4']:
    parts.append((sections[key]['title'], list(render(sections[key]['title'], sections[key]['content']).pages)))
parts.append(('5. Verwerking van onderwijsgegevens', list(original.pages[10:13])))
for key in ['5a', '6', '7', '8', '9']:
    parts.append((sections[key]['title'], list(render(sections[key]['title'], sections[key]['content']).pages)))
intro = [('Versie en afbakening', [
    'Bijgewerkt op 10 december 2026 op basis van de aangeleverde PDF en de huidige website- en onderzoekscode. De oorspronkelijke hoofdstukken 1, 2, 3 en 5 zijn behouden. Hoofdstukken 4, 6, 7 en 8 zijn vervangen; hoofdstuk 5 is aangevuld. Hoofdstuk 9 bevat de technische leeswijzer en reproductie-instructies. De oorspronkelijke inhoudsopgave en de lege, niet bij dit onderzoek aansluitende bijlage over reistijdeisen zijn vervangen. De oorspronkelijke opmaak en gedrukte paginanummers blijven op de behouden pagina’s zichtbaar; onderstaande inhoudsopgave verwijst naar de daadwerkelijke PDF-pagina’s.',
    'De uitstroomdata zijn volgens de toelichting van de opdrachtgever gebaseerd op de cumulatieve groei van het aantal personen met 2025 als basisjaar. Met die groei is al rekening gehouden bij het berekenen van de uitstroom voor 2035. De aangeleverde uitstroomraming wordt één keer verwerkt; zij wordt niet opnieuw met tien of met de scenariogroei vermenigvuldigd.',
])]
# Inhoudsopgave heeft een vaste omvang van twee pagina’s of minder; bepaal paginaverwijzingen iteratief.
count = 2
for _ in range(5):
    page = count + 2
    toc = []
    for title, pages in parts:
        toc.append(f'{title} — PDF-pagina {page}')
        page += len(pages)
    front = render('Actualisatie en inhoudsopgave', intro + [('Inhoud', toc)])
    if len(front.pages) == count:
        break
    count = len(front.pages)
writer = PdfWriter()
writer.add_page(original.pages[0])
for p in front.pages: writer.add_page(p)
for title, pages in parts:
    writer.add_outline_item(title, len(writer.pages))
    for p in pages: writer.add_page(p)
writer.add_page(original.pages[18])
writer.add_metadata({'/Title': 'AI, Demografie en de Friese kenniseconomie 2035 — Technische documentatie', '/Subject': 'Geactualiseerde methodiek en cumulatieve uitstroom, 10 december 2026'})
with OUTPUT.open('wb') as f: writer.write(f)
print(f'{OUTPUT.name}: {len(writer.pages)} pagina’s')
