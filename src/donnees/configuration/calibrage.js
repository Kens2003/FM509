import { MOY_REFERENCE } from './references.js';

/**
 * Repères de MOY demandés pour la simulation. Ce sont des choix du jeu, pas des notes publiées. Ils déplacent les
 * attributs du joueur ; la MOY reste ensuite calculée comme pour tous les autres.
 * Les références de references.js, plus récentes, l'emportent ; ces repères-ci gardent leur valeur pour les autres joueurs
 * et pour relire les carrières commencées avec la version 2.
 * `demande` : fixé dans le cahier des charges. `complement` : ajouté pour garder un ensemble cohérent.
 */
export const VERSION_CALIBRAGE = 3;
export const REPERES_MOY = {
  demande: {
    P00001615: 86, // Frenkie de Jong
    P00001937: 95, // Kylian Mbappé
    P00000502: 95, // Erling Haaland
    P00001604: 95, // Lamine Yamal
    P00005624: 96, // Harry Kane
    P00001934: 92, // Vinícius Júnior
    P00001932: 90, // Jude Bellingham
    P00003091: 90, // Vitinha
    P00001610: 90, // Rodri
    P00001928: 89, // Thibaut Courtois
    P00001602: 88, // Pedri
    P00004021: 87, // Lautaro Martínez
    P00001582: 87, // Julián Álvarez
    P00003099: 87, // Matvey Safonov
    P00004155: 86, // Adrien Rabiot
    P00001938: 86, // Rodrygo
    P00000509: 85, // Joško Gvardiol
    P00001597: 84, // Alejandro Balde
    P00001936: 84, // Endrick
    P00003098: 83, // Warren Zaïre-Emery
    P00002963: 81, // Amine Gouiri
    P00002966: 80, // Igor Paixão
  },
  /* Revue du haut du classement du 27 décembre 2026 : des titulaires établis étaient trop bas, et de jeunes joueurs ou
     des joueurs de rotation presque au niveau des meilleurs. Le potentiel des jeunes n'est pas touché. */
  releves: {
    P00001935: 89, // Federico Valverde
    P00000536: 88, // Bruno Fernandes
    P00000497: 88, // Rúben Dias
    P00000496: 89, // Gianluigi Donnarumma
    P00000007: 89, // Bukayo Saka
    P00000021: 87, // Bruno Guimarães
    P00004037: 88, // Alessandro Bastoni
    P00004029: 87, // Nicolò Barella
    P00000196: 87, // Moisés Caicedo
    P00000461: 88, // Alisson Becker
    P00001576: 87, // Jan Oblak
    P00000469: 87, // Alexander Isak
    P00005621: 88, // Joshua Kimmich
    P00000008: 87, // Martin Ødegaard
    P00004158: 87, // Mike Maignan
    P00001539: 86, // Nico Williams
    P00000504: 86, // Jérémy Doku
    P00001939: 86, // Trent Alexander-Arnold
    P00004054: 86, // Kenan Yıldız
    P00001584: 86, // Cristian Romero
    P00000670: 86, // Sandro Tonali
    P00001947: 85, // Bernardo Silva
    P00001930: 86, // Éder Militão
    P00001949: 85, // Antonio Rüdiger
    P00004220: 84, // Kevin De Bruyne
    P00000681: 85, // Micky van de Ven
    P00001943: 85, // Ibrahima Konaté
    P00000552: 83, // Benjamin Šeško
    P00000648: 83, // Granit Xhaka
    P00000017: 84, // Kai Havertz
    P00005629: 85, // Alphonso Davies
    P00000195: 85, // Reece James
    P00005617: 83, // Manuel Neuer
    P00000545: 84, // Youri Tielemans
    P00005619: 83, // Kim Min-jae
    P00002987: 82, // Denis Zakaria
    P00004303: 83, // Paulo Dybala
    P00000674: 83, // Mohammed Kudus
    P00000534: 85, // Lisandro Martínez
    P00000185: 85, // Pedro Neto
    P00000662: 85, // Xavi Simons
    P00001941: 87, // Aurélien Tchouaméni
    P00000470: 87, // Alexis Mac Allister
    P00000002: 89, // William Saliba
    P00004049: 83, // Manuel Locatelli
    P00001570: 81, // Koke
    P00000016: 84, // Mikel Merino
  },
  abaisses: {
    P00002050: 82, // Pape Gueye
    P00000099: 81, // Rayan
    P00000664: 82, // Richarlison
    P00000107: 81, // Sepp van den Berg
    P00005496: 81, // Rocco Reitz
    P00000125: 80, // Vitaly Janelt
    P00000511: 82, // Gerónimo Rulli
    P00002054: 82, // Ayoze Pérez
    P00000500: 82, // Iliman Ndiaye
    P00000046: 82, // João Gomes
    P00000333: 81, // Gonzalo García
    P00004048: 81, // Federico Gatti
    P00000293: 82, // Chris Richards
    P00003093: 81, // Mika Godts
    P00000087: 81, // Marcus Tavernier
    P00003868: 80, // Maxence Caqueret
    P00000576: 81, // Matias Fernandez-Pardo
    P00004060: 80, // Kerim Alajbegović
    P00000109: 81, // Kevin Schade
    P00000578: 81, // Jacob Murphy
    P00000040: 80, // Ibrahim Mbaye
    P00004304: 81, // Mario Hermoso
    P00005630: 81, // Hiroki Itō
    P00001577: 85, // Marcos Llorente
    P00001600: 84, // Gavi
    P00001537: 84, // Oihan Sancet
    P00001532: 83, // Daniel Vivian
    P00003004: 81, // Ansu Fati
    P00001946: 77, // Carlos Espí
    P00000156: 79, // Charalampos Kostoulas
    P00000176: 80, // Brajan Gruda
    P00000551: 78, // Ayden Heaven
    P00004292: 79, // Devyne Rensch
    P00000420: 80, // Daizen Maeda
    P00000604: 81, // Arnaud Kalimuendo
    P00004160: 80, // Diego Moreira
    P00001753: 81, // Dani Carvajal
    P00000034: 81, // Emiliano Buendía
    P00001910: 81, // Cucho Hernández
    P00000113: 81, // Dango Ouattara
    P00000085: 81, // António Silva
    P00000280: 83, // Yeremy Pino
    P00000562: 83, // Tino Livramento
    P00001599: 88, // Pau Cubarsí
    P00005618: 88, // Dayot Upamecano
    P00000187: 89, // Cole Palmer
    P00001605: 90, // Raphinha
    P00000161: 80, // Diego Gómez
    P00001601: 86, // Fermín López
    P00003085: 83, // Ferran Torres
    P00000513: 84, // Nico O'Reilly
    P00001942: 86, // Arda Güler
    P00000503: 87, // Rayan Cherki
    P00000012: 86, // Viktor Gyökeres
    P00001595: 87, // Joan Garcia
    P00000515: 85, // Antoine Semenyo
    P00000190: 85, // Morgan Rogers
    P00005261: 86, // Nico Schlotterbeck
    P00003870: 86, // Nico Paz
    P00004154: 85, // Christian Pulisic
    P00000481: 84, // Jeremie Frimpong
    P00001571: 82, // Lee Kang-in
    P00000438: 80, // Dominic Calvert-Lewin
    P00000093: 80, // Eli Junior Kroupi
    P00001618: 83, // Eric Garcia
    P00000148: 79, // Jack Hinshelwood
    P00000430: 81, // James Trafford
    P00000122: 79, // Keane Lewis-Potter
    P00005637: 82, // Lennart Karl
    P00000172: 82, // Luka Vušković
    P00001616: 82, // Marc Bernal
    P00001606: 77, // Xavi Espart
    P00000111: 83, // Igor Thiago
    P00005634: 83, // Ismael Saibari
    P00001608: 83, // Karim Adeyemi
    P00005626: 82, // Nathaniel Brown
    P00000023: 82, // Myles Lewis-Skelly
    P00000587: 83, // Nick Woltemade
    P00003884: 84, // Moise Kean
    P00000668: 80, // Archie Gray
    P00002881: 80, // Ayase Ueda
    P00004027: 82, // Curtis Jones
    P00000601: 80, // Igor Jesus
    P00000661: 82, // Jan Paul van Hecke
    P00005518: 81, // Jarell Quansah
    P00000192: 81, // Jorrel Hato
    P00000090: 81, // Justin Kluivert
    P00004050: 80, // Lloyd Kelly
    P00005519: 81, // Loïc Badé
    P00000180: 81, // Marco Palestra
    P00005266: 82, // Maximilian Beier
    P00004308: 79, // Niccolò Pisilli
    P00004019: 81, // Petar Sučić
    P00004036: 81, // Pio Esposito
    P00005623: 80, // Tom Bischof
    P00000162: 80, // Yasin Ayari
    P00000295: 81, // Óscar Mingueza
    P00000015: 82, // Noni Madueke
    P00001603: 82, // Gabriel Jesus
    P00001923: 84, // Isco
    P00004031: 83, // Benjamin Pavard
    P00000566: 83, // Nico González
    P00000041: 81, // Ian Maatsen
    P00000197: 83, // Malo Gusto
    P00000554: 82, // Kobbie Mainoo
    P00000035: 83, // Nicolas Jackson
    P00000277: 83, // Ismaïla Sarr
    P00001952: 83, // Yan Diomande
    P00005730: 84, // Deniz Undav
    P00004301: 83, // Matías Soulé
    P00000544: 82, // Andrey Santos
    P00000075: 82, // Adrien Truffert
    P00004171: 76, // Alphadjo Cisse
    P00001609: 81, // Andreas Christensen
    P00004025: 79, // Andy Diouf
    P00000512: 82, // Ayyoub Bouaddi
    P00004032: 82, // Carlos Augusto
    P00005493: 82, // Christoph Baumgartner
    P00000663: 82, // Conor Gallagher
    P00000003: 82, // Cristhian Mosquera
    P00004038: 81, // Djed Spence
    P00003096: 78, // Dro Fernández
    P00005520: 80, // Equi Fernández
    P00000024: 80, // Ethan Nwaneri
    P00005516: 81, // Facundo Medina
    P00005264: 82, // Felix Nmecha
    P00002842: 81, // Florian Thauvin
    P00001612: 80, // Gerard Martín
    P00003864: 79, // Jacobo Ramón
    P00000324: 81, // James Garner
    P00000462: 80, // Joe Gomez
    P00000050: 80, // Johan Manzambi
    P00005636: 80, // Jonas Urbig
    P00005638: 82, // Josip Stanišić
    P00000465: 80, // Jérémy Jacquet
    P00004091: 80, // Kenneth Taylor
    P00000586: 79, // Lewis Miley
    P00003867: 80, // Lucas Da Cunha
    P00001977: 80, // Luka Sučić
    P00005500: 80, // Maarten Vandevoordt
    P00005524: 82, // Malik Tillman
    P00001581: 80, // Marc Pubill
    P00004166: 81, // Mario Gila
    P00005515: 80, // Mark Flekken
    P00000163: 80, // Mats Wieffer
    P00005355: 80, // Maximilian Eggestein
    P00005517: 81, // Miguel Gutiérrez
    P00001909: 82, // Pablo Fornals
    P00000521: 82, // Rico Lewis
    P00000489: 77, // Rio Ngumoha
    P00002859: 80, // Robin Risser
    P00004312: 81, // Rodrigo Mora
    P00000208: 81, // Roméo Lavia
    P00000182: 81, // Valentín Barco
    P00000508: 79, // Vitor Reis
    P00004307: 82, // Wesley França
    P00000571: 82, // Harvey Barnes
    P00000310: 82, // Kiernan Dewsbury-Hall
    P00004302: 82, // Nahuel Molina
    P00000529: 82, // Senne Lammens
    P00004044: 82, // Davide Frattesi
    P00000005: 83, // Piero Hincapié
    P00000029: 78, // Taylor Harwood-Bellis
    P00000449: 79, // James Justin
    P00001437: 78, // Jordan James
  },
  complement: {
    P00003086: 93, // Ousmane Dembélé
    P00000464: 90, // Virgil van Dijk
    P00003079: 91, // Achraf Hakimi
    P00003089: 89, // Désiré Doué
    /* Le cahier des charges veut le Paris Saint-Germain en tête au départ, par le calcul et sans bonus de club : ses
       cadres sont relevés un par un, et la force du club en découle (src/carriere/force.js). */
    P00003083: 93, // Khvicha Kvaratskhelia
    P00003095: 91, // Nuno Mendes
    P00003102: 90, // João Neves
    P00003101: 90, // Willian Pacho
    P00003081: 89, // Marquinhos
    P00003084: 87, // Fabián Ruiz
    P00003080: 82, // Lucas Beraldo
    P00003092: 83, // Lucas Hernandez
    P00003087: 84, // Maghnes Akliouche
    P00003094: 82, // Senny Mayulu
  },
};
/** Repères de la version 2 : une carrière commencée avec eux les garde. */
export const MOY_VOULUE_V2 = {
  ...REPERES_MOY.releves,
  ...REPERES_MOY.abaisses,
  ...REPERES_MOY.complement,
  ...REPERES_MOY.demande,
};
export const MOY_VOULUE = { ...MOY_VOULUE_V2, ...MOY_REFERENCE };
/** Nom affiché quand celui de la source n'est pas l'usage. La recherche garde le nom complet. */
export const NOMS_USAGE = { P00001934: 'Vinícius' };
/** Version 2 seulement : la finition y était limitée à 96. */
export const PLAFOND_FINITION = 96;
