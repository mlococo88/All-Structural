# Fix log — Family Tree (`apps/family-tree/index.html`)

## 2026-12-25 — PR: claude/family-tree — new page: family tree   [no engineering calculation]
- **What:** one self-contained page: the family tree drawn as a tree (inline SVG, no library), a card for each name, links to family photos on an outside website, and the sources.
- **Rule for names:** people and links between them are in the `P` table; the seventh field is 1 when the family confirmed the name (solid border) and 0 when it was only found online (dashed border). Nothing is added without a source; no birth dates of living people.
- **Links:** `PH` = photos, `SR` = sources, `LK` = which sources each person's card lists.
- **Storage:** none. **Network:** none, apart from links the reader opens.
- **Check case:** 25 names; the 5 dashed ones are Nicolò Ernandes, Maria Manuguerra, Nicola Arpaia, Ursula Venza and Salvatore Arpaia.

## 2026-12-25 — PR: claude/family-tree-mario — Mario Peritore's dates; notes for his parents   [text only]
- **Why:** the family confirmed his birth and death dates and that he was born in Licata, where his parents stayed.
- **Where:** `P` table, entries `marp`, `gae`, `mpe`; `SR.mhPer` label "possible match" → "likely match".
- **Not changed:** Maria's box still reads "(surname?)"; no maiden name is confirmed.
- **Check case:** tap Mario Peritore: "Born January 20, 1920 in Licata, Sicily; died in February 1983."

## 2026-12-25 — PR: claude/family-tree-kin — brothers, sisters and their children   [no engineering calculation]
- **Why (engineer, 2026-12-25):** add the siblings, and their children where the sources name them.
- **Where:** new `K` table (25 people; third-to-last flag 0 = to confirm) drawn as green leaves on twigs; `kin()` and `kids()` fill their cards; every position in `P` moved for the wider drawing; on a phone the tree opens enlarged and scrolls sideways, with a button for the whole tree.
- **Left off on purpose:** Mario's own brothers, wife and children (his choice), and the grandchildren named in obituaries.
- **Check case:** tap Margherita Ferrante: Brothers and sisters lists Michele, Mimma, Domenico, Franca; tap Mimma: Children lists Antonio, Gabriele, Angela.

## 2026-12-25 — PR: claude/family-tree-dad — father's side from his own Ancestry tree   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he sent a photo of his father's tree.
- **Where:** 21 new entries in `P` (6 great-great-grandparents, 15 of their parents); dates for Francesco, Gioacchino, Agata Angela; Antonia Zizzo now Antonina; all positions moved; `DAD` lists the names whose card says they come from that tree.
- **Left off:** Maria Battaglia, which the photo shows only as a suggestion by Ancestry.
- **Check case:** 46 names and 25 leaves; tap Salvatore Pizzo above Gioacchino: "Born in 1833; died in 1903."

## 2026-12-25 — PR: claude/family-tree-ferrante — Gabriele Ferrante's probable parents' line; more photos   [no engineering calculation]
- **Why (engineer, 2026-12-25):** look for more public records on his mother's side, and add any more photos found.
- **Where:** `P`: Margherita Torre, Antonio Ferrante, Giovanna Aiello (all to confirm); `K`: Vincenza, Pietro, Girolama (to confirm); `PH`: five photos of Peppino and of Francesca Giangrasso; mother's side moved 180 units right.
- **Check case:** 49 names and 28 leaves; tap Peppino: three photos.

## 2026-12-25 — PR: claude/family-tree-gedcom — everyone in Gino's Ancestry tree   [no engineering calculation]
- **Why (engineer, 2026-12-25):** his father's Ancestry export (GEDCOM, 503 entries) is to go on the site, with how each person connects.
- **Where:** new `whole-tree.html` (family picture for any person, search, list of names) and `people.js` (403 people after joining repeated entries); `index.html`: `K` gains Gino's, Francesco's and Grazia's brothers, sisters and their children; dates in `P`; `BIG` links each person to the new page.
- **Rules used:** dates left out for anyone born since 1926 with no death recorded; a parent link whose dates don't fit is dashed with the reason on the card; Paola Busalacchi (b. 1836) is not shown as mother of Carmela Sanfilippo (b. 1788). The export file itself is not in the repo.
- **Check case:** 403 people, 402 joined to Gino; Marcos Valiente shows as 11x great-grandfather, dashed.

## 2026-12-25 — PR: claude/family-tree-views — toggles and fuller cards   [no engineering calculation]
- **Why (engineer, 2026-12-25):** show just his direct line or everyone, his father's or mother's side, and as much as possible about each person, including how they relate to him.
- **Where:** `index.html`: two button groups (`view()`; `data-s` marks the side, `kin` the brothers, sisters and cousins), cards rebuilt (`open`, `kin`, `facts`, `links`, `chain`); `people.js`: life events, records, obituary details and `FamilyKin` (names the relationship); `whole-tree.html` uses the same.
- **Check case:** Just my line shows 49 people, Dad's side 31, Mom's side 19; Peppino is a great-great-uncle; Stefano LoCoco (1941 to 2015) is a first cousin once removed.

## 2026-12-25 — PR: claude/family-tree-stories — Gino's and Maria's stories   [no engineering calculation]
- **Why (engineer, 2026-12-25):** a written story for each parent, opened from their card, going back as far as the lines go.
- **Where:** new `stories.js`; `index.html`: `story()`, a button on both cards and two links above the tree; `people.js`: Angela Tarantino's parents marked doubtful (the published Tarantino tree gives Ludovico a different wife), so the line to Vincenzo Tarantino (1606) is dashed.
- **Check case:** tap Gino, then "Read Gino's story"; Vincenzo Tarantino's card says the line is doubtful.

## 2026-12-25 — PR: claude/family-tree-photos — more photo links   [no engineering calculation]
- **Why (engineer, 2026-12-25):** wants as many photos of these people as can be found.
- **Where:** `index.html` `PH`: nine photo links (Peppino, Anthony Onorio, Favignana and Tripoli); `stories.js`: photos under Maria's story; `people.js`: two baptism images on FamilySearch and a note where Gino's Ancestry tree holds a photograph.
- **Check case:** tap Peppino: seven photos.

## 2026-12-25 — PR: claude/family-tree-narration — stories read aloud   [no engineering calculation]
- **Why (engineer, 2026-12-25):** the stories should be read to people, so they don't have to read them.
- **Where:** `index.html`: `narrate()`, called from `story()`; `hush()` stops the voice when the card closes, changes or the page is left. It uses the browser's own speech voice (no library, no audio file), so edits to `stories.js` are read as written.
- **Check case:** Gino, "Read Gino's story", "Listen to the story": the paragraph being read is highlighted; Pause, then "Keep listening" continues at the same sentence; Close stops the voice.

