/**
 * Clubs hors des dix championnats : adversaires européens et clubs de troisième division qui montent. Le nom et le
 * pays sont réels et gardent leur identifiant. L'effectif, lui, est entièrement fictif et signalé comme tel : le jeu
 * n'attribue aucun joueur réel à ces clubs. Même identifiant, même saison : même effectif.
 */
import { CODES_POSTES } from '../donnees/configuration/postes.js';
import { postesJouables } from '../donnees/configuration/postesProches.js';
import { estimerAttributs } from '../donnees/services/calculNiveau.js';
import { estimerPotentiel } from '../donnees/services/calculPotentiel.js';
import { calibrer, moyenne } from '../donnees/services/calculMoyenne.js';
import { generateur } from '../donnees/services/hasard.js';

/** id | nom | pays | niveau moyen du onze | maillot */
const LISTE = `C000233|Sporting CP|POR|82|#00693e
C000380|Porto|POR|81|#0a3f9c
C000240|Club Brugge|BEL|78|#0b4ea2
C000243|PSV Eindhoven|NED|80|#d8101f
C000224|Feyenoord|NED|78|#d1202f
C001109|Bodø/Glimt|NOR|77|#ffd400
C000517|Fenerbahçe|TUR|79|#12285a
C000596|Shakhtar Donetsk|UKR|76|#f47b20
C001222|Galatasaray|TUR|81|#a32638
C000458|Slavia Prague|CZE|76|#c8102e
C001345|Slovan Bratislava|SVK|71|#5fb4e5
C000785|AEK Athens|GRE|75|#ffd200
C000313|LASK|AUT|72|#111111
C001243|Viking|NOR|72|#14264f
C002586|Sabah|AZE|69|#1d4e9e
C000267|Benfica|POR|81|#e30613
C000306|AZ Alkmaar|NED|76|#d4101e
C000509|Olympiacos|GRE|78|#c8102e
C000400|Ferencváros|HUN|74|#0b7a3b
C002598|Viktoria Plzeň|CZE|74|#c4122f
C090001|Union Saint-Gilloise|BEL|76|#ffe000
C000215|Dinamo Zagreb|CRO|74|#1b4fa0
C000443|Red Bull Salzburg|AUT|75|#d6001c
C000349|Celtic|SCO|76|#018749
C001052|Sparta Prague|CZE|75|#8c1d2f
C000271|Anderlecht|BEL|75|#4f2d7f
C000532|Sturm Graz|AUT|73|#111111
C001229|Lech Poznań|POL|73|#1557a5
C002205|Celje|SVN|70|#f3c300
C002564|Jagiellonia Białystok|POL|72|#f7d000
C001282|Omonia|CYP|70|#0a7d3c
C000290|Beşiktaş|TUR|77|#111111
C001580|Torreense|POR|67|#18458b
C001417|Hapoel Beer-Sheva|ISR|69|#d2122e
C000515|NEC Nimègue|NED|74|#d81e2c
C090002|OFI Crète|GRE|70|#111111
C000451|Lillestrøm|NOR|69|#ffd100
C001403|Levski Sofia|BUL|70|#0054a6
C003636|Ararat-Armenia|ARM|66|#e03c31
C000511|Braga|POR|78|#d8112a
C000225|Ajax|NED|78|#d2122e
C000732|Copenhague|DEN|76|#1c3f94
C000634|Midtjylland|DEN|75|#c4122f
C000320|Étoile rouge de Belgrade|SRB|75|#d8232a
C000632|La Gantoise|BEL|74|#1d4f91
C000959|Panathinaïkos|GRE|75|#00704a
C001274|Pafos|CYP|73|#1b75bc
C002204|Lugano|SUI|71|#111111
C001276|KuPS Kuopio|FIN|67|#ffd200
C000238|Twente|NED|76|#d6001c
C090003|Lincoln Red Imps|GIB|60|#c8102e
C090004|Borac Banja Luka|BIH|66|#c8102e
C000261|Saint-Trond|BEL|73|#ffdd00
C001614|Brann|NOR|72|#d2122e
C000371|Heart of Midlothian|SCO|72|#7a1c3a
C000599|Kairat Almaty|KAZ|68|#f5d400
C000784|Trabzonspor|TUR|76|#7b1e3a
C002182|Universitatea Craiova|ROU|71|#0a5ca8
C002237|Riga|LVA|66|#0f6bb3
C000540|Hajduk Split|CRO|72|#1f4e9e
C002601|Jablonec|CZE|70|#1f7a3d
C000431|Nordsjælland|DEN|73|#d9001b
C001107|Aarhus|DEN|73|#14459b
C090005|Inter Club d’Escaldes|AND|58|#0a5cab
C002825|Thoune|SUI|70|#d2122e
C002256|CSKA Sofia|BUL|70|#d2122e
C002823|Kauno Žalgiris|LTU|64|#0b7a3b
C000767|Mjällby|SWE|70|#f6d200
C090006|Iberia 1999|GEO|65|#d2122e
C002887|Egnatia|ALB|64|#1f4e9e
C001149|Bolton Wanderers|ENG|70|#ffffff
C000344|Wigan Athletic|ENG|69|#1d59af
C000334|Barnsley|ENG|68|#d71921
C000317|Huddersfield Town|ENG|70|#0e63ad
C000222|Reading|ENG|69|#004494
C000351|Plymouth Argyle|ENG|69|#00543a
C000352|Rotherham United|ENG|67|#d6111f
C000277|Luton Town|ENG|71|#f78f1e
C000230|Ponferradina|ESP|67|#0a5fa6
C001212|Gimnàstic|ESP|67|#8a1538
C001585|Real Murcia|ESP|67|#c1121f
C000204|Hércules|ESP|66|#0a62ae
C000570|Real Zaragoza|ESP|70|#ffffff
C000580|Cartagena|ESP|68|#111111
C000286|Mirandés|ESP|69|#c8102e
C001204|Orléans|FRA|66|#f2c500
C000674|Châteauroux|FRA|65|#1c3f94
C000661|Caen|FRA|67|#1b4a9c
C000951|Ajaccio|FRA|66|#d2122e
C001532|Valenciennes|FRA|66|#d2122e
C002525|Villefranche|FRA|64|#12305f
C001055|Perugia|ITA|66|#c8102e
C001106|Triestina|ITA|65|#c8102e
C001841|Ternana|ITA|67|#0a7a3a
C002709|Cosenza|ITA|67|#8a1f2d
C000873|Cittadella|ITA|67|#8a1f2d
C000288|Salernitana|ITA|68|#7a1f2d
C000987|1860 Munich|GER|66|#6cb4e4
C001537|Hansa Rostock|GER|67|#0f6fb7
C002337|Jahn Ratisbonne|GER|67|#d2122e
C003044|1. FC Sarrebruck|GER|66|#111111
C002736|Waldhof Mannheim|GER|66|#14459b
C001518|Preußen Münster|GER|68|#0a5c36`;
/** Pays dont les clubs alimentent la troisième division. */
const NATIONAUX = new Set(['ENG', 'ESP', 'FRA', 'ITA', 'GER']);

