# LocoRecorder (android/loco-recorder)

## 2026-12-19: new app

- **What:** Android meeting recorder (Java, no libraries). Records in a microphone foreground service in 10-minute AAC parts, transcribes each part with Groq Whisper (`whisper-large-v3-turbo`), summarizes with a Groq chat model (default `openai/gpt-oss-120b`, falls back to `openai/gpt-oss-20b`, then `llama-3.3-70b-versatile`). Waits out Groq free-tier 429s using `retry-after`.
- **Build:** `.github/workflows/loco-recorder-apk.yml` publishes the APK as release `loco-recorder`; on failure the build log is pushed to branch `loco-recorder-build-log`.
- **Engineering calculations:** none. No HTML tool, shared file or saved-data key is touched.
- **Open items:** none.

## 2026-12-19: quieter record button

- **What:** `MainActivity` record button changed from a 150 dp red circle to a 160 x 48 dp white pill with a grey border ("●  Record"); while recording it turns dark grey ("■  Stop"). Timer text 46 → 34 sp; "Recording" status line stays grey instead of red. New helper `Ui.pill()`.
- **Engineering calculations:** none.
