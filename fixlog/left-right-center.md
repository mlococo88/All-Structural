# Fix log — Left Right Center (`apps/left-right-center/index.html`)

## 2026-12-25 — PR: claude/left-right-center — new app: Left Right Center dice game   [no engineering calculation]
- **What:** one self-contained page; pass-and-play for 3 to 12 players. 3D dice (three.js r128 from cdnjs; flat dice if it cannot load), narration by the browser's own voice (Web Speech), sound on/off, "Loser!" call on every center.
- **Rules coded:** 3 chips each; one die per chip up to 3; L / R pass a chip to the next / previous name in the list; C puts a chip in the pot; a dot keeps it; a player with no chips is skipped but stays in; the last player with chips wins.
- **Storage:** one new localStorage key, `lrc-game-v1` (names, wins, the game in progress, sound setting). No existing key is read or written.
- **Check case:** 4 players: chips in hand + pot = 12 after every roll, until one player holds all the chips not in the pot.

## 2026-12-25 — PR: claude/lrc-just-dice — "Full game / Just dice" switch   [no engineering calculation]
- **Why (engineer, 2026-12-25):** a toggle to use the app as dice only: no names, no scores, only the result of the roll read out.
- **Where:** `[data-solo]` buttons on the player list and in the game's top bar; `rollFree()` and `called()` (new); `show()` branches on `S.solo`. The dice animation and the Loser / Safe banner moved out of `roll()` into `tumble()` and `react()`, used by both modes.
- **Before:** full game only. **After:** Just dice shows the table, a 1 / 2 / 3 dice choice and a Roll button; it reads out each die ("Left, center, dot. Loser!"). A full game in progress is kept while the switch is on Just dice.
- **Storage:** `lrc-game-v1` gains two optional fields, `solo` (default false) and `n` (dice, default 3); older saves load unchanged.
- **Check case:** Just dice, 3 dice showing L, C, R reads "Left, center, right. Loser!"; switch to Full game: chips and pot are as they were.

## 2026-12-25 — PR: claude/lrc-tap-table — tap the table to roll   [no engineering calculation]
- **Why (engineer, 2026-12-25):** roll by pressing the center of the screen instead of the yellow button.
- **Where:** `#roll`, `#hint` and `#turn` in the game screen.
- **Before:** `<button id="roll" class="go">` below the table, its text naming the player and dice. **After:** `#roll` is a clear oval button over the table with the hint "Tap the table to roll" (hidden while rolling); whose turn it is and how many dice is plain text (`#turn`) below the table, not shown in Just dice.
- **Storage:** no change.
- **Check case:** tap the middle of the table in Full game and in Just dice: the dice roll; taps during a roll do nothing.

## 2026-12-25 — PR: claude/lrc-swipe — swipe across the table to throw the dice   [no engineering calculation]
- **Why (engineer, 2026-12-25):** slide a finger across the table to roll; the faster the slide, the harder the throw.
- **Where:** pointer listeners on `#stage` (above `$('roll').onclick`), `gentle()`, and `roll(faces,toss)` in `make3D()`.
- **Before:** a tap rolled, always with the same motion. **After:** the last 0.1 s of the slide sets direction and power p (0 to 1); p sets the rim bounces (1 to 5), distance, hops, roll time (1.35 to 2.5 s) and knock volume. A plain tap or the keyboard still rolls, gently.
- **Not changed:** the faces are drawn before the throw is animated, so swipe speed does not affect the odds (dot 3/6; L, C, R 1/6 each).
- **Storage:** no change.
- **Check case:** a slow slide gives a short roll with one rim bounce; a fast flick a longer one with several. A slide under 24 px counts as a tap.

## 2026-12-25 — PR: claude/lrc-boston — Boston narrator   [no engineering calculation]
- **Why (engineer, 2026-12-25):** give the narrator a thick Boston accent with Boston slang.
- **Where:** `spoken()` (full game), `spokenFree()` (new, Just dice), the welcome line in `begin()`, `LOSE`, and the all-dots banner in `react()`.
- **Before:** plain narration; banners "Loser!" and "Safe!". **After:** the spoken lines are spelled as they should sound ("Sentah! ... ya loozah!", "ovah to", "wicked smaht") and picked at random from a few versions; banners "Losah!" and "Wicked smaht!". The browser has no Boston voice, so the accent comes from the spelling only.
- **Not changed:** rules, odds, storage; the text under the table still uses normal spelling, except "Losah!".
- **Check case:** Just dice showing dot, dot, C says "Dot, dot, sentah." and a loozah line; all dots shows "Wicked smaht!".

## 2026-12-25 — PR: claude/lrc-boston-voice — recorded Boston narrator, several lines per kind of roll   [no engineering calculation]
- **Why (engineer, 2026-12-25):** the slang was there but not the accent, and he wants several phrases for each kind of roll.
- **Where:** new `apps/left-right-center/voice.js` (`window.LRCVoice`, 921 short MP3 clips in base64, about 3 MB: his lines, every 1 to 3 dice result, common first names, Player 1 to 12); in `index.html`: `say()`, `prep()`, `LINES`, `pick()`, `nameClip()`, `spoken()`, `spokenFree()`.
- **Before:** the browser's own voice read respelled words ("ya loozah"), which it said in its own accent. **After:** clips made with the Piper voice en_US-joe-medium (listed as CC0) from phonemes: no R unless a vowel follows, fronted "ah" in car / park / smart, rounded o in dot / pot. `say()` plays clips back to back through Web Audio.
- **Lines:** separate sets for 1, 2, 3 centers, all dots, 1 to 3 lefts, 1 to 3 rights, left and right, one of each, next player, go again, win and welcome. `pick()` uses every line of a set before one repeats. Any center still says "loser".
- **Names:** a name without a clip is left out of the sentence (it still shows on screen). If voice.js does not load, the browser's voice reads the same words.
- **Adding a line:** it needs a clip in voice.js under exactly the same text.
- **Not changed:** rules, odds, storage. No new library.
- **Check case:** every text in `LINES` is a key of `LRCVoice`; a full game and 60 Just dice rolls play with no fallback to the browser voice.

## 2026-12-26 — PR: claude/lrc-narrator-setting — narrator setting, Normal by default   [no engineering calculation]
- **Why (engineer, 2026-12-26):** make the Boston accent a setting; the default is the normal voice from before.
- **Where:** new Settings dialog (`#set`), opened by the Settings buttons on the player list and in the game's top bar; `loadBoston()`, `liveSay()`, `words()`, `ready()`, `LINES`, `LOSE`, `YELL`, `pick()`, `nameClip()`.
- **Before:** Boston only; a Sound on / off button in the top bar. **After:** Narrator Normal / Boston and Sound On / Off, both in Settings. Normal is the live voice used before the recordings (the device's own voice on the site), with its own plain lines, several for each kind of roll, and "Loser!" banners. Boston keeps its recorded clips, lines and "Losah!" banners.
- **Loading:** `voice.js` (3 MB) is loaded only when Boston is picked. If it does not load, the setting goes back to Normal with a message.
- **Also fixed:** "One each way!" is now said only when as many chips go left as right.
- **Storage:** `lrc-game-v1` gains one optional field, `voice` ('normal' or 'boston', default 'normal'); older saves load unchanged.
- **Check case:** open with an older save: names kept, narrator Normal, voice.js not requested. Pick Boston: it greets you; reload: still Boston.
