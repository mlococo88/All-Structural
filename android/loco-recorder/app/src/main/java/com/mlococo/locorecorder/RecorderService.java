package com.mlococo.locorecorder;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Records in a foreground service (with its "Recording" notification), so it
 * keeps going with the screen off or another app open. Audio is written in
 * 10-minute parts: each part stays well under Groq's upload limit, and if the
 * phone ever kills the app, only the part in progress is lost.
 */
public class RecorderService extends Service {
    static final String ACT_START = "com.mlococo.locorecorder.START";
    static final String ACT_STOP = "com.mlococo.locorecorder.STOP";
    static final String ACT_PAUSE = "com.mlococo.locorecorder.PAUSE";
    static final String ACT_RESUME = "com.mlococo.locorecorder.RESUME";
    static final String ACT_BOOKMARK = "com.mlococo.locorecorder.BOOKMARK";
    private static final int NOTE_ID = 1;
    private static final int WATCH_NOTE_ID = 5;
    static final long SEG_MS = 10 * 60 * 1000L;

    private static volatile String currentId;
    private static volatile boolean paused;
    private static volatile long doneMs;
    private static volatile long runSince;
    private static volatile int bookmarks;

    private final Handler h = new Handler(Looper.getMainLooper());
    private MediaRecorder rec;
    private File segFile;
    private int seg;
    private long segDoneMs, segRunSince;
    private String title = "";
    private PowerManager.WakeLock wl;

    static boolean isRecording() {
        return currentId != null;
    }

    static boolean isPaused() {
        return paused;
    }

    static int bookmarkCount() {
        return bookmarks;
    }

    static String currentId() {
        return currentId;
    }

    static long elapsedMs() {
        long r = runSince;
        return doneMs + (r > 0 ? SystemClock.elapsedRealtime() - r : 0);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (ACT_START.equals(a)) {
            start(intent.getStringExtra("title"));
        } else if (currentId == null) {
            stopSelf();
        } else if (ACT_PAUSE.equals(a)) {
            pause();
        } else if (ACT_RESUME.equals(a)) {
            resume();
        } else if (ACT_BOOKMARK.equals(a)) {
            bookmark();
        } else if (ACT_STOP.equals(a)) {
            finish(true, null);
        }
        return START_NOT_STICKY;
    }

    private void start(String t) {
        Notes.channels(this);
        if (currentId != null) {
            goForeground();
            return;
        }
        Date now = new Date();
        String id = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(now);
        title = (t == null || t.trim().isEmpty())
                ? "Meeting " + new SimpleDateFormat("MMM d, h:mm a", Locale.US).format(now) : t.trim();
        JSONObject m = new JSONObject();
        try {
            m.put("title", title);
            m.put("startedAt", now.getTime());
            m.put("durationMs", 0);
            m.put("status", "recording");
            m.put("message", "");
        } catch (JSONException ignored) {
        }
        Store.saveMeta(this, id, m);
        currentId = id;
        paused = false;
        doneMs = 0;
        seg = 0;
        bookmarks = 0;
        try {
            goForeground();
        } catch (RuntimeException e) {
            finish(false, "Couldn't start recording: " + e.getMessage());
            return;
        }
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LocoRecorder:record");
        wl.acquire(12 * 60 * 60 * 1000L);
        try {
            startSegment();
        } catch (Exception e) {
            finish(false, "Couldn't open the microphone: " + e.getMessage());
            return;
        }
        runSince = SystemClock.elapsedRealtime();
        h.postDelayed(tick, 5000);
        updateNote();
        RecordTileService.refresh(this);
        WatchSync.push(this, title);
    }

    private void goForeground() {
        Notification n = note();
        if (Build.VERSION.SDK_INT >= 30) {
            startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        } else {
            startForeground(NOTE_ID, n);
        }
    }

    private void startSegment() throws IOException {
        File f = new File(Store.dir(this, currentId), String.format(Locale.US, "seg_%03d.m4a", seg));
        MediaRecorder r = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(this) : new MediaRecorder();
        try {
            r.setAudioSource(MediaRecorder.AudioSource.MIC);
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            r.setAudioChannels(1);
            r.setAudioSamplingRate(16000);
            r.setAudioEncodingBitRate(32000);
            r.setOutputFile(f.getAbsolutePath());
            r.prepare();
            r.start();
        } catch (IOException | RuntimeException e) {
            r.release();
            throw e;
        }
        rec = r;
        segFile = f;
        segDoneMs = 0;
        segRunSince = SystemClock.elapsedRealtime();
    }

    private void stopSegment() {
        MediaRecorder r = rec;
        rec = null;
        if (r == null) return;
        try {
            r.stop();
        } catch (RuntimeException e) {
            // stop() fails when nothing was captured; drop the empty file.
            if (segFile != null) segFile.delete();
        }
        r.release();
    }

