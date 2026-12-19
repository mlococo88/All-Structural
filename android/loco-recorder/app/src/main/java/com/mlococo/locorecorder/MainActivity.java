package com.mlococo.locorecorder;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private TextView timer, stateLine, keyLine;
    private Button recBtn, pauseBtn;
    private EditText titleIn;
    private LinearLayout list;
    private String listSig = "";

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            refresh();
            ui.postDelayed(this, 500);
        }
    };

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Ui.BG);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Ui.BG);
        scroll.setFitsSystemWindows(true);
        LinearLayout root = Ui.col(this);
        int p = Ui.dp(this, 18);
        root.setPadding(p, Ui.dp(this, 14), p, Ui.dp(this, 28));
        scroll.addView(root);

        LinearLayout head = Ui.row(this);
        head.addView(Ui.text(this, "LocoRecorder", 24, Ui.INK, true), Ui.weight());
        Button settings = Ui.button(this, "Settings");
        settings.setOnClickListener(v -> showSettings());
        head.addView(settings);
        root.addView(head);

        keyLine = Ui.text(this, "", 14, Ui.RED, false);
        keyLine.setOnClickListener(v -> showSettings());
        root.addView(keyLine);

        LinearLayout card = Ui.card(this);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        titleIn = new EditText(this);
        titleIn.setHint("Meeting title (optional)");
        titleIn.setSingleLine(true);
        card.addView(titleIn, Ui.matchWrap());

        timer = Ui.text(this, "00:00", 34, Ui.INK, true);
        timer.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));
        timer.setGravity(Gravity.CENTER);
        card.addView(timer, Ui.matchWrap());

        stateLine = Ui.text(this, "Ready", 15, Ui.MUTED, false);
        stateLine.setGravity(Gravity.CENTER);
        card.addView(stateLine, Ui.matchWrap());

        recBtn = new Button(this);
        recBtn.setAllCaps(false);
        recBtn.setTextSize(16);
        recBtn.setStateListAnimator(null);
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(Ui.dp(this, 160), Ui.dp(this, 48));
        rp.topMargin = Ui.dp(this, 14);
        card.addView(recBtn, rp);
        recBtn.setOnClickListener(v -> onRecord());

        pauseBtn = Ui.button(this, "Pause");
        LinearLayout.LayoutParams pp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        pp.topMargin = Ui.dp(this, 12);
        card.addView(pauseBtn, pp);
        pauseBtn.setOnClickListener(v -> sendToRecorder(
                RecorderService.isPaused() ? RecorderService.ACT_RESUME : RecorderService.ACT_PAUSE));

        TextView note = Ui.text(this, "Keeps recording with the screen off. Let everyone know you're recording.",
                12, Ui.MUTED, false);
        note.setGravity(Gravity.CENTER);
        note.setPadding(0, Ui.dp(this, 12), 0, 0);
        card.addView(note, Ui.matchWrap());
        root.addView(card);

        TextView lh = Ui.text(this, "Recordings", 18, Ui.INK, true);
        lh.setPadding(0, Ui.dp(this, 22), 0, 0);
        root.addView(lh);
        list = Ui.col(this);
        root.addView(list, Ui.matchWrap());

        setContentView(scroll);
        askPermissions();
    }

    @Override
    protected void onResume() {
        super.onResume();
        markInterrupted();
        ProcessService.resumePending(this);
        listSig = "";
        ui.post(tick);
    }

    @Override
    protected void onPause() {
        super.onPause();
        ui.removeCallbacks(tick);
    }

    /** A recording left "recording" with no recorder running was cut off (phone restart etc.). */
    private void markInterrupted() {
        for (String id : Store.ids(this)) {
            if (id.equals(RecorderService.currentId())) continue;
            String s = Store.meta(this, id).optString("status");
            if (s.equals("recording") || s.equals("paused")) {
                Store.status(this, id, "recorded", "");
            }
        }
    }

    private void onRecord() {
        if (RecorderService.isRecording()) {
            sendToRecorder(RecorderService.ACT_STOP);
            return;
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            askPermissions();
            toast("Allow microphone access to record.");
            return;
        }
        Intent i = new Intent(this, RecorderService.class)
                .setAction(RecorderService.ACT_START)
                .putExtra("title", titleIn.getText().toString().trim());
        startForegroundService(i);
        titleIn.setText("");
        titleIn.clearFocus();
    }

    private void sendToRecorder(String action) {
        startService(new Intent(this, RecorderService.class).setAction(action));
    }

    private void refresh() {
        boolean rec = RecorderService.isRecording();
        boolean paused = RecorderService.isPaused();
        timer.setText(Ui.dur(rec ? RecorderService.elapsedMs() : 0));
        recBtn.setText(rec ? "■  Stop" : "●  Record");
        recBtn.setTextColor(rec ? Color.WHITE : Ui.INK);
        recBtn.setBackground(Ui.pill(this, rec ? 0xFF4B5563 : Color.WHITE, rec ? 0xFF4B5563 : 0xFFD1D5DB));
        pauseBtn.setVisibility(rec ? View.VISIBLE : View.GONE);
        pauseBtn.setText(paused ? "Resume" : "Pause");
        stateLine.setText(rec ? (paused ? "Paused" : "● Recording") : "Ready");
        stateLine.setTextColor(Ui.MUTED);
        titleIn.setEnabled(!rec);
        boolean noKey = Prefs.key(this).isEmpty();
        keyLine.setText(noKey ? "Tap here to add your free Groq API key, so recordings get transcripts and summaries." : "");
        keyLine.setVisibility(noKey ? View.VISIBLE : View.GONE);
        rebuildList();
    }

    private void rebuildList() {
        List<String> ids = Store.ids(this);
        List<JSONObject> metas = new ArrayList<>();
        StringBuilder sig = new StringBuilder();
        for (String id : ids) {
            JSONObject m = Store.meta(this, id);
            metas.add(m);
            sig.append(id).append(m.optString("status")).append(m.optString("message"))
                    .append(m.optString("title")).append(m.optLong("durationMs") / 1000).append('|');
        }
        if (sig.toString().equals(listSig)) return;
        listSig = sig.toString();
        list.removeAllViews();
        if (ids.isEmpty()) {
            TextView t = Ui.text(this, "No recordings yet.", 14, Ui.MUTED, false);
            t.setPadding(0, Ui.dp(this, 10), 0, 0);
            list.addView(t);
            return;
        }
        for (int k = 0; k < ids.size(); k++) {
            final String id = ids.get(k);
            JSONObject m = metas.get(k);
            LinearLayout c = Ui.card(this);
            c.addView(Ui.text(this, m.optString("title", "Recording"), 16, Ui.INK, true));
            String status = m.optString("status");
            TextView sub = Ui.text(this, Store.when(m) + "  ·  " + Ui.dur(m.optLong("durationMs")), 13, Ui.MUTED, false);
            c.addView(sub);
            TextView st = Ui.text(this, Store.statusLabel(m), 13,
                    status.equals("error") ? Ui.RED : status.equals("done") ? 0xFF2E7D32 : Ui.MUTED, false);
            c.addView(st);
            c.setOnClickListener(v -> startActivity(new Intent(this, DetailActivity.class).putExtra("id", id)));
            list.addView(c);
        }
    }

    private void showSettings() {
        LinearLayout box = Ui.col(this);
        int p = Ui.dp(this, 22);
        box.setPadding(p, Ui.dp(this, 8), p, 0);
        box.addView(Ui.text(this, "Groq API key (free, no card)", 13, Ui.MUTED, false));
        EditText key = new EditText(this);
        key.setText(Prefs.key(this));
        key.setSingleLine(true);
        key.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        key.setHint("gsk_...");
        box.addView(key, Ui.matchWrap());
        Button getKey = Ui.button(this, "Get a key at console.groq.com/keys");
        getKey.setOnClickListener(v -> openUrl("https://console.groq.com/keys"));
        box.addView(getKey, Ui.matchWrap());

        TextView ml = Ui.text(this, "Summary model", 13, Ui.MUTED, false);
        ml.setPadding(0, Ui.dp(this, 14), 0, 0);
        box.addView(ml);
        EditText model = new EditText(this);
        model.setText(Prefs.model(this));
        model.setSingleLine(true);
        box.addView(model, Ui.matchWrap());

        Button battery = Ui.button(this, "Let it run in the background (battery)");
        battery.setOnClickListener(v -> batteryExempt());
        box.addView(battery, Ui.matchWrap());

        new AlertDialog.Builder(this)
                .setTitle("Settings")
                .setView(box)
                .setPositiveButton("Save", (d, w) -> {
                    Prefs.save(this, key.getText().toString().trim(), model.getText().toString().trim());
                    ProcessService.resumePending(this);
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void batteryExempt() {
        PowerManager pm = getSystemService(PowerManager.class);
        if (pm.isIgnoringBatteryOptimizations(getPackageName())) {
            toast("Already allowed to run in the background.");
            return;
        }
        try {
            startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:" + getPackageName())));
        } catch (RuntimeException e) {
            startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        }
    }

    private void openUrl(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (RuntimeException e) {
            toast(url);
        }
    }

    private void askPermissions() {
        List<String> need = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            need.add(Manifest.permission.RECORD_AUDIO);
        }
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            need.add("android.permission.POST_NOTIFICATIONS");
        }
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), 1);
    }

    private void toast(String s) {
        Toast.makeText(this, s, Toast.LENGTH_LONG).show();
    }
}
