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

## 2026-12-19: Wear OS watch app and bookmarks

- **Watch module** `android/loco-recorder/wear` (minSdk 30): `WatchTileService` (protolayout tile), `WatchActivity` (buttons; also runs tile taps passed as a `cmd` extra), `WatchListener` (status from the phone), `Phone` (sends `/loco/cmd` messages). Libraries: play-services-wearable 18.2.0, wear tiles 1.4.1, protolayout 1.2.1, concurrent-futures 1.2.0. `android.useAndroidX` turned on for these.
- **Phone side:** `WatchSync.push` writes `/loco/status`; `PhoneWearListener` handles `/loco/cmd` (start opens `QuickRecordActivity` with action `QUICK_START` when "Display over other apps" is allowed, else `Notes.askToStart`). New `RecorderService.ACT_BOOKMARK` (meta `bookmarks`, elapsed ms) and a Bookmark notification action.
- **Bookmarks in text:** `ProcessService.markBookmarks` inserts `[BOOKMARK]` by time fraction through each part, moved to the next sentence end; prompts ask for a BOOKMARKED MOMENTS section. Checked on host: a bookmark at 0:30 of a 15-minute recording lands after the first sentence of part 1; one at 10:50 lands in part 2 at 1/6 of its text.
- **Engineering calculations:** none.

## 2026-12-19: watch controls through a notification

- **Why:** installing the watch app by wireless debugging didn't work for the engineer; watches don't mirror the ongoing recording notification.
- **What:** `RecorderService.watchNote()` posts a second, non-ongoing notification (id 5, silent channel `watch`) with Pause/Resume, Bookmark and Stop; updated with the main one and cancelled when recording stops. The `wear/` watch app stays in the repo but is optional.
- **Engineering calculations:** none.

## 2026-12-20: LocoCaptions (Teams live captions bookmarklet)

- **What:** `android/loco-recorder/teams-captions/lococaptions.js (now loco-meetings/locomeetings.js)`, a bookmarklet for Teams on the web that collects live captions (speaker + text) into a floating panel with Copy / Save .txt / Hide / Stop; autosaves to localStorage key `locoCaptions.session` (teams page origin) so a reload can carry on. `index.html` (GitHub Pages) turns the script into a draggable bookmark.
- **Teams page structure used (Dec 2026):** rows `.fui-ChatMessageCompact`, speaker `[data-tid="author"]`, text `[data-tid="closed-caption-text"]` (same selectors as two caption-saver extensions updated Nov/Dec 2026). A row still being written is matched by a shared start (≥ 12 characters or 60 % of the shorter text) with the same speaker; reused rows become new lines.
- **Check:** jsdom mock: a line growing "We need the" → "…by Friday.", a second speaker, rows reused by a new speaker and by an unrelated line from the first speaker, and a punctuation rewrite gave exactly 4 lines in order; Copy put the transcript on the clipboard.
- **Engineering calculations:** none.

## 2026-12-20: LocoCaptions auto-save

- **Meeting end:** when no caption rows and no Leave button (`hangup-*` data-tids / `#hangup-button`) have been on the page for 4 s after a meeting with captions, `finishMeeting()` downloads `<title> <date> <time>.txt`, files it under Past, clears the session and starts fresh for the next meeting. Stop does the same.
- **Past:** localStorage `locoCaptions.history` (Teams origin), newest first, 40 meetings max (oldest dropped, or fewer if storage is full); Save .txt / Copy / Clear past in the panel. A crashed session that isn't continued goes to Past.
- **Check:** jsdom mock: two lines, then Leave button and rows removed → one download "Weekly sync 2026-12-21 900AM.txt", Past lists it plus the earlier crashed session, session cleared.
- **Engineering calculations:** none.

## 2026-12-20: LocoCaptions renamed LocoMeetings

- Folder `teams-captions/` → `loco-meetings/`, script `lococaptions.js` → `locomeetings.js`, panel and page text renamed. `teams-captions/index.html` is now a redirect page to the new folder.
- localStorage keys stay `locoCaptions.session` / `locoCaptions.history`, so captures and Past made under the old name carry over. Window global is now `__locoMeetings`.
- **Engineering calculations:** none.

