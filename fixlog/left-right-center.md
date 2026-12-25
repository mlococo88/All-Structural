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
