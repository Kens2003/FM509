/** Jeunes de l'académie, inventés : la base ne décrit que les effectifs professionnels. */
import { ATTRIBUTS, FAMILLES } from '../donnees/configuration/attributs.js';
import { moyennes } from '../donnees/services/calculMoyenne.js';
import { hasard, grain } from './hasard.js';
import { NOMS } from './noms.js';

/** Qualités dominantes et faibles par poste, en écart au niveau. */
const PROFILS = {
  G: { Finition: -40, Dribble: -30, Centres: -35, 'Tacles debout': -30, Réflexes: 6, Placement: 5 },
  DC: { 'Tacles debout': 8, 'Jeu de tête': 8, Marquage: 7, Finition: -22, Dribble: -14, Centres: -18 },
  DD: { Centres: 6, Vitesse: 7, Endurance: 6, Finition: -16 },
  DG: { Centres: 6, Vitesse: 7, Endurance: 6, Finition: -16 },
  MDC: { Interceptions: 8, 'Tacles debout': 7, 'Passes courtes': 4, Finition: -14 },
  MC: { 'Passes courtes': 8, 'Vision du jeu': 6, 'Contrôle du ballon': 5, 'Jeu de tête': -8 },
  MOC: { 'Vision du jeu': 9, 'Contrôle du ballon': 8, 'Tacles debout': -20 },
  AD: { Vitesse: 9, Dribble: 9, Accélération: 9, 'Tacles debout': -22 },
  AG: { Vitesse: 9, Dribble: 9, Accélération: 9, 'Tacles debout': -22 },
  BU: { Finition: 10, 'Appels de balle': 7, 'Tacles debout': -26 },
};
const GROUPES = { technique: 'techniques', physique: 'physiques', mental: 'mentales', gardien: 'gardien' };
const POSTES = 'G DC DC DD DG MDC MC MC MOC AD AG BU'.split(' ');
const arrondi = (v, p) => Math.round(v / p) * p;

const VERS_BASE = {
  G: 'GK',
  DC: 'CB',
  DD: 'RB',
  DG: 'LB',
  MDC: 'DM',
  MC: 'CM',
  MOC: 'AM',
  AD: 'RW',
  AG: 'LW',
  BU: 'ST',
};
/** MOY d'un jeune à partir de ses attributs affichés, avec la même règle que pour les professionnels. */
function noter(j) {
  const groupe = Object.fromEntries(Object.entries(GROUPES).map(([g, f]) => [f, g])),
    m = moyennes(
      FAMILLES.flatMap((f) => Object.values(ATTRIBUTS[f]).map((n) => j.attributs[groupe[f]]?.[n])),
      VERS_BASE[j.poste],
    );
  return Object.assign(j, { moy: m.MOY, moyennes: m, niveau: m.MOY });
}
export function creerJeunes(club, nomsPris) {
  const H = hasard(grain(club.id + 'jeunes'));
  return POSTES.map((poste, k) => {
    let nat, prenom, nom;
    do {
      const [pays, prenoms, noms] = H.chance(0.75) ? [club.pays, ...NOMS.es] : H.un(NOMS.monde);
      [nat, prenom, nom] = [pays, H.un(prenoms), H.un(noms)];
    } while (nomsPris.has(`${prenom} ${nom}`));
    nomsPris.add(`${prenom} ${nom}`);
    const age = H.entre(16, 19),
      niveau = club.niveau - H.entre(18, 26);
    return noter({
      id: `jeune-${k + 1}`,
      nom: `${prenom} ${nom}`,
      court: nom,
      clubId: club.id,
      jeune: true,
      numero: 31 + k,
      poste,
      autresPostes: [],
      age,
      naissance: `${2026 - age}-${String(H.entre(1, 6)).padStart(2, '0')}-${String(H.entre(1, 28)).padStart(2, '0')}`,
      nationalite: nat,
      pied: poste === 'DG' || H.chance(0.2) ? 'Gauche' : 'Droit',
      taille: ['G', 'DC'].includes(poste) ? H.entre(184, 196) : H.entre(168, 186),
      attributs: Object.fromEntries(
        Object.entries(GROUPES)
          .filter(([g]) => g !== 'gardien' || poste === 'G')
          .map(([g, f]) => [
            g,
            Object.fromEntries(
              Object.values(ATTRIBUTS[f]).map((n) => [
                n,
                Math.round(Math.max(12, Math.min(97, H.autour(niveau + (PROFILS[poste][n] ?? 0), 8)))),
              ]),
            ),
          ]),
      ),
      niveau,
      condition: H.entre(88, 100),
      blessure: null,
      suspendu: null,
      surListe: false,
      valeur: Math.max(50000, arrondi(Math.exp((niveau - 40) / 7.2) * 42000, 50000)),
      contrat: {
        debut: '2025-07-01',
        fin: `${H.entre(2028, 2030)}-06-30`,
        salaire: arrondi(H.entre(30000, 90000), 1000),
      },
    });
  });
}
