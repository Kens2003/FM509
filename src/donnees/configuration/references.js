/**
 * Références du 27 décembre 2026, fixées par le cahier des charges « Fusion intelligente » : elles l'emportent sur les
 * repères plus anciens de calibrage.js. La valeur écrite compte, jamais le rang. Ce sont des choix du jeu, pas des
 * chiffres publiés. Elles ne servent qu'au départ d'une nouvelle carrière : une sauvegarde garde ses propres valeurs.
 */
export const DATE_REFERENCES = '2026-12-27';

/** MOY sur 100. Elle reste calculée : ce sont les attributs du joueur qui sont déplacés, selon son profil. */
export const MOY_REFERENCE = {
  P00005624: 96, // Harry Kane
  P00000502: 95, // Erling Haaland
  P00001937: 94, // Kylian Mbappé
  P00001604: 96, // Lamine Yamal
  P00003083: 91, // Khvicha Kvaratskhelia
  P00003086: 95, // Ousmane Dembélé
  P00005628: 89, // Michael Olise
  P00001934: 92, // Vinícius Júnior
  P00003079: 92, // Achraf Hakimi
  P00003095: 91, // Nuno Mendes
  P00000467: 86, // Florian Wirtz
  P00005625: 88, // Jamal Musiala
  P00003102: 92, // João Neves
  P00001932: 90, // Jude Bellingham
  P00001605: 96, // Raphinha
  P00001610: 93, // Rodri
  P00000464: 89, // Virgil van Dijk
  P00003091: 95, // Vitinha
  P00003101: 91, // Willian Pacho
  P00000007: 91, // Bukayo Saka
  P00000187: 89, // Cole Palmer
  P00000001: 89, // David Raya
  P00000022: 91, // Declan Rice
  P00003089: 89, // Désiré Doué
  P00001935: 87, // Federico Valverde
  P00000006: 90, // Gabriel Magalhães
  P00000496: 87, // Gianluigi Donnarumma
  P00003081: 90, // Marquinhos
  P00001928: 88, // Thibaut Courtois
  P00000002: 91, // William Saliba
  P00004037: 88, // Alessandro Bastoni
  P00000461: 87, // Alisson Becker
  P00000536: 88, // Bruno Fernandes
  P00005618: 87, // Dayot Upamecano
  P00005621: 89, // Joshua Kimmich
  P00005627: 88, // Luis Díaz
  P00001599: 88, // Pau Cubarsí
  P00001602: 90, // Pedri
  P00000517: 87, // Phil Foden
  P00000497: 87, // Rúben Dias
  P00000469: 86, // Alexander Isak
  P00000470: 86, // Alexis Mac Allister
  P00001941: 84, // Aurélien Tchouaméni
  P00000021: 87, // Bruno Guimarães
  P00000468: 86, // Dominik Szoboszlai
  P00000179: 88, // Emiliano Martínez
  P00003084: 90, // Fabián Ruiz
  P00004034: 86, // Federico Dimarco
  P00001576: 88, // Jan Oblak
  P00001595: 91, // Joan Garcia
  P00000186: 85, // João Pedro
  P00005620: 86, // Jonathan Tah
  P00001582: 88, // Julián Alvarez
  P00004021: 87, // Lautaro Martínez
  P00004020: 85, // Marcus Thuram
  P00000008: 89, // Martin Ødegaard
  P00000538: 85, // Matheus Cunha
  P00003099: 92, // Matvey Safonov
  P00004158: 86, // Mike Maignan
  P00000196: 84, // Moisés Caicedo
  P00004029: 87, // Nicolò Barella
  P00000503: 86, // Rayan Cherki
  P00000483: 84, // Ryan Gravenberch
  P00004155: 86, // Adrien Rabiot
  P00005639: 85, // Aleksandar Pavlović
  P00001585: 87, // Álex Grimaldo
  P00001611: 87, // Anthony Gordon
  P00001942: 88, // Arda Güler
  P00000546: 84, // Bryan Mbeumo
  P00001584: 86, // Cristian Romero
  P00001614: 89, // Dani Olmo
  P00000009: 86, // Eberechi Eze
  P00001930: 85, // Éder Militão
  P00000506: 87, // Enzo Fernández
  P00001601: 89, // Fermín López
  P00001615: 87, // Frenkie de Jong
  P00004047: 86, // Gleison Bremer
  P00004026: 85, // Hakan Çalhanoğlu
  P00000476: 86, // Hugo Ekitike
  P00000504: 87, // Jérémy Doku
  P00000010: 87, // Jurriën Timber
  P00004054: 85, // Kenan Yıldız
  P00001944: 86, // Marc Cucurella
  P00000499: 85, // Marc Guéhi
  P00000020: 84, // Martín Zubimendi
  P00004315: 85, // Mile Svilar
  P00005261: 85, // Nico Schlotterbeck
  P00001539: 85, // Nico Williams
  P00001938: 87, // Rodrygo
  P00000670: 85, // Sandro Tonali
  P00004219: 84, // Scott McTominay
  P00001939: 85, // Trent Alexander-Arnold
  P00001531: 86, // Unai Simón
  P00000012: 88, // Viktor Gyökeres
  P00001575: 85, // Ademola Lookman
  P00001574: 84, // Álex Baena
  P00005629: 87, // Alphonso Davies
  P00005715: 85, // Angelo Stiller
  P00000515: 84, // Antoine Semenyo
  P00001949: 85, // Antonio Rüdiger
  P00000143: 85, // Bart Verbruggen
  P00001947: 85, // Bernardo Silva
  P00000480: 86, // Bradley Barcola
  P00001948: 85, // Brahim Díaz
  P00004154: 85, // Christian Pulisic
  P00001931: 85, // Dean Huijsen
  P00001933: 86, // Eduardo Camavinga
  P00000498: 85, // Elliot Anderson
  P00000013: 87, // Ezri Konsa
  P00005259: 85, // Gregor Kobel
  P00001943: 87, // Ibrahima Konaté
  P00001578: 84, // Jonathan David
  P00000305: 85, // Jordan Pickford
  P00000509: 86, // Joško Gvardiol
  P00001617: 88, // Jules Koundé
  P00005633: 84, // Konrad Laimer
  P00000534: 84, // Lisandro Martínez
  P00001577: 84, // Marcos Llorente
  P00000681: 85, // Micky van de Ven
  P00001964: 86, // Mikel Oyarzabal
  P00000190: 86, // Morgan Rogers
  P00000185: 85, // Pedro Neto
  P00000676: 85, // Pedro Porro
  P00000195: 86, // Reece James
  P00000019: 87, // Riccardo Calafiori
  P00000482: 86, // Ronald Araújo
  P00005265: 87, // Serhou Guirassy
  P00000662: 86, // Xavi Simons
  P00001597: 88, // Alejandro Balde
  P00004216: 84, // Alessandro Buongiorno
  P00001945: 84, // Álvaro Carreras
  P00000543: 83, // Amad Diallo
  P00000033: 84, // Boubacar Kamara
  P00000014: 84, // Christos Tzolis
  P00005497: 84, // David Raum
  P00000273: 84, // Dean Henderson
  P00005730: 84, // Deniz Undav
  P00004298: 84, // Donyell Malen
  P00001936: 85, // Endrick
  P00000206: 84, // Estêvão
  P00004295: 84, // Evan Ndicka
  P00001600: 86, // Gavi
  P00001923: 86, // Isco
  P00000283: 84, // Jean-Philippe Mateta
  P00000481: 86, // Jeremie Frimpong
  P00000017: 84, // Kai Havertz
  P00000147: 84, // Kaoru Mitoma
  P00004220: 85, // Kevin De Bruyne
  P00000542: 84, // Leny Yoro
  P00000184: 84, // Levi Colwill
  P00003087: 87, // Maghnes Akliouche
  P00004300: 85, // Manu Koné
  P00000183: 84, // Maxence Lacroix
  P00000016: 84, // Mikel Merino
  P00000466: 84, // Milos Kerkez
  P00003884: 84, // Moise Kean
  P00000600: 84, // Morgan Gibbs-White
  P00000513: 84, // Nico O'Reilly
  P00001537: 84, // Oihan Sancet
  P00001572: 84, // Pablo Barrios
  P00005527: 86, // Patrik Schick
  P00005622: 86, // Serge Gnabry
  P00004052: 85, // Teun Koopmeiners
  P00005260: 84, // Waldemar Anton
  P00000545: 85, // Youri Tielemans
  P00000516: 83, // Abdukodir Khusanov
  P00000287: 83, // Adam Wharton
  P00005535: 84, // Aleix García
  P00004063: 83, // Andrea Cambiaso
  P00000004: 83, // Ben White
  P00004031: 83, // Benjamin Pavard
  P00000552: 85, // Benjamin Šeško
  P00000630: 83, // Brian Brobbey
  P00000104: 83, // Caoimhín Kelleher
  P00000547: 83, // Carlos Baleba
  P00005498: 83, // Castello Lukeba
  P00000474: 84, // Cody Gakpo
  P00001532: 83, // Daniel Vivian
  P00001951: 84, // Denzel Dumfries
  P00000530: 84, // Diogo Dalot
  P00000673: 83, // Dominic Solanke
  P00000073: 83, // Đorđe Petrović
  P00004056: 83, // Douglas Luiz
  P00001618: 85, // Eric Garcia
  P00000472: 84, // Federico Chiesa
  P00000160: 83, // Ferdi Kadıoğlu
  P00003085: 88, // Ferran Torres
  P00002990: 84, // Folarin Balogun
  P00002041: 83, // Georges Mikautadze
  P00004229: 83, // Giovanni Di Lorenzo
  P00001583: 83, // Giuliano Simeone
  P00004153: 84, // Gonçalo Ramos
  P00000648: 83, // Granit Xhaka
  P00000686: 83, // Guglielmo Vicario
  P00000111: 83, // Igor Thiago
  P00005634: 85, // Ismael Saibari
  P00000277: 83, // Ismaïla Sarr
  P00005274: 83, // Joey Veerman
  P00005327: 83, // Jonathan Burkardt
  P00001608: 87, // Karim Adeyemi
  P00004062: 83, // Khéphren Thuram
  P00005619: 85, // Kim Min-jae
  P00000044: 83, // Leon Goretzka
  P00004296: 83, // Lorenzo Pellegrini
  P00003097: 88, // Lucas Chevalier
  P00003092: 88, // Lucas Hernandez
  P00004022: 83, // Luis Henrique
  P00000572: 83, // Malick Thiaw
  P00000197: 84, // Malo Gusto
  P00004030: 83, // Manuel Akanji
  P00004049: 83, // Manuel Locatelli
  P00005617: 83, // Manuel Neuer
  P00000537: 86, // Marcus Rashford
  P00000510: 83, // Matheus Nunes
  P00004301: 83, // Matías Soulé
  P00005716: 83, // Maximilian Mittelstädt
  P00000205: 83, // Mike Penders
  P00000123: 83, // Mikkel Damsgaard
  P00000674: 83, // Mohammed Kudus
  P00001586: 83, // Morten Hjulmand
  P00005557: 83, // Nadiem Amiri
  P00000587: 83, // Nick Woltemade
  P00000566: 83, // Nico González
  P00000035: 84, // Nicolas Jackson
  P00004238: 83, // Noa Lang
  P00000445: 83, // Noah Okafor
  P00000145: 83, // Pascal Struijk
  P00004303: 84, // Paulo Dybala
  P00000005: 83, // Piero Hincapié
  P00004059: 83, // Pierre Kalulu
  P00004053: 83, // Randal Kolo Muani
  P00004226: 84, // Rasmus Højlund
  P00000507: 83, // Rayan Aït-Nouri
  P00002044: 83, // Renato Veiga
  P00005522: 83, // Robert Andrich
  P00000212: 83, // Robert Sánchez
  P00001587: 83, // Robin Le Normand
  P00000642: 83, // Robin Roefs
  P00004375: 83, // Rolando Mandragora
  P00005631: 83, // Sacha Boey
  P00000564: 83, // Sven Botman
  P00000562: 83, // Tino Livramento
  P00003885: 83, // Trevoh Chalobah
  P00000084: 83, // Tyler Adams
  P00000477: 83, // Víctor Muñoz
  P00003098: 86, // Warren Zaïre-Emery
  P00000181: 83, // Wesley Fofana
  P00003880: 83, // Yan Couto
  P00001952: 86, // Yan Diomande
  /* Como : fiches relevées d'un à deux points face aux clubs italiens classés de la 3e à la 7e place. Les titulaires
     qui ont porté sa montée étaient notés comme des joueurs de milieu de tableau ; forces et faiblesses gardées. */
  P00003870: 87, // Nico Paz
  P00003865: 83, // Máximo Perrone
  P00003877: 82, // Martin Baturina
  P00003861: 82, // Jean Butez
  P00003867: 82, // Lucas Da Cunha
  P00003868: 81, // Maxence Caqueret
  P00003869: 81, // Anastasios Douvikas
  P00003871: 82, // Assane Diao
  P00003863: 80, // Álex Valle
  P00003864: 81, // Jacobo Ramón
  P00003875: 79, // Jesús Rodríguez
  P00003883: 78, // Jayden Addai
  P00003881: 78, // Ivan Smolčić
};

