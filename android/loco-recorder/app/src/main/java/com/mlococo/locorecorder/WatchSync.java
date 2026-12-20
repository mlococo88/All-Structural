package com.mlococo.locorecorder;

import android.content.Context;

import com.google.android.gms.wearable.DataMap;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;

/** Tells the watch app whether a recording is running (Wear OS Data Layer). */
final class WatchSync {
    static final String STATUS_PATH = "/loco/status";
    static final String CMD_PATH = "/loco/cmd";

    private WatchSync() {}

    static void push(Context c, String title) {
        try {
            PutDataMapRequest r = PutDataMapRequest.create(STATUS_PATH);
            DataMap m = r.getDataMap();
            boolean rec = RecorderService.isRecording();
            m.putBoolean("recording", rec);
            m.putBoolean("paused", RecorderService.isPaused());
            m.putLong("startedAt", rec ? System.currentTimeMillis() - RecorderService.elapsedMs() : 0);
            m.putString("title", title == null ? "" : title);
            m.putInt("bookmarks", RecorderService.bookmarkCount());
            m.putLong("t", System.currentTimeMillis());
            Wearable.getDataClient(c).putDataItem(r.asPutDataRequest().setUrgent());
        } catch (RuntimeException ignored) {
            // No Google Play services or no watch: nothing to do.
        }
    }
}
