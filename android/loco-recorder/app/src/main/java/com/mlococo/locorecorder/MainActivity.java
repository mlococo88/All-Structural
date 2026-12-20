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
import android.text.Editable;
import android.text.TextWatcher;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private TextView timer, stateLine, keyLine, modelLine;
    private EditText search;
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
        modelLine = Ui.text(this, "", 13, Ui.MUTED, false);
        root.addView(modelLine);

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
        search = new EditText(this);
        search.setHint("Search titles, summaries and transcripts");
        search.setSingleLine(true);
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void onTextChanged(CharSequence s, int a, int b, int c) {}
            @Override public void afterTextChanged(Editable e) { listSig = ""; rebuildList(); }
        });
        root.addView(search, Ui.matchWrap());
        list = Ui.col(this);
        root.addView(list, Ui.matchWrap());

        setContentView(scroll);
        askPermissions();
    }

    @Override
    protected void onResume() {
        super.onResume();
        markInterrupted();
        Store.cleanupAudio(this);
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
        String warn = "";
        if (noKey && Prefs.MODE_GROQ.equals(Prefs.mode(this))) {
            warn = "Tap here to add your free Groq API key, so recordings get transcripts.";
        } else if (noKey && Prefs.summarize(this)) {
            warn = "Transcripts are made on the phone. Add a Groq key in Settings for summaries.";
        }
        keyLine.setText(warn);
        keyLine.setTextColor(Prefs.MODE_GROQ.equals(Prefs.mode(this)) ? Ui.RED : Ui.MUTED);
        keyLine.setVisibility(warn.isEmpty() ? View.GONE : View.VISIBLE);
        String ms = Whisper.downloadStatus;
        modelLine.setText(ms);
        modelLine.setVisibility(ms.isEmpty() ? View.GONE : View.VISIBLE);
        rebuildList();
    }

    private void rebuildList() {
        String q = search.getText().toString().trim().toLowerCase();
        List<String> ids = Store.ids(this);
        List<JSONObject> metas = new ArrayList<>();
        StringBuilder sig = new StringBuilder(q).append('#');
        for (String id : ids) {
            JSONObject m = Store.meta(this, id);
            metas.add(m);
            sig.append(id).append(m.optString("status")).append(m.optString("message"))
                    .append(m.optString("title")).append(m.optLong("durationMs") / 1000).append('|');
        }
        if (sig.toString().equals(listSig)) return;
        listSig = sig.toString();
        list.removeAllViews();
        int shown = 0;
        for (int k = 0; k < ids.size(); k++) {
            final String id = ids.get(k);
            JSONObject m = metas.get(k);
            String snippet = "";
            if (!q.isEmpty()) {
                if (!m.optString("title").toLowerCase().contains(q)) {
                    snippet = snippet(Store.text(this, id, "summary.txt"), q);
                    if (snippet.isEmpty()) snippet = snippet(Store.bestTranscript(this, id), q);
                    if (snippet.isEmpty()) continue;
                }
            }
            shown++;
            LinearLayout c = Ui.card(this);
            c.addView(Ui.text(this, m.optString("title", "Recording"), 16, Ui.INK, true));
            String status = m.optString("status");
            TextView sub = Ui.text(this, Store.when(m) + "  ·  " + Ui.dur(m.optLong("durationMs")), 13, Ui.MUTED, false);
            c.addView(sub);
            TextView st = Ui.text(this, Store.statusLabel(m), 13,
                    status.equals("error") ? Ui.RED : status.equals("done") ? 0xFF2E7D32 : Ui.MUTED, false);
            c.addView(st);
            if (!snippet.isEmpty()) {
                TextView sn = Ui.text(this, snippet, 13, Ui.INK, false);
                sn.setPadding(0, Ui.dp(this, 6), 0, 0);
                c.addView(sn);
            }
            c.setOnClickListener(v -> startActivity(new Intent(this, DetailActivity.class).putExtra("id", id)));
            list.addView(c);
        }
        if (shown == 0) {
            TextView t = Ui.text(this, q.isEmpty() ? "No recordings yet." : "No matches.", 14, Ui.MUTED, false);
            t.setPadding(0, Ui.dp(this, 10), 0, 0);
            list.addView(t);
        }
    }

    /** "…words around the match…", or "" if the text doesn't contain q. */
    private static String snippet(String text, String q) {
        int i = text.toLowerCase().indexOf(q);
        if (i < 0) return "";
        int a = Math.max(0, i - 60), b = Math.min(text.length(), i + q.length() + 80);
        return (a > 0 ? "…" : "") + text.substring(a, b).replace('\n', ' ').trim() + (b < text.length() ? "…" : "");
    }

    private void showSettings() {
        LinearLayout box = Ui.col(this);
        int p = Ui.dp(this, 22);
        box.setPadding(p, Ui.dp(this, 8), p, 0);

        box.addView(label("Turn audio into text with"));
        RadioGroup mode = new RadioGroup(this);
        String[][] modes = {
                {Prefs.MODE_GROQ_PHONE, "Groq, phone as backup (fast; phone takes over at the free limit)"},
                {Prefs.MODE_GROQ, "Groq only (waits out the free limit)"},
                {Prefs.MODE_PHONE, "Phone only (free, unlimited, private; slower)"}};
        for (int i = 0; i < modes.length; i++) {
            RadioButton r = new RadioButton(this);
            r.setId(100 + i);
            r.setText(modes[i][1]);
            mode.addView(r);
            if (modes[i][0].equals(Prefs.mode(this))) r.setChecked(true);
        }
        box.addView(mode);

        box.addView(label("Phone speech model"));
        RadioGroup pm = new RadioGroup(this);
        String[] pms = {Whisper.FAST, Whisper.ACCURATE};
        for (int i = 0; i < pms.length; i++) {
            RadioButton r = new RadioButton(this);
            r.setId(200 + i);
            r.setText(Whisper.label(pms[i]) + (Whisper.hasModel(this, pms[i]) ? "  ✓ downloaded" : ""));
            pm.addView(r);
            if (pms[i].equals(Prefs.phoneModel(this))) r.setChecked(true);
        }
        box.addView(pm);
        Button dl = Ui.button(this, "Download the phone model now (use Wi-Fi)");
        box.addView(dl, Ui.matchWrap());

        box.addView(label("Groq API key (free, no card)"));
        EditText key = new EditText(this);
        key.setText(Prefs.key(this));
        key.setSingleLine(true);
        key.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        key.setHint("gsk_...");
        box.addView(key, Ui.matchWrap());
        Button getKey = Ui.button(this, "Get a key at console.groq.com/keys");
        getKey.setOnClickListener(v -> openUrl("https://console.groq.com/keys"));
        box.addView(getKey, Ui.matchWrap());

        CheckBox sum = new CheckBox(this);
        sum.setText("Write a summary (Groq)");
        sum.setChecked(Prefs.summarize(this));
        box.addView(sum);
        CheckBox spk = new CheckBox(this);
        spk.setText("Label speakers (Groq; estimated from the conversation)");
        spk.setChecked(Prefs.speakers(this));
        box.addView(spk);

        box.addView(label("Delete audio after (transcripts and summaries are kept)"));
        RadioGroup days = new RadioGroup(this);
        int[] dayOpts = {1, 7, 30, 0};
        String[] dayNames = {"1 day", "1 week", "30 days", "Never"};
        for (int i = 0; i < dayOpts.length; i++) {
            RadioButton r = new RadioButton(this);
            r.setId(300 + i);
            r.setText(dayNames[i]);
            days.addView(r);
            if (dayOpts[i] == Prefs.audioDays(this)) r.setChecked(true);
        }
        box.addView(days);

        box.addView(label("Summary model"));
        EditText model = new EditText(this);
        model.setText(Prefs.model(this));
        model.setSingleLine(true);
        box.addView(model, Ui.matchWrap());

        Button watch = Ui.button(this, "Allow starting from the watch (Display over other apps)");
        watch.setOnClickListener(v -> {
            if (Settings.canDrawOverlays(this)) {
                toast("Already allowed.");
                return;
            }
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + getPackageName())));
            } catch (RuntimeException e) {
                toast("Open Settings > Apps > LocoRecorder > Display over other apps.");
            }
        });
        box.addView(watch, Ui.matchWrap());

        Button battery = Ui.button(this, "Let it run in the background (battery)");
        battery.setOnClickListener(v -> batteryExempt());
        box.addView(battery, Ui.matchWrap());

        Runnable save = () -> {
            int mi = mode.getCheckedRadioButtonId() - 100;
            int pi = pm.getCheckedRadioButtonId() - 200;
            int di = days.getCheckedRadioButtonId() - 300;
            Prefs.save(this, key.getText().toString().trim(), model.getText().toString().trim());
            Prefs.saveOptions(this,
                    mi >= 0 && mi < modes.length ? modes[mi][0] : Prefs.mode(this),
                    pi >= 0 && pi < pms.length ? pms[pi] : Prefs.phoneModel(this),
                    sum.isChecked(), spk.isChecked(),
                    di >= 0 && di < dayOpts.length ? dayOpts[di] : Prefs.audioDays(this));
        };
        dl.setOnClickListener(v -> {
            save.run();
            if (Whisper.hasModel(this, Prefs.phoneModel(this))) {
                toast("That model is already on the phone.");
                return;
            }
            try {
                ProcessService.downloadModel(this);
                toast("Downloading in the background.");
            } catch (RuntimeException e) {
                toast("Couldn't start the download: " + e.getMessage());
            }
        });

        ScrollView sv = new ScrollView(this);
        sv.addView(box);
        new AlertDialog.Builder(this)
                .setTitle("Settings")
                .setView(sv)
                .setPositiveButton("Save", (d, w) -> {
                    save.run();
                    Store.cleanupAudio(this);
                    ProcessService.resumePending(this);
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private TextView label(String s) {
        TextView t = Ui.text(this, s, 13, Ui.MUTED, true);
        t.setPadding(0, Ui.dp(this, 14), 0, 0);
        return t;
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