/** Finition sur 100 : attribut fixé, le reste du profil s'ajuste autour. */
export const FINITION_REFERENCE = {
  P00000504: 72, // Jérémy Doku : très rapide et dribbleur, mais pas un finisseur
  P00005628: 89, // Michael Olise
  P00000502: 98, // Erling Haaland
  P00005624: 98, // Harry Kane
  P00005327: 88, // Jonathan Burkardt
  P00001937: 97, // Kylian Mbappé
  P00004021: 89, // Lautaro Martínez
  P00001605: 98, // Raphinha
  P00000469: 92, // Alexander Isak
  P00001604: 95, // Lamine Yamal
  P00003884: 87, // Moise Kean
  P00003086: 91, // Ousmane Dembélé
  P00003745: 88, // Gianluca Scamacca
  P00001932: 89, // Jude Bellingham
  P00001582: 90, // Julián Alvarez
  P00005627: 87, // Luis Díaz
  P00000480: 85, // Bradley Barcola
  P00000187: 90, // Cole Palmer
  P00005730: 90, // Deniz Undav
  P00000093: 87, // Eli Junior Kroupi
  P00000476: 88, // Hugo Ekitike
  P00003870: 70, // Nico Paz : un créateur, pas un finisseur
  P00004053: 70, // Randal Kolo Muani : vitesse et appels intacts, mais il rate beaucoup
  P00001611: 78, // Anthony Gordon : percute et centre plus qu'il ne conclut
};