## 2026-12-20: LocoMeetings turns on captions by itself

- **What:** `autoCaptions()` runs when the Leave button is present but no caption panel/rows: opens More (`more-button` / `callingButtons-showMoreBtn`), clicks the 2026 Captions toggle `[id='closed-captions-button'][data-tid^='closed-captions-button-']` unless it reports on (`-on`, aria-checked/pressed), else Language and speech (`LanguageSpeechMenuControl-id`) › `closed-captions-button`; closes the menu. Two tries per meeting, then a message to turn captions on by hand. Selectors match the Teams Caption Saver extension (Nov 2026).
- **Check:** jsdom mocks: 2026 layout → open menu, click toggle, close; older layout → open, Language and speech, turn on, close; toggle already "on" → never clicked.
- **Engineering calculations:** none.

## 2026-12-23: LocoMeetings Past list can be closed

- **Why:** the engineer couldn't find how to close the Past list (only pressing Past again closed it).
- **What:** `closePast()`; a "✕ Close" button at the top of the list; the Past button reads "Close past" while the list is open; Hide and Clear past also close it.
- **Check:** jsdom: open → Close → hidden and button back to "Past"; open → "Close past" → hidden.
- **Engineering calculations:** none.

## 2026-12-23: LocoMeetings fix: meeting ended early; Mark, notes, attendees, Past search/rename/delete

- **Bug fix:** the auto-captions change (2026-12-20) put `if (inCall && !found…) autoCaptions(); else if (inMeetingSeen…)` after the in-call check, so with captions on screen the "meeting ended" branch ran and `finishMeeting` fired about every 4 s (extra downloads, counts reset). Now: `if (inCall) { …; autoCaptions only when no captions; readPeople } else if (inMeetingSeen && entries.length) { …end check… }`. Check: 30 s of captions on screen → 0 downloads; after leaving → 1.
- **★ Mark:** entry `{k:'mark'}` → "★ MARKED AS IMPORTANT [time]" in the text. **Notes:** panel input, Enter → `{k:'note', t}` → "[time] NOTE: …"; key events stop at the input so Teams shortcuts don't fire. Marks/notes are skipped when matching caption rows.
- **Attendees:** names read from Teams' People list whenever it is open (`[role='tree'][aria-label='Attendees']`, `[data-tid^='participantsInCall-']`, `[id^='roster-avatar-img-']`), once opened and closed automatically 3 minutes in (`calling-toolbar-people-button` / `roster-button`), plus caption speakers → "Attendees: …" line. Saved with the session and in Past.
- **Past:** search box (titles and text, with a snippet), Rename (title and first line of the text), Delete one, Clear all.
- **Check:** jsdom mock meeting: People button clicked twice (open, close), Attendees line lists all four names, mark and note in order, search finds "deck joint", rename and delete work.
- **Engineering calculations:** none.

## 2026-12-23: LocoMeetings notes side panel

- **What:** "📝 Notes" opens a panel (fixed, 380 px, right side; ⇆ moves it left; ✕ Hide returns to the small box) with the controls (★ Mark, Copy, Save .txt, Past, Stop) and tabs: Notes (textarea, ⏱ Time, • Bullet), Actions (done / what / who / due, add and remove), Transcript (live grouped captions, last 300 groups, click a line to quote it into the notes), People (attendees, ↻ read Teams People list, ★ marks with the line before each).
- **Saved data:** session and Past now keep `notes` and `actions`; the .txt gets MY NOTES and ACTION ITEMS after the Attendees line, then TRANSCRIPT. Notes or action items alone count as content (meeting-end save, Stop, crash recovery).
- **Check:** jsdom mock: notes typed, one action, a transcript line quoted into the notes, mark, two speakers → saved text has MY NOTES (with the quote), "- [Mario] Send bearing details - due Fri 12/26", TRANSCRIPT; notes and actions cleared for the next meeting; Hide brings back the small box.
- **Engineering calculations:** none.

