package com.mlococo.locorecorder;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Iterator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;

/**
 * Turns recordings into transcripts (on the phone with Whisper, or with Groq),
 * labels speakers and writes the summary (Groq). Runs in the background with a
 * progress notification. When Groq's free limits are reached it either waits
 * as long as Groq asks or, in "Groq, phone as backup" mode, switches to the phone.
 */
public class ProcessService extends Service {
    private static final int NOTE_ID = 2;
    private static final LinkedHashSet<String> queue = new LinkedHashSet<>();
    private static volatile String active;
    private static volatile boolean wantModel;
    private static Thread worker;
    private PowerManager.WakeLock wl;

    // About 2,200 tokens of transcript per request, inside the free per-minute token limit.
    private static final int CHUNK_CHARS = 9000;
    private static final int NOTES_MAX = 12000;
    // Speaker labeling writes the text back out, so its pieces are smaller.
    private static final int LABEL_CHARS = 5000;

    private static final String NOTES_PROMPT =
            "You are taking notes on one part of a work meeting transcript at an engineering firm "
            + "(topics may include bridges, transit, structures, construction and proposals). "
            + "Write concise plain-text notes: key points discussed, decisions, action items (who, what, "
            + "and when, if stated), numbers, dates and names mentioned, and open questions. "
            + "Use '- ' bullets. No markdown symbols such as ** or #, no tables. "
            + "Only include what is in the transcript. If the text contains [BOOKMARK], the user flagged "
            + "that moment as important: add a note starting 'BOOKMARK:' saying what was being discussed there.";

    private static final String FINAL_PROMPT =
            "You write meeting minutes from the transcript, or from notes on each part, of a work meeting "
            + "at an engineering firm. Output plain text in exactly this layout:\n\n"
            + "SUMMARY\n<a 3 to 6 sentence overview>\n\n"
            + "KEY POINTS\n- ...\n\n"
            + "DECISIONS\n- ... (write '- None recorded' if there are none)\n\n"
            + "ACTION ITEMS\n- [Owner] Task - due date if stated (use [Unassigned] when no owner is named)\n\n"
            + "OPEN QUESTIONS\n- ... (write '- None' if there are none)\n\n"
            + "If the input contains [BOOKMARK] markers or 'BOOKMARK:' notes, the user flagged those moments "
            + "as important: add a BOOKMARKED MOMENTS section after KEY POINTS with one '- ' line per "
            + "bookmark saying what was being discussed right there.\n\n"
            + "Rules: use only information in the input; never invent names, dates or numbers; speech-to-text "
            + "can mishear technical terms, so keep wording close to what was said; when the transcript "
            + "labels speakers (e.g. 'Speaker 2:' or a name), use those labels as owners; no markdown "
            + "symbols such as ** or #.";

    private static final String LABEL_PROMPT =
            "You split part of a meeting transcript into speaker turns. The transcript has no speaker "
            + "information, so infer where the speaker changes from the conversation itself: questions and "
            + "answers, people addressed by name, replies, hand-offs, changes of topic or viewpoint. "
            + "Output the same words, in order, as lines in the form 'Speaker N: text', starting a new "
            + "line at each change of speaker. Reuse the labels of the speakers identified so far when the "
            + "same person continues or returns. Keep any [BOOKMARK] markers exactly where they are. Do not summarize, skip, reword or add anything. "
            + "Output only the labeled lines.";

    interface Call<T> {
        T run() throws Exception;
    }

    static void enqueue(Context c, String id) {
        synchronized (queue) {
            if (id.equals(active)) return;
            queue.add(id);
        }
        c.startForegroundService(new Intent(c, ProcessService.class));
    }

    /** Downloads the on-phone speech model now (from Settings). */
    static void downloadModel(Context c) {
        wantModel = true;
        Whisper.downloadStatus = "Starting speech model download…";
        c.startForegroundService(new Intent(c, ProcessService.class));
    }

    /** Picks up anything left unfinished (e.g. the app was closed while waiting on Groq). */
    static void resumePending(Context c) {
        if (!Prefs.canTranscribe(c)) return;
        for (String id : Store.ids(c)) {
            if (id.equals(RecorderService.currentId())) continue;
            String s = Store.meta(c, id).optString("status");
            if (s.equals("recorded") || s.equals("transcribing") || s.equals("summarizing")
                    || s.equals("labeling") || s.equals("waiting")) {
                try {
                    enqueue(c, id);
                } catch (RuntimeException ignored) {
                }
            }
        }
    }