export const EXTERNES = new Map(
  LISTE.split('\n').map((l) => {
    const [id, nom, pays, niveau, maillot] = l.split('|');
    return [id, { id, nom, pays, niveau: +niveau, maillot, troisieme: NATIONAUX.has(pays) }];
  }),
);
/** Clubs de troisième division, du plus fort au plus faible. */
export const reserve = (pays) =>
  [...EXTERNES.values()].filter((c) => c.troisieme && c.pays === pays).sort((a, b) => b.niveau - a.niveau);

const sombre = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 150;
};
/** Fiche au format de la base, pour que tous les écrans et le moteur la lisent comme une autre. */
export function ficheClub(id, championnatId = null) {
  const c = EXTERNES.get(id);
  if (!c) return null;
  const autre = sombre(c.maillot) ? '#ffffff' : '#111111',
    kit = (a, b) => ({ maillot: a, short: b, bas: a });
  return {
    id,
    identite: {
      nomOfficiel: c.nom,
      nomCourt: c.nom,
      abreviation: c.nom
        .normalize('NFD')
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 3)
        .toUpperCase(),
      pays: c.pays,
      ville: null,
      dateFondation: null,
      surnoms: [],
    },
    championnatActuelId: championnatId,
    division: null,
    couleurs: { domicile: kit(c.maillot, autre), exterieur: kit(autre, c.maillot), troisieme: null },
    rivalites: [],
    palmares: {},
    historiqueDivisions: {},
    stadeId: null,
    sportif: { entraineurId: null, niveauEquipe: c.niveau, formation: null, capitaines: [] },
    financesSimulees: null,
    fictif: true,
  };
}

