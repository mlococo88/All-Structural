package com.mlococo.locorecorder;

import android.content.Context;
import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.ShortBuffer;
import java.nio.charset.StandardCharsets;

/**
 * Speech-to-text on the phone with whisper.cpp (no key, no limits, nothing
 * leaves the phone). The model file is downloaded once from Hugging Face.
 */
final class Whisper {
    static final String FAST = "fast";
    static final String ACCURATE = "accurate";
    private static final String BASE_URL = "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/";
    private static final String PROMPT = "Work meeting at a bridge and structural engineering firm. "
            + "AASHTO, LRFD, girder, abutment, pier, bearing, deck, RFI, submittal, addendum, DOT.";

    /** Shown on the main screen while the model downloads. */
    static volatile String downloadStatus = "";

    interface Progress {
        void on(String text);
    }

    private static boolean loaded;

    private static native long nInit(String path);

    private static native void nFree(long handle);

    private static native int nProgress();

    private static native void nAbort();

    private static native byte[] nTranscribe(long handle, float[] samples, int threads, String prompt);

    private Whisper() {}

    static String fileName(String which) {
        return ACCURATE.equals(which) ? "ggml-small.en-q5_1.bin" : "ggml-base.en-q5_1.bin";
    }

    static String label(String which) {
        return ACCURATE.equals(which) ? "Accurate (about 190 MB, slower)" : "Fast (about 60 MB)";
    }

    static File modelFile(Context c, String which) {
        return new File(new File(c.getFilesDir(), "models"), fileName(which));
    }

    static boolean hasModel(Context c, String which) {
        return modelFile(c, which).exists();
    }

