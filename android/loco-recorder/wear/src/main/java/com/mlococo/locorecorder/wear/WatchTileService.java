package com.mlococo.locorecorder.wear;

import android.content.SharedPreferences;

import androidx.concurrent.futures.CallbackToFutureAdapter;
import androidx.wear.protolayout.ActionBuilders;
import androidx.wear.protolayout.ColorBuilders;
import androidx.wear.protolayout.DimensionBuilders;
import androidx.wear.protolayout.LayoutElementBuilders;
import androidx.wear.protolayout.ModifiersBuilders;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.TimelineBuilders;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import androidx.wear.tiles.TileService;

import com.google.common.util.concurrent.ListenableFuture;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** The LocoRecorder tile: Record, or Pause / Bookmark / Stop while recording. */
public class WatchTileService extends TileService {
    private static final String RES_VERSION = "1";
    private static final int WHITE = 0xFFFFFFFF;
    private static final int MUTED = 0xFFB0B5BA;
    private static final int RED = 0xFFC62828;
    private static final int RED_TEXT = 0xFFFF8A80;
    private static final int GREY = 0xFF3A3F45;

    @Override
    protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        TileBuilders.Tile tile = new TileBuilders.Tile.Builder()
                .setResourcesVersion(RES_VERSION)
                .setFreshnessIntervalMillis(5 * 60 * 1000)
                .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(layout()))
                .build();
        return CallbackToFutureAdapter.getFuture(c -> c.set(tile));
    }

    @Override
    protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(RequestBuilders.ResourcesRequest request) {
        ResourceBuilders.Resources res = new ResourceBuilders.Resources.Builder().setVersion(RES_VERSION).build();
        return CallbackToFutureAdapter.getFuture(c -> c.set(res));
    }

    @Override
    public void onTileAddEvent(androidx.wear.tiles.EventBuilders.TileAddEvent event) {
        Phone.send(this, "status", (ok, m) -> { });
    }

    private LayoutElementBuilders.LayoutElement layout() {
        SharedPreferences p = Phone.prefs(this);
        boolean rec = p.getBoolean("recording", false);
        boolean paused = p.getBoolean("paused", false);
        long started = p.getLong("startedAt", 0);
        int marks = p.getInt("bookmarks", 0);

        LayoutElementBuilders.Column.Builder col = new LayoutElementBuilders.Column.Builder()
                .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER);
        col.addContent(text(rec ? (paused ? "Paused" : "● Recording") : "LocoRecorder", 16,
                rec && !paused ? RED_TEXT : WHITE, true));
        String sub;
        if (rec && started > 0) {
            sub = "Since " + new SimpleDateFormat("h:mm a", Locale.US).format(new Date(started))
                    + (marks > 0 ? "  ·  ★ " + marks : "");
        } else {
            sub = "Records on your phone";
        }
        col.addContent(text(sub, 12, MUTED, false));
        col.addContent(spacer(10, 1));
        if (!rec) {
            col.addContent(chip("●  Record", "start", 120, RED));
        } else {
            LayoutElementBuilders.Row row = new LayoutElementBuilders.Row.Builder()
                    .addContent(chip(paused ? "Resume" : "Pause", paused ? "resume" : "pause", 74, GREY))
                    .addContent(spacer(1, 6))
                    .addContent(chip("★", "bookmark", 48, GREY))
                    .build();
            col.addContent(row);
            col.addContent(spacer(6, 1));
            col.addContent(chip("■  Stop", "stop", 128, GREY));
        }
        return new LayoutElementBuilders.Box.Builder()
                .setWidth(DimensionBuilders.expand())
                .setHeight(DimensionBuilders.expand())
                .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
                .setVerticalAlignment(LayoutElementBuilders.VERTICAL_ALIGN_CENTER)
                .addContent(col.build())
                .build();
    }

    private LayoutElementBuilders.LayoutElement text(String s, float sp, int color, boolean bold) {
        return new LayoutElementBuilders.Text.Builder()
                .setText(s)
                .setMaxLines(1)
                .setFontStyle(new LayoutElementBuilders.FontStyle.Builder()
                        .setSize(DimensionBuilders.sp(sp))
                        .setColor(ColorBuilders.argb(color))
                        .setWeight(bold ? LayoutElementBuilders.FONT_WEIGHT_BOLD : LayoutElementBuilders.FONT_WEIGHT_NORMAL)
                        .build())
                .build();
    }

    private LayoutElementBuilders.LayoutElement spacer(float h, float w) {
        return new LayoutElementBuilders.Spacer.Builder()
                .setHeight(DimensionBuilders.dp(h))
                .setWidth(DimensionBuilders.dp(w))
                .build();
    }

    private LayoutElementBuilders.LayoutElement chip(String label, String cmd, float widthDp, int bg) {
        ActionBuilders.LaunchAction launch = new ActionBuilders.LaunchAction.Builder()
                .setAndroidActivity(new ActionBuilders.AndroidActivity.Builder()
                        .setPackageName(getPackageName())
                        .setClassName(WatchActivity.class.getName())
                        .addKeyToExtraMapping("cmd", new ActionBuilders.AndroidStringExtra.Builder().setValue(cmd).build())
                        .build())
                .build();
        ModifiersBuilders.Modifiers mods = new ModifiersBuilders.Modifiers.Builder()
                .setClickable(new ModifiersBuilders.Clickable.Builder().setId("cmd_" + cmd).setOnClick(launch).build())
                .setBackground(new ModifiersBuilders.Background.Builder()
                        .setColor(ColorBuilders.argb(bg))
                        .setCorner(new ModifiersBuilders.Corner.Builder().setRadius(DimensionBuilders.dp(22)).build())
                        .build())
                .build();
        return new LayoutElementBuilders.Box.Builder()
                .setWidth(DimensionBuilders.dp(widthDp))
                .setHeight(DimensionBuilders.dp(44))
                .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
                .setVerticalAlignment(LayoutElementBuilders.VERTICAL_ALIGN_CENTER)
                .setModifiers(mods)
                .addContent(text(label, 15, WHITE, true))
                .build();
    }
}
