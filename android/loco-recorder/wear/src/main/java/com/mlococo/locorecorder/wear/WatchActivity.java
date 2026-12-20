package com.mlococo.locorecorder.wear;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Watch screen: Record / Stop, Pause / Resume, Bookmark. Also handles the tile's
 * buttons (they open this screen with a "cmd" extra; it sends it and closes).
 */
public class WatchActivity extends Activity {
    private static final int RED = 0xFFC62828;
    private static final int GREY = 0xFF3A3F45;
    private static volatile WatchActivity showing;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private TextView status, sub;
    private Button main, pause, mark;
    private boolean fromTile;

    static void poke() {
        WatchActivity a = showing;
        if (a != null) a.ui.post(a::refresh);
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            refresh();
            ui.postDelayed(this, 1000);
        }
    };

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.BLACK);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        int pad = dp(22);
        col.setPadding(pad, dp(26), pad, dp(30));
        scroll.addView(col);

        status = new TextView(this);
        status.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        status.setTypeface(Typeface.DEFAULT_BOLD);
        status.setGravity(Gravity.CENTER);
        col.addView(status, matchWrap());
        sub = new TextView(this);
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        sub.setTextColor(0xFFB0B5BA);
        sub.setGravity(Gravity.CENTER);
        col.addView(sub, matchWrap());

        main = button();
        main.setOnClickListener(v -> act(Phone.recording(this) ? "stop" : "start"));
        col.addView(main, buttonParams());
        pause = button();
        pause.setOnClickListener(v -> act(Phone.paused(this) ? "resume" : "pause"));
        col.addView(pause, buttonParams());
        mark = button();
        mark.setText("★  Bookmark");
        mark.setOnClickListener(v -> act("bookmark"));
        col.addView(mark, buttonParams());

        setContentView(scroll);
        handle(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handle(intent);
    }

    @Override
    protected void onResume() {
        super.onResume();
        showing = this;
        ui.post(tick);
        if (!fromTile) Phone.send(this, "status", (ok, m) -> { });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (showing == this) showing = null;
        ui.removeCallbacks(tick);
    }

    private void handle(Intent i) {
        String cmd = i == null ? null : i.getStringExtra("cmd");
        fromTile = cmd != null;
        if (cmd != null) {
            i.removeExtra("cmd");
            act(cmd);
        }
    }

    private void act(String cmd) {
        status.setText("Sending…");
        Phone.send(this, cmd, (ok, msg) -> ui.post(() -> {
            refresh();
            status.setText(msg);
            status.setTextColor(ok ? Color.WHITE : 0xFFFF8A80);
            if (fromTile && ok) ui.postDelayed(this::finish, 900);
        }));
    }

    private void refresh() {
        boolean rec = Phone.recording(this), paused = Phone.paused(this);
        status.setText(rec ? (paused ? "Paused" : "● Recording") : "Ready");
        status.setTextColor(rec && !paused ? 0xFFFF8A80 : Color.WHITE);
        long started = Phone.prefs(this).getLong("startedAt", 0);
        int marks = Phone.prefs(this).getInt("bookmarks", 0);
        if (rec && started > 0) {
            String t = "Since " + new SimpleDateFormat("h:mm a", Locale.US).format(new Date(started));
            sub.setText(marks > 0 ? t + "  ·  ★ " + marks : t);
        } else {
            sub.setText("Records on your phone");
        }
        main.setText(rec ? "■  Stop" : "●  Record");
        main.setBackground(pill(rec ? GREY : RED));
        pause.setVisibility(rec ? View.VISIBLE : View.GONE);
        pause.setText(paused ? "Resume" : "Pause");
        pause.setBackground(pill(GREY));
        mark.setVisibility(rec ? View.VISIBLE : View.GONE);
        mark.setBackground(pill(GREY));
    }

    private Button button() {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        b.setStateListAnimator(null);
        return b;
    }

    private GradientDrawable pill(int color) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(24));
        return g;
    }

    private LinearLayout.LayoutParams buttonParams() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(48));
        lp.topMargin = dp(8);
        return lp;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
    }

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
