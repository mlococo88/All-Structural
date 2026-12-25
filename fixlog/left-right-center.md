# Fix log — Left Right Center (`apps/left-right-center/index.html`)

## 2026-12-25 — PR: claude/left-right-center — new app: Left Right Center dice game   [no engineering calculation]
- **What:** one self-contained page; pass-and-play for 3 to 12 players. 3D dice (three.js r128 from cdnjs; flat dice if it cannot load), narration by the browser's own voice (Web Speech), sound on/off, "Loser!" call on every center.
- **Rules coded:** 3 chips each; one die per chip up to 3; L / R pass a chip to the next / previous name in the list; C puts a chip in the pot; a dot keeps it; a player with no chips is skipped but stays in; the last player with chips wins.
- **Storage:** one new localStorage key, `lrc-game-v1` (names, wins, the game in progress, sound setting). No existing key is read or written.
- **Check case:** 4 players: chips in hand + pot = 12 after every roll, until one player holds all the chips not in the pot.
