/**
 * Lecture d'une tactique avant le match : où se placeront les onze, et ce que ces consignes changent avec CES joueurs.
 * Tout vient du plan réellement donné au moteur (terrain.js) et des qualités des joueurs. Aucun accès à la page.
 */
import { FORMATIONS } from './formations.js';
import { planMoteur } from './terrain.js';
import { NEUTRES, consignesDe } from './styles.js';

const borner = (v, a, b) => Math.max(a, Math.min(b, v));
/**
 * Positions attendues, en mètres, l'équipe attaquant vers x = 105. `phase` : 'avec', 'sans' ou 'perte' (où l'on est au
 * moment où l'on perd le ballon, avec la place à rejoindre). Même calcul que bloc.js, ballon au milieu du terrain.
 */
export function situer(formation, consignes, phase = 'avec') {
  const { places, plan } = planMoteur(formation, consignes),
    ligneAvec = borner(5 + 0.6 * 62, 13, 60),
    ligneSans = borner(6.5 + 0.5 * 50 + plan.defShift, 7, plan.maxLine),
    a = (p) => {
      const [up, y] = plan.off[p.cle];
      return p.genre === 'GK' ? { x: 12, y: 34 } : { x: Math.min(ligneAvec + up, 92), y };
    },
    d = (p) => {
      const [up, y] = plan.def[p.cle];
      return p.genre === 'GK' ? { x: 6, y: 34 } : { x: ligneSans + up, y };
    };
  return {
    plan,
    ligne: phase === 'sans' ? ligneSans : ligneAvec,
    points: places.map((p) => ({
      ...{ rang: p.i, poste: p.poste, genre: p.genre, role: plan.roles[p.cle] ?? {} },
      ...(phase === 'sans' ? d(p) : a(p)),
      vers: phase === 'perte' ? d(p) : null,
    })),
  };
}
/** Mesures lisibles : largeur, profondeur du bloc, écart entre défense et milieu. */
export function mesurer(points) {
  const l = points.filter((p) => p.genre !== 'GK'),
    ys = l.map((p) => p.y),
    xs = l.map((p) => p.x),
    moy = (f) => {
      const g = l.filter(f);
      return g.length ? g.reduce((s, p) => s + p.x, 0) / g.length : null;
    },
    arriere = moy((p) => p.genre === 'CB'),
    milieu = moy((p) => ['DM', 'CM'].includes(p.genre));
  return {
    largeur: Math.round(Math.max(...ys) - Math.min(...ys)),
    longueur: Math.round(Math.max(...xs) - Math.min(...xs)),
    hauteur: Math.round(Math.min(...xs)),
    ecart: milieu === null ? null : Math.round(milieu - arriere),
  };
}

const moyenne = (l) => (l.length ? l.reduce((s, v) => s + v, 0) / l.length : null);
/**
 * Avis sur la tactique. `joueurs` : par rang de la formation, { nom, q(cle) → note sur 100 } ou null si la place est
 * vide. Rend [{ ton: 'bon' | 'moyen' | 'mauvais', texte }], les plus importants d'abord. Un avis n'apparaît que si les
 * consignes ET les joueurs le justifient ; sans joueur connu, seule la structure est jugée.
 */
