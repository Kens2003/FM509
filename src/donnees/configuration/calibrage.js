/**
 * Repères de MOY demandés pour la simulation. Ce sont des choix du jeu, pas des notes publiées. Ils déplacent les
 * attributs du joueur ; la MOY reste ensuite calculée comme pour tous les autres.
 * `demande` : fixé dans le cahier des charges. `complement` : ajouté pour garder un ensemble cohérent.
 */
export const VERSION_CALIBRAGE = 1;
export const REPERES_MOY = {
  demande: {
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
    P00003080: 87, // Lucas Beraldo
    P00003092: 86, // Lucas Hernandez
    P00003087: 86, // Maghnes Akliouche
    P00003094: 85, // Senny Mayulu
  },
};
export const MOY_VOULUE = { ...REPERES_MOY.complement, ...REPERES_MOY.demande };
/** Nom affiché quand celui de la source n'est pas l'usage. La recherche garde le nom complet. */
export const NOMS_USAGE = { P00001934: 'Vinícius' };
/** Au-dessus de 96 en finition, seuls les cas exceptionnels passent. */
export const PLAFOND_FINITION = 96;