    static boolean isBusy(String id) {
        if (id.equals(active)) return true;
        synchronized (queue) {
            return queue.contains(id);
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Notes.channels(this);
        Notification n = progressNote("Preparing…");
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(NOTE_ID, n);
        }
        synchronized (queue) {
            if (worker == null) {
                if (wl == null) {
                    PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                    wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LocoRecorder:process");
                    wl.acquire(6 * 60 * 60 * 1000L);
                }
                worker = new Thread(this::loop, "LocoRecorder-process");
                worker.start();
            }
        }
        return START_NOT_STICKY;
    }

    private void loop() {
        while (true) {
            String id = null;
            boolean model = false;
            synchronized (queue) {
                if (wantModel) {
                    wantModel = false;
                    model = true;
                } else {
                    Iterator<String> it = queue.iterator();
                    if (!it.hasNext()) {
                        worker = null;
                        active = null;
                        break;
                    }
                    id = it.next();
                    it.remove();
                    active = id;
                }
            }
            if (model) {
                try {
                    Whisper.ensureModel(this, Prefs.phoneModel(this), this::progress);
                    Whisper.downloadStatus = "";
                } catch (Throwable t) {
                    Whisper.downloadStatus = "Speech model download failed: " + t.getMessage();
                }
                continue;
            }
            try {
                process(id);
            } catch (Throwable t) {
                Store.status(this, id, "error", String.valueOf(t.getMessage()));
            }
        }
        Store.cleanupAudio(this);
        new Handler(Looper.getMainLooper()).post(() -> {
            synchronized (queue) {
                if (worker != null) return;
            }
            if (wl != null && wl.isHeld()) wl.release();
            wl = null;
            stopForeground(Service.STOP_FOREGROUND_REMOVE);
            stopSelf();
        });
    }

    private void process(String id) throws Exception {
        JSONObject meta = Store.meta(this, id);
        String title = meta.optString("title", "Recording");
        String key = Prefs.key(this);
        String engine = meta.optString("engine", "");
        if (engine.isEmpty()) engine = Prefs.mode(this);
        if (key.isEmpty()) engine = Prefs.MODE_PHONE;

        File dir = Store.dir(this, id);
        File trFile = new File(dir, "transcript.txt");
        List<File> segs = Store.segments(this, id);
        if (segs.isEmpty() && !trFile.exists()) {
            Store.status(this, id, "error", "No audio was captured.");
            return;
        }

        if (!segs.isEmpty()) {
            Whisper.Session phone = null;
            long groqBlockedUntil = 0;
            try {
                for (int k = 0; k < segs.size(); k++) {
                    final File seg = segs.get(k);
                    File tr = new File(dir, seg.getName().replace(".m4a", ".txt"));
                    if (tr.exists()) continue;
                    final String part = segs.size() == 1 ? "" : " part " + (k + 1) + " of " + segs.size();
                    String text = null;
                    boolean tryGroq = !Prefs.MODE_PHONE.equals(engine) && System.currentTimeMillis() >= groqBlockedUntil;
                    if (tryGroq) {
                        String msg = "Transcribing" + part + " (Groq)";
                        Store.status(this, id, "transcribing", msg);
                        progress(title + ": " + msg);
                        if (Prefs.MODE_GROQ.equals(engine)) {
                            text = withRetry(id, () -> Groq.transcribe(key, seg), true);
                        } else {
                            try {
                                text = withRetry(id, () -> Groq.transcribe(key, seg), false);
                            } catch (Groq.RateLimit r) {
                                groqBlockedUntil = System.currentTimeMillis() + r.waitMs;
                            } catch (IOException e) {
                                groqBlockedUntil = Long.MAX_VALUE;
                            }
                        }
                    }
                    if (text == null) {
                        if (phone == null) {
                            File model = Whisper.ensureModel(this, Prefs.phoneModel(this), s -> {
                                Store.status(this, id, "transcribing", s);
                                progress(title + ": " + s);
                            });
                            phone = new Whisper.Session(model);
                        }
                        final String base = "Transcribing" + part + " on the phone";
                        Store.status(this, id, "transcribing", base);
                        progress(title + ": " + base);
                        text = phone.transcribe(seg, pct -> {
                            Store.status(this, id, "transcribing", base + " " + pct);
                            progress(title + ": " + base + " " + pct);
                        });
                    }
                    Store.write(tr, text.trim());
                }
            } finally {
                if (phone != null) phone.close();
            }
            StringBuilder all = new StringBuilder();
            org.json.JSONArray marks = meta.optJSONArray("bookmarks");
            long dur = meta.optLong("durationMs");
            for (File seg : segs) {
                String t = Store.read(new File(dir, seg.getName().replace(".m4a", ".txt"))).trim();
                t = markBookmarks(t, seg.getName(), marks, dur);
                if (t.isEmpty()) continue;
                if (all.length() > 0) all.append("\n\n");
                all.append(t);
            }
            if (!trFile.exists() || all.length() > 0) Store.write(trFile, all.toString());
        }
        String transcript = Store.read(trFile);

        boolean forceSummary = meta.optBoolean("forceSummary");
        boolean forceSpeakers = meta.optBoolean("forceSpeakers");
        boolean useGroqText = !key.isEmpty() && (Prefs.summarize(this) || forceSummary) && !transcript.trim().isEmpty();
        File labeled = new File(dir, "labeled.txt");
        if (useGroqText && (Prefs.speakers(this) || forceSpeakers) && !labeled.exists()) {
            String l = labelSpeakers(id, key, title, transcript);
            if (!l.trim().isEmpty()) Store.write(labeled, l.trim());
        }
        File sum = new File(dir, "summary.txt");
        if (!sum.exists()) {
            if (transcript.trim().isEmpty()) {
                Store.write(sum, "(No speech was detected in this recording.)");
            } else if (useGroqText) {
                String forSummary = labeled.exists() ? Store.read(labeled) : transcript;
                Store.write(sum, summarize(id, key, title, forSummary).trim());
            }
        }
        Store.set(this, id, "forceSummary", false);
        Store.set(this, id, "forceSpeakers", false);
        boolean hasSummary = sum.exists();
        Store.status(this, id, "done", hasSummary ? "" : "Transcript ready");
        Notes.done(this, id, title, hasSummary ? "Summary ready" : "Transcript ready");
    }

