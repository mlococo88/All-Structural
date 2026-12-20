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
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** One recording: summary, transcript, share, retry, rename, delete. */
public class DetailActivity extends Activity {
    private static final int REQ_EXPORT = 7;
    private String pendingKind = "";
    private boolean pendingWithTranscript;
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
        Button export = Ui.button(this, "Export");
        export.setOnClickListener(v -> exportMenu());
        Button names = Ui.button(this, "Name speakers");
        names.setOnClickListener(v -> nameSpeakers());
        r2.addView(export, Ui.weight());
        r2.addView(names, Ui.weight());
        root.addView(r2, Ui.matchWrap());

        LinearLayout r3 = Ui.row(this);
        Button retry = Ui.button(this, "Retry / redo");
        retry.setOnClickListener(v -> redoMenu());
        Button del = Ui.button(this, "Delete");
        del.setOnClickListener(v -> confirmDelete());
        r3.addView(retry, Ui.weight());
        r3.addView(del, Ui.weight());
        root.addView(r3, Ui.matchWrap());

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
        copyTr.setOnClickListener(v -> copy("Transcript", Store.bestTranscript(this, id)));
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
        String tr = Store.bestTranscript(this, id);
        String s = m.toString() + sum.length() + "|" + tr.length();
        if (s.equals(sig)) return;
        sig = s;
        title.setText(m.optString("title", "Recording"));
        when.setText(Store.when(m) + "  ·  " + Ui.dur(m.optLong("durationMs"))
                + (m.optBoolean("audioDeleted") ? "  ·  audio auto-deleted" : "") + "  ·  tap title to rename");
        String st = m.optString("status");
        status.setText(Store.statusLabel(m));
        status.setTextColor(st.equals("error") ? Ui.RED : st.equals("done") ? 0xFF2E7D32 : Ui.MUTED);
        summary.setText(!sum.isEmpty() ? sum : st.equals("done")
                ? "No summary. Copy the transcript into Claude, or turn on summaries in Settings (needs a Groq key) and tap Retry / redo."
                : "Not ready yet.");
        transcript.setText(tr.isEmpty() ? "Not ready yet." : tr);
    }

    private void share() {
        String sum = Store.text(this, id, "summary.txt");
        String tr = Store.bestTranscript(this, id);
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

    private void redoMenu() {
        if (id.equals(RecorderService.currentId())) {
            toast("Still recording.");
            return;
        }
        if (ProcessService.isBusy(id)) {
            toast("Already working on it.");
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("Retry / redo")
                .setItems(new String[]{
                        "Retry (carry on where it stopped)",
                        "Redo transcript on the phone",
                        "Redo transcript with Groq",
                        "Redo speaker labels",
                        "Redo summary"}, (d, w) -> doRedo(w))
                .show();
    }

    private void doRedo(int which) {
        File dir = Store.dir(this, id);
        boolean needsGroq = which == 2 || which == 3 || which == 4;
        if (needsGroq && Prefs.key(this).isEmpty()) {
            toast("Add your Groq API key in Settings first.");
            return;
        }
        if ((which == 1 || which == 2) && Store.segments(this, id).isEmpty()) {
            toast("The audio was auto-deleted, so the transcript can't be redone.");
            return;
        }
        if (which == 1 || which == 2) {
            File[] parts = dir.listFiles((d, n) -> n.startsWith("seg_") && n.endsWith(".txt"));
            if (parts != null) for (File f : parts) f.delete();
            new File(dir, "transcript.txt").delete();
            new File(dir, "labeled.txt").delete();
            new File(dir, "summary.txt").delete();
            Store.set(this, id, "engine", which == 1 ? Prefs.MODE_PHONE : Prefs.MODE_GROQ);
        } else if (which == 3) {
            new File(dir, "labeled.txt").delete();
            new File(dir, "summary.txt").delete();
            Store.set(this, id, "forceSpeakers", true);
        } else if (which == 4) {
            new File(dir, "summary.txt").delete();
        }
        if (which == 3 || which == 4) Store.set(this, id, "forceSummary", true);
        Store.status(this, id, "recorded", "");
        try {
            ProcessService.enqueue(this, id);
        } catch (RuntimeException e) {
            toast("Couldn't start: " + e.getMessage());
        }
        sig = "";
    }

    private void nameSpeakers() {
        String lab = Store.text(this, id, "labeled.txt");
        List<String> labels = Speakers.labels(lab);
        if (labels.isEmpty()) {
            toast("No speaker labels yet. They need a Groq key and \"Label speakers\" on in Settings.");
            return;
        }
        LinearLayout box = Ui.col(this);
        int p = Ui.dp(this, 22);
        box.setPadding(p, Ui.dp(this, 8), p, 0);
        Map<String, EditText> fields = new LinkedHashMap<>();
        for (String l : labels) {
            box.addView(Ui.text(this, l, 13, Ui.MUTED, true));
            EditText e = new EditText(this);
            e.setSingleLine(true);
            e.setText(l);
            box.addView(e, Ui.matchWrap());
            fields.put(l, e);
        }
        ScrollView sv = new ScrollView(this);
        sv.addView(box);
        new AlertDialog.Builder(this)
                .setTitle("Name speakers")
                .setMessage("Labels are estimated from the conversation, so check a few lines first.")
                .setView(sv)
                .setPositiveButton("Save", (d, w) -> {
                    Map<String, String> names = new LinkedHashMap<>();
                    for (Map.Entry<String, EditText> e : fields.entrySet()) {
                        names.put(e.getKey(), e.getValue().getText().toString());
                    }
                    Speakers.rename(this, id, names);
                    sig = "";
                })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void exportMenu() {
        if (Store.text(this, id, "summary.txt").isEmpty() && Store.bestTranscript(this, id).isEmpty()) {
            toast("Nothing to export yet.");
            return;
        }
        String[] items = {"PDF: minutes", "PDF: minutes + transcript", "Word: minutes",
                "Word: minutes + transcript", "Text: minutes + transcript"};
        new AlertDialog.Builder(this)
                .setTitle("Export")
                .setItems(items, (d, w) -> {
                    pendingKind = w <= 1 ? "pdf" : w <= 3 ? "docx" : "txt";
                    pendingWithTranscript = w == 1 || w == 3 || w == 4;
                    String mime = pendingKind.equals("pdf") ? "application/pdf"
                            : pendingKind.equals("docx")
                            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            : "text/plain";
                    String name = Store.meta(this, id).optString("title", "Meeting")
                            .replaceAll("[^A-Za-z0-9 ._-]", " ").replaceAll(" +", " ").trim();
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(mime)
                            .putExtra(Intent.EXTRA_TITLE, (name.isEmpty() ? "Meeting" : name) + "." + pendingKind);
                    try {
                        startActivityForResult(i, REQ_EXPORT);
                    } catch (RuntimeException e) {
                        toast("No app to save files with.");
                    }
                })
                .show();
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_EXPORT || res != RESULT_OK || data == null || data.getData() == null) return;
        JSONObject m = Store.meta(this, id);
        String title = m.optString("title", "Meeting");
        String sub = Store.when(m) + "  ·  " + Ui.dur(m.optLong("durationMs"));
        String sum = Store.text(this, id, "summary.txt");
        String tr = Store.bestTranscript(this, id);
        StringBuilder body = new StringBuilder(sum.isEmpty() ? "" : sum.trim());
        if (pendingWithTranscript && !tr.isEmpty()) {
            if (body.length() > 0) body.append("\n\n");
            body.append("TRANSCRIPT\n").append(tr.trim());
        }
        try (OutputStream os = getContentResolver().openOutputStream(data.getData())) {
            if (os == null) throw new IOException("Couldn't open the file");
            if (pendingKind.equals("pdf")) Pdf.write(os, title, sub, body.toString());
            else if (pendingKind.equals("docx")) Docx.write(os, title, sub, body.toString());
            else os.write((title + "\n" + sub + "\n\n" + body).getBytes(StandardCharsets.UTF_8));
            toast("Exported.");
        } catch (IOException | RuntimeException e) {
            toast("Export failed: " + e.getMessage());
        }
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
