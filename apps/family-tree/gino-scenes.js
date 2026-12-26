/* How Gino Came to Be: the script and the pictures of the film about Gino's family. The facts are from people.js, records.js and the sources listed at the foot of index.html.
   scenes: y (what the label says), t (its place on the timeline), w (which music: d Gino's air, m Maria's, b both), place, say (sentences; `~` is a pause before one), `hold` (extra time), art (its pictures below).
   art: what is on screen in each scene. shots are [picture, map, document or wall of portraits, sentence it starts on, seconds after that sentence starts]; who are [sentence, name, who that is, sentence it ends on]; chap is a chapter title.
   pics: old pictures on the sites they belong to. src lists addresses to try in turn, cut is the part to show (left, top, width, height), at is where to look, cap says what it is, whole shows all of it on a soft copy of itself, fam is a photo of the family.
   maps, docs and walls are drawn by film-photo.js. The recording (gino-voice.mp3) and gino-times.js are made from the sentences: change one and all three must be made again. */
(function(){
var scenes=[
 {"y":"","t":1100,"w":"d","place":"","art":"g01","mood":"open","say":[
   "Start with the tuna.",
   "Every spring they came along the north coast of Sicily, and every spring the men went out to meet them with nets."]},
 {"y":"The 1100s","t":1130,"w":"d","place":"Solanto","art":"g02","say":[
   "A castle stood on the rocks at Solanto, built in the time of King Roger to guard the tuna trap below it.",
   "The fishermen came for the season, from March to September.",
   "They had nowhere to live, so they slept in caves left behind by stone quarries.",
   "When the tuna were gone, they went home to their own towns."]},
 {"y":"1500","t":1500,"w":"d","place":"Porticello","art":"g03","say":[
   "Then, around 1500, some of them began to stay.",
   "The place had a small natural harbor, and people came to call it Porticello, the little port.",
   "Gino's family comes from there, and from Sant'Elia, the next village along the shore.",
   "In three hundred years of names, most of them never moved more than a few miles."]},
 {"y":"The Madonna","t":1560,"w":"d","place":"Porticello","art":"g04","say":[
   "They tell a story in Porticello about a picture.",
   "Some fishermen were pulling in their nets by the old pier, and found something caught in them.",
   "It was a piece of slate, and painted on it was the Madonna.",
   "They made her the patron of the village and of the sea, and every October it still holds her feast."]},
 {"y":"1625","t":1625,"w":"d","place":"Palermo","art":"g05","say":[
   "How far back does it go?",
   "One family tree reaches Vincenzo Tarantino, who was married in Palermo on September 14, 1625, in a year of plague.",
   "But the link between his family and Gino's is doubtful, so he waits at the edge of the tree for someone to prove he belongs."]},
 {"y":"1667","t":1667,"w":"d","place":"Porticello","art":"g06","say":[
   "The oldest LoCoco with a date beside his name is Pietro, born in 1667.",
   "His son Gaetano married Angela Tarantino on July 9, 1738, and the tree gives them eleven children.",
   "One little girl, Anna Giuseppa, did not live to see her first birthday.",
   "After Gaetano came Giuseppe, then Niccolo, then Stefano, then Nicola."]},
 {"y":"1746","t":1746,"w":"d","place":"Solanto","art":"g07","say":[
   "Gaetano's daughter Lucrezia was born at Solanto in 1746, beside the tuna trap.",
   "In the old days about a hundred men worked at Solanto and Sant'Elia, and they were paid in shares of the catch.",
   "A book about the trap names nine families who knew the tuna best.",
   "Six of the nine are in Gino's tree, and one of them is Lo Coco."]},
 {"y":"1772","t":1772,"w":"d","place":"Sant'Elia","art":"g08","say":[
   "The people of Sant'Elia lived too far from their parish church, and for generations they had worried about dying without a priest.",
   "In 1772, they struck a bargain.",
   "On November 1, the fishing families promised to keep a chaplain, and to pay for him out of the catch.",
   "A local history gives the names of twelve families, and eight of them are in Gino's line.",
   "It gives only the surnames, so nobody can say which of his people made the promise.",
   "But Giovanni Busalacchi, his ancestor, was born in Sant'Elia and died there. He was forty-five that autumn, and his wife was a Dentici."]},
 {"y":"1778","t":1778,"w":"d","place":"Sant'Elia","art":"g09","say":[
   "The church was finished the next year. Paying for it was harder.",
   "In 1778 their priest wrote to the king about how poor the fishermen were, and how heavily taxed.",
   "The archbishop alone was owed forty-two quintals of tuna, and after that a tenth of everything they caught."]},
 {"y":"1799","t":1799,"w":"d","place":"Off Solanto","art":"g10","say":[
   "At the end of 1798, the king himself turned up.",
   "War and revolution had driven Ferdinand out of Naples, and he waited it out in Palermo.",
   "He was mad about fishing.",
   "In June 1799, he set a small tuna net of his own along this same shore, off Solanto and Sant'Elia.",
   "For the men who lived there it was a living. For him it was a day out."]},
 {"y":"1808","t":1808,"w":"d","place":"Porticello","art":"g11","say":[
   "Around 1800, the fishermen of Porticello started a church for their Madonna, and ran out of money almost at once.",
   "The local princess and the queen, Maria Carolina, helped to pay for it, and it was finished in 1808.",
   "Giuseppe LoCoco was fifty-eight that year, and his son Niccolo was born."]},
 {"y":"June 1837","t":1836,"w":"d","place":"Palermo","art":"g12","mood":"low","say":[
   "In June 1837, two sailors died of cholera in Palermo.",
   "By the end of that summer it had killed about twenty-four thousand people in the city.",
   "Those who could run ran, and they carried it with them into the countryside."]},
 {"y":"July 1837","t":1838,"w":"d","place":"Sant'Elia","art":"g13","mood":"low","say":[
   "In July it was in Sant'Elia.",
   "The tree does not say what anyone died of, but the dates speak for themselves.",
   "Seven people in it died that month.",
   "Ignazio Pizzo died on July 15, at about forty-three.",
   "On the same day the tree has Lorenzo Crivello, on the other side of Gino's family.",
   "Neither man could have known that their families would one day meet in the same house."]},
 {"y":"1837","t":1840,"w":"d","place":"Porticello","art":"g14","mood":"low","say":[
   "Angela Scola was eight that summer.",
   "That year she lost her mother, her grandfather, and her grandmother Antonina.",
   "~She grew up all the same.",
   "On February 13, 1847, she married Giuseppe D'Acquisto at Solanto. She was eighteen.",
   "Gino comes down from the two of them."]},
 {"y":"1837","t":1843,"w":"d","place":"Sant'Elia","art":"g15","mood":"low","hold":0.8,"say":[
   "Ignazio Pizzo left a widow, Giuseppa, and a little boy named Salvatore, who was three.",
   "~The boy lived.",
   "Everything on that side of the family depends on it."]},
 {"y":"1878","t":1878,"w":"d","place":"Sant'Elia","art":"g16","say":[
   "Salvatore grew up, and married Gaetana Vitrano.",
   "On April 9, 1878, they had a son, and called him Gioacchino.",
   "It was an old name in the family. Salvatore's grandfather had carried it, back in the 1700s.",
   "The widow, Giuseppa, lived to see him. When she died, in December 1879, he was a year and a half old.",
   "The name went on after her. Gino is short for Gioacchino."]},
 {"y":"1898","t":1898,"w":"d","place":"Milwaukee, Wisconsin","art":"g17","say":[
   "Angela Scola's son, Antonino D'Acquisto, was forty-four when he went to America, in 1898.",
   "By 1907 he was living in Milwaukee, Wisconsin, and he was in good company.",
   "A great many of the Sicilians there came from Porticello and Sant'Elia.",
   "Most did heavy work, in the factories and on the railroad.",
   "By 1905 they had built a church of their own, and painted it pink."]},
 {"y":"1914","t":1902,"w":"d","place":"Milwaukee and Chicago","art":"g18","say":[
   "Some of the others in Milwaukee were distant cousins, the Busalacchis.",
   "Gaetano Busalacchi had crossed with his parents when he was eleven.",
   "He became a painter, and in 1914 he showed his work at the Art Institute of Chicago.",
   "He painted his old father too, Andrea, in a back yard in Milwaukee."]},
 {"y":"1905","t":1905,"w":"d","place":"Brooklyn, New York","art":"g19","say":[
   "Not everyone who crossed was young.",
   "If the tree has the right Crivello family, Giuseppa Spadafora was widowed in Sicily in 1900, at about seventy-one.",
   "~Five years later, she died in Brooklyn."]},
 {"y":"May 30, 1906","t":1906,"w":"d","place":"New York","art":"g20","say":[
   "Gioacchino Pizzo sailed from Palermo, and reached New York on May 30, 1906.",
   "His wife was Agata Angela, Antonino D'Acquisto's daughter.",
   "In 1908 they had a little girl in Milwaukee, and two more of their children were born in America.",
   "They could have stayed, and this would be a film about Wisconsin.",
   "~Instead, they went home. No record says why."]},
 {"y":"1914","t":1914,"w":"d","place":"Santa Flavia","art":"g21","mood":"low","hold":0.8,"say":[
   "On December 4, 1914, back in Santa Flavia, their daughter Grazia was born.",
   "Agata Angela died in 1918, when she was about thirty.",
   "~Grazia was three."]},
 {"y":"The brothers","t":1928,"w":"d","place":"Racine and San Diego","art":"g22","say":[
   "Grazia's mother had brothers, and they went the other way.",
   "Donato settled in Racine, Wisconsin, where people called him Dan. His son Sal came home from the war in Korea with a Purple Heart.",
   "Salvatore, Thomas and Antonio ended up in San Diego.",
   "Antonio's son Joe was born in Porticello in 1928, served in Korea, and became a tuna fisherman in California.",
   "The nets at Solanto were half a world away, and he was still going out after tuna.",
   "Their mother, Agata, died in Santa Flavia in 1940. Four of her sons lived out their lives in America."]},
 {"y":"Cape Cod","t":1932,"w":"d","place":"Harwich, Massachusetts","art":"g23","say":[
   "One of the Busalacchi cousins, Captain Tony, fished off Harwich, on Cape Cod.",
   "He used a trap net, fixed offshore, and pulled it in by hand.",
   "When he and Jack Busalacchi retired, in 1943, they gave land to the town of Dennis.",
   "A stone at West Dennis Beach remembers them."]},
 {"y":"1909","t":1936,"w":"d","place":"Porticello","art":"g24","say":[
   "Back in Porticello, Nicola LoCoco and Rosalia Crivello had eleven children.",
   "One of them, born on November 24, 1909, was Francesco.",
   "~He would be Gino's father."]},
 {"y":"Porticello","t":1941,"w":"d","place":"The little port","art":"g25","hold":1,"say":[
   "Grazia Pizzo married Francesco LoCoco. The tree doesn't give the date.",
   "Francesco's children were Rosalia, Nicola, Angelina, Antonia, Stefano and Gioacchino.",
   "~Gioacchino is the one everybody calls Gino."]},
 {"y":"1949","t":1949,"w":"d","place":"Solanto","art":"g26","say":[
   "At Solanto, the nets still went in every spring.",
   "In 1948 they took about three hundred tuna, in the whole season.",
   "The next June, on the feast of Saint Anthony, they took seven hundred and eighty in one day, and people called it a miracle."]},
 {"y":"1953","t":1954,"w":"d","place":"Wisconsin","art":"g27","say":[
   "In 1953 or 1954, Francesco got his Social Security number in Wisconsin, the same state where Grazia's parents had tried their luck almost fifty years before.",
   "This time, the road led somewhere else."]},
 {"y":"July 14, 1961","t":1961,"w":"d","place":"Solanto","art":"g28","mood":"low","say":[
   "The old life was closing behind them.",
   "In 1960, the church in Porticello got new bells, paid for by people who had left for America.",
   "On July 14, 1961, the tuna trap at Solanto closed for good.",
   "~It had been there longer than anyone's family tree."]},
 {"y":"Gloucester","t":1966,"w":"d","place":"Massachusetts","art":"g29","say":[
   "People in Porticello like to say there are two Porticellos.",
   "The second one is in Massachusetts, and on the map it's called Gloucester.",
   "Fishermen from the village went to Boston first, then found their way to Gloucester, and family followed family across."]},
 {"y":"Every June","t":1972,"w":"d","place":"Gloucester","art":"g30","say":[
   "The Madonna from the fishermen's nets made the crossing as well.",
   "Every June, at Saint Peter's Fiesta in Gloucester, she goes through the streets in the procession, and people shout their blessings to her.",
   "And on the first Sunday of October, people from all over still try to get home to Porticello for her feast."]},
 {"y":"1995","t":1993,"w":"d","place":"Gloucester","art":"g31","hold":0.8,"say":[
   "Francesco and Grazia made the crossing too.",
   "Grazia died in Gloucester on July 13, 1993, and Francesco on September 15, 1995.",
   "They had been born within a few miles of each other on one shore, and they were together at the end on another."]},
 {"y":"Gino","t":2000,"w":"d","place":"From the little port","art":"g32","mood":"both","hold":2,"say":[
   "And Gino, born in the little port, met Maria, who was born in Tripoli.",
   "Her family had come to America the long way around, and they have a film of their own.",
   "How he came over, and how the two of them met, are the parts no record has.",
   "~For those, you'll have to ask him."]},
 {"y":"","t":2026,"w":"d","place":"","art":"g99","mood":"tail","quiet":1,"stay":10,"end":1,"say":[]}
];
var art={
 g01:{"shots":[["ziem",0,0],["houel",1,2.4]]},
 g02:{"shots":[["solanto",0,0],["seashore",1,-0.2],["solunto",2,0],["neapboats",3,-0.2]],"chap":"The little port"},
 g03:{"shots":[["nets",0,0],["porticello",1,-0.2],["m_port",2,-0.2],["santelia",3,0.4]]},
 g04:{"shots":[["boats2",0,0],["aesop",1,0],["madonna",2,0.2],["messina2",3,1.2]]},
 g05:{"shots":[["palermo",0,0],["plague",1,3.8],["cloister",2,0.2]]},
 g06:{"shots":[["palermo2",0,0],["c_eleven",1,0],["seashore",3,-0.2]],"who":[[0,"Pietro LoCoco","Gino's 5x great-grandfather"],[3,"Nicola LoCoco","Gino's grandfather"]]},
 g07:{"shots":[["solanto2",0,0],["houel2",1,0],["c_nine",2,0.2]],"chap":"Shares of the catch"},
 g08:{"shots":[["santelia2",0,0],["church",1,-0.2],["c_twelve",3,-0.2],["ziem2",5,-0.2]],"who":[[5,"Giovanni Busalacchi","Gino's 4x great-grandfather"]]},
 g09:{"shots":[["church2",0,0],["cloister",1,0.4],["tunny",2,0.4]]},
 g10:{"shots":[["naples",0,0],["palermo3",1,3.4],["houel3",3,0],["seashore",4,0.2]]},
 g11:{"shots":[["village",0,0],["madonna2",1,0.4],["boats",2,0]],"who":[[2,"Giuseppe LoCoco","Gino's 3x great-grandfather"]]},
 g12:{"shots":[["messina",0,0],["plague2",1,0],["souvenir",2,0.2]],"chap":"July 1837"},
 g13:{"shots":[["shrine",0,0],["c_seven",2,-0.3],["santelia3",5,0.4]]},
 g14:{"shots":[["mendgirls",0,0],["moon",1,0.6],["solanto3",3,-0.2],["neapboats",4,-0.2]],"who":[[0,"Angela Scola","Gino's great-great-grandmother",2],[3,"Giuseppe D'Acquisto","Gino's great-great-grandfather"]]},
 g15:{"shots":[["woman",0,0],["boy",0,4.2]],"who":[[1,"Salvatore Pizzo","Gino's great-grandfather"]]},
 g16:{"shots":[["village",0,0],["lemons",1,0.6],["fisherman",2,0],["santelia",3,0],["boats2",4,-0.2]],"who":[[1,"Gioacchino Pizzo","Gino's grandfather"]]},
 g17:{"shots":[["steamer",0,0],["m_milw",0,3.4],["milwaukee",1,3],["milwriver",3,-0.4],["milwice",4,-0.2]],"who":[[0,"Antonino D'Acquisto","Gino's great-grandfather"]],"chap":"To Milwaukee and back"},
 g18:{"shots":[["milwaukee2",0,0],["painter",1,0],["andrea",3,0]]},
 g19:{"shots":[["steamer",0,0],["bridge",1,5]],"who":[[1,"Giuseppa Spadafora","Gino's great-grandmother"]]},
 g20:{"shots":[["liner",0,0],["ellis",1,-0.2],["milwriver",2,0.4],["steamer",4,-0.4]],"who":[[0,"Gioacchino Pizzo","Gino's grandfather",1],[1,"Agata Angela D'Acquisto","Gino's grandmother"]]},
 g21:{"shots":[["lemons",0,0],["harbor10",1,0]],"who":[[0,"Grazia Pizzo","Gino's mother"]]},
 g22:{"shots":[["ellis2",0,0],["milwaukee",1,-0.2],["sandiego",2,-0.2],["joe",3,0],["tunacal",4,-0.2],["harbor10",5,0]],"chap":"The brothers who followed the tuna"},
 g23:{"shots":[["m_cape",0,0],["tony",1,-0.2],["tonypier",2,0],["tonyrock",3,0]]},
 g24:{"shots":[["boats",0,0],["nets2",1,0]],"who":[[1,"Francesco LoCoco","Gino's father"]],"chap":"Francesco and Grazia"},
 g25:{"shots":[["porticello2",0,0],["c_six",1,-0.2]]},
 g26:{"shots":[["ziem",0,0],["boats",1,-0.2],["houel",2,1]]},
 g27:{"shots":[["milwriver",0,0],["milwaukee2",0,6],["glodock",1,-0.2]]},
 g28:{"shots":[["fisherman",0,0],["porticello3",1,0],["solanto",2,0],["moon",3,-0.4]]},
 g29:{"shots":[["porticello",0,0],["postcard",1,0],["m_glo",2,-0.2]],"chap":"Two Porticellos"},
 g30:{"shots":[["madonna",0,0],["banks",1,0.2],["catch",1,4.6],["santelia2",2,0]]},
 g31:{"shots":[["mending",0,0],["dory",1,0],["gloucester",2,0.2]],"who":[[1,"Francesco and Grazia LoCoco","Gino's parents"]]},
 g32:{"shots":[["porticello",0,0],["m_home",1,-0.2],["haul",2,0.2],["postcard",3,-0.4]]},
 g99:{"shots":[["postcard",0,0]],"end":1}
};
var pics={
 palermo:{"src":["https://tile.loc.gov/storage-services/service/pnp/ppmsca/12100/12156v.jpg","https://tile.loc.gov/storage-services/service/pnp/ppmsca/12100/12156r.jpg"],"cut":[0.05,0.05,0.9,0.8],"cap":"The harbor and fish market of Palermo, 1700s. Library of Congress"},
 nets:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34100/8d34197v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34100/8d34197r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishermen near Palermo with their nets, 1943, by Nick Parrino. Library of Congress"},
 solunto:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29594v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29594r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"The coast by Porticello, from the ruins of Solunto, 1906. Library of Congress","whole":1},
 boats:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34100/8d34192v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34100/8d34192r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishing boats near Palermo, 1943, by Nick Parrino. Library of Congress"},
 santelia:{"src":["https://upload.wikimedia.org/wikipedia/commons/3/3d/Zafferano_sant_elia.jpg"],"cut":[0,0,1,1],"cap":"Sant’Elia today. Photo: Carlo Columba, CC BY-SA 2.5"},
 church:{"src":["https://api.nga.gov/iiif/c4640d62-8dea-4661-b7c4-05d98c6e0932/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/c4640d62-8dea-4661-b7c4-05d98c6e0932/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"A town and its church, Italian, 1700s. National Gallery of Art"},
 messina:{"src":["https://api.nga.gov/iiif/edc2237a-36a1-471e-aac0-73465c96cfbe/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/edc2237a-36a1-471e-aac0-73465c96cfbe/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The coast of Sicily near Messina, 1842, by Charles Rémond. National Gallery of Art"},
 shrine:{"src":["https://www.bellanti.org/L'Almuzzi%20Santi.JPG"],"cut":[0,0,1,1],"cap":"The shrine to the dead of 1837, near Sant’Elia. Photo: P. M. Bellanti, 2002","whole":1},
 boy:{"src":["https://api.nga.gov/iiif/4a30a65e-8568-49d4-8fbb-cb6ff033d27e/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/4a30a65e-8568-49d4-8fbb-cb6ff033d27e/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"An Italian peasant boy, 1820s, by Camille Corot. National Gallery of Art","at":[0.5,0.35]},
 naples:{"src":["https://api.nga.gov/iiif/1e4510c6-8efa-4c33-a6f0-6ca05e4147e2/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/1e4510c6-8efa-4c33-a6f0-6ca05e4147e2/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The Bay of Naples, about 1790, by Giovanni Battista Lusieri. National Gallery of Art"},
 village:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29595v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29595r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"Village life outside Palermo, 1906. Library of Congress","whole":1},
 fisherman:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34200/8d34224v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34200/8d34224r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"A Palermo fisherman of seventy-four, 1943, by Nick Parrino. Library of Congress"},
 liner:{"src":["https://tile.loc.gov/storage-services/service/pnp/ds/11800/11826v.jpg","https://tile.loc.gov/storage-services/service/pnp/ds/11800/11826r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Immigrants on an Atlantic liner, 1906, by Edwin Levick. Library of Congress"},
 milwaukee:{"src":["https://images.nypl.org/index.php?id=62199&t=q","https://images.nypl.org/index.php?id=62199&t=g","https://images.nypl.org/index.php?id=62199&t=w"],"cut":[0.04,0.05,0.92,0.8],"cap":"The river in Milwaukee, 1901. New York Public Library"},
 steamer:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29536v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29536r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"Coming in to Palermo by steamer, 1910. Library of Congress","whole":1},
 lemons:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29523v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29523r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"Picking lemons outside Palermo, 1906. Library of Congress","whole":1},
 harbor10:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29514v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29514r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"The harbor at Palermo, 1910. Library of Congress","whole":1},
 porticello:{"src":["https://upload.wikimedia.org/wikipedia/commons/4/43/Solunto_landscape.JPG"],"cut":[0,0,1,1],"cap":"The coast by Porticello today. Photo: Dedda71, CC BY 3.0"},
 solanto:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Solanto%2C_Palermo_03.jpg/960px-Solanto%2C_Palermo_03.jpg"],"cut":[0,0,1,1],"cap":"Solanto today. Photo: Wikimedia Commons"},
 haul:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19900/8d19977v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19900/8d19977r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Gloucester fishermen hauling a net, 1943, by Gordon Parks. Library of Congress"},
 mending:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19900/8d19976v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19900/8d19976r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishermen repairing a net in Gloucester, 1943, by Gordon Parks. Library of Congress"},
 dory:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d30000/8d30600/8d30619v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d30000/8d30600/8d30619r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"An Italian fisherman out of Gloucester, 1943, by Gordon Parks. Library of Congress"},
 glodock:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19400/8d19425v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19400/8d19425r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishing boats in Gloucester harbor, 1943, by Gordon Parks. Library of Congress"},
 postcard:{"src":["https://tile.loc.gov/storage-services/service/pnp/pcrd/1a00000/1a06000/1a06100/1a06129v.jpg","https://tile.loc.gov/storage-services/service/pnp/pcrd/1a00000/1a06000/1a06100/1a06129r.jpg"],"cut":[0.02,0.02,0.96,0.94],"cap":"Gloucester harbor, on an old postcard. Library of Congress"},
 gloucester:{"src":["https://tile.loc.gov/storage-services/service/pnp/det/4a00000/4a06000/4a06900/4a06957v.jpg","https://tile.loc.gov/storage-services/service/pnp/det/4a00000/4a06000/4a06900/4a06957r.jpg"],"cut":[0.03,0.04,0.94,0.9],"cap":"Gloucester, Detroit Publishing Company. Library of Congress"},
 palermo2:{"src":["https://tile.loc.gov/storage-services/service/pnp/ppmsca/12100/12156v.jpg","https://tile.loc.gov/storage-services/service/pnp/ppmsca/12100/12156r.jpg"],"cut":[0.05,0.05,0.9,0.8],"cap":"The harbor and fish market of Palermo, 1700s. Library of Congress","at":[0.75,0.5]},
 houel:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg/1280px-La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg","https://upload.wikimedia.org/wikipedia/commons/0/03/La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg"],"cut":[0,0,1,1],"cap":"Fishing for tuna in Sicily, 1780s, by Jean-Pierre Houël. Wikimedia Commons"},
 ziem:{"src":["https://api.nga.gov/iiif/6fbb2ca8-1f60-438d-8408-7aa83aab91bb/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/6fbb2ca8-1f60-438d-8408-7aa83aab91bb/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Fishing for tuna at sunrise, 1860s, by Félix Ziem. National Gallery of Art"},
 seashore:{"src":["https://api.nga.gov/iiif/109d9559-c6b7-4a83-929c-e3100b4993e6/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/109d9559-c6b7-4a83-929c-e3100b4993e6/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Fishermen on the shore, about 1781, by Thomas Gainsborough. National Gallery of Art"},
 neapboats:{"src":["https://api.nga.gov/iiif/2e6e1469-113e-44e0-8795-7bfbacae20e1/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/2e6e1469-113e-44e0-8795-7bfbacae20e1/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Fishing boats going home, 1884, by Robert Swain Gifford. National Gallery of Art"},
 aesop:{"src":["https://images.nypl.org/index.php?id=1169460&t=q","https://images.nypl.org/index.php?id=1169460&t=g","https://images.nypl.org/index.php?id=1169460&t=w"],"cut":[0,0,1,1],"cap":"The fishermen and the tuna, in a book of Aesop, about 1480. New York Public Library","whole":1},
 madonna:{"src":["https://api.nga.gov/iiif/1d4154db-fa3c-4f2f-8bf3-3c8f1eef92e1/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/1d4154db-fa3c-4f2f-8bf3-3c8f1eef92e1/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The Virgin and Child, 1702, by Antonio Balestra. National Gallery of Art","at":[0.5,0.32]},
 plague:{"src":["https://api.nga.gov/iiif/2c6b6937-ff0b-4107-87b5-19721d753a24/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/2c6b6937-ff0b-4107-87b5-19721d753a24/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Prayers in a time of plague, 1800s, by Alphonse Legros. National Gallery of Art"},
 cloister:{"src":["https://api.nga.gov/iiif/2b374eb4-bd9d-4eb4-81c8-1eb275157cc2/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/2b374eb4-bd9d-4eb4-81c8-1eb275157cc2/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"A cloister in Palermo, 1835, by Anton Hallmann. National Gallery of Art"},
 tunny:{"src":["https://images.nypl.org/index.php?id=403889&t=q","https://images.nypl.org/index.php?id=403889&t=g","https://images.nypl.org/index.php?id=403889&t=w"],"cut":[0,0,1,1],"cap":"The tuna, 1785. New York Public Library","whole":1},
 souvenir:{"src":["https://api.nga.gov/iiif/584bff9d-2605-4ba8-bdcc-a3088ebd3194/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/584bff9d-2605-4ba8-bdcc-a3088ebd3194/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"An Italian road, about 1880, after Camille Corot. National Gallery of Art"},
 mendgirls:{"src":["https://api.nga.gov/iiif/146a6fb4-8ea5-4dab-8479-a6c0faa63623/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/146a6fb4-8ea5-4dab-8479-a6c0faa63623/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Mending nets, 1888, by Winslow Homer. National Gallery of Art","at":[0.5,0.4]},
 moon:{"src":["https://api.nga.gov/iiif/372938c9-5631-4591-a485-fafef0780bb7/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/372938c9-5631-4591-a485-fafef0780bb7/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Moonlight, 1772, by Claude-Joseph Vernet. National Gallery of Art","at":[0.5,0.45]},
 woman:{"src":["https://api.nga.gov/iiif/23258d7c-8652-449a-924c-554e3c09d80d/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/23258d7c-8652-449a-924c-554e3c09d80d/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"An Italian woman, about 1872, by Camille Corot. National Gallery of Art","at":[0.5,0.35]},
 milwriver:{"src":["https://images.nypl.org/index.php?id=G92F091_013ZB&t=v","https://images.nypl.org/index.php?id=G92F091_013ZB&t=q","https://images.nypl.org/index.php?id=G92F091_013ZB&t=w"],"cut":[0.09,0.12,0.38,0.74],"cap":"The river in Milwaukee, 1885. New York Public Library"},
 milwice:{"src":["https://images.nypl.org/index.php?id=G92F091_009F&t=v","https://images.nypl.org/index.php?id=G92F091_009F&t=q","https://images.nypl.org/index.php?id=G92F091_009F&t=w"],"cut":[0.09,0.12,0.38,0.74],"cap":"A ship covered in ice at Milwaukee, 1873. New York Public Library"},
 painter:{"src":["https://www.bellanti.org/g&m.bmp"],"cut":[0,0,1,1],"cap":"Gaetano Busalacchi, the painter, with his teacher, Alberto Torres Fuster. From the Bellanti family site","whole":1},
 andrea:{"src":["https://www.bellanti.org/busalacchi_A.jpg"],"cut":[0,0,1,1],"cap":"Andrea Busalacchi, 1843 to 1922. From the Bellanti family site","whole":1},
 bridge:{"src":["https://images.nypl.org/index.php?id=69850&t=q","https://images.nypl.org/index.php?id=69850&t=g","https://images.nypl.org/index.php?id=69850&t=w"],"cut":[0.04,0.05,0.92,0.8],"cap":"The Brooklyn Bridge, 1908. New York Public Library"},
 ellis:{"src":["https://images.nypl.org/index.php?id=801538&t=q","https://images.nypl.org/index.php?id=801538&t=g","https://images.nypl.org/index.php?id=801538&t=w"],"cut":[0.02,0.03,0.96,0.9],"cap":"Immigrants at Ellis Island, 1908. New York Public Library"},
 ellis2:{"src":["https://images.nypl.org/index.php?id=416750&t=q","https://images.nypl.org/index.php?id=416750&t=g","https://images.nypl.org/index.php?id=416750&t=w"],"cut":[0.02,0.03,0.96,0.9],"cap":"The great hall at Ellis Island, 1902 to 1913. New York Public Library"},
 sandiego:{"src":["https://images.nypl.org/index.php?id=G89F333_014F&t=v","https://images.nypl.org/index.php?id=G89F333_014F&t=q","https://images.nypl.org/index.php?id=G89F333_014F&t=w"],"cut":[0.09,0.12,0.38,0.74],"cap":"San Diego, 1875. New York Public Library"},
 joe:{"src":["https://cache.legacy.net/legacy/images/cobrands/utsandiego/photos/0010834565-01-1_20140426.jpgx?w=220&h=288&option=3"],"cut":[0,0,1,1],"cap":"Joe D’Acquisto, from his obituary","whole":1},
 tunacal:{"src":["https://images.nypl.org/index.php?id=62285&t=q","https://images.nypl.org/index.php?id=62285&t=g","https://images.nypl.org/index.php?id=62285&t=w"],"cut":[0.04,0.05,0.92,0.8],"cap":"Tuna caught off California, 1900. New York Public Library"},
 tony:{"src":["https://www.bellanti.org/boat.jpg"],"cut":[0,0,1,1],"cap":"Captain Tony, on the right, pulling in a trap net off Harwich, Cape Cod. From the Bellanti family site","whole":1},
 tonypier:{"src":["https://www.bellanti.org/Cpt%20Tony%20and%20mother%20and%20Jack.jpg"],"cut":[0,0,1,1],"cap":"Jack, Pietra and Captain Tony Busalacchi on the Boston pier. From the Bellanti family site","whole":1},
 tonyrock:{"src":["https://www.bellanti.org/rock.jpg"],"cut":[0,0,1,1],"cap":"The stone at West Dennis Beach. From the Bellanti family site","whole":1},
 banks:{"src":["https://images.nypl.org/index.php?id=74272&t=q","https://images.nypl.org/index.php?id=74272&t=g","https://images.nypl.org/index.php?id=74272&t=w"],"cut":[0.04,0.05,0.92,0.8],"cap":"Off for the fishing banks, Gloucester, 1910s. New York Public Library"},
 catch:{"src":["https://images.nypl.org/index.php?id=74273&t=q","https://images.nypl.org/index.php?id=74273&t=g","https://images.nypl.org/index.php?id=74273&t=w"],"cut":[0.04,0.05,0.92,0.8],"cap":"Weighing up a catch, Gloucester, 1910s. New York Public Library"},
 santelia2:{"src":["https://upload.wikimedia.org/wikipedia/commons/3/3d/Zafferano_sant_elia.jpg"],"cut":[0,0,1,1],"cap":"Sant’Elia today. Photo: Carlo Columba, CC BY-SA 2.5","at":[0.3,0.5]},
 santelia3:{"src":["https://upload.wikimedia.org/wikipedia/commons/3/3d/Zafferano_sant_elia.jpg"],"cut":[0,0,1,1],"cap":"Sant’Elia today. Photo: Carlo Columba, CC BY-SA 2.5","at":[0.75,0.5]},
 solanto2:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Solanto%2C_Palermo_03.jpg/960px-Solanto%2C_Palermo_03.jpg"],"cut":[0,0,1,1],"cap":"Solanto today. Photo: Wikimedia Commons","at":[0.3,0.5]},
 solanto3:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Solanto%2C_Palermo_03.jpg/960px-Solanto%2C_Palermo_03.jpg"],"cut":[0,0,1,1],"cap":"Solanto today. Photo: Wikimedia Commons","at":[0.7,0.5]},
 houel2:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg/1280px-La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg","https://upload.wikimedia.org/wikipedia/commons/0/03/La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg"],"cut":[0,0,1,1],"cap":"Fishing for tuna in Sicily, 1780s, by Jean-Pierre Houël. Wikimedia Commons","at":[0.25,0.5]},
 houel3:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg/1280px-La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg","https://upload.wikimedia.org/wikipedia/commons/0/03/La_pesca_del_tonno,_acquaforte_di_Jean-Pierre_Hou%C3%ABl.jpg"],"cut":[0,0,1,1],"cap":"Fishing for tuna in Sicily, 1780s, by Jean-Pierre Houël. Wikimedia Commons","at":[0.75,0.55]},
 church2:{"src":["https://api.nga.gov/iiif/c4640d62-8dea-4661-b7c4-05d98c6e0932/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/c4640d62-8dea-4661-b7c4-05d98c6e0932/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"A town and its church, Italian, 1700s. National Gallery of Art","at":[0.7,0.5]},
 porticello2:{"src":["https://upload.wikimedia.org/wikipedia/commons/4/43/Solunto_landscape.JPG"],"cut":[0,0,1,1],"cap":"The coast by Porticello today. Photo: Dedda71, CC BY 3.0","at":[0.25,0.5]},
 porticello3:{"src":["https://upload.wikimedia.org/wikipedia/commons/4/43/Solunto_landscape.JPG"],"cut":[0,0,1,1],"cap":"The coast by Porticello today. Photo: Dedda71, CC BY 3.0","at":[0.75,0.5]},
 boats2:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34100/8d34192v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34100/8d34192r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishing boats near Palermo, 1943, by Nick Parrino. Library of Congress","at":[0.3,0.5]},
 ziem2:{"src":["https://api.nga.gov/iiif/6fbb2ca8-1f60-438d-8408-7aa83aab91bb/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/6fbb2ca8-1f60-438d-8408-7aa83aab91bb/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Fishing for tuna at sunrise, 1860s, by Félix Ziem. National Gallery of Art","at":[0.3,0.5]},
 nets2:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34100/8d34197v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34100/8d34197r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishermen near Palermo with their nets, 1943, by Nick Parrino. Library of Congress","at":[0.3,0.4]},
 plague2:{"src":["https://api.nga.gov/iiif/2c6b6937-ff0b-4107-87b5-19721d753a24/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/2c6b6937-ff0b-4107-87b5-19721d753a24/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Prayers in a time of plague, 1800s, by Alphonse Legros. National Gallery of Art","at":[0.3,0.5]},
 messina2:{"src":["https://api.nga.gov/iiif/edc2237a-36a1-471e-aac0-73465c96cfbe/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/edc2237a-36a1-471e-aac0-73465c96cfbe/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The coast of Sicily near Messina, 1842, by Charles Rémond. National Gallery of Art","at":[0.75,0.5]},
 milwaukee2:{"src":["https://images.nypl.org/index.php?id=62199&t=q","https://images.nypl.org/index.php?id=62199&t=g","https://images.nypl.org/index.php?id=62199&t=w"],"cut":[0.04,0.05,0.92,0.8],"cap":"The river in Milwaukee, 1901. New York Public Library","at":[0.75,0.5]},
 madonna2:{"src":["https://api.nga.gov/iiif/1d4154db-fa3c-4f2f-8bf3-3c8f1eef92e1/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/1d4154db-fa3c-4f2f-8bf3-3c8f1eef92e1/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The Virgin and Child, 1702, by Antonio Balestra. National Gallery of Art","at":[0.5,0.45]},
 palermo3:{"src":["https://tile.loc.gov/storage-services/service/pnp/ppmsca/12100/12156v.jpg","https://tile.loc.gov/storage-services/service/pnp/ppmsca/12100/12156r.jpg"],"cut":[0.05,0.05,0.9,0.8],"cap":"The harbor and fish market of Palermo, 1700s. Library of Congress","at":[0.2,0.5]}
};
var maps={
 m_port:{"box":[13.05,37.85,13.85,38.32],"land":["sicily"],"names":[["Sicily",13.5,37.93,20]],"dots":[{"at":[13.36,38.12],"text":"Palermo","side":"l"},{"at":[13.536,38.086],"text":"Porticello","side":"r","from":[2,0.8]},{"at":[13.535,38.102],"text":"Sant'Elia","side":"t","from":[2,2]}]},
 m_milw:{"box":[-97,27,20,55],"land":["world"],"names":[["Atlantic Ocean",-38,30.5,20]],"ways":[{"way":[[13.36,38.12],[10,38.3],[3,37.3],[-5.6,35.95],[-12,36],[-32,38.5],[-55,40.3],[-74,40.7],[-79,43],[-83,45.4],[-86.6,45],[-87.9,43.04]],"from":[0,2.4],"time":5}],"dots":[{"at":[13.36,38.12],"text":"Palermo","side":"t","size":17},{"at":[-87.9,43.04],"text":"Milwaukee","side":"b","size":17,"from":[0,6.4]}]},
 m_cape:{"box":[-71.4,41.3,-69.6,42.85],"land":["near"],"names":[["Cape Cod Bay",-70.28,41.93,14]],"dots":[{"at":[-70.662,42.616],"text":"Gloucester","side":"r"},{"at":[-70.07,41.67],"text":"Harwich","side":"b","from":[0,2]}]},
 m_glo:{"box":[-76,28,18,49],"land":["atlantic"],"names":[["Atlantic Ocean",-38,30.5,24]],"ways":[{"way":[[13.53,38.08],[10,38.3],[3,37.3],[-5.6,35.95],[-12,36],[-32,38.5],[-55,41],[-70.662,42.616]],"from":[2,0.3],"time":5}],"dots":[{"at":[13.53,38.08],"text":"Porticello","side":"t","size":17},{"at":[-70.662,42.616],"text":"Gloucester","side":"t","size":19}]},
 m_home:{"box":[-76,28,18,49],"land":["atlantic"],"names":[["Atlantic Ocean",-38,30.5,24]],"ways":[{"way":[[13.53,38.08],[10,38.3],[3,37.3],[-5.6,35.95],[-12,36],[-32,38.5],[-55,41],[-70.662,42.616]],"from":[1,0.2],"time":5},{"way":[[13.19,32.89],[11.8,35.4],[8,37.8],[1,36.7],[-5.6,35.9],[-14,34.8],[-35,36.5],[-57,40.2],[-70.662,42.616]],"from":[1,0.5],"time":5,"ink":"blue"}],"dots":[{"at":[13.53,38.08],"text":"Porticello","side":"t","size":17},{"at":[13.19,32.89],"text":"Tripoli","side":"b","size":17,"ink":"blue"},{"at":[-70.662,42.616],"text":"Gloucester","side":"t","size":19}]}
};
var docs={
 c_eleven:{"back":"palermo","title":"Gaetano LoCoco and Angela Tarantino","sub":"Their children, from Gino’s family tree","rows":[["Giuseppe, Domenica, Caterina,",[1,2.6]],["Lucrezia, Antonino, Maria,",[1,3.3]],["Giovanni, Anna, Santa,",[1,4]],["Gaetano and Concetta",[1,4.7]]]},
 c_nine:{"back":"houel","title":"Families that knew the tuna best","sub":"From Nicolò Lo Coco’s book on Solanto","rows":[["Tarantino, D’Acquisto, Carini,",[2,0.8],1],["Balistreri, Camarda and Lo Coco",[2,1.6],1],["Galioto, Vella and Battaglia",[2,2.6]]],"foot":"The six in red are in Gino’s tree.","footAt":[3,0.2]},
 c_twelve:{"back":"church","title":"The promise of 1772","sub":"Eight of the twelve family names","rows":[["Dentici, Tarantino, Busalacchi,",[3,1.6]],["Balistreri, Scardina, Corona,",[3,2.3]],["Camarda and Machi",[3,3]]],"foot":"All eight are in Gino’s line.","footAt":[3,3.8]},
 c_seven:{"back":"shrine","title":"July 1837","sub":"From Gino’s family tree","rows":[["Antonino Sanfilippo, July 4",[2,0.4]],["Antonina Balistreri, July 12",[2,0.8]],["Ignazio Pizzo, July 15",[2,1.2],1],["Lorenzo Crivello, July 15",[2,1.6],1],["Antonina Rosalia Balistreri, July 18",[2,2]],["Domenico Vitrano, July 22",[2,2.4]],["Maria Rosa Pizzo, July 27",[2,2.8]]]},
 c_six:{"back":"porticello","title":"Francesco LoCoco’s children","rows":[["Rosalia",[1,1.4]],["Nicola",[1,2.1]],["Angelina",[1,2.8]],["Antonia",[1,3.5]],["Stefano",[1,4.2]],["Gioacchino, called Gino",[1,4.9],1]]}
};
var walls={

};
var film={scenes:scenes,art:art,pics:pics,maps:maps,docs:docs,walls:walls,side:{"d":"","m":"","b":""},line:[[1100,1],[1500,8],[1700,24],[1800,36],[1850,48],[1900,62],[1960,86],[2026,98]]};
if(typeof module!=='undefined')module.exports=film;else window.FamilyFilm=film;
})();
