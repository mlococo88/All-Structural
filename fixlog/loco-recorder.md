# LocoRecorder (android/loco-recorder)

## 2026-12-19: new app

- **What:** Android meeting recorder (Java, no libraries). Records in a microphone foreground service in 10-minute AAC parts, transcribes each part with Groq Whisper (`whisper-large-v3-turbo`), summarizes with a Groq chat model (default `openai/gpt-oss-120b`, falls back to `openai/gpt-oss-20b`, then `llama-3.3-70b-versatile`). Waits out Groq free-tier 429s using `retry-after`.
- **Build:** `.github/workflows/loco-recorder-apk.yml` publishes the APK as release `loco-recorder`; on failure the build log is pushed to branch `loco-recorder-build-log`.
- **Engineering calculations:** none. No HTML tool, shared file or saved-data key is touched.
- **Open items:** none.

## 2026-12-19: quieter record button

- **What:** `MainActivity` record button changed from a 150 dp red circle to a 160 x 48 dp white pill with a grey border ("●  Record"); while recording it turns dark grey ("■  Stop"). Timer text 46 → 34 sp; "Recording" status line stays grey instead of red. New helper `Ui.pill()`.
- **Engineering calculations:** none.

## 2026-12-19: phone transcription, speaker labels, search, auto-delete, export, quick start

- **Phone transcription:** whisper.cpp v1.9.6 (checked out by the workflow, not committed) built through `app/src/main/cpp/CMakeLists.txt` + JNI bridge `locowhisper.c`; Java side `Whisper.java` (model download from Hugging Face, AAC decode with MediaCodec to 16 kHz mono, transcription). Settings mode: `groq_phone` (default), `groq`, `phone`. In `groq_phone`, a Groq 429 or failure switches the remaining parts to the phone.
- **Speaker labels:** `ProcessService.labelSpeakers` (Groq chat, 5,000-character pieces, labels carried between pieces) writes `labeled.txt`; the summary uses it. `Speakers.rename` renames labels in `labeled.txt` and `summary.txt`.
- **Search:** main-screen box over title, summary and transcript.
- **Auto-delete:** `Store.cleanupAudio` deletes `seg_*.m4a` of finished recordings older than the setting (default 7 days); transcripts kept; meta `audioDeleted`.
- **Export:** `Pdf.java` (Android PdfDocument, Letter) and `Docx.java` (minimal WordprocessingML zip) through the system file picker. Docx checked by opening the output with python-docx.
- **Quick start:** `RecordTileService` (Quick Settings tile) and a static shortcut, both through `QuickRecordActivity`.
- **Engineering calculations:** none.
