/* Two Shores: the script and the pictures of the film about Gino's and Maria's families. The facts are from people.js, stories.js and records.js.
   scenes: y (what the label says), t (its place on the timeline), w (d Gino's side, m Maria's side, b both), place, say (sentences; `~` is a pause before one), `hold` (extra time), art (its pictures below).
   art: what is on screen in each scene. shots are [picture, map or document, sentence it starts on, seconds after that sentence starts]; who are [sentence, name, who that is, sentence it ends on].
   pics: old pictures on the sites they belong to. src lists addresses to try in turn, cut is the part to show (left, top, width, height), at is where to look, cap says what it is, whole shows all of it on a soft copy of itself, fam is a photo of the family.
   maps and docs are drawn by film-photo.js. The recording (film-voice.mp3) and film-times.js are made from the sentences: change one and all three must be made again. */
(function(){
var scenes=[
 {"y":"","t":1500,"w":"b","place":"","art":"title","say":[
   "Two families.",
   "Two small places on the edge of Sicily.",
   "It took them hundreds of years to find each other."]},
 {"y":"1500","t":1500,"w":"d","place":"Porticello","art":"port","say":[
   "Around the year 1500, on the north coast of Sicily, the fishermen who came every spring for the tuna began to stay.",
   "The place had a small harbor, so people called it Porticello, the little port.",
   "Gino's family comes from there."]},
 {"y":"1667","t":1667,"w":"d","place":"Porticello","art":"eleven","say":[
   "The oldest LoCoco with a date beside his name is Pietro, born in 1667.",
   "His son Gaetano married Angela Tarantino, and the family tree gives them eleven children."]},
 {"y":"1772","t":1772,"w":"d","place":"Sant'Elia","art":"twelve","say":[
   "In 1772, the fishing families in the next village, Sant'Elia, made a promise.",
   "They would keep a priest, and pay for him out of the catch.",
   "A local history lists twelve family names.",
   "Eight of them are in Gino's line."]},
 {"y":"1837","t":1837,"w":"d","place":"Sant'Elia","art":"cholera","say":[
   "In July 1837, cholera came.",
   "Seven people in the family tree died that month.",
   "Ignazio Pizzo was one of them.",
   "He left a little boy named Salvatore, three years old.",
   "~The boy lived.",
   "Everything on that side of the family depends on him."]},
 {"y":"The 1800s","t":1857,"w":"m","place":"Favignana","art":"exile","say":[
   "Far to the west, on an island called Favignana, another story was starting.",
   "A young man from near Naples, Salvatore Arpaia, had opposed the king, and he was sent there to serve his sentence.",
   "When he was free to go, he stayed.",
   "Maria's story starts with him."]},
 {"y":"1878","t":1878,"w":"d","place":"Sant'Elia","art":"son","say":[
   "Back on the north coast, the little boy who lived had a son of his own.",
   "He named him Gioacchino.",
   "Gino has the same name."]},
 {"y":"1893","t":1893,"w":"m","place":"Favignana","art":"festa","say":[
   "In June 1893, a young shoemaker named Domenico Ernandes took a trip to Favignana for the tuna festival.",
   "There was dancing in the street.",
   "That is where he met Francesca, a lively girl with dark eyes.",
   "He closed up his shop, moved to the island, and in 1895 they were married."]},
 {"y":"1895","t":1899,"w":"m","place":"Favignana","art":"shop","say":[
   "They settled on a street called Via Paradiso, in two rooms where he mended shoes.",
   "They had four children: Marietta, Orsolina, Peppino and Concetta."]},
 {"y":"1906","t":1906,"w":"d","place":"New York","art":"newyork","say":[
   "On May 30, 1906, Gioacchino Pizzo reached New York.",
   "He and his wife, Agata Angela, had a daughter in Milwaukee.",
   "They could have stayed in America.",
   "~Instead, they went home."]},
 {"y":"1914","t":1914,"w":"d","place":"Santa Flavia","art":"home","say":[
   "That is where their daughter Grazia was born, in 1914.",
   "She was three when she lost her mother.",
   "A few miles away, there was a boy named Francesco LoCoco.",
   "One day, they would marry."]},
 {"y":"1918","t":1920,"w":"m","place":"Favignana","art":"letter","hold":5,"say":[
   "On Favignana, Domenico and Francesca's daughter Orsolina had a proposal, from a fisherman who lived in Tripoli.",
   "~She said no.",
   "~Then somebody showed her his photograph.",
   "In 1918 she crossed the sea to Africa, and married him."]},
 {"y":"1920","t":1926,"w":"m","place":"Tripoli","art":"sailor","say":[
   "Two years later, she sent for her brother Peppino.",
   "He was eleven years old.",
   "He boarded the ship by himself, in a little sailor suit, with a pack on his back.",
   "He grew up in Tripoli.",
   "And he married there too, in 1937."]},
 {"y":"1930","t":1932,"w":"m","place":"Tripoli","art":"tripoli","say":[
   "Orsolina and Gabriele raised their family in the old city, near the harbor.",
   "In 1930 they had a daughter, Margherita.",
   "Everyone called her Rita."]},
 {"y":"1944","t":1944,"w":"m","place":"Libya and Favignana","art":"war","say":[
   "Then the war came to Libya.",
   "In 1944, the family's names are on a list of refugees.",
   "It seems the war sent them back across the sea for a time, to the islands they had come from."]},
 {"y":"After the war","t":1950,"w":"m","place":"Tripoli","art":"wed","say":[
   "After the war, Rita married Mario Peritore.",
   "He came from Licata, on the south coast of Sicily, and nobody wrote down how he got to Tripoli.",
   "They had a daughter, and they named her Maria."]},
 {"y":"Porticello","t":1955,"w":"d","place":"The little port","art":"gino","say":[
   "Across the water in Porticello, Grazia and Francesco had a son.",
   "They named him Gioacchino, the same as her father.",
   "Everybody calls him Gino."]},
 {"y":"1959","t":1961,"w":"m","place":"Gloucester, Massachusetts","art":"gloucester","say":[
   "Then Rita's brother-in-law, Johnny, started talking about a fishing town in America, called Gloucester.",
   "Her sister Mimma went first, in 1958.",
   "Rita came in August 1959, with her family.",
   "She and Mario went to work at Mighty Mac, the coat maker."]},
 {"y":"1961","t":1967,"w":"d","place":"Solanto","art":"last","say":[
   "On July 14, 1961, the old tuna trap beside Porticello fished for the last time.",
   "Families from the village were crossing the ocean now.",
   "So many went to Gloucester that people say there are two Porticellos.",
   "Francesco and Grazia made the crossing too."]},
 {"y":"Gloucester","t":1990,"w":"b","place":"The same harbor","art":"meet","say":[
   "And so two families, from two shores, came to the same harbor.",
   "Maria, born in Tripoli.",
   "Gino, born in the little port.",
   "~How did they meet?",
   "No record says.",
   "~For that, you'll have to ask them."]},
 {"y":"The family album","t":2026,"w":"b","place":"From the Ernandes and Ferrante families","art":"album","quiet":1,"stay":36,"say":[]},
 {"y":"","t":2026,"w":"b","place":"","art":"end","quiet":1,"stay":10,"end":1,"say":[]}
];
var art={
 title:{"shots":[["palermo",0,0],["m_two",1,-0.3]]},
 port:{"shots":[["nets",0,0],["solunto",1,-0.3]]},
 eleven:{"shots":[["palermo2",0,0],["c_eleven",1,0]],"who":[[0,"Pietro LoCoco","Gino's 5x great-grandfather"]]},
 twelve:{"shots":[["santelia",0,0],["church",1,-0.3],["c_twelve",2,-0.3]]},
 cholera:{"shots":[["messina",0,0],["shrine",1,-0.2],["boy",3,0.1]],"who":[[2,"Ignazio Pizzo","Gino's great-great-grandfather",4],[4,"Salvatore Pizzo","Gino's great-grandfather"]]},
 exile:{"shots":[["m_fav",0,0],["naples",1,3],["trapani",2,0]],"who":[[1,"Salvatore Arpaia","Maria's 3x great-grandfather"]]},
 son:{"shots":[["village",0,0],["fisherman",1,0]],"who":[[1,"Gioacchino Pizzo","Gino's grandfather"]]},
 festa:{"shots":[["square",0,0],["festival",0,5],["couple",2,0.3],["fchurch",3,1]]},
 shop:{"shots":[["house",0,0],["concetta",1,1.2]]},
 newyork:{"shots":[["liner",0,0],["milwaukee",1,-0.2],["steamer",3,-0.5]],"who":[[0,"Gioacchino Pizzo","Gino's grandfather"]]},
 home:{"shots":[["lemons",0,0],["harbor10",2,-0.2]],"who":[[0,"Grazia Pizzo","Gino's mother"],[2,"Francesco LoCoco","Gino's father"]]},
 letter:{"shots":[["square2",0,0],["gabriele",2,0.2],["crossing",3,1.2]]},
 sailor:{"shots":[["castle",0,0],["m_cross",2,-0.2],["peppino",2,3.7],["wedding",4,0.3]]},
 tripoli:{"shots":[["seafront",0,0],["orsolina",1,0.2]]},
 war:{"shots":[["bombs",0,0],["street",1,-0.1],["m_back",2,0]]},
 wed:{"shots":[["rita",0,0],["mario",1,-0.1],["m_lic",1,3.2],["carriages",2,0]]},
 gino:{"shots":[["boats",0,0],["porticello",1,-0.2]]},
 gloucester:{"shots":[["franca",0,0],["glodock",0,3.2],["mimma",1,0],["postcard",2,0.2]]},
 last:{"shots":[["solanto",0,0],["haul",1,-0.3],["mending",2,0],["dory",3,-0.2]]},
 meet:{"shots":[["m_home",0,0],["gloucester",3,-0.2]]},
 album:{"shots":[["seafront",0,0],["a1",0,2],["a2",0,6.6],["a3",0,11.2],["a4",0,15.8],["a5",0,20.4],["a6",0,25],["a7",0,29.6]]},
 end:{"shots":[["postcard",0,0]],"end":1}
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
 trapani:{"src":["https://api.nga.gov/iiif/793cce4a-0b9c-4c18-96e4-8327c6475eee/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/793cce4a-0b9c-4c18-96e4-8327c6475eee/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The coast near Trapani, facing Favignana, 1820s, by Louise-Joséphine Sarazin de Belmont. National Gallery of Art"},
 village:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29595v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29595r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"Village life outside Palermo, 1906. Library of Congress","whole":1},
 fisherman:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34200/8d34224v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d34000/8d34200/8d34224r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"A Palermo fisherman of seventy-four, 1943, by Nick Parrino. Library of Congress"},
 square:{"src":["https://www.ernandes.net/papa/clip_image012.jpg"],"cut":[0,0,1,1],"cap":"The main square of Favignana, 1895. Ernandes family memoir","whole":1},
 festival:{"src":["https://www.ernandes.net/papa/clip_image010.jpg"],"cut":[0,0,1,1],"cap":"A family at the tuna festival on Favignana. Ernandes family memoir","whole":1},
 couple:{"src":["https://www.ernandes.net/papa/clip_image004.jpg"],"cut":[0,0,1,1],"cap":"Domenico Ernandes and Francesca Arpaia, Maria’s great-grandparents","whole":1,"fam":1},
 fchurch:{"src":["https://www.ernandes.net/papa/clip_image008.jpg"],"cut":[0,0,1,1],"cap":"The church on Favignana where they married. Ernandes family memoir","whole":1},
 house:{"src":["https://www.ernandes.net/papa/clip_image014.jpg"],"cut":[0,0,1,1],"cap":"The Ernandes home and workshop on Via Paradiso, Favignana. Ernandes family memoir","whole":1},
 concetta:{"src":["https://www.ernandes.net/papa/clip_image021.jpg"],"cut":[0,0,1,1],"cap":"Francesca with her daughter Concetta","whole":1,"fam":1},
 liner:{"src":["https://tile.loc.gov/storage-services/service/pnp/ds/11800/11826v.jpg","https://tile.loc.gov/storage-services/service/pnp/ds/11800/11826r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Immigrants on an Atlantic liner, 1906, by Edwin Levick. Library of Congress"},
 milwaukee:{"src":["https://images.nypl.org/index.php?id=62199&t=q","https://images.nypl.org/index.php?id=62199&t=g","https://images.nypl.org/index.php?id=62199&t=w"],"cut":[0.04,0.05,0.92,0.8],"cap":"The river in Milwaukee, 1901. New York Public Library"},
 steamer:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29536v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29536r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"Coming in to Palermo by steamer, 1910. Library of Congress","whole":1},
 lemons:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29523v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29523r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"Picking lemons outside Palermo, 1906. Library of Congress","whole":1},
 harbor10:{"src":["https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29514v.jpg","https://tile.loc.gov/storage-services/service/pnp/stereo/1s20000/1s29000/1s29500/1s29514r.jpg"],"cut":[0.07,0.1,0.405,0.78],"cap":"The harbor at Palermo, 1910. Library of Congress","whole":1},
 gabriele:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/gabriele1.jpg"],"cut":[0,0,1,1],"cap":"Gabriele Ferrante","whole":1,"fam":1},
 crossing:{"src":["https://www.ernandes.net/papa/clip_image016.jpg"],"cut":[0,0,1,1],"cap":"Orsolina and Gabriele Ferrante, Maria’s grandparents","whole":1,"fam":1},
 peppino:{"src":["https://www.ernandes.net/papa/clip_image035.jpg"],"cut":[0,0,1,1],"cap":"Peppino at 26","whole":1,"fam":1},
 wedding:{"src":["https://www.ernandes.net/papa/clip_image027.jpg"],"cut":[0,0,1,1],"cap":"Peppino and Francesca Salmeri, Tripoli, 1937","whole":1,"fam":1},
 seafront:{"src":["https://www.ernandes.net/papa/clip_image017.jpg"],"cut":[0,0,1,1],"cap":"The Tripoli seafront in the 1930s. Ernandes family memoir","whole":1},
 orsolina:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/orsolina1.jpg"],"cut":[0,0,1,1],"cap":"Orsolina","whole":1,"fam":1},
 bombs:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8e00000/8e00800/8e00849v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8e00000/8e00800/8e00849r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Allied bombs falling on an airfield outside Tripoli, 1943. Library of Congress"},
 street:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d31000/8d31100/8d31166v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d31000/8d31100/8d31166r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"An American soldier painting in a street in Tripoli, May 1943, by Nick Parrino. Library of Congress"},
 rita:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/rita1.jpg"],"cut":[0,0,1,1],"cap":"Rita Ferrante, Maria’s mother","whole":1,"fam":1},
 mario:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/mario1.jpg"],"cut":[0,0,1,1],"cap":"Mario Peritore, Maria’s father","whole":1,"fam":1},
 carriages:{"src":["https://www.ernandes.net/papa/clip_image051.jpg"],"cut":[0,0,1,1],"cap":"Carriages in the cathedral square, Tripoli, 1950s. Ernandes family memoir","whole":1},
 castle:{"src":["https://www.ernandes.net/papa/clip_image049.jpg"],"cut":[0,0,1,1],"cap":"The waterfront in Tripoli, with the castle in the distance. Ernandes family memoir","whole":1},
 porticello:{"src":["https://upload.wikimedia.org/wikipedia/commons/4/43/Solunto_landscape.JPG"],"cut":[0,0,1,1],"cap":"The coast by Porticello today. Photo: Dedda71, CC BY 3.0"},
 franca:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/franca1.jpg"],"cut":[0,0,1,1],"cap":"Franca, Rita’s sister and Johnny’s wife","whole":1,"fam":1},
 mimma:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/mimma1.jpg"],"cut":[0,0,1,1],"cap":"Mimma Ferrante, Rita’s sister","whole":1,"fam":1},
 glodock:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19400/8d19425v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19400/8d19425r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishing boats in Gloucester harbor, 1943, by Gordon Parks. Library of Congress"},
 postcard:{"src":["https://tile.loc.gov/storage-services/service/pnp/pcrd/1a00000/1a06000/1a06100/1a06129v.jpg","https://tile.loc.gov/storage-services/service/pnp/pcrd/1a00000/1a06000/1a06100/1a06129r.jpg"],"cut":[0.02,0.02,0.96,0.94],"cap":"Gloucester harbor, on an old postcard. Library of Congress"},
 solanto:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Solanto%2C_Palermo_03.jpg/960px-Solanto%2C_Palermo_03.jpg"],"cut":[0,0,1,1],"cap":"Solanto today. Photo: Wikimedia Commons"},
 haul:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19900/8d19977v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19900/8d19977r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Gloucester fishermen hauling a net, 1943, by Gordon Parks. Library of Congress"},
 mending:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19900/8d19976v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19900/8d19976r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishermen repairing a net in Gloucester, 1943, by Gordon Parks. Library of Congress"},
 dory:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d30000/8d30600/8d30619v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d30000/8d30600/8d30619r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"An Italian fisherman out of Gloucester, 1943, by Gordon Parks. Library of Congress"},
 gloucester:{"src":["https://tile.loc.gov/storage-services/service/pnp/det/4a00000/4a06000/4a06900/4a06957v.jpg","https://tile.loc.gov/storage-services/service/pnp/det/4a00000/4a06000/4a06900/4a06957r.jpg"],"cut":[0.03,0.04,0.94,0.9],"cap":"Gloucester, Detroit Publishing Company. Library of Congress"},
 a1:{"src":["https://www.ernandes.net/papa/clip_image025.jpg"],"cut":[0,0,1,1],"cap":"Peppino and Francesca Salmeri engaged, 1937","whole":1,"fam":1},
 a2:{"src":["https://www.ernandes.net/papa/clip_image029.jpg"],"cut":[0,0,1,1],"cap":"Peppino with his baby son Domenico, Tripoli, 1949","whole":1,"fam":1},
 a3:{"src":["https://www.ernandes.net/papa/clip_image037.jpg"],"cut":[0,0,1,1],"cap":"Peppino and Francesca at their window, Tripoli, 1949","whole":1,"fam":1},
 a4:{"src":["https://www.ernandes.net/papa/clip_image041.jpg"],"cut":[0,0,1,1],"cap":"Peppino and Domenico out walking, Tripoli, 1955","whole":1,"fam":1},
 a5:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/domenicoferrante.jpg"],"cut":[0,0,1,1],"cap":"Domenico Ferrante, Rita’s brother","whole":1,"fam":1},
 a6:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/luciana2.jpg"],"cut":[0,0,1,1],"cap":"Luciana, Domenico’s wife","whole":1,"fam":1},
 a7:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/gaetano1.jpg"],"cut":[0,0,1,1],"cap":"Gaetano Onorio, Mimma’s husband","whole":1,"fam":1},
 palermo2:{"src":["https://tile.loc.gov/storage-services/service/pnp/ppmsca/12100/12156v.jpg","https://tile.loc.gov/storage-services/service/pnp/ppmsca/12100/12156r.jpg"],"cut":[0.05,0.05,0.9,0.8],"cap":"The harbor and fish market of Palermo, 1700s. Library of Congress","at":[0.75,0.5]},
 square2:{"src":["https://www.ernandes.net/papa/clip_image012.jpg"],"cut":[0,0,1,1],"cap":"The main square of Favignana, 1895. Ernandes family memoir","whole":1}
};
var maps={
 m_two:{"box":[11.4,36.5,15.9,38.7],"land":["sicily"],"names":[["Sicily",14.2,37.45,26],["Tyrrhenian Sea",13.4,39.15,18]],"dots":[{"at":[13.53,38.08],"text":"Porticello","side":"t","from":[1,0.7]},{"at":[12.33,37.93],"text":"Favignana","side":"l","from":[1,1.6]}]},
 m_fav:{"box":[11,36.9,16,41.4],"land":["sicily"],"names":[["Sicily",14.2,37.45,22],["Tyrrhenian Sea",12.6,39.7,20]],"ways":[{"way":[[14.25,40.84],[13.7,40.2],[12.6,39],[12.33,37.93]],"from":[1,0.2],"time":2.8,"ink":"blue"}],"dots":[{"at":[13.53,38.08],"text":"Porticello","side":"r"},{"at":[12.33,37.93],"text":"Favignana","side":"b","from":[0,1.8],"ink":"blue"},{"at":[14.25,40.84],"text":"Naples","side":"t","from":[1,0],"ink":"blue"}]},
 m_cross:{"box":[9.6,32.3,17.4,38.7],"land":["sicily"],"names":[["Sicily",14.2,37.45,18],["Mediterranean|Sea",16.4,35.3,18],["Libya",14.6,31.6,20]],"ways":[{"way":[[12.33,37.93],[12.2,37.2],[12.3,35.4],[12.9,33.9],[13.19,32.89]],"from":[2,0.3],"time":3.4,"ink":"blue"}],"dots":[{"at":[12.33,37.93],"text":"Favignana","side":"l","ink":"blue"},{"at":[13.19,32.89],"text":"Tripoli","side":"b","ink":"blue"}]},
 m_back:{"box":[9.6,32.3,17.4,38.7],"land":["sicily"],"names":[["Sicily",14.2,37.45,18],["Mediterranean|Sea",16.4,35.3,18],["Libya",14.6,31.6,20]],"ways":[{"way":[[13.19,32.89],[12.9,33.9],[12.3,35.4],[12.2,37.2],[12.33,37.93]],"from":[2,0.5],"time":4.6,"ink":"blue"}],"dots":[{"at":[12.33,37.93],"text":"Favignana","side":"l","ink":"blue"},{"at":[13.19,32.89],"text":"Tripoli","side":"b","ink":"blue"}]},
 m_lic:{"box":[9.6,32.3,17.4,38.7],"land":["sicily"],"names":[["Sicily",14.2,37.7,18],["Mediterranean|Sea",16.4,35.3,18],["Libya",14.6,31.6,20]],"dots":[{"at":[13.94,37.1],"text":"Licata","side":"b","ink":"blue"},{"at":[13.19,32.89],"text":"Tripoli","side":"b","ink":"blue"}]},
 m_home:{"box":[-76,28,18,49],"land":["atlantic"],"names":[["Atlantic Ocean",-38,30.5,24]],"ways":[{"way":[[13.53,38.08],[10,38.3],[3,37.3],[-5.6,35.95],[-12,36],[-32,38.5],[-55,41],[-70.662,42.616]],"from":[0,0.2],"time":5},{"way":[[13.19,32.89],[11.8,35.4],[8,37.8],[1,36.7],[-5.6,35.9],[-14,34.8],[-35,36.5],[-57,40.2],[-70.662,42.616]],"from":[0,0.5],"time":5,"ink":"blue"}],"dots":[{"at":[13.53,38.08],"text":"Porticello","side":"t","size":17},{"at":[13.19,32.89],"text":"Tripoli","side":"b","size":17,"ink":"blue"},{"at":[-70.662,42.616],"text":"Gloucester","side":"t","size":19}]}
};
var docs={
 c_eleven:{"back":"palermo","title":"Gaetano LoCoco and Angela Tarantino","sub":"Their children, from Gino’s family tree","rows":[["Giuseppe, Domenica, Caterina,",[1,2]],["Lucrezia, Antonino, Maria,",[1,2.7]],["Giovanni, Anna, Santa,",[1,3.4]],["Gaetano and Concetta",[1,4.1]]]},
 c_twelve:{"back":"church","title":"The promise of 1772","sub":"Eight of the twelve family names","rows":[["Dentici, Tarantino, Busalacchi,",[2,0.2]],["Balistreri, Scardina, Corona,",[2,0.8]],["Camarda and Machi",[2,1.4]]],"foot":"All eight are in Gino’s line.","footAt":[3,0.3]}
};
var film={scenes:scenes,art:art,pics:pics,maps:maps,docs:docs,side:{d:"Gino's side: ",m:"Maria's side: ",b:''},line:[[1500,1],[1667,8],[1772,15],[1837,22],[2000,98],[2026,99]]};
if(typeof module!=='undefined')module.exports=film;else window.FamilyFilm=film;
})();
