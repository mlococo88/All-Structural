package com.mlococo.locorecorder;

import android.content.Context;
import android.content.SharedPreferences;

/** Settings kept on the phone only. */
final class Prefs {
    static final String DEFAULT_MODEL = "openai/gpt-oss-120b";

    /** How audio becomes text. */
    static final String MODE_PHONE = "phone";
    static final String MODE_GROQ = "groq";
    static final String MODE_GROQ_PHONE = "groq_phone";

    private Prefs() {}

    private static SharedPreferences sp(Context c) {
        return c.getSharedPreferences("loco_recorder", Context.MODE_PRIVATE);
    }

    static String key(Context c) {
        return sp(c).getString("groq_key", "").trim();
    }

    static String model(Context c) {
        String m = sp(c).getString("llm_model", "").trim();
        return m.isEmpty() ? DEFAULT_MODEL : m;
    }

    static void save(Context c, String key, String model) {
        sp(c).edit().putString("groq_key", key).putString("llm_model", model).apply();
    }

    static String mode(Context c) {
        return sp(c).getString("mode", MODE_GROQ_PHONE);
    }

    static String phoneModel(Context c) {
        return sp(c).getString("phone_model", Whisper.FAST);
    }

    static boolean summarize(Context c) {
        return sp(c).getBoolean("summarize", true);
    }

    static boolean speakers(Context c) {
        return sp(c).getBoolean("speakers", true);
    }

    /** Days to keep audio once a transcript exists; 0 = keep forever. */
    static int audioDays(Context c) {
        return sp(c).getInt("audio_days", 7);
    }

    static void saveOptions(Context c, String mode, String phoneModel, boolean summarize, boolean speakers, int audioDays) {
        sp(c).edit().putString("mode", mode).putString("phone_model", phoneModel)
                .putBoolean("summarize", summarize).putBoolean("speakers", speakers)
                .putInt("audio_days", audioDays).apply();
    }

    /** True when transcripts can be made at all (on the phone needs no key). */
    static boolean canTranscribe(Context c) {
        return !key(c).isEmpty() || MODE_PHONE.equals(mode(c)) || MODE_GROQ_PHONE.equals(mode(c));
    }
}
