package com.mlococo.locorecorder;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import android.text.Layout;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.text.style.AbsoluteSizeSpan;
import android.text.style.ForegroundColorSpan;
import android.text.style.StyleSpan;

import java.io.IOException;
import java.io.OutputStream;

/** Writes a Letter-size PDF: title, subtitle line, then body text with bold headings. */
final class Pdf {
    private static final int W = 612, H = 792, MARGIN = 54;

    private Pdf() {}

    static void write(OutputStream os, String title, String subtitle, String body) throws IOException {
        SpannableStringBuilder sb = new SpannableStringBuilder();
        span(sb, title + "\n", 18, true, 0xFF1F2328);
        if (!subtitle.isEmpty()) span(sb, subtitle + "\n\n", 10, false, 0xFF6B7280);
        for (String line : body.split("\n", -1)) {
            boolean h = Docx.isHeading(line);
            span(sb, line + "\n", h ? 12.5f : 11, h, 0xFF1F2328);
        }

        TextPaint paint = new TextPaint(TextPaint.ANTI_ALIAS_FLAG);
        paint.setTextSize(11);
        paint.setColor(Color.BLACK);
        int width = W - 2 * MARGIN;
        StaticLayout layout = StaticLayout.Builder.obtain(sb, 0, sb.length(), paint, width)
                .setAlignment(Layout.Alignment.ALIGN_NORMAL)
                .setLineSpacing(2f, 1f)
                .build();

        PdfDocument doc = new PdfDocument();
        int pageH = H - 2 * MARGIN;
        int line = 0, pageNo = 1, lines = layout.getLineCount();
        while (line < lines) {
            int top = layout.getLineTop(line);
            int last = line;
            while (last + 1 < lines && layout.getLineBottom(last + 1) - top <= pageH) last++;
            int bottom = layout.getLineBottom(last);
            PdfDocument.Page page = doc.startPage(new PdfDocument.PageInfo.Builder(W, H, pageNo).create());
            Canvas c = page.getCanvas();
            c.save();
            c.translate(MARGIN, MARGIN - top);
            c.clipRect(0, top, width, bottom);
            layout.draw(c);
            c.restore();
            TextPaint foot = new TextPaint(TextPaint.ANTI_ALIAS_FLAG);
            foot.setTextSize(8);
            foot.setColor(0xFF9CA3AF);
            c.drawText("LocoRecorder  ·  page " + pageNo, MARGIN, H - 28, foot);
            doc.finishPage(page);
            pageNo++;
            line = last + 1;
        }
        if (lines == 0) doc.finishPage(doc.startPage(new PdfDocument.PageInfo.Builder(W, H, 1).create()));
        try {
            doc.writeTo(os);
        } finally {
            doc.close();
        }
    }

    private static void span(SpannableStringBuilder sb, String text, float size, boolean bold, int color) {
        int s = sb.length();
        sb.append(text);
        int e = sb.length();
        sb.setSpan(new AbsoluteSizeSpan(Math.round(size)), s, e, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        sb.setSpan(new ForegroundColorSpan(color), s, e, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        if (bold) sb.setSpan(new StyleSpan(Typeface.BOLD), s, e, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
    }
}