    /** Every 5 s: start a new part after 10 minutes of audio, and save the running length. */
    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (currentId == null) return;
            if (!paused && rec != null) {
                long segMs = segDoneMs + (SystemClock.elapsedRealtime() - segRunSince);
                if (segMs >= SEG_MS) {
                    stopSegment();
                    seg++;
                    try {
                        startSegment();
                    } catch (Exception e) {
                        finish(true, "Recording stopped early: " + e.getMessage());
                        return;
                    }
                }
            }
            Store.set(RecorderService.this, currentId, "durationMs", elapsedMs());
            h.postDelayed(this, 5000);
        }
    };

    private void pause() {
        if (paused || rec == null) return;
        try {
            rec.pause();
        } catch (RuntimeException e) {
            return;
        }
        long now = SystemClock.elapsedRealtime();
        segDoneMs += now - segRunSince;
        doneMs += now - runSince;
        runSince = 0;
        paused = true;
        Store.status(this, currentId, "paused", "");
        updateNote();
        WatchSync.push(this, title);
    }

    private void resume() {
        if (!paused || rec == null) return;
        try {
            rec.resume();
        } catch (RuntimeException e) {
            return;
        }
        long now = SystemClock.elapsedRealtime();
        segRunSince = now;
        runSince = now;
        paused = false;
        Store.status(this, currentId, "recording", "");
        updateNote();
        WatchSync.push(this, title);
    }

    /** Marks this moment as important; the summary calls it out. */
    private void bookmark() {
        if (currentId == null) return;
        JSONObject m = Store.meta(this, currentId);
        JSONArray a = m.optJSONArray("bookmarks");
        if (a == null) a = new JSONArray();
        a.put(elapsedMs());
        try {
            m.put("bookmarks", a);
        } catch (JSONException ignored) {
        }
        Store.saveMeta(this, currentId, m);
        bookmarks = a.length();
        updateNote();
        WatchSync.push(this, title);
    }

    /** Stop recording; keep what was captured and (if there is a key) send it off for transcription. */
    private void finish(boolean process, String problem) {
        String id = currentId;
        long dur = elapsedMs();
        h.removeCallbacks(tick);
        stopSegment();
        currentId = null;
        paused = false;
        runSince = 0;
        doneMs = 0;
        if (wl != null && wl.isHeld()) wl.release();
        if (id != null) {
            Store.set(this, id, "durationMs", dur);
            if (problem != null && Store.segments(this, id).isEmpty()) {
                Store.status(this, id, "error", problem);
            } else {
                Store.status(this, id, "recorded", problem == null ? "" : problem);
            }
        }
        stopForeground(Service.STOP_FOREGROUND_REMOVE);
        getSystemService(NotificationManager.class).cancel(WATCH_NOTE_ID);
        stopSelf();
        RecordTileService.refresh(this);
        WatchSync.push(this, "");
        if (process && id != null && Prefs.canTranscribe(this)) {
            try {
                ProcessService.enqueue(this, id);
            } catch (RuntimeException ignored) {
                // Android may refuse from the background; it starts next time the app opens.
            }
        }
    }

    @Override
    public void onDestroy() {
        if (currentId != null) finish(false, "Recording was interrupted; the audio before that is kept.");
        super.onDestroy();
    }

    private void updateNote() {
        try {
            NotificationManager nm = getSystemService(NotificationManager.class);
            nm.notify(NOTE_ID, note());
            nm.notify(WATCH_NOTE_ID, watchNote());
        } catch (SecurityException ignored) {
        }
    }

    /** Not ongoing, so the watch shows it, with Pause / Bookmark / Stop buttons. */
    private Notification watchNote() {
        int fl = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent piStop = PendingIntent.getService(this, 11,
                new Intent(this, RecorderService.class).setAction(ACT_STOP), fl);
        PendingIntent piPause = PendingIntent.getService(this, 12,
                new Intent(this, RecorderService.class).setAction(paused ? ACT_RESUME : ACT_PAUSE), fl);
        PendingIntent piMark = PendingIntent.getService(this, 13,
                new Intent(this, RecorderService.class).setAction(ACT_BOOKMARK), fl);
        return new Notification.Builder(this, Notes.WATCH)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(paused ? "LocoRecorder paused" : "LocoRecorder recording")
                .setContentText(bookmarks > 0 ? title + "  ·  ★ " + bookmarks : title)
                .setOnlyAlertOnce(true)
                .setLocalOnly(false)
                .setCategory(Notification.CATEGORY_STATUS)
                .addAction(new Notification.Action.Builder((Icon) null, paused ? "Resume" : "Pause", piPause).build())
                .addAction(new Notification.Action.Builder((Icon) null, "Bookmark", piMark).build())
                .addAction(new Notification.Action.Builder((Icon) null, "Stop", piStop).build())
                .build();
    }

    private Notification note() {
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int fl = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent piOpen = PendingIntent.getActivity(this, 0, open, fl);
        PendingIntent piStop = PendingIntent.getService(this, 1,
                new Intent(this, RecorderService.class).setAction(ACT_STOP), fl);
        PendingIntent piPause = PendingIntent.getService(this, 2,
                new Intent(this, RecorderService.class).setAction(paused ? ACT_RESUME : ACT_PAUSE), fl);
        PendingIntent piMark = PendingIntent.getService(this, 3,
                new Intent(this, RecorderService.class).setAction(ACT_BOOKMARK), fl);
        Notification.Builder b = new Notification.Builder(this, Notes.REC)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(paused ? "Recording paused" : "Recording")
                .setContentText(bookmarks > 0 ? title + "  ·  ★ " + bookmarks : title)
                .setOngoing(true)
                .setContentIntent(piOpen)
                .setShowWhen(!paused)
                .setUsesChronometer(!paused)
                .setWhen(System.currentTimeMillis() - elapsedMs())
                .addAction(new Notification.Action.Builder((Icon) null, paused ? "Resume" : "Pause", piPause).build())
                .addAction(new Notification.Action.Builder((Icon) null, "Bookmark", piMark).build())
                .addAction(new Notification.Action.Builder((Icon) null, "Stop", piStop).build());
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }
}
