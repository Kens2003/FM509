/** Tous les réglages du moteur de match sont ici, et seulement ici. */
export const CONFIG = {
  time: { phys: 0.05, ai: 0.25, sim: 1.5, chrono: 3.75 }, // s, s, jeu/réel, chrono/réel
  /* `entree` : attrait de la porte de la surface pour celui qui a le ballon */
  value: { keep: 0.02, suite: 0.5, lossKeep: 0.02, entree: 0.074 },
  dice: { period: 24, noise: 0.2, calm: 0.03 },
  hold: { min: 0.3, max: 2.5, patience: 4 },
  engage: { min: 1.0, gain: 1.15 },
  shot: {
    ...{ base: 0.105, bonus1: 0.026, bonus2: 0.03, maxDist: 31, sigma: 0.119, sigmaSkill: 0.085 },
    /* libre à l'entrée de la surface, milieu en position, part gardée quand un partenaire est mieux placé */
    ...{ libre: 0.06, milieu: 0.022, attendre: 0.8 },
  },
  pass: {
    ...{ sigma: 0.033, sigmaSkill: 0.08, arrive: 6.8, max: 25, renverse: 0.75 },
    /* passe vers l'avant dès la récupération */
    chaud: 1.2,
    /* changement d'aile : précision, amorti, liberté demandée au receveur (s), gêne sous pression, durée du vol (s/m) */
    ...{ transversale: 0.45, amorti: 0.03, marge: 0.1, gene: 0.4, vol: 0.028, sureAile: 0.68 },
  },
  /* relance : passe jugée jouable à partir de cette sûreté, progrès minimal (m), envie de la donner, envie gardée pour
     la passe latérale entre défenseurs et pour la conservation quand cette solution existe */
  relance: { sure: 0.66, avance: 10, vers: 1.16, aile: 1.12, lateral: 0.66, garde: 0.84 },
  tackle: { base: 0.25, min: 0.26, cd: 1.5, foul: 0.188, boxFoul: 0.18 },
  /* `base` : France – Brésil ; `club` : tous les matchs entre clubs */
  /* penaltys, moteur détaillé : réglés sur des tentatives isolées (environ 80 % de réussite) */
  penalty: { dispersion: 0.2, ecart: 2.25, lecture: 0.1 },
  keeper: { reach: 1.62, dive: 8.2, react: 0.15, base: 0.8, club: 0.826, reflex: 0.022 },
  ball: {
    ...{ rayon: 0.11, k0: 0.8, k1: 0.25, bounce: 0.56, drag: 0.0075, post: 0.17, postE: 0.62 },
    /* largeur du petit filet vu de l'extérieur, et marge sous laquelle un hors-jeu se vérifie à la vidéo (m) */
    ...{ petitFilet: 0.75, litige: 0.35 },
  },
  sight: { base: 1.22, vis: 0.052, near: 2.6, memBase: 0.9, memVis: 0.1, foes: 1.5 }, // champ de vision (rad) et mémoire (s)
  body: { dist: 1.05 },
  /* écart de qualité balle au pied (sur 20) : à partir de quand il se sent, et quand il pèse à plein */
  force: { seuil: 0.6, plein: 2, garde: 0.5, long: 0.45, retour: 0.45, calme: 0.4, sortie: 0.2, chasse: 0.5, haut: 34 },
  /* éclairs : envie de base offerte à tous, part de la technique, part de l'explosivité balle au pied, durée balle au pied (s) */
  inspiration: { base: 0.0011, talent: 0.0029, explosif: 0.0075, duree: 5.5, attente: 90 },
  flair: 0.011,
  run: {
    ...{ depthGap: 2.9, lineWait: 0.4, cooldown: 8 },
    /* milieux dans la surface : délai entre deux appels (s), hauteur et emprise pour en lancer un second, envie de les servir */
    ...{ boxGap: 2.2, deuxieme: 72, siege: 0.3, vu: 1.5 },
  },
  /* partage de l'espace entre attaquants : distance où ils se gênent (m), temps avant de s'adapter (s), largeur d'un
     couloir (m), attrait gardé si un partenaire y court ou s'y trouve, écart pris (m) et sa durée (s) */
  espace: { distance: 9, patience: 2.5, couloir: 6, course: 0.6, present: 0.8, large: 9, recul: 7, duree: 9 },
  radius: { GK: 2, CB: 4, DM: 6, FB: 8, CM: 10, W: 12, AM: 12, ST: 12 },
  subs: { max: 3, from: 55 },
  injury: 0.007,
  usure: { avant: 0.2, arriere: 0.35, garde: 0.45, sortie: 0.4, recul: 10, niveau: 1.5 }, // possession qui n'avance pas
};