/** Penaltys sur 100 : attribut fixé. Sous la barre, le joueur n'est plus le tireur désigné d'office. */
export const PENALTYS_REFERENCE = {
  P00003870: 74, // Nico Paz : 6 de ses 15 buts simulés venaient de là
};

/**
 * Corrections reprises une fois par les carrières déjà commencées, dont les notes sont enregistrées dans la sauvegarde :
 * la note ne peut pas y dépasser le plafond au moment de la reprise ; la progression reprend ensuite normalement.
 */
export const RETOUCHES = [
  { id: 'paz-finition', joueur: 'P00003870', plafonds: { finition: 70, penaltys: 74 } },
  { id: 'kolo-finition', joueur: 'P00004053', plafonds: { finition: 70 } },
  { id: 'gordon-finition', joueur: 'P00001611', plafonds: { finition: 78 } },
];

/**
 * Rôle d'un joueur dans les attaques de son équipe : part des occasions qu'il se crée (`but`) et qu'il offre (`passe`), par
 * rapport à un joueur du même poste et des mêmes notes. Les buts de l'équipe ne changent pas : les occasions passent aux
 * autres. Lu à chaque match, donc valable aussi dans une ancienne carrière, sans toucher à ses notes.
 */
export const ROLE_OFFENSIF = {
  P00000502: { but: 1.6, passe: 1 }, // Erling Haaland : toute l'équipe le cherche
  P00001932: { but: 0.69, passe: 0.53 }, // Jude Bellingham : il organise et récupère davantage
  P00001942: { but: 0.9, passe: 1.6 }, // Arda Güler : le créateur du Real Madrid
  P00001611: { but: 0.8, passe: 1 }, // Anthony Gordon
  P00004053: { but: 0.55, passe: 1 }, // Randal Kolo Muani
};

