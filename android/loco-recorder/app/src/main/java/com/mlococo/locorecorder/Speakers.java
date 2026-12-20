package com.mlococo.locorecorder;

import android.content.Context;

import java.io.File;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Speaker labels in a labeled transcript ("Speaker 1: ..." lines) and renaming them. */
final class Speakers {
    private static final Pattern LINE = Pattern.compile("(?m)^([^:\\n]{1,40}):\\s");

    private Speakers() {}

    /** Distinct labels in order of first appearance. */
    static List<String> labels(String labeled) {
        LinkedHashSet<String> out = new LinkedHashSet<>();
        Matcher m = LINE.matcher(labeled);
        while (m.find()) out.add(m.group(1).trim());
        return new ArrayList<>(out);
    }

    /**
     * Renames speakers in the labeled transcript (line starts) and in the
     * summary (whole-word matches), e.g. "Speaker 2" to "Ben".
     */
    static void rename(Context c, String id, Map<String, String> names) {
        File dir = Store.dir(c, id);
        File lab = new File(dir, "labeled.txt");
        File sum = new File(dir, "summary.txt");
        String l = lab.exists() ? Store.read(lab) : "";
        String s = sum.exists() ? Store.read(sum) : "";
        for (Map.Entry<String, String> e : names.entrySet()) {
            String from = e.getKey(), to = e.getValue().trim();
            if (to.isEmpty() || to.equals(from)) continue;
            String rep = Matcher.quoteReplacement(to);
            l = l.replaceAll("(?m)^" + Pattern.quote(from) + ":", rep + ":");
            s = s.replaceAll("(?<![\\w])" + Pattern.quote(from) + "(?![\\w])", rep);
        }
        if (lab.exists()) Store.write(lab, l);
        if (sum.exists()) Store.write(sum, s);
    }
}
