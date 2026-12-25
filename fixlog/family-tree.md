# Fix log — Family Tree (`apps/family-tree/index.html`)

## 2026-12-25 — PR: claude/family-tree — new page: family tree   [no engineering calculation]
- **What:** one self-contained page: the family tree drawn as a tree (inline SVG, no library), a card for each name, links to family photos on an outside website, and the sources.
- **Rule for names:** people and links between them are in the `P` table; the seventh field is 1 when the family confirmed the name (solid border) and 0 when it was only found online (dashed border). Nothing is added without a source; no birth dates of living people.
- **Links:** `PH` = photos, `SR` = sources, `LK` = which sources each person's card lists.
- **Storage:** none. **Network:** none, apart from links the reader opens.
- **Check case:** 25 names; the 5 dashed ones are Nicolò Ernandes, Maria Manuguerra, Nicola Arpaia, Ursula Venza and Salvatore Arpaia.