/** Dribble fixé pour les profils que leur finition ne doit pas résumer. */
export const DRIBBLE_REFERENCE = {
  P00000504: 93, // Jérémy Doku
};

/** Vitesse sur 100 : attribut fixé. L'accélération, l'agilité et l'endurance gardent leur propre note. */
export const VITESSE_REFERENCE = {
  P00000504: 95, // Jérémy Doku
  P00003083: 98, // Khvicha Kvaratskhelia
  P00001937: 96, // Kylian Mbappé
  P00001604: 99, // Lamine Yamal
  P00000007: 98, // Bukayo Saka
  P00000502: 97, // Erling Haaland
  P00000206: 97, // Estêvão
  P00003079: 96, // Achraf Hakimi
  P00003095: 96, // Nuno Mendes
  P00001539: 95, // Nico Williams
  P00000014: 92, // Christos Tzolis
  P00003085: 88, // Ferran Torres
  P00001912: 88, // Fran García
  P00005627: 98, // Luis Díaz
  P00000445: 93, // Noah Okafor
  P00003086: 98, // Ousmane Dembélé
  P00001934: 95, // Vinícius Júnior
  P00001611: 92, // Anthony Gordon
  P00002873: 84, // Ethan Mbappé
  P00000186: 90, // João Pedro
  P00000147: 94, // Kaoru Mitoma
};