    private String labelSpeakers(String id, String key, String title, String transcript) throws Exception {
        String model = Prefs.model(this);
        List<String> chunks = split(transcript, LABEL_CHARS);
        StringBuilder out = new StringBuilder();
        for (int k = 0; k < chunks.size(); k++) {
            String msg = "Labeling speakers" + (chunks.size() == 1 ? "" : " " + (k + 1) + " of " + chunks.size());
            Store.status(this, id, "labeling", msg);
            progress(title + ": " + msg);
            String known = String.join(", ", Speakers.labels(out.toString()));
            String tail = out.length() > 700 ? out.substring(out.length() - 700) : out.toString();
            final String input = "Speakers identified so far: " + (known.isEmpty() ? "none yet" : known)
                    + "\n\nEnd of the previous part (already labeled, for context only):\n"
                    + (tail.isEmpty() ? "(this is the start)" : tail)
                    + "\n\nLabel this part:\n" + chunks.get(k);
            String labeledPart = withRetry(id, () -> Groq.chatAny(key, model, LABEL_PROMPT, input, 2600), true);
            out.append(labeledPart.trim()).append("\n");
        }
        return out.toString();
    }

    private String summarize(String id, String key, String title, String transcript) throws Exception {
        String model = Prefs.model(this);
        List<String> chunks = split(transcript, CHUNK_CHARS);
        String material;
        boolean isNotes = chunks.size() > 1;
        if (!isNotes) {
            material = transcript;
        } else {
            material = notes(id, key, model, title, chunks, "part");
            // A very long meeting: condense the notes again so the last request stays small.
            for (int pass = 0; pass < 3 && material.length() > NOTES_MAX; pass++) {
                material = notes(id, key, model, title, split(material, CHUNK_CHARS), "section of notes");
            }
        }
        Store.status(this, id, "summarizing", "Writing the summary");
        progress(title + ": writing the summary");
        final String input = "Meeting: " + title + "\n\n"
                + (isNotes ? "Notes on each part of the meeting:\n\n" : "Transcript:\n\n") + material;
        return withRetry(id, () -> Groq.chatAny(key, model, FINAL_PROMPT, input, 1800), true);
    }