const BANQUES = {
  nord: [
    'Anders Emil Jonas Mikkel Oskar Lasse Henrik Tobias Nils Viktor Filip Magnus Elias Aksel Simon',
    'Halden Nygaard Lindqvist Berglund Solheim Aune Ravndal Kjellberg Holmsen Strand Nordahl Ekeberg Sandvik Tveit Moberg Dahlgren Fossum Haugen Bakken Lund',
  ],
  est: [
    'Marek Tomáš Luka Ivan Petar Jakub Dominik Nikola Stefan Milan Adam Matej Dario Andrej Kamil',
    'Novotný Kovalenko Horvatić Marinov Petrić Zelenka Dragan Radev Kolář Vuković Bielski Sokolov Jankov Hruška Tomić Malik Vasile Lenart Ilić Popov',
  ],
  sud: [
    'João Rui Tiago André Nikos Giorgos Miguel Diogo Kostas Bruno Pedro Vasco Marco Andreas Nuno',
    'Almada Queirós Papadakis Fontes Seabra Kalogeris Moreira Dantas Xenakis Teles Vidigal Stavrou Leiria Peralta Mavridis Correia Barreto Lamas Rios Cardinal',
  ],
  turc: [
    'Emre Arda Kerem Mert Burak Yusuf Cenk Ozan Deniz Tolga Levent Selim Umut Baris Kaan',
    'Aydemir Yildirim Kocak Sarikaya Demirel Tuncer Aslan Keskin Polat Ergin Bozkurt Yalcin Turan Sezer Acar Gunes Dogan Kilic Erdem Bulut',
  ],
  ouest: [
    'Lars Bram Thibo Ruben Sven Daan Niels Jelle Lucas Arne Milan Wout Finn Jarne Stan',
    'Verhaegen Van Dalen De Wilde Claessens Hoekstra Peeters Smeets Wouters Vermeer Lambrechts Dekkers Maes Kuipers Janssens Roelants Bosman Visser Goossens Timmers Aerts',
  ],
  ang: [
    'Harry Callum Lewis Ryan Jack Owen Connor Scott Liam Aaron Kieran Joe Ross Dylan Craig',
    'Ashworth Brannigan Calder Dunmore Ellery Fairclough Garside Hartley Kinnear Lomax McAllan Nuttall Pickering Radcliffe Sutter Thornley Whitlock Yardley Wetherall Buchan',
  ],
  esp: [
    'Álvaro Iker Rubén Hugo Mario Adrián Sergio Nacho Pablo Óscar Javi Unai Aitor Raúl Dani',
    'Arrieta Bermejo Carrasquilla Del Olmo Escribano Ferreiro Galindo Herranz Iborra Lasarte Montalvo Navascués Olmedo Pedrosa Quintana Redondo Salcedo Tejada Urrutia Zabaleta',
  ],
  fra: [
    'Théo Enzo Hugo Maxime Antoine Yanis Kylian Romain Baptiste Lucas Mathis Quentin Moussa Ibrahim Adrien',
    'Aubry Belmont Caradec Delorme Estève Fauvel Garnaud Hamelin Jourdain Lacombe Marchetti Naudin Pelletier Queval Rouvière Sabatier Traoret Vasseur Diabira Kouassi',
  ],
  ita: [
    'Matteo Lorenzo Davide Andrea Simone Alessio Riccardo Nicolò Gianluca Fabio Stefano Luca Marco Edoardo Pietro',
    'Amoruso Bertolini Carminati Dell’Orco Esposti Fabbri Gallinari Laurenti Mazzoleni Nardini Ottaviani Pellegatti Quaranta Ruggeri Santarelli Tedeschi Valsecchi Zampieri Bonfanti Ceriani',
  ],
  all: [
    'Lukas Jannik Felix Tim Moritz Niklas Leon Fabian Marvin Julian Kevin Philipp Jonas Dennis Tom',
    'Ackermann Brinkhaus Dreher Eberhardt Falkner Grothe Hellwig Imhoff Kessler Lindner Mertens Nolte Oberbeck Pfeiffer Reuter Seidel Thielen Uhlmann Vollmer Wiegand',
  ],
  monde: [
    'Amadou Kwame Ousmane Tariq Karim Samuel Daniel Emmanuel Abdou Ismaël Rafael Gustavo Matías Juan Joel',
    'Adeyi Boakari Camarena Diallouma Essomba Fofanah Gyamerah Issoufou Kamaraté Lopera Mensahou Ndiayé Okonji Pereyra Quispeña Sarrabia Toureh Villalta Wanjala Zongo',
  ],
};
const LANGUES = {
  ...{ NOR: 'nord', DEN: 'nord', SWE: 'nord', FIN: 'nord', LVA: 'est', LTU: 'est', CZE: 'est', SVK: 'est' },
  ...{ UKR: 'est', HUN: 'est', CRO: 'est', POL: 'est', SVN: 'est', BUL: 'est', SRB: 'est', BIH: 'est', ROU: 'est' },
  ...{ KAZ: 'est', ARM: 'est', GEO: 'est', ALB: 'est', POR: 'sud', GRE: 'sud', CYP: 'sud', AND: 'esp', GIB: 'ang' },
  ...{ TUR: 'turc', AZE: 'turc', ISR: 'est', NED: 'ouest', BEL: 'ouest', AUT: 'all', SUI: 'all', GER: 'all' },
  ...{ SCO: 'ang', ENG: 'ang', ESP: 'esp', FRA: 'fra', ITA: 'ita' },
};
const NATIONS = ['BRA', 'ARG', 'SEN', 'CIV', 'GHA', 'NGA', 'MAR', 'CMR', 'COL', 'URU'];
/** Identité fictive ; `pris` évite deux joueurs du même nom dans un club. */
export function inventer(R, pays, pris = new Set(), etrangers = 0.22) {
  for (let k = 0; ; k++) {
    const loin = R() < etrangers,
      [p, n] = BANQUES[loin ? 'monde' : (LANGUES[pays] ?? 'monde')],
      prenoms = p.split(' '),
      /* les particules restent attachées au nom */
      noms = n.match(/(?:(?:Van|De|Del) )?\S+/g),
      nom = noms[Math.floor(R() * noms.length)],
      complet = `${prenoms[Math.floor(R() * prenoms.length)]} ${nom}`;
    if (pris.has(complet) && k < 50) continue;
    pris.add(complet);
    return { nomUsuel: complet, nom, nationalite: loin ? NATIONS[Math.floor(R() * NATIONS.length)] : pays };
  }
}
/** Notes d'un joueur fictif dont la MOY vaut `moy`. */
export function noter({ id, moy, poste, age, taille }) {
  const notes = calibrer(estimerAttributs({ id, niveau: moy, poste, age, tailleCm: taille }), poste, moy);
  return { notes, moy: moyenne(notes, poste) };
}
const EFFECTIF = 'GK GK GK RB RB CB CB CB CB CB LB LB DM DM CM CM CM AM AM RW RW LW LW ST ST ST'.split(' '),
  RETRAIT = [1, 7, 12, 0, 6, 1, 0, 5, 7, 10, 0, 6, 0, 5, 0, 2, 7, 0, 6, 1, 6, 0, 6, -1, 4, 9];