export function avisTactique(formation, consignes, joueurs = []) {
  const c = { ...NEUTRES, ...consignesDe(), ...consignes },
    f = FORMATIONS[formation],
    { points: avec, plan } = situer(formation, c, 'avec'),
    { points: sans } = situer(formation, c, 'sans'),
    l = [],
    dire = (poids, ton, texte) => l.push({ poids, ton, texte }),
    de = (...postes) => f.postes.flatMap((p, i) => (postes.includes(p.poste) && joueurs[i] ? [joueurs[i]] : [])),
    note = (liste, cle) => moyenne(liste.map((j) => j.q(cle)).filter(Number.isFinite)),
    pire = (liste, cle) => liste.reduce((a, b) => (a === null || (b.q(cle) ?? 99) < (a.q(cle) ?? 99) ? b : a), null),
    meilleur = (liste, cle) => liste.reduce((a, b) => (a === null || (b.q(cle) ?? 0) > (a.q(cle) ?? 0) ? b : a), null);

  /* --- milieu --- */
  const axe = sans.filter((p) => ['DM', 'CM', 'AM'].includes(p.genre)),
    bas = axe.filter((p) => p.genre !== 'AM'),
    m = mesurer(sans),
    coureurs = note(de('MDC', 'MC'), 'endurance');
  if (bas.length <= 2) {
    const isole = (m.ecart ?? 10) > 10.5 || c.pression > 68 || c.compacite < 50;
    if (axe.length <= 2 && isole)
      dire(
        8 + (coureurs !== null && coureurs < 74 ? 2 : 0),
        'mauvais',
        `Votre milieu risque d’être isolé : ${axe.length} joueurs dans l’axe${coureurs !== null && coureurs < 74 ? ', et peu d’endurance pour couvrir' : ''}.`,
      );
    else if (isole && c.surface > 65)
      dire(
        6,
        'moyen',
        'Votre milieu se videra : ses joueurs partent dans la surface et ils ne sont que deux derrière.',
      );
  } else if (axe.length >= 4) dire(3, 'bon', `Supériorité probable au milieu : ${axe.length} joueurs dans l’axe.`);

  /* --- couloirs : derrière trois centraux, celui de côté vient aider --- */
  const trois = sans.filter((p) => p.genre === 'CB').length > 2;
  for (const [nom, gauche, poste, ailiers] of [
    ['gauche', true, 'DG', ['MG', 'AG']],
    ['droit', false, 'DD', ['MD', 'AD']],
  ]) {
    const cote = (p) => (gauche ? p.y < 24 : p.y > 44),
      i = f.postes.findIndex((p) => p.poste === poste),
      k = i < 0 ? f.postes.findIndex((p) => ailiers.includes(p.poste)) : i,
      monte = avec[k]?.x - (avec.find((p) => p.genre === 'CB')?.x ?? 0),
      aides = sans.filter((p, r) => r !== k && cote(p) && (trois || p.genre !== 'CB') && p.x < 58).length,
      j = joueurs[k],
      lent = j && ((j.q('vitesse') ?? 80) < 72 || (j.q('endurance') ?? 80) < 70);
    if (k < 0) {
      dire(7, 'mauvais', `Personne n’occupe le couloir ${nom}.`);
      continue;
    }
    const role = i < 0 ? 'piston' : 'latéral',
      danger = (monte > 17 ? 2 : monte > 12 ? 1 : 0) + (aides ? 0 : 2) + (lent ? 1.5 : 0) + (c.repli < 30 ? 1 : 0);
    if (danger >= 3)
      dire(
        4 + danger,
        'mauvais',
        `Votre ${role} ${nom} sera très exposé${aides ? '' : ' : personne ne l’aide dans son couloir'}${lent ? `${aides ? ' :' : ', et'} ${j.nom} ${(j.q('vitesse') ?? 80) < 72 ? 'manque de vitesse' : 'manque d’endurance'}` : ''}.`,
      );
  }

  /* --- dos de la défense --- */
  const centraux = de('DC'),
    lent = pire(centraux, 'vitesse');
  if (plan.maxLine > 43.5) {
    const v = lent?.q('vitesse');
    if (v !== undefined && v !== null && v < 72)
      dire(9, 'mauvais', `Bloc haut et ${lent.nom} manque de vitesse : l’espace dans son dos sera visé.`);
    else if (v >= 80) dire(3, 'bon', 'Vos centraux sont assez rapides pour défendre haut.');
    else dire(3.5, 'moyen', 'Bloc haut : surveillez l’espace derrière vos centraux.');
  }
  /* --- pressing --- */
  const champ = joueurs.filter((j, i) => j && i > 0),
    souffle = note(champ, 'endurance');
  if (c.pression >= 65 || c.reaction >= 80) {
    if (souffle !== null && souffle < 74)
      dire(8, 'mauvais', 'Le pressing risque d’épuiser l’équipe : son endurance est faible.');
    else if (souffle === null || souffle < 79)
      dire(5, 'moyen', 'Le pressing risque d’augmenter la fatigue en fin de match.');
    else dire(3, 'bon', 'Votre équipe a l’endurance pour presser longtemps.');
    if (c.hauteur < 40)
      dire(6, 'moyen', 'Pressing intense mais bloc bas : vos presseurs seront loin de leurs coéquipiers.');
  }
  /* --- relance --- */
  if (c.verticalite < 35 && c.soutien > 60) {
    const passeurs = de('DC', 'MDC'),
      p = note(passeurs, 'passesCourtes');
    if (p !== null && p < 70)
      dire(7, 'moyen', 'Relance courte avec des défenseurs peu à l’aise : attention aux pertes près du but.');
    else if (p >= 78) dire(3, 'bon', 'Vos premiers relanceurs ont la qualité pour construire court.');
  }
  /* --- jeu direct --- */
  const pointe = de('BU'),
    grand = meilleur(pointe, 'tete'),
    fusee = meilleur(pointe.length ? [...pointe, ...de('AD', 'AG')] : de('MOC', 'AD', 'AG', 'MD', 'MG'), 'vitesse');
  if (c.verticalite > 75 && c.soutien < 45) {
    if (pointe.length && (grand.q('tete') ?? 0) < 70 && (fusee?.q('vitesse') ?? 0) < 80)
      dire(7, 'mauvais', 'Jeu direct sans point d’appui : ni taille ni vitesse devant.');
    else if ((grand?.q('tete') ?? 0) >= 80 && (grand?.q('force') ?? 0) >= 74)
      dire(3.5, 'bon', `${grand.nom} peut servir de point d’appui au jeu direct.`);
  }
  /* --- centres --- */
  const large = mesurer(avec).largeur >= 50,
    dedoubles = avec.filter((p) => p.genre === 'FB' && (p.role.overlap ?? 1) > 1.15).length;
  if (c.centres >= 62 || (c.centres >= 50 && large && dedoubles === 2)) {
    if (grand && (grand.q('tete') ?? 0) >= 78)
      dire(5, 'bon', `Cette structure favorise les centres, et ${grand.nom} est fort de la tête.`);
    else if (grand && c.centres >= 62)
      dire(6, 'moyen', 'Beaucoup de centres, mais aucun attaquant dominant de la tête.');
    else if (!f.postes.some((p) => p.poste === 'BU'))
      dire(6, 'moyen', 'Beaucoup de centres sans avant-centre pour les reprendre.');
    else dire(2.5, 'bon', 'Cette structure favorise les centres.');
  }
  /* --- gestes longs --- */
  if (c.renversements >= 68) {
    const p = meilleur(champ, 'passesLongues'),
      n = p?.q('passesLongues') ?? null;
    if (n !== null && n < 76)
      dire(5.5, 'moyen', 'Beaucoup de changements d’aile sans vrai passeur long : les pertes seront nombreuses.');
    else if (n >= 84) dire(3, 'bon', `${p.nom} a le pied pour renverser le jeu.`);
  }
  if (c.tirs >= 68) {
    const p = meilleur(champ, 'tirsLoin'),
      n = p?.q('tirsLoin') ?? null;
    if (n !== null && n < 74) dire(5, 'moyen', 'Tirs de loin encouragés, mais personne n’a une grande frappe.');
    else if (n >= 82) dire(3, 'bon', `${p.nom} peut faire mal de loin.`);
  }
  if (c.appels >= 65 && fusee) {
    const v = fusee.q('vitesse');
    if (v < 76) dire(5, 'moyen', 'Appels dans le dos demandés à des attaquants peu rapides.');
    else if (v >= 86) dire(3, 'bon', `${fusee.nom} a la vitesse pour attaquer le dos de la défense.`);
  }
  if (c.combinaisons >= 68) {
    const t = note(de('MC', 'MOC', 'AD', 'AG', 'MD', 'MG', 'BU'), 'technique');
    if (t !== null && t < 74) dire(5, 'moyen', 'Combinaisons rapides demandées à un groupe peu technique.');
  }
  /* --- surface et transition --- */
  if (c.surface < 32 && f.postes.filter((p) => p.poste === 'BU').length < 2)
    dire(4.5, 'moyen', 'Un seul joueur dans la surface : les centres trouveront peu de monde.');
  const derriere = avec.filter((p) => p.genre !== 'GK' && p.x < 59).length;
  if (derriere <= 3) dire(6.5, 'mauvais', `À la perte, ${derriere} joueurs seulement seront derrière le ballon.`);
  if (c.repli < 30) dire(3, 'bon', 'Plusieurs joueurs resteront devant pour partir en contre.');
  if (!l.length) dire(1, 'bon', 'Aucun déséquilibre marqué : une base saine à ajuster selon l’adversaire.');
  return l.sort((a, b) => b.poids - a.poids).map(({ ton, texte }) => ({ ton, texte }));
}
