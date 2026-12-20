package com.mlococo.locorecorder.wear;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.wear.tiles.TileService;

import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.wearable.Node;
import com.google.android.gms.wearable.Wearable;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.TimeUnit;

/** Sends commands to the phone app and keeps the last known recording status. */
final class Phone {
    static final String CMD_PATH = "/loco/cmd";
    static final String STATUS_PATH = "/loco/status";

    interface Done {
        void on(boolean ok, String message);
    }

    private Phone() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("loco_watch", Context.MODE_PRIVATE);
    }

    static boolean recording(Context c) {
        return prefs(c).getBoolean("recording", false);
    }

    static boolean paused(Context c) {
        return prefs(c).getBoolean("paused", false);
    }

    /** cmd: start, stop, pause, resume, bookmark, status. Runs off the main thread. */
    static void send(Context c, String cmd, Done done) {
        Context app = c.getApplicationContext();
        new Thread(() -> {
            try {
                List<Node> nodes = Tasks.await(Wearable.getNodeClient(app).getConnectedNodes(), 10, TimeUnit.SECONDS);
                if (nodes.isEmpty()) {
                    done.on(false, "Phone not connected");
                    return;
                }
                for (Node n : nodes) {
                    Tasks.await(Wearable.getMessageClient(app)
                            .sendMessage(n.getId(), CMD_PATH, cmd.getBytes(StandardCharsets.UTF_8)), 10, TimeUnit.SECONDS);
                }
                guess(app, cmd);
                done.on(true, label(cmd));
            } catch (Exception e) {
                done.on(false, "Couldn't reach the phone");
            }
        }, "loco-send").start();
    }

    /** Shows the expected state right away; the phone confirms a moment later. */
    private static void guess(Context c, String cmd) {
        SharedPreferences.Editor e = prefs(c).edit();
        switch (cmd) {
            case "start":
                e.putBoolean("recording", true).putBoolean("paused", false)
                        .putLong("startedAt", System.currentTimeMillis()).putInt("bookmarks", 0);
                break;
            case "stop":
                e.putBoolean("recording", false).putBoolean("paused", false);
                break;
            case "pause":
                e.putBoolean("paused", true);
                break;
            case "resume":
                e.putBoolean("paused", false);
                break;
            case "bookmark":
                e.putInt("bookmarks", prefs(c).getInt("bookmarks", 0) + 1);
                break;
            default:
                break;
        }
        e.apply();
        refreshTile(c);
    }

    static void refreshTile(Context c) {
        try {
            TileService.getUpdater(c).requestUpdate(WatchTileService.class);
        } catch (RuntimeException ignored) {
        }
    }

    static String label(String cmd) {
        switch (cmd) {
            case "start": return "Recording";
            case "stop": return "Saved";
            case "pause": return "Paused";
            case "resume": return "Recording";
            case "bookmark": return "Bookmarked";
            default: return "";
        }
    }
}
