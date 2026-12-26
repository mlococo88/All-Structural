/* How Maria Came to Be: the script and the pictures of the film about Maria's family. The facts are from people.js and the sources listed at the foot of index.html, above all Domenico Ernandes's memoir.
   scenes: y (what the label says), t (its place on the timeline), w (which music: d Gino's air, m Maria's, b both), place, say (sentences; `~` is a pause before one), `hold` (extra time), art (its pictures below).
   art: what is on screen in each scene. shots are [picture, map, document or wall of portraits, sentence it starts on, seconds after that sentence starts]; who are [sentence, name, who that is, sentence it ends on]; chap is a chapter title.
   pics: old pictures on the sites they belong to. src lists addresses to try in turn, cut is the part to show (left, top, width, height), at is where to look, cap says what it is, whole shows all of it on a soft copy of itself, fam is a photo of the family.
   maps, docs and walls are drawn by film-photo.js. The recording (maria-voice.mp3) and maria-times.js are made from the sentences: change one and all three must be made again. */
(function(){
var scenes=[
 {"y":"","t":1840,"w":"m","place":"","art":"r01","mood":"open","say":[
   "This is a story about crossing the sea.",
   "It begins with a prisoner, a shoemaker, and a photograph."]},
 {"y":"The 1800s","t":1845,"w":"m","place":"Naples","art":"r02","say":[
   "Maria's story begins with a young man in trouble.",
   "His name was Salvatore Arpaia, and he came from the country around Naples.",
   "He could not stand the way powerful people treated everyone else, and the Bourbon kings called him a revolutionary.",
   "They sent him to Favignana, a small island off the western tip of Sicily."]},
 {"y":"Favignana","t":1855,"w":"m","place":"Off the west of Sicily","art":"r03","hold":1.2,"say":[
   "He served his sentence.",
   "~Then, when he was free to go, he stayed."]},
 {"y":"1891","t":1885,"w":"m","place":"Favignana","art":"r04","mood":"low","say":[
   "The rebel's son became a policeman.",
   "Nicola Arpaia was a gendarme on the island, remembered as a disciplined man.",
   "He died in 1891, at about forty-five, and the family story is that he was killed in a gunfight with outlaws.",
   "He left a widow, Ursula Venza, and a daughter named Francesca, who was not yet twenty.",
   "Francesca could sew. She opened a small workshop in the house, and helped keep the family going."]},
 {"y":"Trapani","t":1890,"w":"m","place":"Across the water","art":"r05","say":[
   "Across the water in Trapani, there was a shoemaker's son called Domenico Lorenzo Ernandes.",
   "The name is Spanish, a Sicilian way of writing Hernandez.",
   "He learned the trade from his father, Nicolò, and did his army service in Sardinia."]},
 {"y":"June 1893","t":1893,"w":"m","place":"Favignana","art":"r06","say":[
   "One Sunday in June 1893, he took a trip over to Favignana for the tuna festival.",
   "It lasted a week, and marked the end of the season.",
   "There was dancing in the street, and the band was playing Ciuri Ciuri.",
   "That is where he met Francesca, a lively girl with dark eyes.",
   "At least, that's how their grandson pictures it, from what the old people told him."]},
 {"y":"1895","t":1896,"w":"m","place":"Favignana","art":"r07","say":[
   "He closed up in Trapani, and moved to the island.",
   "He bought some tools cheaply and rented two rooms, where he would live and mend shoes.",
   "Ursula had to be won over, but in the end she agreed.",
   "They were married on October 14, 1895, in the main church on Favignana, and settled at number 29, Via Paradiso."]},
 {"y":"Via Paradiso","t":1910,"w":"m","place":"Favignana","art":"r08","say":[
   "They had four children: Marietta, Orsolina, Peppino and Concetta.",
   "Domenico was good at his trade, and the customers came.",
   "He loved music, and played the clarinet in the town band.",
   "~He died on November 11, 1916. He was forty-eight.",
   "Francesca and her daughters opened a little grocery shop under the house, and they got by."]},
 {"y":"1918","t":1917,"w":"m","place":"Favignana","art":"r09","say":[
   "Orsolina was the second child.",
   "When she was eighteen, an aunt of Gabriele Ferrante came to see her with a proposal.",
   "Gabriele came from Favignana, but he lived in Tripoli, in Libya, which Italy had taken only a few years before.",
   "He had four boats of his own, the kind that fish at night, by lamplight.",
   "He was also a widower, with a little boy.",
   "~Orsolina said no."]},
 {"y":"The photograph","t":1919,"w":"m","place":"Favignana","art":"r10","hold":2.5,"say":[
   "Then somebody showed her his photograph.",
   "He was tall and handsome, with blue eyes.",
   "~She thought it over again.",
   "In 1918 she left the island, and crossed to Africa to marry him.",
   "If that picture had stayed in a drawer, there would be no Rita, no Maria, and no film."]},
 {"y":"July 1920","t":1922,"w":"m","place":"Syracuse to Tripoli","art":"r11","say":[
   "Orsolina did not forget the people she had left.",
   "In July 1920, she sent for her brother Peppino. He was eleven years old.",
   "At Syracuse he boarded a ship called the Arborea, by himself, in a light little sailor suit, with a pack on his back.",
   "She took him in with open arms.",
   "Two years later their mother, Francesca, came as well, and brought Concetta."]},
 {"y":"1930","t":1929,"w":"m","place":"Tripoli","art":"r12","say":[
   "Orsolina and Gabriele lived in the old city, near the port.",
   "She raised his son, Michele, and they had four children of their own: Mimma, Rita, Domenico and Franca.",
   "Rita was born in 1930. Her real name was Margherita."]},
 {"y":"1937","t":1936,"w":"m","place":"Tripoli","art":"r13","hold":0.8,"say":[
   "Peppino had started as a helper in the blacksmiths' shops near her house, and a blacksmith is what he became.",
   "When he wanted to marry, the girl's father took his time, and asked around about him.",
   "It was Gabriele who vouched for him.",
   "The wedding was on December 4, 1937, at Santa Maria degli Angeli."]},
 {"y":"1941","t":1941,"w":"m","place":"Tripoli","art":"r14","mood":"low","say":[
   "Then the war came to Libya.",
   "Between June 1940 and May 1941, Tripoli was bombed forty-one times.",
   "On April 21, 1941, shells came in from the sea as well.",
   "In January 1943, the British army took the city."]},
 {"y":"1944","t":1944,"w":"m","place":"Libya and Favignana","art":"r15","mood":"low","hold":1,"say":[
   "In 1944, the family's names turn up on a list of refugees, in a history of Favignana and its islands.",
   "It seems the war carried them back, for a time, to the place they had started from."]},
 {"y":"Licata","t":1948,"w":"m","place":"On the south coast of Sicily","art":"r16","hold":1.3,"say":[
   "Mario Peritore was born on January 20, 1920, in Licata, a port on the south coast of Sicily.",
   "His parents, Gaetano and Maria, stayed in Licata all their lives.",
   "~Mario did not.",
   "How he got to Tripoli, and how he met Rita, nobody has written down.",
   "~But he did both."]},
 {"y":"After the war","t":1951,"w":"m","place":"Tripoli","art":"r17","say":[
   "They married, and in Tripoli they had a daughter.",
   "They called her Maria. Her friends called her Cicci.",
   "In those years, Orsolina lived on a street called Sciara Tiziano, close to the fairground and two cinemas, the Rivoli and the Astra."]},
 {"y":"The 1950s","t":1955,"w":"m","place":"Tripoli","art":"r18","say":[
   "Rita's sister Franca married a man named Johnny Mercurio.",
   "His family had gone from Sicily to America, and he was an American citizen.",
   "His parents were already living in a fishing town near Boston, called Gloucester.",
   "He talked the whole family into it, and brought them over a few at a time."]},
 {"y":"August 1959","t":1960,"w":"m","place":"Gloucester, Massachusetts","art":"r19","say":[
   "Mimma went first, in 1958.",
   "~Rita came in August 1959, with her family.",
   "In Gloucester, she and Mario went to work at Mighty Mac, the coat maker.",
   "The company had started out making oilskins for fishermen."]},
 {"y":"1970","t":1970,"w":"m","place":"Tripoli","art":"r20","say":[
   "Peppino stayed on in Tripoli, close to the beach. He died in Rome, in 1967.",
   "In 1970, the Italians who were still in Libya were made to leave.",
   "His son, Domenico, wrote down everything he could remember. Much of this film comes from him."]},
 {"y":"2006","t":1984,"w":"m","place":"Favignana","art":"r21","hold":1,"say":[
   "In 2006, Domenico went back to Favignana, looking for anyone who remembered his father.",
   "He found an old man of ninety-two, still working his patch of land.",
   "As a boy he had played with Peppino, and he remembered Francesca, because she always smiled at him.",
   "~His name was Salvatore Arpaia, the same as the prisoner."]},
 {"y":"Gloucester","t":1992,"w":"m","place":"Mario and Rita","art":"r22","hold":1.6,"say":[
   "Mario died in February 1983.",
   "~Rita lived until July 31, 2024."]},
 {"y":"The crossings","t":2002,"w":"m","place":"","art":"r23","mood":"both","say":[
   "Count the crossings it took.",
   "A prisoner was shipped to an island, and stayed.",
   "A shoemaker took a boat to a dance.",
   "A girl changed her mind over a photograph, and sailed for Africa.",
   "A boy of eleven went after her, alone.",
   "Forty years later, the whole family turned around, and headed for the other side of the ocean."]},
 {"y":"Gloucester","t":2010,"w":"m","place":"Two shores, one harbor","art":"r24","mood":"both","hold":2.2,"say":[
   "And after all of that, Maria met Gino, who came from a fishing village on the north coast of Sicily.",
   "Where and how they met is not in any record.",
   "~That part belongs to the two of them, and they tell it best."]},
 {"y":"The family album","t":2022,"w":"m","place":"From the Ernandes and Ferrante families","art":"r25","mood":"both","quiet":1,"stay":40,"say":[]},
 {"y":"","t":2026,"w":"m","place":"","art":"r99","mood":"tail","quiet":1,"stay":10,"end":1,"say":[]}
];
var art={
 r01:{"shots":[["trapani",0,0],["varni",1,0.2]]},
 r02:{"shots":[["chiaia",0,0],["naples",1,0],["prison",2,2],["m_fav",3,-0.2]],"who":[[1,"Salvatore Arpaia","Maria's 3x great-grandfather"]],"chap":"The prisoner"},
 r03:{"shots":[["trapani2",0,0],["favport",1,0]]},
 r04:{"shots":[["square",0,0],["varni2",1,0.6],["moon",2,0],["agostina",3,0],["concetta",4,-0.2]],"who":[[1,"Nicola Arpaia","Maria's great-great-grandfather",3],[4,"Francesca Arpaia","Maria's great-grandmother"]]},
 r05:{"shots":[["trapani",0,0],["shoe",1,-0.2],["cobbler",2,0.6]],"who":[[0,"Domenico Lorenzo Ernandes","Maria's great-grandfather"]],"chap":"The shoemaker at the festival"},
 r06:{"shots":[["varni3",0,0],["favtuna",1,0],["festival",2,0.4],["couple",3,0],["square2",4,0]]},
 r07:{"shots":[["trapani2",0,0],["house",1,0],["fchurch",2,2.2]]},
 r08:{"shots":[["house2",0,0],["shoe",1,0.4],["festival2",2,0.4],["couple2",3,-0.3],["concetta2",4,-0.2]]},
 r09:{"shots":[["square3",0,0],["m_trip",2,-0.2],["nightfish",3,-0.2],["orsolina",4,2.6]],"who":[[0,"Orsola Ernandes, called Orsolina","Maria's grandmother"],[2,"Gabriele Ferrante","Maria's grandfather"]],"chap":"The photograph"},
 r10:{"shots":[["gabriele",0,0],["orsolina2",2,0.2],["crossing",3,1.6]]},
 r11:{"shots":[["castle",0,0],["syracuse",1,0],["m_syr",2,0],["seafront",3,-0.2],["concetta",4,1.8]],"who":[[1,"Peppino Ernandes","Maria's great-uncle"]],"chap":"A house by the harbor"},
 r12:{"shots":[["seafront2",0,0],["w_four",1,0.6],["rita",2,1.4]],"who":[[2,"Rita Ferrante","Maria's mother"]]},
 r13:{"shots":[["forge",0,0],["peppino",0,3.4],["a1",1,0.6],["gabriele2",1,4.4],["wedding",3,0.2]]},
 r14:{"shots":[["castle2",0,0],["bombs",1,0],["moon",2,0.2],["street",3,-0.2]]},
 r15:{"shots":[["craftsman",0,0],["m_back",1,-0.2]]},
 r16:{"shots":[["messina",0,0],["m_lic",1,-0.2],["mario",2,0.2],["malta",3,1.8],["rita2",4,-0.2]],"who":[[0,"Mario Peritore","Maria's father"]],"chap":"The man from Licata"},
 r17:{"shots":[["carriages",0,0],["castle",2,-0.2]]},
 r18:{"shots":[["franca",0,0],["glodock",2,-0.4],["m_glo",3,-0.2]],"chap":"The last crossing"},
 r19:{"shots":[["mimma",0,0],["rita3",1,0.2],["postcard",2,0],["banks",3,-0.2]]},
 r20:{"shots":[["a4",0,0],["seafront",1,0.6],["a2",2,0]]},
 r21:{"shots":[["favport",0,0],["couple",2,2.4],["trapani",3,0.4]]},
 r22:{"shots":[["mario2",0,0],["rita",1,0]]},
 r23:{"shots":[["m_count",0,0],["m_glo2",5,0.2]]},
 r24:{"shots":[["m_home",0,0],["gloucester",1,-0.2]]},
 r25:{"shots":[["seafront",0,0],["a1",0,4],["a2",0,9],["a3",0,14],["a4",0,19],["a5",0,24],["a6",0,29],["a7",0,34]]},
 r99:{"shots":[["postcard",0,0]],"end":1}
};
var pics={
 naples:{"src":["https://api.nga.gov/iiif/1e4510c6-8efa-4c33-a6f0-6ca05e4147e2/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/1e4510c6-8efa-4c33-a6f0-6ca05e4147e2/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The Bay of Naples, about 1790, by Giovanni Battista Lusieri. National Gallery of Art"},
 trapani:{"src":["https://api.nga.gov/iiif/793cce4a-0b9c-4c18-96e4-8327c6475eee/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/793cce4a-0b9c-4c18-96e4-8327c6475eee/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The coast near Trapani, facing Favignana, 1820s, by Louise-Joséphine Sarazin de Belmont. National Gallery of Art"},
 square:{"src":["https://www.ernandes.net/papa/clip_image012.jpg"],"cut":[0,0,1,1],"cap":"The main square of Favignana, 1895. Ernandes family memoir","whole":1},
 festival:{"src":["https://www.ernandes.net/papa/clip_image010.jpg"],"cut":[0,0,1,1],"cap":"A family at the tuna festival on Favignana. Ernandes family memoir","whole":1},
 couple:{"src":["https://www.ernandes.net/papa/clip_image004.jpg"],"cut":[0,0,1,1],"cap":"Domenico Ernandes and Francesca Arpaia, Maria’s great-grandparents","whole":1,"fam":1},
 fchurch:{"src":["https://www.ernandes.net/papa/clip_image008.jpg"],"cut":[0,0,1,1],"cap":"The church on Favignana where they married. Ernandes family memoir","whole":1},
 house:{"src":["https://www.ernandes.net/papa/clip_image014.jpg"],"cut":[0,0,1,1],"cap":"The Ernandes home and workshop on Via Paradiso, Favignana. Ernandes family memoir","whole":1},
 concetta:{"src":["https://www.ernandes.net/papa/clip_image021.jpg"],"cut":[0,0,1,1],"cap":"Francesca with her daughter Concetta","whole":1,"fam":1},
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
 franca:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/franca1.jpg"],"cut":[0,0,1,1],"cap":"Franca, Rita’s sister and Johnny’s wife","whole":1,"fam":1},
 mimma:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/mimma1.jpg"],"cut":[0,0,1,1],"cap":"Mimma Ferrante, Rita’s sister","whole":1,"fam":1},
 glodock:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19400/8d19425v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d19000/8d19400/8d19425r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"Fishing boats in Gloucester harbor, 1943, by Gordon Parks. Library of Congress"},
 postcard:{"src":["https://tile.loc.gov/storage-services/service/pnp/pcrd/1a00000/1a06000/1a06100/1a06129v.jpg","https://tile.loc.gov/storage-services/service/pnp/pcrd/1a00000/1a06000/1a06100/1a06129r.jpg"],"cut":[0.02,0.02,0.96,0.94],"cap":"Gloucester harbor, on an old postcard. Library of Congress"},
 gloucester:{"src":["https://tile.loc.gov/storage-services/service/pnp/det/4a00000/4a06000/4a06900/4a06957v.jpg","https://tile.loc.gov/storage-services/service/pnp/det/4a00000/4a06000/4a06900/4a06957r.jpg"],"cut":[0.03,0.04,0.94,0.9],"cap":"Gloucester, Detroit Publishing Company. Library of Congress"},
 messina:{"src":["https://api.nga.gov/iiif/edc2237a-36a1-471e-aac0-73465c96cfbe/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/edc2237a-36a1-471e-aac0-73465c96cfbe/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The coast of Sicily near Messina, 1842, by Charles Rémond. National Gallery of Art"},
 a1:{"src":["https://www.ernandes.net/papa/clip_image025.jpg"],"cut":[0,0,1,1],"cap":"Peppino and Francesca Salmeri engaged, 1937","whole":1,"fam":1},
 a2:{"src":["https://www.ernandes.net/papa/clip_image029.jpg"],"cut":[0,0,1,1],"cap":"Peppino with his baby son Domenico, Tripoli, 1949","whole":1,"fam":1},
 a3:{"src":["https://www.ernandes.net/papa/clip_image037.jpg"],"cut":[0,0,1,1],"cap":"Peppino and Francesca at their window, Tripoli, 1949","whole":1,"fam":1},
 a4:{"src":["https://www.ernandes.net/papa/clip_image041.jpg"],"cut":[0,0,1,1],"cap":"Peppino and Domenico out walking, Tripoli, 1955","whole":1,"fam":1},
 a5:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/domenicoferrante.jpg"],"cut":[0,0,1,1],"cap":"Domenico Ferrante, Rita’s brother","whole":1,"fam":1},
 a6:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/luciana2.jpg"],"cut":[0,0,1,1],"cap":"Luciana, Domenico’s wife","whole":1,"fam":1},
 a7:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/gaetano1.jpg"],"cut":[0,0,1,1],"cap":"Gaetano Onorio, Mimma’s husband","whole":1,"fam":1},
 varni:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg/1280px-La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg","https://upload.wikimedia.org/wikipedia/commons/8/8a/La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg"],"cut":[0,0,1,1],"cap":"The tuna catch at Favignana, 1800s, by Antonio Varni. Wikimedia Commons"},
 favtuna:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/La_pesca_del_tonno_all%E2%80%99isola_Favignana.jpg/960px-La_pesca_del_tonno_all%E2%80%99isola_Favignana.jpg","https://upload.wikimedia.org/wikipedia/commons/2/2c/La_pesca_del_tonno_all%E2%80%99isola_Favignana.jpg"],"cut":[0,0,1,1],"cap":"Fishing for tuna at Favignana. Wikimedia Commons","whole":1},
 chiaia:{"src":["https://api.nga.gov/iiif/41562d69-021d-4781-bc75-81afc14c0efc/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/41562d69-021d-4781-bc75-81afc14c0efc/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The shore at Naples, about 1863, by Colonel Stuart Wortley. National Gallery of Art"},
 prison:{"src":["https://api.nga.gov/iiif/58ef4595-e608-4620-9d1b-768a9e948a95/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/58ef4595-e608-4620-9d1b-768a9e948a95/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"An imaginary prison, 1750s, by Giovanni Battista Piranesi. National Gallery of Art"},
 moon:{"src":["https://api.nga.gov/iiif/372938c9-5631-4591-a485-fafef0780bb7/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/372938c9-5631-4591-a485-fafef0780bb7/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Moonlight, 1772, by Claude-Joseph Vernet. National Gallery of Art","at":[0.5,0.45]},
 agostina:{"src":["https://api.nga.gov/iiif/d46d5175-9925-4dbe-b36f-d21c28bd2260/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/d46d5175-9925-4dbe-b36f-d21c28bd2260/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"An Italian woman, 1866, by Camille Corot. National Gallery of Art","at":[0.5,0.25]},
 shoe:{"src":["https://images.nypl.org/index.php?id=825618&t=q","https://images.nypl.org/index.php?id=825618&t=g","https://images.nypl.org/index.php?id=825618&t=w"],"cut":[0,0,1,1],"cap":"An old-time shoemaker, 1885. New York Public Library","whole":1},
 cobbler:{"src":["https://api.nga.gov/iiif/4507385d-66f1-4e1f-b57f-e1ec7442dba2/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/4507385d-66f1-4e1f-b57f-e1ec7442dba2/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"A shoemaker’s shop, 1600s, by Abraham Bosse. National Gallery of Art"},
 nightfish:{"src":["https://api.nga.gov/iiif/c1fc473c-cbad-4810-bb6a-9956278acad0/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/c1fc473c-cbad-4810-bb6a-9956278acad0/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"Fishing at night, about 1600, by Aegidius Sadeler. National Gallery of Art"},
 syracuse:{"src":["https://api.nga.gov/iiif/b099d550-3b7c-445d-b1c7-560bcb5c6084/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/b099d550-3b7c-445d-b1c7-560bcb5c6084/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The ancient theater at Syracuse, 1865, by Paul Berthier. National Gallery of Art"},
 malta:{"src":["https://api.nga.gov/iiif/93887ba9-f904-4faf-915b-159da4a15fba/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/93887ba9-f904-4faf-915b-159da4a15fba/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The harbor at Malta, 1856, by James Robertson. National Gallery of Art"},
 forge:{"src":["https://api.nga.gov/iiif/2435bdbb-65e4-4668-84d0-11f21609a02c/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/2435bdbb-65e4-4668-84d0-11f21609a02c/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"A man at a forge, 1700s, by François Boucher. National Gallery of Art","at":[0.5,0.4]},
 craftsman:{"src":["https://tile.loc.gov/storage-services/service/pnp/fsa/8d31000/8d31200/8d31207v.jpg","https://tile.loc.gov/storage-services/service/pnp/fsa/8d31000/8d31200/8d31207r.jpg"],"cut":[0.03,0.03,0.94,0.94],"cap":"A craftsman in Tripoli, 1943, by Nick Parrino. Library of Congress"},
 favport:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Favignana_porto.jpg/1280px-Favignana_porto.jpg","https://upload.wikimedia.org/wikipedia/commons/d/d0/Favignana_porto.jpg"],"cut":[0,0,1,1],"cap":"The harbor at Favignana. Photo: Dedda71, Wikimedia Commons"},
 banks:{"src":["https://images.nypl.org/index.php?id=74272&t=q","https://images.nypl.org/index.php?id=74272&t=g","https://images.nypl.org/index.php?id=74272&t=w"],"cut":[0.04,0.05,0.92,0.8],"cap":"Off for the fishing banks, Gloucester, 1910s. New York Public Library"},
 trapani2:{"src":["https://api.nga.gov/iiif/793cce4a-0b9c-4c18-96e4-8327c6475eee/full/!1800,1800/0/default.jpg","https://api.nga.gov/iiif/793cce4a-0b9c-4c18-96e4-8327c6475eee/full/!1024,1024/0/default.jpg"],"cut":[0.01,0.01,0.98,0.98],"cap":"The coast near Trapani, facing Favignana, 1820s, by Louise-Joséphine Sarazin de Belmont. National Gallery of Art","at":[0.25,0.5]},
 varni2:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg/1280px-La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg","https://upload.wikimedia.org/wikipedia/commons/8/8a/La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg"],"cut":[0,0,1,1],"cap":"The tuna catch at Favignana, 1800s, by Antonio Varni. Wikimedia Commons","at":[0.25,0.5]},
 varni3:{"src":["https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg/1280px-La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg","https://upload.wikimedia.org/wikipedia/commons/8/8a/La_tonnara_di_Favignana_in_un_dipinto_di_Antonio_Varni.jpg"],"cut":[0,0,1,1],"cap":"The tuna catch at Favignana, 1800s, by Antonio Varni. Wikimedia Commons","at":[0.8,0.5]},
 square2:{"src":["https://www.ernandes.net/papa/clip_image012.jpg"],"cut":[0,0,1,1],"cap":"The main square of Favignana, 1895. Ernandes family memoir","whole":1},
 square3:{"src":["https://www.ernandes.net/papa/clip_image012.jpg"],"cut":[0,0,1,1],"cap":"The main square of Favignana, 1895. Ernandes family memoir","whole":1},
 house2:{"src":["https://www.ernandes.net/papa/clip_image014.jpg"],"cut":[0,0,1,1],"cap":"The Ernandes home and workshop on Via Paradiso, Favignana. Ernandes family memoir","whole":1},
 festival2:{"src":["https://www.ernandes.net/papa/clip_image010.jpg"],"cut":[0,0,1,1],"cap":"A family at the tuna festival on Favignana. Ernandes family memoir","whole":1},
 couple2:{"src":["https://www.ernandes.net/papa/clip_image004.jpg"],"cut":[0,0,1,1],"cap":"Domenico Ernandes and Francesca Arpaia, Maria’s great-grandparents","whole":1,"fam":1},
 concetta2:{"src":["https://www.ernandes.net/papa/clip_image021.jpg"],"cut":[0,0,1,1],"cap":"Francesca with her daughter Concetta","whole":1,"fam":1},
 orsolina2:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/orsolina1.jpg"],"cut":[0,0,1,1],"cap":"Orsolina","whole":1,"fam":1},
 gabriele2:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/gabriele1.jpg"],"cut":[0,0,1,1],"cap":"Gabriele Ferrante","whole":1,"fam":1},
 seafront2:{"src":["https://www.ernandes.net/papa/clip_image017.jpg"],"cut":[0,0,1,1],"cap":"The Tripoli seafront in the 1930s. Ernandes family memoir","whole":1},
 rita2:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/rita1.jpg"],"cut":[0,0,1,1],"cap":"Rita Ferrante, Maria’s mother","whole":1,"fam":1},
 rita3:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/rita1.jpg"],"cut":[0,0,1,1],"cap":"Rita Ferrante, Maria’s mother","whole":1,"fam":1},
 mario2:{"src":["https://www.ernandes.net/ricordi/rionelido/ferrante/mario1.jpg"],"cut":[0,0,1,1],"cap":"Mario Peritore, Maria’s father","whole":1,"fam":1},
 castle2:{"src":["https://www.ernandes.net/papa/clip_image049.jpg"],"cut":[0,0,1,1],"cap":"The waterfront in Tripoli, with the castle in the distance. Ernandes family memoir","whole":1}
};
var maps={
 m_fav:{"box":[11,36.9,16,41.4],"land":["sicily"],"names":[["Sicily",14.2,37.45,22],["Tyrrhenian Sea",12.6,39.7,20]],"ways":[{"way":[[14.25,40.84],[13.7,40.2],[12.6,39],[12.33,37.93]],"from":[3,0.3],"time":3.4,"ink":"blue"}],"dots":[{"at":[14.25,40.84],"text":"Naples","side":"t","ink":"blue"},{"at":[12.33,37.93],"text":"Favignana","side":"b","from":[3,2.4],"ink":"blue"}]},
 m_trip:{"box":[9.6,32.3,17.4,38.7],"land":["sicily"],"names":[["Sicily",14.2,37.6,18],["Mediterranean|Sea",16.4,35.3,18],["Libya",14.6,31.6,20]],"dots":[{"at":[12.33,37.93],"text":"Favignana","side":"l","ink":"blue"},{"at":[13.19,32.89],"text":"Tripoli","side":"b","from":[2,1.8],"ink":"blue"}]},
 m_syr:{"box":[9.6,32.3,17.4,38.7],"land":["sicily"],"names":[["Sicily",14.2,37.6,18],["Mediterranean|Sea",16.4,35.3,18],["Libya",14.6,31.6,20]],"ways":[{"way":[[15.29,37.06],[15.6,36.4],[15.1,34.9],[13.9,33.5],[13.19,32.89]],"from":[2,2],"time":4.4,"ink":"blue"}],"dots":[{"at":[15.29,37.06],"text":"Syracuse","side":"l","ink":"blue"},{"at":[13.19,32.89],"text":"Tripoli","side":"b","ink":"blue"}]},
 m_back:{"box":[9.6,32.3,17.4,38.7],"land":["sicily"],"names":[["Sicily",14.2,37.45,18],["Mediterranean|Sea",16.4,35.3,18],["Libya",14.6,31.6,20]],"ways":[{"way":[[13.19,32.89],[12.9,33.9],[12.3,35.4],[12.2,37.2],[12.33,37.93]],"from":[1,0.6],"time":4.6,"ink":"blue"}],"dots":[{"at":[12.33,37.93],"text":"Favignana","side":"l","ink":"blue"},{"at":[13.19,32.89],"text":"Tripoli","side":"b","ink":"blue"}]},
 m_lic:{"box":[9.6,32.3,17.4,38.7],"land":["sicily"],"names":[["Sicily",14.2,37.7,18],["Mediterranean|Sea",16.4,35.3,18],["Libya",14.6,31.6,20]],"dots":[{"at":[13.94,37.1],"text":"Licata","side":"b","ink":"blue"},{"at":[13.19,32.89],"text":"Tripoli","side":"b","ink":"blue","from":[3,0.4]}]},
 m_glo:{"box":[-76,27,18,49],"land":["atlantic"],"names":[["Atlantic Ocean",-38,30.5,24]],"ways":[{"way":[[13.19,32.89],[11.8,35.4],[8,37.8],[1,36.7],[-5.6,35.9],[-14,34.8],[-35,36.5],[-57,40.2],[-70.662,42.616]],"from":[3,0.4],"time":5,"ink":"blue"}],"dots":[{"at":[13.19,32.89],"text":"Tripoli","side":"b","size":17,"ink":"blue"},{"at":[-70.662,42.616],"text":"Gloucester","side":"t","size":19,"ink":"blue"}]},
 m_count:{"box":[9.4,32.3,17.4,41.4],"land":["sicily"],"names":[["Sicily",14.2,37.6,16],["Libya",14.6,31.7,18]],"ways":[{"way":[[14.25,40.84],[13.7,40.2],[12.6,39],[12.33,37.93]],"from":[1,0.3],"time":3,"ink":"blue"},{"way":[[12.51,38.02],[12.43,38],[12.33,37.93]],"from":[2,0.4],"time":1.6},{"way":[[12.33,37.93],[12.2,37.2],[12.3,35.4],[12.9,33.9],[13.19,32.89]],"from":[3,1.6],"time":3.4,"ink":"blue"},{"way":[[15.29,37.06],[15.6,36.4],[15.1,34.9],[13.9,33.5],[13.19,32.89]],"from":[4,0.3],"time":3}],"dots":[{"at":[14.25,40.84],"text":"Naples","side":"r","from":[1,0],"ink":"blue"},{"at":[12.33,37.93],"text":"Favignana","side":"l","from":[1,1.6],"ink":"blue"},{"at":[12.51,38.02],"text":"Trapani","side":"t","from":[2,0]},{"at":[13.19,32.89],"text":"Tripoli","side":"b","from":[3,2.6],"ink":"blue"},{"at":[15.29,37.06],"text":"Syracuse","side":"r","from":[4,0]}]},
 m_glo2:{"box":[-76,27,18,49],"land":["atlantic"],"names":[["Atlantic Ocean",-38,30.5,24]],"ways":[{"way":[[13.19,32.89],[11.8,35.4],[8,37.8],[1,36.7],[-5.6,35.9],[-14,34.8],[-35,36.5],[-57,40.2],[-70.662,42.616]],"from":[5,1],"time":5,"ink":"blue"}],"dots":[{"at":[13.19,32.89],"text":"Tripoli","side":"b","size":17,"ink":"blue"},{"at":[-70.662,42.616],"text":"Gloucester","side":"t","size":19,"from":[5,5],"ink":"blue"}]},
 m_home:{"box":[-76,28,18,49],"land":["atlantic"],"names":[["Atlantic Ocean",-38,30.5,24]],"ways":[{"way":[[13.53,38.08],[10,38.3],[3,37.3],[-5.6,35.95],[-12,36],[-32,38.5],[-55,41],[-70.662,42.616]],"from":[0,0.2],"time":5},{"way":[[13.19,32.89],[11.8,35.4],[8,37.8],[1,36.7],[-5.6,35.9],[-14,34.8],[-35,36.5],[-57,40.2],[-70.662,42.616]],"from":[0,0.5],"time":5,"ink":"blue"}],"dots":[{"at":[13.53,38.08],"text":"Porticello","side":"t","size":17},{"at":[13.19,32.89],"text":"Tripoli","side":"b","size":17,"ink":"blue"},{"at":[-70.662,42.616],"text":"Gloucester","side":"t","size":19}]}
};
var docs={

};
var walls={
 w_four:{"back":"seafront","items":[["mimma","Mimma","",[1,2.6]],["rita","Rita","",[1,3.4]],["a5","Domenico","",[1,4.2]],["franca","Franca","",[1,5]]]}
};
var film={scenes:scenes,art:art,pics:pics,maps:maps,docs:docs,walls:walls,side:{"d":"","m":"","b":""},line:[[1840,2],[1890,20],[1920,44],[1950,66],[1970,80],[2026,98]]};
if(typeof module!=='undefined')module.exports=film;else window.FamilyFilm=film;
})();
