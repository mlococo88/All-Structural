package com.mlococo.locorecorder;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Groq's OpenAI-compatible API: Whisper transcription and chat for the summary. */
final class Groq {
    private static final String BASE = "https://api.groq.com/openai/v1/";
    static final String WHISPER = "whisper-large-v3-turbo";
    private static final String[] FALLBACK_MODELS = {
            "openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"};

    /** Free-tier limit reached: wait waitMs, then try again. */
    static class RateLimit extends IOException {
        final long waitMs;

        RateLimit(long waitMs, String msg) {
            super(msg);
            this.waitMs = waitMs;
        }
    }

    /** Retrying won't help (bad key, bad request). */
    static class Fatal extends IOException {
        Fatal(String msg) {
            super(msg);
        }
    }

    /** The model name is gone or wrong: try another. */
    static class ModelGone extends Fatal {
        ModelGone(String msg) {
            super(msg);
        }
    }

    private Groq() {}

    static String transcribe(String key, File audio) throws IOException {
        String b = "----LocoRecorder" + System.nanoTime();
        HttpURLConnection c = open("audio/transcriptions", key);
        c.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + b);
        c.setChunkedStreamingMode(64 * 1024);
        try (OutputStream o = new BufferedOutputStream(c.getOutputStream())) {
            field(o, b, "model", WHISPER);
            field(o, b, "response_format", "text");
            field(o, b, "language", "en");
            field(o, b, "temperature", "0");
            field(o, b, "prompt", "Work meeting at a bridge and structural engineering firm. "
                    + "AASHTO, LRFD, girder, abutment, pier, bearing, deck, RFI, submittal, addendum, DOT.");
            o.write(("--" + b + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\""
                    + audio.getName() + "\"\r\nContent-Type: audio/mp4\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            try (InputStream in = new FileInputStream(audio)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            }
            o.write(("\r\n--" + b + "--\r\n").getBytes(StandardCharsets.UTF_8));
        }
        return body(c);
    }

    /** Chat with the preferred model, falling back if that model has been retired. */
    static String chatAny(String key, String preferred, String system, String user, int maxTokens) throws IOException {
        Set<String> models = new LinkedHashSet<>();
        models.add(preferred);
        for (String m : FALLBACK_MODELS) models.add(m);
        ModelGone last = null;
        for (String m : models) {
            try {
                return chat(key, m, system, user, maxTokens);
            } catch (ModelGone e) {
                last = e;
            }
        }
        throw last != null ? last : new Fatal("No summary model available");
    }

    static String chat(String key, String model, String system, String user, int maxTokens) throws IOException {
        JSONObject req = new JSONObject();
        try {
            JSONArray msgs = new JSONArray();
            msgs.put(new JSONObject().put("role", "system").put("content", system));
            msgs.put(new JSONObject().put("role", "user").put("content", user));
            req.put("model", model);
            req.put("messages", msgs);
            req.put("temperature", 0.2);
            req.put("max_completion_tokens", maxTokens);
            if (model.startsWith("openai/gpt-oss")) req.put("reasoning_effort", "low");
        } catch (JSONException e) {
            throw new IOException(e.getMessage());
        }
        byte[] data = req.toString().getBytes(StandardCharsets.UTF_8);
        HttpURLConnection c = open("chat/completions", key);
        c.setRequestProperty("Content-Type", "application/json");
        c.setFixedLengthStreamingMode(data.length);
        try (OutputStream o = c.getOutputStream()) {
            o.write(data);
        }
        String s = body(c);
        try {
            String out = new JSONObject(s).getJSONArray("choices").getJSONObject(0)
                    .getJSONObject("message").optString("content", "");
            if (out.trim().isEmpty()) throw new IOException("Groq returned an empty summary");
            return out;
        } catch (JSONException e) {
            throw new IOException("Unexpected reply from Groq");
        }
    }

    private static HttpURLConnection open(String path, String key) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(BASE + path).openConnection();
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setConnectTimeout(30000);
        c.setReadTimeout(300000);
        c.setRequestProperty("Authorization", "Bearer " + key);
        return c;
    }

    private static void field(OutputStream o, String b, String name, String value) throws IOException {
        o.write(("--" + b + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n"
                + value + "\r\n").getBytes(StandardCharsets.UTF_8));
    }

    private static String body(HttpURLConnection c) throws IOException {
        try {
            int code = c.getResponseCode();
            String retryAfter = c.getHeaderField("retry-after");
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            String s = in == null ? "" : readAll(in);
            if (code < 400) return s;
            String msg = errorMessage(s, code);
            if (code == 429) throw new RateLimit(waitMs(retryAfter, msg), msg);
            if (code == 401) throw new Fatal("Groq rejected the API key. Check it in Settings.");
            String low = msg.toLowerCase();
            if (code == 404 || low.contains("decommissioned") || low.contains("model_not_found")
                    || (low.contains("model") && low.contains("does not exist"))) {
                throw new ModelGone(msg);
            }
            if (code >= 500) throw new IOException("Groq server error " + code);
            throw new Fatal("Groq: " + msg);
        } finally {
            c.disconnect();
        }
    }

    private static long waitMs(String retryAfter, String msg) {
        if (retryAfter != null) {
            try {
                return (long) (Double.parseDouble(retryAfter.trim()) * 1000) + 2000;
            } catch (NumberFormatException ignored) {
            }
        }
        Matcher m = Pattern.compile("try again in (?:(\\d+)h)?(?:(\\d+)m)?(?:([\\d.]+)s)?").matcher(msg);
        if (m.find()) {
            double sec = 0;
            if (m.group(1) != null) sec += 3600 * Double.parseDouble(m.group(1));
            if (m.group(2) != null) sec += 60 * Double.parseDouble(m.group(2));
            if (m.group(3) != null) sec += Double.parseDouble(m.group(3));
            if (sec > 0) return (long) (sec * 1000) + 2000;
        }
        return 60000;
    }

    private static String errorMessage(String s, int code) {
        try {
            JSONObject e = new JSONObject(s).optJSONObject("error");
            if (e != null && !e.optString("message").isEmpty()) return e.optString("message");
        } catch (JSONException ignored) {
        }
        return "HTTP " + code + (s.isEmpty() ? "" : ": " + s.substring(0, Math.min(200, s.length())));
    }

    private static String readAll(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16 * 1024];
            int n;
            while ((n = i.read(buf)) > 0) b.write(buf, 0, n);
            return new String(b.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
