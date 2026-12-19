package com.mlococo.locorecorder;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.File;

/** One recording: summary, transcript, share, retry, rename, delete. */
public class DetailActivity extends Activity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private String id;
    private TextView title, when, status, summary, transcript, sumHead, trHead;
    private String sig = "";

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
        id = getIntent().getStringExtra("id");
        if (id == null) {
            finish();
            return;
        }
        getWindow().setStatusBarColor(Ui.BG);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.BG);
        scroll.setFitsSystemWindows(true);
        LinearLayout root = Ui.col(this);
        int p = Ui.dp(this, 18);
        root.setPadding(p, Ui.dp(this, 10), p, Ui.dp(this, 28));
        scroll.addView(root);

        Button back = Ui.button(this, "‹ Back");
        back.setOnClickListener(v -> finish());
        root.addView(back);

        title = Ui.text(this, "", 22, Ui.INK, true);
        title.setOnClickListener(v -> rename());
        root.addView(title);
        when = Ui.text(this, "", 13, Ui.MUTED, false);
        root.addView(when);
        status = Ui.text(this, "", 14, Ui.MUTED, false);
        status.setPadding(0, Ui.dp(this, 4), 0, 0);
        root.addView(status);

        LinearLayout r1 = Ui.row(this);
        Button share = Ui.button(this, "Share");
        share.setOnClickListener(v -> share());
        Button copy = Ui.button(this, "Copy summary");
        copy.setOnClickListener(v -> copy("Summary", Store.text(this, id, "summary.txt")));
        r1.addView(share, Ui.weight());
        r1.addView(copy, Ui.weight());
        root.addView(r1, Ui.matchWrap());

        LinearLayout r2 = Ui.row(this);
        Button retry = Ui.button(this, "Retry");
        retry.setOnClickListener(v -> retry(false));
        Button redo = Ui.button(this, "Redo summary");
        redo.setOnClickListener(v -> retry(true));
        Button del = Ui.button(this, "Delete");
        del.setOnClickListener(v -> confirmDelete());
        r2.addView(retry, Ui.weight());
        r2.addView(redo, Ui.weight());
        r2.addView(del, Ui.weight());
        root.addView(r2, Ui.matchWrap());

        sumHead = Ui.text(this, "Summary", 18, Ui.INK, true);
        sumHead.setPadding(0, Ui.dp(this, 16), 0, 0);
        root.addView(sumHead);
        LinearLayout sc = Ui.card(this);
        summary = Ui.text(this, "", 15, Ui.INK, false);
        summary.setTextIsSelectable(true);
        summary.setLineSpacing(0, 1.15f);
        sc.addView(summary);
        root.addView(sc);

        trHead = Ui.text(this, "Transcript", 18, Ui.INK, true);
        trHead.setPadding(0, Ui.dp(this, 18), 0, 0);
        root.addView(trHead);
        Button copyTr = Ui.button(this, "Copy transcript");
        copyTr.setOnClickListener(v -> copy("Transcript", Store.text(this, id, "transcript.txt")));
        root.addView(copyTr);
        LinearLayout tc = Ui.card(this);
        transcript = Ui.text(this, "", 14, Ui.INK, false);
        transcript.setTextIsSelectable(true);
        transcript.setLineSpacing(0, 1.15f);
        tc.addView(transcript);
        root.addView(tc);

        setContentView(scroll);
    }

    @Override
    protected void onResume() {
        super.onResume();
        sig = "";
        ui.post(tick);
    }

    @Override
    protected void onPause() {
        super.onPause();
        ui.removeCallbacks(tick);
    }

    private void refresh() {
        JSONObject m = Store.meta(this, id);
        String sum = Store.text(this, id, "summary.txt");
        String tr = Store.text(this, id, "transcript.txt");
        String s = m.toString() + sum.length() + "|" + tr.length();
        if (s.equals(sig)) return;
        sig = s;
        title.setText(m.optString("title", "Recording"));
        when.setText(Store.when(m) + "  ·  " + Ui.dur(m.optLong("durationMs")) + "  ·  tap title to rename");
        String st = m.optString("status");
        status.setText(Store.statusLabel(m));
        status.setTextColor(st.equals("error") ? Ui.RED : st.equals("done") ? 0xFF2E7D32 : Ui.MUTED);
        summary.setText(sum.isEmpty() ? "Not ready yet." : sum);
        transcript.setText(tr.isEmpty() ? "Not ready yet." : tr);
    }

    private void share() {
        String sum = Store.text(this, id, "summary.txt");
        String tr = Store.text(this, id, "transcript.txt");
        String t = Store.meta(this, id).optString("title", "Meeting");
        if (sum.isEmpty() && tr.isEmpty()) {
            toast("Nothing to share yet.");
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("Share")
                .setItems(new String[]{"Summary", "Summary + full transcript", "Transcript only"}, (d, w) -> {
                    String body;
                    if (w == 0) body = t + "\n\n" + sum;
                    else if (w == 1) body = t + "\n\n" + sum + "\n\nTRANSCRIPT\n" + tr;
                    else body = t + "\n\n" + tr;
                    Intent send = new Intent(Intent.ACTION_SEND)
                            .setType("text/plain")
                            .putExtra(Intent.EXTRA_SUBJECT, t)
                            .putExtra(Intent.EXTRA_TEXT, body);
                    startActivity(Intent.createChooser(send, "Share " + t));
                })
                .show();
    }

    private void copy(String label, String text) {
        if (text.isEmpty()) {
            toast("Nothing to copy yet.");
            return;
        }
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText(label, text));
        toast(label + " copied.");
    }

    private void retry(boolean redoSummary) {
        if (id.equals(RecorderService.currentId())) {
            toast("Still recording.");
            return;
        }
        if (ProcessService.isBusy(id)) {
            toast("Already working on it.");
            return;
        }
        if (Prefs.key(this).isEmpty()) {
            toast("Add your Groq API key in Settings first.");
            return;
        }
        if (redoSummary) new File(Store.dir(this, id), "summary.txt").delete();
        Store.status(this, id, "recorded", "");
        try {
            ProcessService.enqueue(this, id);
        } catch (RuntimeException e) {
            toast("Couldn't start: " + e.getMessage());
        }
        sig = "";
    }

    private void rename() {
        EditText in = new EditText(this);
        in.setText(Store.meta(this, id).optString("title"));
        in.setSingleLine(true);
        new AlertDialog.Builder(this)
                .setTitle("Rename")
                .setView(in)
                .setPositiveButton("Save", (d, w) -> {
                    String t = in.getText().toString().trim();
                    if (!t.isEmpty()) Store.set(this, id, "title", t);
                    sig = "";
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void confirmDelete() {
        if (id.equals(RecorderService.currentId()) || ProcessService.isBusy(id)) {
            toast("Wait until recording and transcribing finish.");
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("Delete this recording?")
                .setMessage("The audio, transcript and summary will be removed from the phone.")
                .setPositiveButton("Delete", (d, w) -> {
                    Store.delete(this, id);
                    finish();
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void toast(String s) {
        Toast.makeText(this, s, Toast.LENGTH_SHORT).show();
    }
}
