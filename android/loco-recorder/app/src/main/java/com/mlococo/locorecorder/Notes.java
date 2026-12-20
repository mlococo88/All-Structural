package com.mlococo.locorecorder;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

/** Notification channels and the "summary ready" alert. */
final class Notes {
    static final String REC = "recording";
    static final String PROC = "processing";
    static final String DONE = "done";
    static final String WATCH = "watch";

    private Notes() {}

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(REC, "Recording", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel(PROC, "Transcribing", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel(DONE, "Summaries ready", NotificationManager.IMPORTANCE_DEFAULT));
        // Silent copy of the recording controls that watches mirror (they skip ongoing notifications).
        NotificationChannel w = new NotificationChannel(WATCH, "Watch controls", NotificationManager.IMPORTANCE_DEFAULT);
        w.setSound(null, null);
        w.enableVibration(false);
        nm.createNotificationChannel(w);
    }

    /** Fallback when the watch asks to record but the app can't open the microphone by itself. */
    static void askToStart(Context c) {
        channels(c);
        Intent i = new Intent(c, QuickRecordActivity.class).setAction(QuickRecordActivity.ACT_START)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, 77, i,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new Notification.Builder(c, DONE)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle("Start recording?")
                .setContentText("Tap to start LocoRecorder")
                .setAutoCancel(true)
                .setContentIntent(pi)
                .addAction(new Notification.Action.Builder((android.graphics.drawable.Icon) null, "Start", pi).build())
                .build();
        try {
            c.getSystemService(NotificationManager.class).notify(77, n);
        } catch (SecurityException ignored) {
        }
    }

    static void done(Context c, String id, String title, String what) {
        channels(c);
        Intent i = new Intent(c, DetailActivity.class).putExtra("id", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, id.hashCode(), i,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new Notification.Builder(c, DONE)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(what)
                .setContentText(title)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build();
        try {
            c.getSystemService(NotificationManager.class).notify(1000 + (id.hashCode() & 0xffff), n);
        } catch (SecurityException ignored) {
        }
    }
}
