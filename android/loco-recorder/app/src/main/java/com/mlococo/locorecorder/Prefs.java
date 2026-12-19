package com.mlococo.locorecorder;

import android.content.Context;
import android.content.SharedPreferences;

/** Settings kept on the phone only: the Groq key and the summary model. */
final class Prefs {
    static final String DEFAULT_MODEL = "openai/gpt-oss-120b";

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
}
