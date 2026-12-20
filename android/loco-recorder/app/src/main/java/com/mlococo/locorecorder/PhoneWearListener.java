package com.mlococo.locorecorder;

import android.content.Intent;
import android.provider.Settings;

import com.google.android.gms.wearable.MessageEvent;
import com.google.android.gms.wearable.WearableListenerService;

import java.nio.charset.StandardCharsets;

/** Receives Record / Stop / Pause / Resume / Bookmark taps from the watch. */
public class PhoneWearListener extends WearableListenerService {
    @Override
    public void onMessageReceived(MessageEvent e) {
        if (!WatchSync.CMD_PATH.equals(e.getPath())) return;
        String cmd = new String(e.getData(), StandardCharsets.UTF_8).trim();
        if (RecorderService.isRecording()) {
            String act = null;
            switch (cmd) {
                case "stop": act = RecorderService.ACT_STOP; break;
                case "pause": act = RecorderService.ACT_PAUSE; break;
                case "resume": act = RecorderService.ACT_RESUME; break;
                case "bookmark": act = RecorderService.ACT_BOOKMARK; break;
                default: break;
            }
            if (act != null) {
                try {
                    startService(new Intent(this, RecorderService.class).setAction(act));
                } catch (RuntimeException ignored) {
                }
            }
        } else if (cmd.equals("start")) {
            // Android only lets a background app open the microphone through a visible screen:
            // with "Display over other apps" allowed, open the invisible quick-record screen;
            // otherwise post a "Start recording" notification (it shows on the watch too).
            boolean started = false;
            if (Settings.canDrawOverlays(this)) {
                try {
                    startActivity(new Intent(this, QuickRecordActivity.class)
                            .setAction(QuickRecordActivity.ACT_START)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    started = true;
                } catch (RuntimeException ignored) {
                }
            }
            if (!started) Notes.askToStart(this);
        }
        WatchSync.push(this, null);
    }
}
