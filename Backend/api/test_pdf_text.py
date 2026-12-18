from unittest.mock import Mock

from django.test import SimpleTestCase
from reportlab.pdfbase import pdfmetrics

from .pdf_text import draw_right_text, text_width, visual_runs, wrap_text


class PersianPDFTests(SimpleTestCase):
    def test_persian_is_joined_and_latin_digits_keep_order(self):
        runs = visual_runs('رزرو شماره 17 · زمان تهران: 2026-12-11 18:30 · Film A-12')
        visual = ''.join(value for _, value in runs)
        self.assertIn('17', visual)
        self.assertIn('2026-12-11', visual)
        self.assertIn('18:30', visual)
        self.assertIn('Film A-12', visual)
        self.assertIn('ﻭﺭﺯﺭ', visual)
        self.assertTrue(any(font == 'Helvetica' and '2026' in value for font, value in runs))
        for font, value in runs:
            if font == 'Vazir':
                self.assertTrue(all(ord(char) in pdfmetrics.getFont(font).face.charWidths for char in value))

    def test_wrap_and_right_alignment_use_actual_fallback_widths(self):
        title = 'سینمایی آزمایشی Film 2026 ' * 8 + 'A' * 120
        lines = wrap_text(title, 11, 350)
        self.assertGreater(len(lines), 1)
        self.assertTrue(all(text_width(line, 11) <= 350 for line in lines))
        canvas = Mock()
        draw_right_text(canvas, 388, 508, 'قیمت: 123,456.00 تومان')
        last = canvas.drawString.call_args_list[-1].args
        font = canvas.setFont.call_args_list[-1].args[0]
        self.assertAlmostEqual(last[0] + pdfmetrics.stringWidth(last[2], font, 11), 388)
