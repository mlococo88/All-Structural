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
 * Transcribes each audio part with Groq Whisper, then writes the summary.
 * Runs in the background with a progress notification. When Groq's free
 * limits are reached it waits as long as Groq asks, then carries on.
 */
public class ProcessService extends Service {
    private static final int NOTE_ID = 2;
    private static final LinkedHashSet<String> queue = new LinkedHashSet<>();
    private static volatile String active;
    private static Thread worker;
    private PowerManager.WakeLock wl;

    // About 2,200 tokens of transcript per request, to stay inside the free per-minute token limit.
    private static final int CHUNK_CHARS = 9000;
    private static final int NOTES_MAX = 12000;

    private static final String NOTES_PROMPT =
            "You are taking notes on one part of a work meeting transcript at an engineering firm "
            + "(topics may include bridges, transit, structures, construction and proposals). "
            + "Write concise plain-text notes: key points discussed, decisions, action items (who, what, "
            + "and when, if stated), numbers, dates and names mentioned, and open questions. "
            + "Use '- ' bullets. No markdown symbols such as ** or #, no tables. "
            + "Only include what is in the transcript.";

    private static final String FINAL_PROMPT =
            "You write meeting minutes from the transcript, or from notes on each part, of a work meeting "
            + "at an engineering firm. Output plain text in exactly this layout:\n\n"
            + "SUMMARY\n<a 3 to 6 sentence overview>\n\n"
            + "KEY POINTS\n- ...\n\n"
            + "DECISIONS\n- ... (write '- None recorded' if there are none)\n\n"
            + "ACTION ITEMS\n- [Owner] Task - due date if stated (use [Unassigned] when no owner is named)\n\n"
            + "OPEN QUESTIONS\n- ... (write '- None' if there are none)\n\n"
            + "Rules: use only information in the input; never invent names, dates or numbers; speech-to-text "
            + "can mishear technical terms, so keep wording close to what was said; no markdown symbols "
            + "such as ** or #.";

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

    /** Picks up anything left unfinished (e.g. the app was closed while waiting on Groq). */
    static void resumePending(Context c) {
        if (Prefs.key(c).isEmpty()) return;
        for (String id : Store.ids(c)) {
            if (id.equals(RecorderService.currentId())) continue;
            String s = Store.meta(c, id).optString("status");
            if (s.equals("recorded") || s.equals("transcribing") || s.equals("summarizing") || s.equals("waiting")) {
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
            String id;
            synchronized (queue) {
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
            try {
                process(id);
            } catch (Throwable t) {
                Store.status(this, id, "error", String.valueOf(t.getMessage()));
            }
        }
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
        String key = Prefs.key(this);
        String title = Store.meta(this, id).optString("title", "Recording");
        if (key.isEmpty()) {
            Store.status(this, id, "error", "Add your Groq API key in Settings, then tap Retry.");
            return;
        }
        List<File> segs = Store.segments(this, id);
        if (segs.isEmpty()) {
            Store.status(this, id, "error", "No audio was captured.");
            return;
        }
        File dir = Store.dir(this, id);
        for (int k = 0; k < segs.size(); k++) {
            final File seg = segs.get(k);
            File tr = new File(dir, seg.getName().replace(".m4a", ".txt"));
            if (tr.exists()) continue;
            String msg = segs.size() == 1 ? "Transcribing" : "Transcribing part " + (k + 1) + " of " + segs.size();
            Store.status(this, id, "transcribing", msg);
            progress(title + ": " + msg);
            String text = withRetry(id, () -> Groq.transcribe(key, seg));
            Store.write(tr, text.trim());
        }
        StringBuilder all = new StringBuilder();
        for (File seg : segs) {
            String t = Store.read(new File(dir, seg.getName().replace(".m4a", ".txt"))).trim();
            if (t.isEmpty()) continue;
            if (all.length() > 0) all.append("\n\n");
            all.append(t);
        }
        String transcript = all.toString();
        Store.write(new File(dir, "transcript.txt"), transcript);

        File sum = new File(dir, "summary.txt");
        if (!sum.exists()) {
            String s = transcript.trim().isEmpty()
                    ? "(No speech was detected in this recording.)"
                    : summarize(id, key, title, transcript);
            Store.write(sum, s.trim());
        }
        Store.status(this, id, "done", "");
        Notes.done(this, id, title);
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
        return withRetry(id, () -> Groq.chatAny(key, model, FINAL_PROMPT, input, 1800));
    }

    private String notes(String id, String key, String model, String title, List<String> chunks, String what) throws Exception {
        StringBuilder out = new StringBuilder();
        for (int k = 0; k < chunks.size(); k++) {
            String msg = "Summarizing " + what + " " + (k + 1) + " of " + chunks.size();
            Store.status(this, id, "summarizing", msg);
            progress(title + ": " + msg);
            final String input = "Meeting: " + title + "\n" + what + " " + (k + 1) + " of " + chunks.size()
                    + ":\n\n" + chunks.get(k);
            String n = withRetry(id, () -> Groq.chatAny(key, model, NOTES_PROMPT, input, 1200));
            out.append("Part ").append(k + 1).append(":\n").append(n.trim()).append("\n\n");
        }
        return out.toString().trim();
    }

    /** Splits text at paragraph or sentence breaks into pieces of about max characters. */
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

    private <T> T withRetry(String id, Call<T> call) throws Exception {
        int fails = 0;
        while (true) {
            try {
                return call.run();
            } catch (Groq.RateLimit r) {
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
                .setContentIntent(pi)
                .build();
    }
}
