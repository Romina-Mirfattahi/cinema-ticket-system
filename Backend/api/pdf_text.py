"""Shape Persian before rendering; the bundled Vazir subset needs Latin fallback."""
from itertools import groupby
import re

from arabic_reshaper import reshape
from bidi.algorithm import get_display
from django.conf import settings
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont


def visual_runs(text):
    if 'Vazir' not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont('Vazir', str(settings.BASE_DIR / 'assets/fonts/Vazir-Regular.ttf')))
    supported = pdfmetrics.getFont('Vazir').face.charWidths
    # Dates, seat codes and amounts remain left-to-right inside Persian sentences.
    logical = re.sub(r'[A-Za-z0-9۰-۹٠-٩]+(?:[ .,:/_-]+[A-Za-z0-9۰-۹٠-٩]+)*',
                     lambda match: '\u202a' + match.group() + '\u202c', text)
    visual = get_display(reshape(logical), base_dir='R')
    return [(font, ''.join(chars)) for font, chars in groupby(
        visual, key=lambda char: 'Vazir' if ord(char) in supported else 'Helvetica')]


def text_width(text, size):
    return sum(pdfmetrics.stringWidth(value, font, size) for font, value in visual_runs(text))


def wrap_text(text, size, width):
    lines, line = [], ''
    for word in text.split():
        candidate = line + word
        if line and text_width(candidate, size) > width:
            lines.append(line.rstrip())
            line = ''
        # Long unbroken titles must also fit inside the ticket.
        for char in word:
            candidate = line + char
            if line and text_width(candidate, size) > width:
                lines.append(line.rstrip())
                line = ''
            line += char
        line += ' '
    if line.strip():
        lines.append(line.strip())
    return lines


def draw_right_text(canvas, right, y, text, size=11):
    runs = visual_runs(text)
    x = right - sum(pdfmetrics.stringWidth(value, font, size) for font, value in runs)
    for font, value in runs:
        canvas.setFont(font, size)
        canvas.drawString(x, y, value)
        x += pdfmetrics.stringWidth(value, font, size)