export const PREMIER_EXTERNE = 60000000;
/** Vingt-six joueurs fictifs, autour du niveau du club. `saison` : les effectifs se renouvellent peu à peu. */
export function effectifExterne(id, saison, dateJeu) {
  const c = EXTERNES.get(id),
    n = Number(id.slice(1)),
    pris = new Set();
  return EFFECTIF.map((poste, k) => {
    /* un joueur reste trois ans, décalés d'une place à l'autre */
    const generation = Math.floor((saison + k) / 3),
      jid = `P${PREMIER_EXTERNE + (n % 90000) * 100 + k}`,
      R = generateur(jid, generation, 'externe'),
      ident = inventer(R, c.pays, pris),
      age = 19 + Math.floor(R() * 14),
      taille = Math.round((poste === 'GK' || poste === 'CB' ? 187 : 179) + (R() - 0.5) * 12),
      moy = Math.max(45, Math.round(c.niveau - RETRAIT[k] + (R() - 0.5) * 3)),
      { notes } = noter({ id: `${jid}-${generation}`, moy, poste, age, taille }),
      annee = Number(dateJeu.slice(0, 4)) - age;
    if (!CODES_POSTES.includes(poste)) throw new Error(poste);
    return {
      ...{ id: jid, ...ident, clubId: id, poste, notes, moy, fictif: true, taille, numero: k + 1 },
      secondaires: postesJouables(jid, poste, [], notes),
      ...{ naissance: `${annee}-0${1 + (k % 6)}-${10 + (k % 18)}`, pied: poste === 'LB' || R() < 0.22 ? 'G' : 'D' },
      ...estimerPotentiel({ id: jid, niveau: moy, age, poste }),
    };
  });
}
