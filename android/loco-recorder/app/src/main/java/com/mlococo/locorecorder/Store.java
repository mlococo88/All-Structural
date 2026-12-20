package com.mlococo.locorecorder;

import android.content.Context;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * Recordings live in the app's private storage, one folder per recording:
 * meta.json, seg_000.m4a ... (10-minute audio parts), seg_000.txt ... (their
 * transcripts), transcript.txt and summary.txt.
 */
final class Store {
    private Store() {}

    static File root(Context c) {
        File d = new File(c.getFilesDir(), "recordings");
        d.mkdirs();
        return d;
    }

    static File dir(Context c, String id) {
        File d = new File(root(c), id);
        d.mkdirs();
        return d;
    }

    static synchronized JSONObject meta(Context c, String id) {
        File f = new File(new File(root(c), id), "meta.json");
        if (!f.exists()) return new JSONObject();
        try {
            return new JSONObject(read(f));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static synchronized void saveMeta(Context c, String id, JSONObject m) {
        write(new File(dir(c, id), "meta.json"), m.toString());
    }

    static synchronized void set(Context c, String id, String k, Object v) {
        JSONObject m = meta(c, id);
        try {
            m.put(k, v);
        } catch (JSONException ignored) {
        }
        saveMeta(c, id, m);
    }

    static synchronized void status(Context c, String id, String status, String message) {
        JSONObject m = meta(c, id);
        try {
            m.put("status", status);
            m.put("message", message == null ? "" : message);
        } catch (JSONException ignored) {
        }
        saveMeta(c, id, m);
    }

    /** Newest first. */
    static List<String> ids(Context c) {
        File r = root(c);
        String[] names = r.list();
        List<String> out = new ArrayList<>();
        if (names != null) {
            for (String n : names) {
                if (new File(new File(r, n), "meta.json").exists()) out.add(n);
            }
        }
        Collections.sort(out, Collections.reverseOrder());
        return out;
    }

    static List<File> segments(Context c, String id) {
        File[] f = dir(c, id).listFiles((d, n) -> n.startsWith("seg_") && n.endsWith(".m4a"));
        List<File> out = f == null ? new ArrayList<>() : new ArrayList<>(Arrays.asList(f));
        Collections.sort(out);
        return out;
    }

    static String text(Context c, String id, String name) {
        File f = new File(new File(root(c), id), name);
        return f.exists() ? read(f) : "";
    }

    static void delete(Context c, String id) {
        deleteTree(new File(root(c), id));
    }

    private static void deleteTree(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }

    static String read(File f) {
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            return new String(b.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "";
        }
    }

    /** Writes through a temporary file so a crash never leaves half a file. */
    static void write(File f, String s) {
        File tmp = new File(f.getParentFile(), f.getName() + ".tmp");
        try (OutputStream o = new FileOutputStream(tmp)) {
            o.write(s.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            return;
        }
        if (!tmp.renameTo(f)) {
            f.delete();
            tmp.renameTo(f);
        }
    }

    /** The transcript to show: with speaker labels if there is one. */
    static String bestTranscript(Context c, String id) {
        String l = text(c, id, "labeled.txt");
        return l.isEmpty() ? text(c, id, "transcript.txt") : l;
    }

    /**
     * Auto-delete: removes the audio of finished recordings older than the
     * chosen number of days. Transcripts and summaries are kept.
     */
    static void cleanupAudio(Context c) {
        int days = Prefs.audioDays(c);
        if (days <= 0) return;
        long cutoff = System.currentTimeMillis() - days * 24L * 60 * 60 * 1000;
        for (String id : ids(c)) {
            JSONObject m = meta(c, id);
            if (!"done".equals(m.optString("status"))) continue;
            if (m.optLong("startedAt", Long.MAX_VALUE) > cutoff) continue;
            if (!new File(new File(root(c), id), "transcript.txt").exists()) continue;
            List<File> segs = segments(c, id);
            if (segs.isEmpty()) continue;
            for (File f : segs) f.delete();
            set(c, id, "audioDeleted", true);
        }
    }

    static String when(JSONObject m) {
        long t = m.optLong("startedAt", 0);
        if (t == 0) return "";
        return new SimpleDateFormat("EEE MMM d, h:mm a", Locale.US).format(new Date(t));
    }

    static String statusLabel(JSONObject m) {
        String s = m.optString("status", "");
        String msg = m.optString("message", "");
        switch (s) {
            case "recording": return "Recording…";
            case "paused": return "Paused";
            case "recorded": return msg.isEmpty() ? "Waiting to transcribe" : msg;
            case "transcribing":
            case "summarizing":
            case "waiting": return msg.isEmpty() ? "Working…" : msg;
            case "labeling": return msg.isEmpty() ? "Labeling speakers" : msg;
            case "done": return msg.isEmpty() ? "Summary ready" : msg;
            case "error": return "Problem: " + msg;
            default: return s;
        }
    }
}