/**
 * Tous les autres : au-delà de `seuil`, l'attribut est resserré pour rester sous les références, sans changer l'ordre
 * entre eux.
 */
export const RESSERRER = {
  finition: { seuil: 82, part: 0.3 },
  vitesse: { seuil: 84, part: 0.45 },
};

/** Valeur de marché au départ, en millions d'euros. Les trente premières du jeu y figurent toutes. */
export const VALEUR_REFERENCE = {
  P00001604: 300, // Lamine Yamal
  P00001934: 288, // Vinícius Júnior
  P00000187: 265, // Cole Palmer
  P00005628: 340, // Michael Olise
  P00001602: 201, // Pedri
  P00001932: 226, // Jude Bellingham
  P00005625: 170, // Jamal Musiala
  P00001937: 488, // Kylian Mbappé
  P00000513: 112, // Nico O'Reilly
  P00000467: 111, // Florian Wirtz
  P00003089: 110, // Désiré Doué
  P00000503: 109, // Rayan Cherki
  P00001601: 148, // Fermín López
  P00000515: 106, // Antoine Semenyo
  P00003085: 96, // Ferran Torres
  P00001952: 185, // Yan Diomande
  P00001608: 103, // Karim Adeyemi
  P00001599: 162, // Pau Cubarsí
  P00000007: 199.4, // Bukayo Saka
  P00000161: 98.9, // Diego Gómez
  P00001942: 95.9, // Arda Güler
  P00003086: 145.4, // Ousmane Dembélé
  P00001605: 95.2, // Raphinha
  P00000483: 92.4, // Ryan Gravenberch
  P00000480: 290, // Bradley Barcola
  P00000172: 89.4, // Luka Vušković
  P00000111: 89.2, // Igor Thiago
  P00000012: 98.4, // Viktor Gyökeres
  P00000186: 88.2, // João Pedro
  P00005639: 87.5, // Aleksandar Pavlović
  P00001618: 87.2, // Eric Garcia
  P00003083: 186.5, // Khvicha Kvaratskhelia
  P00000022: 86.2, // Declan Rice
  P00000002: 84.9, // William Saliba
  P00001611: 84, // Anthony Gordon
  P00003870: 123.8, // Nico Paz
  P00000015: 83.3, // Noni Madueke
  P00004021: 83.1, // Lautaro Martínez
  P00000040: 82.4, // Ibrahim Mbaye
  P00001616: 82.2, // Marc Bernal
  P00000093: 81.9, // Eli Junior Kroupi
  P00001600: 81.8, // Gavi
  P00000468: 80.8, // Dominik Szoboszlai
  P00000517: 79.4, // Phil Foden
  P00000587: 79, // Nick Woltemade
  P00004312: 77.6, // Rodrigo Mora
  P00005618: 77.4, // Dayot Upamecano
  P00000190: 77, // Morgan Rogers
  P00004036: 76.6, // Pio Esposito
  P00000506: 145.9, // Enzo Fernández
  /* trente premières valeurs figées telles quelles : une note corrigée ne les déplace pas */
  P00000502: 156,
  P00003091: 106,
  P00001935: 105,
  P00001582: 104,
  P00000504: 101,
  P00003102: 99.1,
};