## 2026-12-23: LocoMeetings bookmark too long after the notes panel

- **Why:** the engineer's new bookmark did nothing. The notes panel took the bookmark from about 38k to about 62k characters (full `encodeURIComponent` of the unminified script); long bookmark URLs can be cut off when dragged, and a cut-off script never runs.
- **What (index.html only; locomeetings.js unchanged):** the page minifies the script in the browser with Terser 5.31.0 (`cdn.jsdelivr.net/npm/terser@5.31.0/dist/bundle.min.js`, pinned) and escapes only `%`, `#` and line breaks → about 25k characters (28k once the browser normalizes it). Without Terser it falls back to the full text. Before the script is ready, the button's link shows an alert telling you to drag again (instead of an empty `#` link). The button's tooltip shows the size.
- **Check:** jsdom: page builds the bookmark (25k), the URL normalized as a browser stores it decodes back to the exact minified code, and that code runs in a mock Teams meeting (captures a line, notes panel opens). Node: minified script passes the full panel test.
- **Engineering calculations:** none.

## 2026-12-23: LocoMeetings caption turn-on finds menu items by label

- **Why:** in the engineer's Teams, the More menu opened and closed again without turning captions on (the known ids weren't there within 700 ms).
- **What:** `autoCaptions()` now waits up to 3 s for the menu, and besides the known ids looks for visible `menuitem`/`menuitemcheckbox`/`menuitemradio`/`switch` elements by label: "Captions" / "Live captions" / "Show live captions" / "Turn on live captions" (not "Hide…", "Turn off…", "…settings"), or "Language and speech" then its "Show/Turn on … captions" item. A switch already on is not clicked. Closes the menu (More again, or Escape). After two tries the message lists the labels the menu showed.
- **Check:** jsdom: menu appearing after 1.2 s with Language and speech › Show live captions (submenu after 0.6 s) → both clicked; "Captions" checkbox (aria-checked false) → clicked; no captions item → two tries, message with the labels seen.
- **Engineering calculations:** none.

## 2026-12-23: LocoMeetings as a DevTools snippet

- **Why:** in the engineer's Teams the bookmark runs nothing and logs nothing (Teams' page security can block bookmark scripts silently).
- **What:** setup page gets "Copy script for DevTools" (the minified script, no `javascript:` prefix) and steps to save it as a DevTools snippet and run it with F12 › Ctrl+P › `!LocoMeetings`. Script unchanged.
- **Engineering calculations:** none.

## 2026-12-23: LocoMeetings clicks that did nothing (version Dec 23 B)

- **Why:** the engineer's bookmark showed nothing and logged nothing, while a one-line test bookmark ran in the same Teams tab, so Teams does not block bookmarks (the DevTools-snippet entry above guessed wrong; so did the "cut off when dragged" entry: real Chrome logs a syntax error for a cut-off script). Reproduced in Chrome 158, each silent: (1) the page removes the box from `<body>`, and a second click only called `show()` on the removed box; (2) a page popover in the browser's top layer covers the box whatever its z-index; (3) an element in full screen covers it. Which one happened in Teams is not confirmed.
- **What (`locomeetings.js`):** box, dot and panel live in one holder (`root`) on `<html>`, shown as a manual popover; `raise()` puts it back if removed (checked on every scan), brings it to the front on a bookmark click, and moves it inside the full-screen element (Chrome ignores clicks outside it). `show()` also pulls the box back on screen and says "LocoMeetings is running." `VERSION`: a different copy already in the tab gives a message to reload; a start-up error gives a message instead of nothing.
- **Captions:** `scan()` starts from `[data-tid="closed-caption-text"]` and finds the row with `rowOf()` (Teams' row class, else the nearest parent with the speaker's name), so a renamed row class still works. When no captions are found, the status line adds a "Layout check" with the names of caption parts on the page (never caption text).
- **Check:** real Chrome: all three cases above visible, Mark clickable in and out of full screen, body wiped, strict page security rules, renamed row class gives both speakers; earlier jsdom tests pass unchanged.
- **Engineering calculations:** none.
