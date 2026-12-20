# LocoRecorder

A Plaud-style meeting recorder for Android: record, get a transcript, get a summary
with action items. Free, using Groq's free API tier.

## Install or update

1. On the phone, open https://github.com/mlococo88/All-Structural/releases/tag/loco-recorder
2. Tap **LocoRecorder.apk** to download it, then open it. Allow "install unknown apps"
   for your browser when Android asks (one time only).
3. Every push to `android/loco-recorder/` rebuilds the APK; install the new one over the
   old one and your recordings stay.

## First run

1. Allow the microphone and notifications.
2. **Settings** → paste a free Groq API key from https://console.groq.com/keys (no card).
3. Optional: **Let it run in the background** so battery saver never stops it.

## How it works

- Recording runs in a foreground service with a "Recording" notification (Pause / Stop),
  so it keeps going with the screen off or in another app.
- Quick start: a **Record meeting** Quick Settings tile (edit your quick settings to add
  it) and a **Record** shortcut (long-press the app icon) start or stop recording.
- Audio (AAC, 16 kHz mono, 32 kbps, about 14 MB an hour) is saved in 10-minute parts in
  the app's private storage. Nothing goes to GitHub.
- Settings → **Turn audio into text with**:
  - *Groq, phone as backup* (default): Groq Whisper (`whisper-large-v3-turbo`); when the
    free limit is hit, the rest is done on the phone.
  - *Groq only*: waits out Groq's free limit.
  - *Phone only*: whisper.cpp on the phone. Free, unlimited, offline, private; slower.
    The model downloads once: Fast = `ggml-base.en-q5_1` (about 60 MB), Accurate =
    `ggml-small.en-q5_1` (about 190 MB), from huggingface.co/ggerganov/whisper.cpp.
- With a Groq key: **speaker labels** (Speaker 1, 2… estimated from the conversation, not
  from voices; rename them with **Name speakers**) and the **summary** (summary, key
  points, decisions, action items, open questions). Both can be turned off.
- **Search** box on the main screen looks through titles, summaries and transcripts.
- **Auto-delete** removes audio after 1 day / 1 week (default) / 30 days / never, once the
  transcript is done. Transcripts and summaries are kept.
- **Export** saves the minutes (optionally with the transcript) as PDF, Word or text,
  anywhere the file picker reaches (phone storage, Google Drive…). **Share** sends text.

## Watch app (Wear OS, e.g. Galaxy Watch)

`wear/` is a small watch app: a **LocoRecorder tile** (Record; while recording: Pause /
Resume, ★ Bookmark, Stop) and a screen with the same buttons. It only controls the phone,
which does the recording. It talks to the phone over the Wear OS Data Layer, so both apps
share the applicationId and signing key.

- **Bookmark** (watch, tile, or the phone's recording notification) marks the moment; the
  summary gets a BOOKMARKED MOMENTS section. The marker's place in the text is estimated
  from the time through each 10-minute part.
- **Starting from the watch** needs the phone app's Settings → *Allow starting from the
  watch* (Android's "Display over other apps"); without it the phone shows a *Start
  recording?* notification instead. Stop, Pause and Bookmark work either way.
- **Install** (not on the Play Store): on the watch, Settings → About watch → Software →
  tap Software version 5 times; then Developer options → ADB debugging and Wireless
  debugging on. On the phone, use a wireless-debugging installer app (e.g. Wear Installer 2
  or Bugjaeger) to pair with the watch and send `LocoRecorder-Watch.apk` from the release.

## Limits

- Phone calls can't be recorded (Android blocks call audio for apps).
- Groq's free tier caps how much audio it transcribes per hour and per day; check your
  limits at https://console.groq.com/settings/limits.
- Recording law: Massachusetts requires everyone's consent. Announce it.

## Build

GitHub Actions (`.github/workflows/loco-recorder-apk.yml`) builds with Gradle 8.11.1 and
AGP 8.7.3, plain Java, no Java libraries; whisper.cpp v1.9.6 is checked out at build time
and compiled with the NDK (arm64 only) through `app/src/main/cpp/CMakeLists.txt`. The signing key in `app/` only identifies this
personal sideloaded app so updates install over each other.