/** Salaire annuel du contrat en cours au départ, en millions d'euros. */
export const SALAIRE_REFERENCE = {
  P00000502: 29.17, // Erling Haaland
  P00000006: 14.52, // Gabriel Magalhães
  P00000012: 16.47, // Viktor Gyökeres
  P00000187: 15.36, // Cole Palmer
  P00000022: 13.95, // Declan Rice
  P00000001: 9.17, // David Raya
  P00000515: 8.02, // Antoine Semenyo
  P00000002: 12.56, // William Saliba
  P00000496: 12.24, // Gianluigi Donnarumma
  P00000467: 9.19, // Florian Wirtz
  P00005628: 12.19, // Michael Olise
  P00001605: 14.19, // Raphinha
  P00001937: 35.14, // Kylian Mbappé
  P00000468: 8.78, // Dominik Szoboszlai
  P00000517: 9.78, // Phil Foden
  P00000536: 12.67, // Bruno Fernandes
  P00005624: 32.62, // Harry Kane
  P00000021: 8.52, // Bruno Guimarães
  P00000470: 8.46, // Alexis Mac Allister
  P00000007: 17.36, // Bukayo Saka
  P00000111: 9.36, // Igor Thiago
  P00001934: 24.31, // Vinícius Júnior
  P00000469: 9.1, // Alexander Isak
  P00000538: 9.1, // Matheus Cunha
  P00000503: 7.05, // Rayan Cherki
  P00000464: 16.63, // Virgil van Dijk
  P00005618: 8.89, // Dayot Upamecano
  P00000481: 9.74, // Jeremie Frimpong
  P00000190: 8.74, // Morgan Rogers
  P00000483: 8.74, // Ryan Gravenberch
  P00000179: 9.53, // Emiliano Martínez
  P00000438: 8.48, // Dominic Calvert-Lewin
  P00000571: 8.48, // Harvey Barnes
  P00000009: 8.42, // Eberechi Eze
  P00000008: 12.42, // Martin Ødegaard
  P00001610: 9.42, // Rodri
  P00004021: 8.37, // Lautaro Martínez
  P00000506: 10.32, // Enzo Fernández
  P00000186: 8.32, // João Pedro
  P00000010: 8.32, // Jurriën Timber
  P00000546: 8.11, // Bryan Mbeumo
  P00000474: 8.11, // Cody Gakpo
  P00000017: 8.11, // Kai Havertz
  P00000020: 8.11, // Martín Zubimendi
  P00000513: 8.11, // Nico O'Reilly
  P00000482: 8.11, // Ronald Araújo
  P00000161: 8.06, // Diego Gómez
  P00005627: 7.96, // Luis Díaz
  P00003086: 27.9, // Ousmane Dembélé
  P00000480: 10.75, // Bradley Barcola
};

/** Budget de transferts au départ, en millions d'euros. */
export const BUDGET_REFERENCE = {
  C000100: 700, // Paris Saint-Germain
  C000060: 600, // Real Madrid
  C000177: 482.11, // Bayern Munich
  C000001: 382.74, // Arsenal
  C000015: 965.58, // Manchester City
  C000014: 414.05, // Liverpool
  C000005: 203.99, // Brighton & Hove Albion
  C000130: 183.38, // Inter Milan
  C000004: 160.61, // Brentford
  C000002: 160.13, // Aston Villa
  C000017: 1384.61, // Newcastle United
  C000006: 542.06, // Chelsea
  C000166: 160.35, // Borussia Dortmund
  C000047: 225.9, // Atlético Madrid
  C000174: 123.95, // Bayer Leverkusen
  C000048: 170, // Barcelona
  C000009: 113.6, // Everton
  C000020: 111.29, // Tottenham Hotspur
  C000173: 110.41, // RB Leipzig
  C000018: 109.3, // Nottingham Forest
  C000016: 205.18, // Manchester United
  C000138: 104.09, // Roma
  C000134: 102.82, // AC Milan
  C000046: 102.76, // Athletic Bilbao
  C000180: 100.94, // VfB Stuttgart
  C000013: 99.46, // Leeds United
  C000010: 98.77, // Fulham
  C000169: 94.5, // SC Freiburg
  C000131: 94.48, // Juventus
  C000168: 92.29, // Eintracht Frankfurt
  C000049: 90.69, // Celta Vigo
  C000132: 87.57, // Lazio
  C000062: 87.32, // Sevilla
  C000003: 85.06, // Bournemouth
  C000163: 82.67, // FC Augsburg
  C000175: 79.07, // Mainz 05
  C000064: 78.85, // Villarreal
  C000096: 75.21, // Marseille
  C000059: 72.93, // Real Betis
  C000165: 72.47, // Werder Bremen
};