    private String notes(String id, String key, String model, String title, List<String> chunks, String what) throws Exception {
        StringBuilder out = new StringBuilder();
        for (int k = 0; k < chunks.size(); k++) {
            String msg = "Summarizing " + what + " " + (k + 1) + " of " + chunks.size();
            Store.status(this, id, "summarizing", msg);
            progress(title + ": " + msg);
            final String input = "Meeting: " + title + "\n" + what + " " + (k + 1) + " of " + chunks.size()
                    + ":\n\n" + chunks.get(k);
            String n = withRetry(id, () -> Groq.chatAny(key, model, NOTES_PROMPT, input, 1200), true);
            out.append("Part ").append(k + 1).append(":\n").append(n.trim()).append("\n\n");
        }
        return out.toString().trim();
    }

    /**
     * Puts a [BOOKMARK] marker in a part's text where each bookmark was tapped. Parts have no
     * timestamps, so the spot is estimated by time through the part, moved to the next
     * sentence end.
     */
    static String markBookmarks(String text, String segName, org.json.JSONArray marks, long durMs) {
        if (marks == null || marks.length() == 0 || text.isEmpty()) return text;
        int k;
        try {
            k = Integer.parseInt(segName.substring(4, 7));
        } catch (RuntimeException e) {
            return text;
        }
        long start = k * RecorderService.SEG_MS;
        long len = Math.min(RecorderService.SEG_MS, durMs - start);
        if (len <= 0) len = RecorderService.SEG_MS;
        List<Integer> spots = new ArrayList<>();
        for (int i = 0; i < marks.length(); i++) {
            long b = marks.optLong(i, -1);
            if (b < start || b >= start + RecorderService.SEG_MS) continue;
            double frac = Math.max(0, Math.min(1, (b - start) / (double) len));
            int pos = (int) (frac * text.length());
            int dot = text.indexOf(". ", pos);
            if (dot >= 0 && dot - pos < 250) pos = dot + 1;
            spots.add(Math.min(pos, text.length()));
        }
        java.util.Collections.sort(spots, java.util.Collections.reverseOrder());
        StringBuilder sb = new StringBuilder(text);
        for (int p : spots) sb.insert(p, " [BOOKMARK] ");
        return sb.toString().replace("  ", " ").trim();
    }

    /** Splits text at line or sentence breaks into pieces of about max characters. */
    static List<String> split(String text, int max) {
        List<String> out = new ArrayList<>();
        int i = 0, n = text.length();
        while (i < n) {
            int end = Math.min(n, i + max);
            if (end < n) {
                int cut = text.lastIndexOf("\n", end);
                if (cut <= i + max / 2) cut = text.lastIndexOf(". ", end);
                if (cut > i + max / 2) end = cut + 1;
            }
            String piece = text.substring(i, end).trim();
            if (!piece.isEmpty()) out.add(piece);
            i = end;
        }
        if (out.isEmpty()) out.add(text);
        return out;
    }

    /** Retries network errors; on Groq's rate limit either waits (waitOnLimit) or rethrows it. */
    private <T> T withRetry(String id, Call<T> call, boolean waitOnLimit) throws Exception {
        int fails = 0;
        while (true) {
            try {
                return call.run();
            } catch (Groq.RateLimit r) {
                if (!waitOnLimit) throw r;
                long w = Math.max(5000, r.waitMs);
                String at = new SimpleDateFormat("h:mm a", Locale.US).format(new Date(System.currentTimeMillis() + w));
                String m = "Groq free limit reached; continuing about " + at;
                Store.status(this, id, "waiting", m);
                progress(m);
                Thread.sleep(w);
            } catch (Groq.Fatal f) {
                throw f;
            } catch (IOException e) {
                if (++fails >= 4) throw new IOException("Network problem: " + e.getMessage() + ". Tap Retry.");
                String m = "Network problem; retrying…";
                Store.status(this, id, "waiting", m);
                progress(m);
                Thread.sleep(15000L * fails);
            }
        }
    }

    private void progress(String text) {
        try {
            getSystemService(NotificationManager.class).notify(NOTE_ID, progressNote(text));
        } catch (SecurityException ignored) {
        }
    }

    private Notification progressNote(String text) {
        PendingIntent pi = PendingIntent.getActivity(this, 0,
                new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this, Notes.PROC)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle("Transcribing")
                .setContentText(text)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(pi)
                .build();
    }
}
