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
- Audio (AAC, 16 kHz mono, 32 kbps, about 14 MB an hour) is saved in 10-minute parts in
  the app's private storage. Nothing goes to GitHub.
- When you stop, each part goes to Groq Whisper (`whisper-large-v3-turbo`) for the
  transcript, then a Groq chat model (default `openai/gpt-oss-120b`, changeable in
  Settings) writes the summary: summary, key points, decisions, action items, open
  questions. Long meetings are summarized part by part first.
- If Groq's free limits are hit, the app waits as long as Groq says and carries on by
  itself; the status line shows when it will continue.
- **Share** sends the summary (and transcript, if you want) to any app: Claude, email,
  Teams, notes.

## Limits

- Phone calls can't be recorded (Android blocks call audio for apps).
- Groq's free tier caps how much audio it transcribes per hour and per day; check your
  limits at https://console.groq.com/settings/limits.
- Recording law: Massachusetts requires everyone's consent. Announce it.

## Build

GitHub Actions (`.github/workflows/loco-recorder-apk.yml`) builds with Gradle 8.11.1 and
AGP 8.7.3, plain Java, no libraries. The signing key in `app/` only identifies this
personal sideloaded app so updates install over each other.
