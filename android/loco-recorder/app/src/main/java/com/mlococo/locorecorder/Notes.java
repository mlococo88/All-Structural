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

    private Notes() {}

    static void channels(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(REC, "Recording", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel(PROC, "Transcribing", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel(DONE, "Summaries ready", NotificationManager.IMPORTANCE_DEFAULT));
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
