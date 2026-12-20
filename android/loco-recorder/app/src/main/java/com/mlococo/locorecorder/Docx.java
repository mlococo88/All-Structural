package com.mlococo.locorecorder;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** Writes a simple Word (.docx) file: a title, a subtitle line and body text with headings. */
final class Docx {
    private Docx() {}

    static void write(OutputStream os, String title, String subtitle, String body) throws IOException {
        StringBuilder d = new StringBuilder();
        d.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>")
                .append("<w:document xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\"><w:body>");
        para(d, title, true, 32, "1F2328");
        if (!subtitle.isEmpty()) para(d, subtitle, false, 20, "6B7280");
        for (String line : body.split("\n", -1)) {
            String t = line.replace("\r", "");
            para(d, t, isHeading(t), isHeading(t) ? 24 : 22, "1F2328");
        }
        d.append("<w:sectPr><w:pgSz w:w=\"12240\" w:h=\"15840\"/>")
                .append("<w:pgMar w:top=\"1080\" w:right=\"1080\" w:bottom=\"1080\" w:left=\"1080\" w:header=\"720\" w:footer=\"720\" w:gutter=\"0\"/>")
                .append("</w:sectPr></w:body></w:document>");

        try (ZipOutputStream z = new ZipOutputStream(os)) {
            put(z, "[Content_Types].xml",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                    + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">"
                    + "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>"
                    + "<Default Extension=\"xml\" ContentType=\"application/xml\"/>"
                    + "<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>"
                    + "</Types>");
            put(z, "_rels/.rels",
                    "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>"
                    + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                    + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/>"
                    + "</Relationships>");
            put(z, "word/document.xml", d.toString());
        }
    }

    /** Section headings in the minutes are lines in capitals, like "ACTION ITEMS". */
    static boolean isHeading(String t) {
        String s = t.trim();
        return s.length() >= 3 && s.length() <= 40 && s.equals(s.toUpperCase()) && s.matches("[A-Z][A-Z ]+");
    }

    private static void para(StringBuilder d, String text, boolean bold, int halfPoints, String color) {
        d.append("<w:p><w:pPr><w:spacing w:after=\"80\"/></w:pPr>");
        if (!text.isEmpty()) {
            d.append("<w:r><w:rPr><w:rFonts w:ascii=\"Calibri\" w:hAnsi=\"Calibri\" w:cs=\"Calibri\"/>");
            if (bold) d.append("<w:b/>");
            d.append("<w:color w:val=\"").append(color).append("\"/>")
                    .append("<w:sz w:val=\"").append(halfPoints).append("\"/></w:rPr>")
                    .append("<w:t xml:space=\"preserve\">").append(esc(text)).append("</w:t></w:r>");
        }
        d.append("</w:p>");
    }

    private static void put(ZipOutputStream z, String name, String content) throws IOException {
        z.putNextEntry(new ZipEntry(name));
        z.write(content.getBytes(StandardCharsets.UTF_8));
        z.closeEntry();
    }

    static String esc(String s) {
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            switch (ch) {
                case '&': b.append("&amp;"); break;
                case '<': b.append("&lt;"); break;
                case '>': b.append("&gt;"); break;
                case '"': b.append("&quot;"); break;
                default:
                    // Drop control characters that XML doesn't allow.
                    if (ch >= 0x20 || ch == '\t') b.append(ch);
            }
        }
        return b.toString();
    }
}