## 2026-12-25 — PR: claude/family-tree-gino-story — a fuller story for Gino   [no engineering calculation]
- **Why (engineer, 2026-12-25):** Gino's story should have the same level of detail as Maria's, without making anything up or filling it with names. The ending, that how they met is theirs to tell, stays as it is (engineer's choice).
- **Where:** `stories.js`, `gino`: four new chapters (the twelve fishing families of 1772, the king and the Porticello church, the boy who lived, the D'Acquisto brothers) and more in the rest, from dates already in `people.js` and the local histories listed under the story. Doubtful points are worded as doubtful (the Crivello line; which people the 1772 surnames were).
- **Check case:** Gino's story has ten chapters and ends with "you'll have to ask him."

## 2026-12-25 — PR: claude/family-tree-pinch — two-finger zoom on the trees   [no engineering calculation]
- **Why (engineer, 2026-12-25):** with his father's tree fully open on a phone, he could not zoom out with his fingers (the page was already at its smallest, and the drawing had a fixed size).
- **Where:** new `pinch.js` (`FamilyPinch`), loaded by `index.html` and `whole-tree.html`; it resizes the drawing under the fingers, from fitting the screen to twice full size, and also answers a trackpad pinch. `whole-tree.html`: `size()`, `label()` and a "Fit it to the screen" button.
- **Check case:** on a phone, "Show every generation", then pinch in: all of it fits across the screen; one finger still scrolls.

## 2026-12-25 — PR: claude/family-tree-film — "Two Shores", the family film   [no engineering calculation]
- **Why (engineer, 2026-12-25):** a film of about five minutes that tells both stories as a timeline, going back and forth between his father's side and his mother's side, with narration, drawings and the family's photos.
- **Where:** new `film.html` (player), `film-scenes.js` (script, drawings, photo links), `film-times.js` (when each sentence starts), `film-voice.mp3` (narration) and `film-music.mp3` (music); a link on `index.html`. The narration was recorded with the open Kokoro voice (Apache 2.0, voice `af_heart`), the music was written for this film, and no library is loaded. The photos are shown from Domenico Ernandes's website; one that does not load is skipped and the drawing stays.
- **Wording:** every sentence comes from `stories.js`. "It seems" is kept for the 1944 return, and how Gino and Maria met is left for them to tell (engineer's choice).
- **Check case:** 20 scenes, 72 sentences, 5 minutes 31 seconds; ends with "For that, you'll have to ask them." To change a sentence, change the script, the recording and the times together.

## 2026-12-25 — PR: claude/family-tree-film-smooth — the film: smooth dissolves and more photos   [no engineering calculation]
- **Why (engineer, 2026-12-25):** the changes between scenes were choppy and flashy; more photos wanted.
- **Cause:** the old scene faded out while the new one faded in, so the dark page showed through halfway; and every moving part was a live SVG animation, so a phone repainted whole scenes on every frame.
- **Where:** new `film-draw.js` (`FamilyFilmDraw`): the same drawings are painted once in pieces on a canvas and then only moved, and a new scene dissolves in over the old one, which stays whole underneath. `film.html`: one smoothed clock for sound and pictures, two photo frames that cross-fade, frames shaped to each photo. `film-scenes.js`: 28 photos instead of 13, a new scene (Via Paradiso, 1895) and a closing family album; `film-voice.mp3`, `film-music.mp3` and `film-times.js` made again.
- **Photo sources:** Domenico Ernandes's memoir site; Library of Congress (Gordon Parks, 1943, LC-DIG-fsa-8d19977 and 8d30619); New York Public Library (Lewis Hine, 79887); Wikimedia Commons (Dedda71, CC BY 3.0; Carlo Columba, CC BY-SA 2.5 IT). Photos of places or other people say so in the caption.
- **Check case:** 22 scenes, 6 minutes 24 seconds; brightness from 1772 into 1837 falls steadily, with no dip.

## 2026-12-25 — PR: claude/family-tree-crossing-photo — Two Shores holds on the photo of Orsolina and Gabriele   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he wants the film to show the photo of his great-grandparents when Orsolina crosses to Libya; it was on screen for about four seconds.
- **Where:** `film-scenes.js`: the 1918 scene has `hold:5` (seconds kept on screen after the last sentence), and the photo (`clip_image016.jpg`) starts .3 s into the sentence instead of .8. `film-times.js`, `film-voice.mp3` and `film-music.mp3` made again to match; every later scene starts 5 s later and nothing else moved.
- **Check case:** the film is 6:29 (was 6:24); the photo stays from about 3:18 to 3:28; all 74 sentences and 28 photos still play in order.

## 2026-12-25 — PR: claude/family-tree-tonnara — second film, The Last Haul   [no engineering calculation]
- **Why (engineer, 2026-12-25):** his father likes Nicolò Lo Coco's book *L'ultima levata* on the Solanto tuna trap; make a film like Two Shores on its contents, 5 to 10 minutes, linked from the site.
- **Where:** new `solanto.html`, `solanto-scenes.js` (script, drawings, photo addresses), `solanto-times.js`, `solanto-voice.mp3`, `solanto-music.mp3`; `index.html` has a second film button.
- **Shared by both films now:** `film-kit.js` (drawing pieces, moved out of `film-scenes.js` unchanged), `film-player.js` and `film.css` (moved out of `film.html`), `film-draw.js` (new movements `route`, `slide`, `haul`, `stream`, `near`, `smoke`; `leave` and `away` may start on a given sentence). A film gives the player `side` (label by family side) and `line` (years to places on the timeline), and may give a scene a list of `names`.
- **Rules used:** the book is in copyright, so its facts are told in new words, with no passages from it and no pictures from it, and the end card names the book and links to it. A few facts come from elsewhere: Queen Bianca's flight and the king's net of 1799 from local histories, the births and weddings at Solanto from Gino's own tree. The crew list says only what the book prints; it does not say how those Lo Cocos are related to the family.
- **Pictures:** public-domain prints and openly licensed photographs, linked from Wikimedia Commons, and one from the Ernandes memoir. A picture that does not load is skipped.
- **Check case:** the film has 23 scenes, 89 sentences and 9 pictures, 7 minutes 43 seconds; `film.html` still plays its 74 sentences and 28 photos.

## 2026-12-25 — PR: claude/family-tree-one — one tree with filters instead of two pages   [no engineering calculation]
- **Why (engineer, 2026-12-25):** his father's people were behind a separate button and page; he wants one tree with filters.
- **Where:** `people.js` now holds everyone (452 people): his father's Ancestry list as before, plus Mario, Maria and her side, which used to be tables inside `index.html`, with three more fields (photos, sources, confirmed?) and the photo and source addresses. New `tree.js` (layout, drawing, filters, search, moving and zooming) and `card.js` (cards, stories, list of names). `index.html` keeps the page and styles.
- **Filters:** both sides, dad's or mom's; straight line, with siblings, or everyone; 2, 4, 6 or all 13 generations. The + on a card opens one branch. Finding a name opens whatever hides it and marks it.
- **Joined:** Gino's list had its own entry for Maria Peritore (`p803907`); it is now the same person as `maria`. Her relatives' husbands and wives named in the sources have their own cards.
- **Removed:** `pinch.js` (its job is in `tree.js`). `whole-tree.html` stays as a redirect that keeps the person in the address (`#p231479`).
- **Photos** show inside the cards; one that does not load leaves its link.
- **Check case:** Everyone and All show 451 people, no boxes overlap, and every one of them can be found and shown; the 452nd, Gaetana Pizzo, is not joined to anyone in Gino's list. Finding Angela Scola marks her card: "Mario's 3x great-grandmother".

## 2026-12-25 — PR: claude/family-tree-map — the map   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he wants a map of the world with a symbol for each person where they lived.
- **Where:** a Tree / Map switch in `index.html`; new `map.js` and `places.js`; `tree.js` keeps a separate choice of filters for each view (the map starts with everyone); `card.js` gains "Where they lived", a card for each place, and the list "Every place". `index.html#where` opens the map.
- **What it shows:** one figure per person in every place where people.js, the memoir or the stories put them (born, married, lived, died). Towns whose figures would overlap share one crowd until the reader zooms in. Dashed lines join the places a person moved between; choosing one person shows only their path, numbered in order.
- **Rules used:** nobody is placed by guesswork. People with no recorded place are counted but not drawn; places known only as a state or country, and two that could not be identified ("Santa Oliva", "Ospedale"), are left out. Positions are for the town, not a house. For people who may be living, only what the page already said is used.
- **Library:** Leaflet 1.9.4 with OpenStreetMap and Esri pictures, the same as `Bridge Geometry.html`. Without a connection the tree still works and the map says why it is empty.
- **Check case:** 331 people in 37 places (436 figures), 120 with no place recorded; Sant'Elia 112, Porticello 76. Finding Antonio D'Acquisto draws Porticello, Milwaukee, San Diego.

## 2026-12-25 — PR: claude/family-tree-dad-photos — photos on Gino's side, and the Busalacchis of Milwaukee and Cape Cod   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he asked for more pictures on his father's side, which had none.
- **Where:** `people.js`: 11 photos, 5 sources and 8 people; `places.js`: `pics`, the photos on a place's card, and three places in `lives`; `card.js`: `place()` shows those photos, and "Family photos" has groups for Gino's side and for the places on each side; `index.html`: the sentence that says where the photos come from.
- **Photo sources:** Joseph D'Acquisto's obituary (Legacy.com); the Bellanti family site (bellanti.org), kept by another Sant'Elia family; Wikimedia Commons (Carlo Columba, CC BY-SA 2.5; Dedda71, CC BY 3.0). All are shown from their own address with the source in the caption; one that does not load leaves its link.
- **New people (ids `bus..`):** Giovanni Busalacchi (1809 to 1891) and seven of his family, marked "Found online. Not confirmed by the family yet." They are joined at Antonino Busalacchi (`p987232`), who is in Gino's list and on the Bellanti site with the same years, 1775 to 1837, and a father Francesco who died in 1837. The two disagree on Francesco's birth, 1736 or 1755, and Giovanni's card says so. `p987232` is now marked as a man.
- **Agreement found:** the Bellanti site has the same parents, husband and date of death for Giuseppa Busalacchi (`p667205`), Mario's 3x great-grandmother; her birth differs (about 1801 or about 1809), and her card says so.
- **The cholera shrine** photo is on the cards of the seven people who died in July 1837.
- **Check case:** 460 people, 459 of them can be shown, no boxes overlap; the map has 336 people and 444 figures in 37 places; the Sant'Elia card shows 3 photos and Captain Tony's shows 3.

## 2026-12-25 — PR: claude/family-tree-records — old records, and Gioacchino's ship   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he would like the scans of documents that are in his father's Ancestry tree, and asked what can be found without that login.
- **Where:** new `records.js` (`FamilyRecords`): 11 records with the register, volume, film and picture number of each. `card.js`: "Old records" on a person's card, and the list on the page; `index.html`: the "Old records" section. `people.js`: a life event for Giuseppe Francesco Domenico Crisci, and the note and two sources for Gioacchino Pizzo.
- **Where the numbers come from:** the notes saved with each scan in the Ancestry export hold its Antenati address, for example `.../Solantooggi+Santa+Flavia/Matrimoni+processetti/1823/70/007803520_00183.jpg`: marriage papers, 1823, volume 70, film 007803520, picture 183. Those old Antenati addresses could not be opened from here, so the links go to the same film number on FamilySearch (`/search/film/<film>?i=<picture - 1>`).
- **Not checked:** the film links have not been opened (FamilySearch needs an account), and none of the records has been read by us. The page says "should open" and gives the numbers.
- **The notice of 1826** is told from the English translation saved with the scan. June 11, 1826 was a Sunday, as it says.
- **The ship:** "probably the Lazio" is an inference, and his card says so: he sailed from Palermo and landed on May 30, 1906; the Siragusa family's list of arrivals has the Lazio that day; the ship worked Genoa, Naples, Palermo and New York from March 1906. Another ship may have come from Palermo on the same day.
- **Check case:** Giuseppa Sanfilippo's card shows one old record, film 007803520, picture 183; Giuseppe Francesco Domenico Crisci's shows three.

## 2026-12-25 — PR: claude/family-tree-flash — a button that flashes everyone with photos or records   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he wants to press a button and see everyone who has photos or attachments.
- **Where:** `index.html`: the "Photos & records" button and the frames' styles; `tree.js`: `HAS` (who has a photo in `people.js` or a record in `records.js`), `glow()`, `unfold()` (taken out of `reveal()` unchanged) and the button; `map.js`: `halo()`. `records.js` now loads before `tree.js`.
- **What it does:** on the tree it opens only the branches that hide such people, shows the whole tree and flashes them; pressed again, the tree goes back as it was. On the map it rings their figures. It follows the "Dad's side" and "Mom's side" filters. Records that can only be seen with Gino's Ancestry login do not count.
- **Flashing:** about once every two seconds, 12 fades, then the frames stay lit until the button is pressed again; with reduced motion set on the device they are lit without flashing. The frames are one layer over the tree, so the tree itself is not repainted.
- **Check case:** 43 people flash on the tree: 22 on dad's side, 17 on mom's and 4 on Amanda's. On the map 39 of them have a recorded place.

## 2026-12-25 — PR: claude/family-tree-flash — Amanda, with her family's tree upside down below the ground   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he wants his wife, Amanda Gossom, and her ancestry on the page as an opposing tree that goes downward. Until now she was left off by choice; his brothers and children still are.
- **Where:** `people.js`: `partner:"amanda"`, her entry (name only) and the couple; `tree.js`: `HERS` (her line, like `GEN` for his), `line()`, `stack()` in `layout()` (his rows go up, hers go down) and the mirrored trunk; `map.js`: a third color; `index.html`: the side filter is now All sides, Dad's, Mom's, Amanda's.
- **Her relatives** are named from her ("Amanda's grandmother") and follow the same filters, search, cards and flashing as everyone else. Living people have names only.
- **Her family (22 people, ids `g..`):** Mario gave her parents, Kenneth and Collette, and her grandparents Connie, Rita and Henry. Constance (Brown) Gossom's 2021 obituary names Amanda and Mario, so it is the right Connie. Her grandfather, Kenneth J. Gossom, comes from a 2017 obituary that names his son Kenneth Jr. and Amanda; his parents George Gossom and Florence Griffin from his brother Gilbert's. The Browns come from three sisters' obituaries. Those found online are marked to confirm. Living aunts, uncles and cousins are left off. Collette's, Rita's and Henry's last names are not known yet.
- **Also:** on a phone the whole tree now fits under the Photos & records button.
- **Check case:** 482 people; with no filter everyone is shown and no boxes overlap. Tried with 135 invented relatives of hers in a separate copy that was not published: none overlapped and each one joined to her could be found.

## 2026-12-25 — PR: claude/family-tree-pellerin — Collette's maiden name   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he gave his mother-in-law's maiden name, Pellerin.
- **Where:** `people.js`: `gcol` (Collette) and her father `ghen` (Henry) had "(surname?)". Rita's own maiden name is still not known, so hers stays "(surname?)".
- **Looked for, not found:** an obituary or record of Henry and Rita Pellerin that names Collette. Other Rita Pellerins turned up with different husbands; none was used.
- **Check case:** finding "pellerin" lists Collette and Henry, Amanda's mother and grandfather.

## 2026-12-25 — PR: claude/family-tree-rita — Rita and Henry Pellerin of Mexico, Maine   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he said Amanda's grandmother Rita died around 2018, and that she and Henry lived in Mexico, Maine, and came from Quebec.
- **Where:** `people.js`: Rita and Henry filled in; new Ernest Pellerin and Marie Thibault (Rita's parents) and Jacques "Jake" Pellerin (her son); `places.js`: Mexico, Rumford and Kittery, Maine; `index.html`: the sources list.
- **Why it is the right Rita:** her obituary has her in Mexico, Maine, born in Quebec, married to Henry P. Pellerin; her son Jake's obituary names his parents Rita and Henri and a sister Colette. It gives her death as December 21, 2016.
- **Marked as uncertain on the cards:** Rita's maiden name (her parents are printed as Pellerin too), and whether the Henry "Frenchie" Pellerin in the 1980 strike photo is her husband. That photo is in copyright (UPI, Getty Images), so the card links to the Maine Memory Network page and does not show it.
- **Left off:** Jake's living brothers and sisters.
- **Check case:** 485 people; Rita's card shows 1922 to 2016 and her parents.

## 2026-12-25 — PR: claude/family-tree-pellerin-kids — Collette's brothers and sisters, and Henry in the 1980 photo   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he confirmed that the Henry "Frenchie" Pellerin in the 1980 strike photo is Amanda's grandfather, and asked for Collette's siblings.
- **Where:** `people.js`: Louise, Suzanne, Gerard, Norman and Francine Pellerin, from their brother Jake's 2022 obituary, with names only because they may be living, and marked to confirm; Henry's card now says he is the man in the photo, which is still linked and not shown (UPI, Getty Images).
- **Check case:** 490 people; Collette's card lists six brothers and sisters, Jake included.

## 2026-12-25 — PR: claude/family-tree-saint-antonin — Rita's family in Saint-Antonin, Quebec   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he told us of Collette's aunt Madeleine (Mado) Pellerin, who died in Rivière-du-Loup, and that the families came from towns around there.
- **Where:** `people.js`: Madeleine, Germaine, Marguerite, Yvonne, Arthur and Antonin Pellerin, Rita's brothers and sisters; notes for Rita, Henry, Ernest and Marie; `places.js`: Saint-Antonin and Rivière-du-Loup; `card.js`: Madeleine's photo in the group for Amanda's side.
- **Source:** Madeleine's death notice (November 10, 2026) names her parents, Ernest Pellerin and Marie Thibault, and six brothers and sisters, among them Rita, wife of Henri P. Pellerin. That settles Rita's maiden name, which was marked as uncertain.
- **Left off:** Germaine's eleven children, who may be living.
- **Check case:** 496 people; Rita's card lists six brothers and sisters.

## 2026-12-25 — PR: claude/family-tree-amanda-ancestry — the Pellerins back to Normandy, from Amanda's Ancestry tree   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he sent a photo of Amanda's own tree on Ancestry.
- **Where:** `people.js`: Henry's years and parents (Ernest Pellerin, born 1879, and Eva Michaud) and his brothers Romeo and Joseph; years for Rita's parents, and before them Onisime and Démrise Pellerin, then Michel Pellerin II and Marcelline Paradis; `places.js`: Saint-André-de-Kamouraska, La Pocatière, Saint-Roch-des-Aulnaies, Saint-Jean-Port-Joli and Bacilly.
- **Map label:** `map.js`, `title()`: a crowd that takes in Quebec is now called "U.S. and Quebec", not "United States"; Normandy counts as abroad.
- **Buttons:** `tree.js`, `draw()`: on Amanda's side the button that opens a person's parents sits 11 units lower (`CH/2+2` to `CH/2+13`), so it no longer covers the years.
- **Found online, marked to confirm:** the 1842 marriage of Michel II and Marcelline names both sets of parents. A local history then takes his father Michel back through François (1753 to 1825) to François Pellerin of Bacilly, Normandy (1718 to 1798).
- **Not known:** whether the two Ernest Pellerins were related; whether Démrise was born a Pellerin. People past the left edge of the photo are not added.
- **Check case:** 512 people; Rita's line ends at François Pellerin, Amanda's 6x great-grandfather.

## 2026-12-25 — PR: claude/family-tree-amanda-export — Amanda's whole Ancestry tree   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he sent the export of Amanda's family tree (638 entries).
- **Where:** `people.js`: 311 new people (ids start with gt) and fuller cards for those already there; `places.js`: 56 new towns; `map.js`: crowd names "U.S. and Canada" and "Britain and nearby"; `card.js`: says when a person comes from Amanda's tree, which records it lists, and when only other people's trees are behind it.
- **How the file was read:** entries for the same person are joined into one. Everyone who may be living has a name only. Before 1650, on the Scottish line and in England, only the direct line is taken, without brothers and sisters.
- **Left off, because the dates rule it out:** parents for John Linnehan (born after him), Edward Brown (mother aged nine), Hellin Huchison (mother aged eleven), Janet Whyte (parents married in infancy), Thomas Hamilton's father (dead three years), Patience Hamilton's mother (aged 54), and Benjamin Bearse (his own father). Also the children of Alexander Ross of Glasgow and of the Boston widow Elizabeth Griffin, which mix several families, the Wharff family of Gloucester (a father of 69 to 77), and everyone in the file who is not joined to her line.
- **Marked doubtful:** the parents of Marie Thibault, Gertrude Perry, Ernest Pellerin (born 1879), Joshua Nickerson and Oliver C. Gossom. Each card says why.
- **Check case:** 823 people in the tree, 365 of them on Amanda's side; Archelaus Smith (1734 to 1821) is Amanda's 8x great-grandfather.

## 2026-12-25 — PR: claude/family-tree-amanda-story — Amanda's story   [no engineering calculation]
- **Why (engineer, 2026-12-25):** a narrative of Amanda's family like Gino's and Maria's, read aloud. He asked for five to ten minutes, then said long is fine.
- **Where:** `stories.js`, `amanda` (ten chapters, with its own `by` line); `card.js`: `TOLD` names the three stories, `story()` uses `by`; `index.html`: a third story button. It is read aloud by the same `narrate()` as the others.
- **New facts, with links on the cards:** `people.js`: John Ernest Gossom (1894 to 1918) was an Army medic, by a county war record and the Boston Globe, and is named on the memorial stone in the Annisquam woods; the Wakely family of Casco Bay, 1675; the Wagg and Holland families of Belfast, Maine. Susannah Holland's parents are now marked doubtful, because another tree gives her a different husband.
- **Wording:** doubtful steps are said to be doubtful (Joshua Nickerson, Susannah Holland, the Pellerins before 1811, the date Eva Michaud died). How Kenneth met Collette, and Amanda met Mario, is left for them to tell. Living people have names only. The 1675 chapter says which step still has to be proved.
- **Check case:** Amanda's story has ten chapters and ends with "they tell it best."

## 2026-12-25 — PR: claude/family-tree-amanda-scotland — a Scottish chapter in Amanda's story   [no engineering calculation]
- **Why (engineer, 2026-12-25):** he asked whether her story covers Scotland, and wanted the chapter added.
- **Where:** `stories.js`, `amanda`: a new second chapter, "Born at sea", on Thomas Ross; the next chapter now says James Ross was his son; one line added at the end. `people.js`: Thomas and Abigail Ross, with links; `places.js`: Shelburne for Thomas.
- **What the story claims:** the passenger list of the Gale (Stranraer, May 16, 1774) has one Ross family, Alexander and Jean with three girls. They may be Thomas's parents. The story says it isn't proof.
- **Marked doubtful:** Thomas Ross's parents in Amanda's tree, and so the whole line behind them.
- **Check case:** Amanda's story has eleven chapters; Thomas Ross's card says his parents are doubtful.

## 2026-12-25 — PR: claude/family-tree-amanda-check — the doubtful links on Amanda's side, checked   [no engineering calculation]
- **Why (engineer, 2026-12-25):** "please continue with the research and verification".
- **Two Joshuas (`people.js`):** `gt417861885` is now Joshua Nickerson (December 4, 1801 to October 14, 1870), son of Absalom and Susanna Nickerson, with no doubt mark. Joshua Atwood Nickerson (1800 to 1870), husband of Rebecca Ross, is his own person (`gnja`). Archelaus and Elizabeth Smith are now an aunt and uncle, not direct ancestors.
- **Sarah Bearse:** parents changed from Augustin and Bethia Bearse to Benjamin Bearse and Jane Collins. Augustin, Bethia and their six other children are taken out: nothing ties them to the family any more (`gt439729138`, `140`, `141`, `142`, `144` to `147`).
- **Added:** the Nickersons back to William, the first settler of Chatham (England to Salem, 1637), and the Covells, with sources.
- **`stories.js`, `amanda`:** the end of the first chapter and one line in the last chapter.
- **`tree.js`, `dig()`:** going to a person now tries the way they are drawn when the shortest family link does not lead to them. Without it the Atwoods could not be opened.
- **Check case:** `index.html#gt439725361` (Joseph Atwood) opens on the tree; 832 people in the count.

## 2026-12-26 — PR: claude/family-tree-side-panel — side panel for the buttons, menu for stories and films   [no engineering calculation]
- **Why (engineer, 2026-12-26):** "we need a little side panel for all the buttons and filter options, maybe a drop down for the stories, films etc".
- **Where:** `index.html`: `#panel` (Tree or Map, Find a name, whose family, which relatives, generations, Photos & records, See it all, Go to Mario, Satellite, Full screen, the color key) beside `#map` in `#view`; `#menu`, a popover opened by "Stories & films", with the films, the stories and links to the lists further down. Only the zoom buttons stay on the drawing. `tree.js`: opening and closing the panel.
- **Behavior:** on a computer the panel is open beside the tree and can be closed. On a phone "Filters" slides it over part of the tree; filters leave it open, and finding a name, See it all, Go to Mario, Photos & records, Full screen, Escape or a tap on the tree close it. The ids and `data-` names of the buttons are unchanged.
- **Check case:** on a phone, Filters, Amanda's, + Brothers and sisters, then a tap on the tree: 38 of 832 people, panel closed, no card opened.

## 2026-12-26 — PR: claude/family-tree-amanda-film — Amanda's film, How Amanda Came to Be   [no engineering calculation]
- **Why (engineer, 2026-12-26):** a film for Amanda's side, "less cartoony", with historical photos of the areas behind it, and narration that matches the story.
- **Where:** `amanda.html` (page, with its own quieter styles over `film.css`), `amanda-scenes.js` (script, picture list, maps, documents), `film-photo.js` (paints pictures, maps and documents; the same calls as `film-draw.js`, so `film-player.js` runs both), `film-map.js` (coastlines from Natural Earth, public domain), `amanda-times.js`, `amanda-voice.mp3`, `amanda-music.mp3`. Linked in the "Stories & films" menu of `index.html`. `film-player.js`, `words()`: a caption over 125 characters gets the class `long`, which only `amanda.html` styles.
- **Words:** the narration is `stories.js`, `amanda`, sentence for sentence (169 sentences). Change the story and the script, the recording and the times must be made again.
- **Pictures:** about 90 old photographs, prints, paintings and charts, shown from the sites of the New York Public Library, the Library of Congress and the National Gallery of Art, not copied here. Each has a line saying what it is, its date when known, and whose it is. They show the places and times, not the family; only the three framed photos (Constance, Gilbert, Mado) are of the family. A picture that does not load is passed over.
- **Maps:** a line on a map shows from where to where, not the exact course. No course is drawn for Tristram Griffin's last voyage, because none is known.
- **Not checked:** the archives cannot be reached from where this was made, so the framing of the pictures was tested with stand-ins only.
- **Check case:** the captions of the 45 scenes, in order, are the 169 sentences of Amanda's story.

## 2026-12-26 — PR: claude/family-tree-two-shores-photos — Two Shores with historical pictures   [no engineering calculation]
- **Why (engineer, 2026-12-26):** "Can we do the historical photo improvements to my parents film, it looks a lot better".
- **Unchanged:** the words, `film-voice.mp3`, `film-music.mp3` and `film-times.js`.
- **Where:** `film-scenes.js`: the drawings are replaced by old photographs, prints, paintings, maps and two documents, in the format of `amanda-scenes.js`. `film.html`: loads `film-map.js` and `film-photo.js` in place of `film-kit.js` and `film-draw.js` (which `solanto.html` still uses); new list of sources at the end. `film-photo.css` (new): the styles that were inside `amanda.html`, now shared by both films. `film-photo.js`: `fam` marks a photo of the family, whose name is shown larger and centered; smaller type on documents when the screen is short. `film-map.js`: adds the coasts around Sicily and Libya.
- **Pictures:** all the family photos from the Ernandes site are kept, now shown large; more of its views of Favignana and Tripoli are added. New from the Library of Congress: the coast by Porticello from Solunto (1906), fishermen and boats near Palermo (1943), immigrants on a liner (1906), Tripoli in the war (1943), Gloucester's fishing fleet (1943). The shrine to the cholera dead near Sant'Elia is from the Bellanti family site. Each picture says what it is and when.
- **Maps:** a line shows from where to where, not the exact course. The map for Mario Peritore shows Licata and Tripoli with no line between them, because nobody wrote down how he got there.
- **Not checked:** the picture sites cannot be reached from where this was made; framing was tested with stand-ins.
- **Check case:** the 74 sentences and all labels are the same as before this change.

## 2026-12-26 — PR: claude/family-tree-amanda-research — more of Amanda's family, from Quebec and Cape Cod records   [no engineering calculation]
- **Why (engineer, 2026-12-26):** "Is there any more research or detail you can do for amandas family, look deep in the archives".
- **Corrected (`people.js`):** `gpd`, Rita's grandmother, is Démerise Laferrière; Amanda's tree had only her married name. `gpo` is Onésime, born May 10, 1852. Dates and parents added for Antoine Paradis, Marie-Anne Lagacé, Benjamin Bearse and Jane Collins.
- **Added:** 75 people. Quebec (ids `gq`): the Lagacés back to André Mignier and Jacquette Michel, one of the king's daughters (1668), and the Paradis family back to Pierre Paradis of Mortagne (1604 to 1675). Cape Cod (ids `gc`): the Bearses back to Austin Bearse (the Confidence, 1638), and the Collinses and Doanes back to Deacon John Doane of Plymouth. `places.js`: Kamouraska, Rivière-Ouelle, Saint-Vallier, Île d'Orléans, Plymouth, Île de Ré, Mortagne-au-Perche. `map.js`: France counts as abroad.
- **Marked doubtful or to confirm:** the father of the younger Gabriel Paradis (assumed); the mother of Hannah Doane; two Lagacé ancestors whose first names were not found. Most Quebec people before 1777 come from other people's trees and have the dashed outline.
- **Left out:** the story that Austin Bearse married a Native princess, Mary Hyanno. His wife's card says why.
- **Story and film:** `stories.js`, `amanda`: one paragraph at the end of the first chapter, two in "Two fathers named Ernest", and one sentence there reworded. `amanda-scenes.js`, `amanda-times.js`, `amanda-voice.mp3`, `amanda-music.mp3` made again to match: 48 scenes, 182 sentences, about eighteen minutes.
- **`tree.js`:** a box for someone whose first name is not known says "(not known)" instead of a cut-off phrase.
- **Looked for and not found:** Captain Linnehan on a roster of the 11th Massachusetts; the ship Tristram Griffin died on; the parents of Gertrude Perry, Oliver Gossom and Ernest Pellerin (born 1879); more on Reverend John Wagg.
- **Check case:** 907 people in the count; Jacquette Michel's card says Amanda's 8x great-grandmother.

## 2026-12-26 — PR: claude/family-tree-catherine — Catherine de Baillon's line and the first Pellerin's parents   [no engineering calculation]
- **Why (engineer, 2026-12-26):** asked whether Amanda's side was at a dead end; told of this line and the Pellerin parents; "Yes add". Then: "Push the tree first then finish the film".
- **Added (`people.js`, ids `gv`):** 81 people. Marie-Anne Miville-Deschênes (`gqmm`) back to Jacques Miville and Catherine de Baillon, one of the king's daughters (1669); from Catherine up to Philippe II, king of France, as published by the Baillon research group (habitant.org, table 2); the Roy dit Desjardins, Dubé, Campion and Grondin families married into that line; brothers and sisters where a source lists them; Martin Pellerin and Marie Lecharpentier, parents of François Pellerin (`gpf`).
- **Corrected:** full dates and marriages for `gqmm` and `gqeg`; the note on `gpf`.
- **Marked to confirm:** everybody added has the dashed outline, because the steps between Catherine and Marie-Anne Grondin come from online family trees that agree with each other, not from the church registers. The king's card says so. François Pellerin's father is marked doubtful: one tree calls him unknown.
- **Sources disagree on:** the day Catherine died. One local history says she and Jacques died the same day; the record summary used here has them buried on January 28 and 30, 1688.
- **`places.js`:** Hiers-Brouage, Les Essarts-le-Roi, Rouen, La Chapelle-Thémer, Gonesse, Mantes-la-Jolie.
- **Check case:** 988 people in the count; Catherine de Baillon's card says Amanda's 9x great-grandmother, Philippe II's says her 24x great-grandfather.

## 2026-12-26 — PR: claude/family-tree-catherine-film — Catherine de Baillon in Amanda's story and film   [no engineering calculation]
- **Why (engineer, 2026-12-26):** "Yes add", to working Catherine into Amanda's story and film.
- **Story (`stories.js`, `amanda`, "Two fathers named Ernest"):** two paragraphs after the one on Jacquette Michel: Catherine's crossing in 1669, her marriage to Jacques Miville and the two burials in January 1688; then the line to Philippe II, worded as "If the family trees are right about the steps between". Two sources added.
- **Film (`amanda-scenes.js`, `amanda-times.js`, `amanda-voice.mp3`, `amanda-music.mp3`):** two new scenes to match, with a map from Dieppe to Quebec, a card listing the steps from Catherine to Marcelline Paradis, and seven old prints from the National Gallery of Art. 50 scenes, 191 sentences. `amanda.html` says about nineteen minutes.
- **Not checked by eye:** the archive pictures themselves, since the workspace can't open that site. Chosen from the museum's own titles and descriptions.
- **Check case:** the captions, in order, are the story word for word; the film ends at 18 minutes 43 seconds.

## 2026-12-26 — PR: claude/family-tree-kings — the kings of France back to Hugh Capet, and the line on to Charlemagne   [no engineering calculation]
- **Why (engineer, 2026-12-26):** asked why the tree ended at Philippe II; "let's do that. Just the straight lines."
- **Added (`people.js`, ids `gvk17` to `gvk29`, `gvj17` to `gvj29`, `gvh`, `gvi`):** 31 people, parents only, no brothers or sisters. Louis VII, Louis VI, Philippe I, Henri I, Robert II and Hugh Capet with the queens the line comes through; and from Bertha of Holland, wife of Philippe I, through the counts of Holland to Charlemagne, as the Baillon research group published it (habitant.org, table 2, generations 17 to 29). Dates of the kings from Wikipedia.
- **Doubtful:** the mother of Ermentrude, daughter of Louis the Stammerer: the published line says Ansgarde, Wikipedia says Adélaïde. The father is the same, so the line isn't affected. Hugh Capet's own descent from Charlemagne through Béatrice de Vermandois is argued over, so it is only mentioned on his card.
- **`tree.js`, `yr`:** years before 1000 are read now. Before `/\d{4}/`, after `/\b\d{3,4}\b/`. No other date on the site changes (compared for every person).
- **`places.js`:** Paris, Béthisy-Saint-Pierre, Melun, Reims, Orléans, Compiègne, Ingelheim, Aachen.
- **Check case:** 1,019 people in the count; Charlemagne's card says 748 to 814, Amanda's 37x great-grandfather; Hugh Capet's says 30x.

## 2026-12-26 — PR: claude/family-tree-catherine-check — checking the steps between Catherine de Baillon and Amanda   [no engineering calculation]
- **Why (engineer, 2026-12-26):** asked whether the tie to Catherine de Baillon was confirmed, and to check it: "You can take a crack at it yourself."
- **Confirmed, now with a solid outline (`people.js`):** Jean Miville as the son of Jacques Miville and Catherine de Baillon (Abbé Michaud's families of Rivière-Ouelle, made from the church registers; Tanguay's dictionary; the 1681 census), and Pierre-René Miville as the son of Jean (Tanguay, with his baptism and his 1726 marriage). `gvjm`, `gvmd`, `gvpr`, `gvjq`, `gvcb`, `gqeg`.
- **Still to confirm:** the parents of Marie-Anne Miville (`gqmm`) and of Marie-Anne Grondin (`gqmg`). Family trees and a copied marriage list agree, but the two marriage records have not been seen: October 6, 1760, Saint-Roch-des-Aulnaies, and November 12, 1781, Sainte-Anne-de-la-Pocatière. Both cards say so.
- **Corrected:** Marie-Madeleine Dubé was Charles Bouchard's widow when she married Jean on May 13, 1691; the card had that marriage after Jean's death. Jean was born September 5, 1672, in Quebec City.
- **Added:** 7 brothers and sisters listed in the same sources.
- **Film:** the note under the list of steps (`amanda-scenes.js`, `c_cath`) now says which are in books made from the registers. The narration is unchanged.
- **Check case:** 1,026 people in the count; Jean Miville's and Pierre-René Miville's boxes are solid, Marie-Anne Miville's is dashed.

## 2026-12-26 — PR: claude/family-tree-amanda-photos — more photos on Amanda's side, and scans of old papers   [no engineering calculation]
- **Why (engineer, 2026-12-26):** "Please see what other photos you can find of anyone in amandas tree"; "Or scans of documents".
- **Photos added (`people.js`, `photos`):** Carol (Brown) Landoni and Mark Gossom, from their obituaries; Germaine Pellerin, from her death notice.
- **Scans added:** the register page of the 1894 marriage of Alfred D. Brown and Ella Ross (Nova Scotia Archives, book 1836, page 225, number 69); for Jacques Miville and Catherine de Baillon and their parents: his baptism (1639), the land grant (1665), the 1667 and 1681 censuses, the signatures on their marriage contract, the marriage record (1669), the burials (1688), and a de Marle family genealogy, as shown by The French-Canadian Genealogist. A print of Charlemagne, 1516, National Gallery of Art.
- **`card.js`, `pictures`:** the third value of a `photos` entry says what it is: 1 a scan ("Old papers", shown wider), 2 a drawing or print ("Picture"), none a photo. New group "Old papers from Amanda's side" in the list of photos.
- **Corrected:** the Nova Scotia link (`oNSm`) opened a page of a long list that no longer holds that record. It now opens the record itself.
- **Not checked by eye:** the pictures themselves, since the workspace can't open those sites. A picture that doesn't load leaves its caption as a link.
- **Looked for and not found:** a portrait of Jacques "Jake" Pellerin (the page has a placeholder). Find a Grave, WikiTree and Newspapers.com pages could not be opened from here.
- **Check case:** Alfred Napoleon Brown's card shows one old paper; Catherine de Baillon's shows five.

## 2026-12-26 — PR: claude/family-tree-posters — three posters to print, 34 by 22 inches   [no engineering calculation]
- **Why (engineer, 2026-12-26):** "Can we make posters of these trees, something that I could printer on a 34x22 sheet? I want them to look cool, maybe some photos to fill some blank space?"
- **New files:** `poster.html` (the page: pick a poster, wait for the photos, print or save as PDF), `poster.js` (the drawing), `poster-map.js` (coastlines, lakes and rivers cut from Natural Earth 10m, public domain), `poster-fonts.css` (Alegreya Sans and IM Fell Great Primer, both under the SIL Open Font License, embedded). `index.html`: a "To print" link in the "Stories & films" menu.
- **What is drawn:** one poster each for Gino (`#dad`), Maria (`#mom`) and Amanda (`#amanda`). Each is a sea chart with the tree growing out of the home port: Porticello, Tripoli, Gloucester. Parents only, no brothers or sisters. One ring per generation. Amanda's also has the 28 steps from Catherine de Baillon to Charlemagne as knots on a rope along the bottom.
- **Taken from the tree:** names, dates, counts and dashed lines are read from `people.js` when the page opens, so the page follows the tree by itself. A PDF or a print does not.
- **Rules used:** a line stops where the next parent link is marked doubtful (`doubt` = 1), because a poster hangs on a wall without its notes. Someone still to be confirmed has a dashed twig. A person reached by two lines is drawn in full once and named again as "also drawn elsewhere".
- **Photos:** loaded from the sites that hold them, as on the cards, and placed in the largest open spaces at their own shape. One that does not load, or does not fit, is left out. Captions say who each person is on the poster. Not checked by eye: the photos themselves, since the workspace can't open those sites.
- **Storage:** none.
- **Check case:** the saved PDF is one page of 2448 by 1584 points, which is 34 by 22 inches. The posters count 118, 17 and 155 ancestors. The smallest lettering is about 8 points (Gino's and Amanda's).

## 2026-12-26 — PR: claude/family-tree-poster-kings — kings and a map of Scotland and England on Amanda's poster, more names on Maria's   [no engineering calculation]
- **Why (engineer, 2026-12-26):** "Amanda will want that poster to include some kings"; "Also add England and or Scotland background to part of the poster background"; "Maria's side doesnt show a lot of detail in names, can we add more names, maybe the less critical names are written much smaller?"
- **Kings (`poster.js`, `rope`, `crown`, `SETS.amanda.kings`):** the eleven kings in her line hang above their knots with a crown, a portrait, and the years they reigned. Philippe I, Henri I, Robert II and Hugh Capet are on a strand of their own, because the published line to Charlemagne leaves the kings of France at Bertha of Holland, mother of Louis VI. If a portrait does not load, its crown is still there. Two paintings by Louis-Félix Amiel (Philippe II, Charlemagne) and a 9th-century picture of Louis the Pious hang among the photos.
- **Portraits (`people.js`, `card.js`):** Nicolas de Larmessin's engravings of the kings of France, late 1600s, from Wikimedia Commons (public domain), also on each king's card and in a new photo group, "Kings in Amanda's line". They are imagined likenesses. Not checked by eye: the workspace can't open that site.
- **Scotland and England (`poster-map.js`, `isles`):** a panel cut from Natural Earth 10m, behind the upper right of the tree. It marks only places where someone on the poster is recorded: Norwich (William Nickerson, 1637), Southampton (Austin Bearse, 1638), Dorchester (Robert Clyde Atkinson), Dublin (Mary Ellen Killian and David Henry Linnehan), Dieppe (Catherine de Baillon, 1669), and Thomas Ross, born at sea on the way from Scotland. The Scottish towns elsewhere in the tree belong to a doubtful line, so they are left out.
- **Maria's (`poster.js`, `kin`):** brothers and sisters of each ancestor, who they married and their children, as small twigs in small lettering at the fork they belong to. Everyone was already in the tree. Mario's generation is left off, as on the tree.
- **Taken off Amanda's:** the scale bar, and three old views (Halifax, Quebec twice), to make room.
- **Check case:** Maria's shows 17 ancestors and 30 more names; Marietta Ernandes has four children. Amanda's shows 11 crowns; Hugh Capet reads 987 to 996. Each PDF is one page of 2448 by 1584 points.

## 2026-12-26 — PR: claude/family-tree-film-kings — a film for each parent, the kings in Amanda's, no more written stories   [no engineering calculation]
- **Why (engineer, 2026-12-26):** update Amanda's film; drop the written stories, since the films now tell them; split his parents' film into two and make both more detailed.
- **New:** `gino.html` with `gino-scenes.js`, `-times.js`, `-voice.mp3`, `-music.mp3` (33 scenes, 12:40), and the same for `maria` (26 scenes, 9:35, with the family album at the end). They follow the written stories and add what the sources below give. **Removed:** Two Shores (`film-scenes.js`, `film-times.js`, `film-voice.mp3`, `film-music.mp3`); `film.html` stays as a page that points to the two films, so old links work.
- **Added to Gino's:** Lucrezia, born at Solanto in 1746; pay in shares, and the nine families in Lo Coco's book (six are in Gino's tree); the seven deaths of July 1837; the Busalacchis of Milwaukee and Cape Cod; the tuna catches of 1948 and 1949; the Madonna in Gloucester's procession.
- **Added to Maria's:** the Arborea; the grocery under the house; the lamp-lit boats; how Peppino became a blacksmith and married; the bombing of Tripoli; Sciara Tiziano; Johnny Mercurio's parents; Mighty Mac's oilskins; 1970; the 2006 meeting with Salvatore Arpaia. The festival of 1893 is told as their grandson pictures it, because he says he partly imagined that scene.
- **Amanda's (54 scenes, 20:20):** three new scenes after `s38` (`s38b` six kings, `s38c` Charlemagne, `s38d` the two marriages still to be checked); the real contract, marriage and burial papers in `s37`; the 1894 register page in the new `s14b`; portraits of Connie and three sisters in `s16`, and of Rita's sisters in `s39`.
- **`film-photo.js`:** a new kind of shot, a wall of portraits (`walls` in a scenes file: back, items [picture, name, line under it, [sentence, seconds]]); framed pictures are a little smaller on a wide screen, so captions stay clear of them.
- **Stories removed:** `stories.js`, the reader in `card.js` (`narrate`, `story`, `hush`) and its styles and menu section. The cards of Gino, Maria and Amanda have a link to their film. The stories' source lists are kept on `index.html` under "Where the films come from".
- **Tree corrected:** Emanuele, Domenico and Maria are Concetta Ernandes's children with Nino Sardina, a fisherman of Marettimo, and not Marietta Giangrasso's; their sister Franca Sardina added; Marietta's daughter is Francesca Giangrasso. Source: the memoir site's pages on the summer visits and on March 3, 2006. 1028 people. Maria's poster shows it by itself.
- **`poster.html`** takes its pictures from the two new films.
- **Check case:** captions equal the script and the recording in all three films (122, 93 and 207 sentences), with pictures loading, NYPL's large size failing, and nothing loading; no picture is on screen for less than 3 seconds, apart from one of 3.0; tap Concetta Ernandes: husband Nino Sardina, four children.