    /** Downloads the chosen model if it isn't on the phone yet. */
    static synchronized File ensureModel(Context c, String which, Progress p) throws IOException {
        File f = modelFile(c, which);
        if (f.exists()) return f;
        f.getParentFile().mkdirs();
        File part = new File(f.getPath() + ".part");
        HttpURLConnection con = (HttpURLConnection) new URL(BASE_URL + fileName(which)).openConnection();
        con.setConnectTimeout(30000);
        con.setReadTimeout(60000);
        con.setInstanceFollowRedirects(true);
        try {
            int code = con.getResponseCode();
            if (code != 200) throw new IOException("Speech model download failed (HTTP " + code + ")");
            long len = con.getContentLengthLong();
            try (InputStream in = con.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                byte[] buf = new byte[256 * 1024];
                long got = 0;
                int lastPct = -1, n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    got += n;
                    int pct = len > 0 ? (int) (got * 100 / len) : -1;
                    if (pct != lastPct) {
                        lastPct = pct;
                        String s = "Downloading speech model" + (pct >= 0 ? " " + pct + "%" : "…");
                        downloadStatus = s;
                        if (p != null) p.on(s);
                    }
                }
            }
            if (len > 0 && part.length() != len) throw new IOException("Speech model download was cut off; try again");
            if (!part.renameTo(f)) throw new IOException("Couldn't save the speech model");
            downloadStatus = "";
            return f;
        } catch (IOException e) {
            part.delete();
            downloadStatus = "Speech model download failed: " + e.getMessage();
            throw e;
        } finally {
            con.disconnect();
        }
    }

    /** One loaded model, used for all the parts of a recording. */
    static final class Session implements AutoCloseable {
        private long handle;

        Session(File model) throws IOException {
            synchronized (Whisper.class) {
                if (!loaded) {
                    System.loadLibrary("locowhisper");
                    loaded = true;
                }
            }
            handle = nInit(model.getAbsolutePath());
            if (handle == 0) {
                model.delete();
                throw new IOException("The speech model file was damaged and has been removed; tap Retry to download it again");
            }
        }

        String transcribe(File audio, Progress p) throws IOException {
            float[] samples = decode(audio);
            if (samples.length < 16000) return "";
            int threads = Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors()));
            final boolean[] running = {true};
            Thread watcher = new Thread(() -> {
                while (running[0]) {
                    if (p != null) p.on(nProgress() + "%");
                    try {
                        Thread.sleep(3000);
                    } catch (InterruptedException e) {
                        return;
                    }
                }
            }, "whisper-progress");
            watcher.start();
            byte[] out;
            try {
                out = nTranscribe(handle, samples, threads, PROMPT);
            } finally {
                running[0] = false;
                watcher.interrupt();
            }
            if (out == null) throw new IOException("On-phone transcription failed");
            return clean(new String(out, StandardCharsets.UTF_8));
        }

        @Override
        public void close() {
            if (handle != 0) nFree(handle);
            handle = 0;
        }
    }

    /** Joins Whisper's lines into one paragraph and drops silence markers like [BLANK_AUDIO]. */
    static String clean(String raw) {
        StringBuilder sb = new StringBuilder();
        for (String line : raw.split("\n")) {
            String t = line.trim();
            if (t.isEmpty()) continue;
            if (t.matches("^[\\[(][^\\])]*[\\])]$")) continue;
            if (sb.length() > 0) sb.append(' ');
            sb.append(t);
        }
        return sb.toString();
    }

    /** Decodes an audio file to 16 kHz mono float samples, as Whisper needs. */
    static float[] decode(File f) throws IOException {
        MediaExtractor ex = new MediaExtractor();
        MediaCodec dec = null;
        try {
            ex.setDataSource(f.getAbsolutePath());
            MediaFormat fmt = null;
            for (int i = 0; i < ex.getTrackCount(); i++) {
                MediaFormat tf = ex.getTrackFormat(i);
                String mime = tf.getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith("audio/")) {
                    ex.selectTrack(i);
                    fmt = tf;
                    break;
                }
            }
            if (fmt == null) throw new IOException("No audio found in " + f.getName());
            int rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE);
            int ch = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
            int enc = AudioFormat.ENCODING_PCM_16BIT;
            dec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME));
            dec.configure(fmt, null, null, 0);
            dec.start();
            ByteArrayOutputStream pcm = new ByteArrayOutputStream();
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            boolean inDone = false, outDone = false;
            while (!outDone) {
                if (!inDone) {
                    int ii = dec.dequeueInputBuffer(10000);
                    if (ii >= 0) {
                        ByteBuffer b = dec.getInputBuffer(ii);
                        int n = b == null ? -1 : ex.readSampleData(b, 0);
                        if (n < 0) {
                            dec.queueInputBuffer(ii, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                            inDone = true;
                        } else {
                            dec.queueInputBuffer(ii, 0, n, ex.getSampleTime(), 0);
                            ex.advance();
                        }
                    }
                }
                int oi = dec.dequeueOutputBuffer(info, 10000);
                if (oi >= 0) {
                    ByteBuffer ob = dec.getOutputBuffer(oi);
                    if (ob != null && info.size > 0) {
                        byte[] tmp = new byte[info.size];
                        ob.position(info.offset);
                        ob.limit(info.offset + info.size);
                        ob.get(tmp);
                        pcm.write(tmp, 0, tmp.length);
                    }
                    dec.releaseOutputBuffer(oi, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outDone = true;
                } else if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat of = dec.getOutputFormat();
                    rate = of.getInteger(MediaFormat.KEY_SAMPLE_RATE);
                    ch = of.getInteger(MediaFormat.KEY_CHANNEL_COUNT);
                    if (of.containsKey(MediaFormat.KEY_PCM_ENCODING)) enc = of.getInteger(MediaFormat.KEY_PCM_ENCODING);
                }
            }
            return toMono16k(pcm.toByteArray(), rate, Math.max(1, ch), enc);
        } catch (IllegalStateException e) {
            throw new IOException("Couldn't decode " + f.getName() + ": " + e.getMessage());
        } finally {
            if (dec != null) {
                try {
                    dec.stop();
                } catch (IllegalStateException ignored) {
                }
                dec.release();
            }
            ex.release();
        }
    }

    private static float[] toMono16k(byte[] bytes, int rate, int ch, int enc) {
        ByteBuffer bb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
        float[] mono;
        if (enc == AudioFormat.ENCODING_PCM_FLOAT) {
            FloatBuffer fb = bb.asFloatBuffer();
            int frames = fb.remaining() / ch;
            mono = new float[frames];
            for (int i = 0; i < frames; i++) {
                float s = 0;
                for (int c = 0; c < ch; c++) s += fb.get(i * ch + c);
                mono[i] = s / ch;
            }
        } else {
            ShortBuffer sb = bb.asShortBuffer();
            int frames = sb.remaining() / ch;
            mono = new float[frames];
            for (int i = 0; i < frames; i++) {
                float s = 0;
                for (int c = 0; c < ch; c++) s += sb.get(i * ch + c);
                mono[i] = s / ch / 32768f;
            }
        }
        if (rate == 16000 || mono.length == 0) return mono;
        // Linear resampling to 16 kHz.
        int outLen = (int) ((long) mono.length * 16000 / rate);
        float[] out = new float[outLen];
        double step = (double) rate / 16000;
        for (int i = 0; i < outLen; i++) {
            double pos = i * step;
            int j = (int) pos;
            double fr = pos - j;
            float a = mono[Math.min(j, mono.length - 1)];
            float b = mono[Math.min(j + 1, mono.length - 1)];
            out[i] = (float) (a + (b - a) * fr);
        }
        return out;
    }
}
