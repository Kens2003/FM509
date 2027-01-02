/**
 * Le compte personnel du manager, séparé des caisses des clubs. Centimes entiers, journal daté, identifiants uniques :
 * la même opération ne passe jamais deux fois. Le salaire se paie au prorata des jours sous contrat, avec le reste des
 * arrondis réglé au solde. Aucun accès à la page.
 */
import { ajouterJours, joursDansMois, joursEntre } from '../../donnees/services/calculAge.js';
import { entier, mouvement } from '../finances.js';
import * as K from './reglages.js';

export const compteNeuf = (date, solde = 0) => ({
  ...{ solde, train: 'courant', depuis: date, operations: [], mois: [] },
  /* solde du dernier rapprochement et mouvements écrits depuis */
  ...{ cloture: solde, flux: {}, dernier: null },
});
/**
 * Écrit une opération. `montant` : net, signé. `brut` et `prelevement` : détail d'un revenu. `clubId` : contrepartie
 * dans les comptes d'un club, avec le même identifiant. Rend faux si elle est déjà passée.
 */
export function operer(m, x) {
  const c = m.carriere.compte,
    montant = entier(x.montant);
  if (!montant || c.operations.some((o) => o.id === x.id)) return false;
  if (c.solde + montant < 0) throw new Error('Votre solde ne couvre pas cette dépense.');
  c.solde += montant;
  c.flux[x.type] = (c.flux[x.type] ?? 0) + montant;
  if (x.brut) {
    c.flux.brut = (c.flux.brut ?? 0) + x.brut;
    c.flux.preleve = (c.flux.preleve ?? 0) + x.prelevement;
  }
  c.operations.unshift({ date: m.date, devise: 'EUR', ...x, montant });
  c.operations.length = Math.min(c.operations.length, K.OPERATIONS_MAX);
  return true;
}
/** Un revenu imposable à la façon du jeu : le brut, la part retirée, le net. */
export function encaisser(m, x) {
  const brut = entier(x.brut),
    prelevement = Math.round(brut * K.TAUX_PRELEVEMENT);
  if (brut <= 0 || !operer(m, { ...x, brut, prelevement, montant: brut - prelevement })) return 0;
  const s = m.carriere.mandats.find((y) => y.id === x.mandatId);
  if (s) {
    s.brut += brut;
    s.net += brut - prelevement;
  }
  return brut - prelevement;
}
export const net = (brut) => Math.round(brut) - Math.round(Math.round(brut) * K.TAUX_PRELEVEMENT);

/* ---------- Le salaire ---------- */
/* plus petit multiple commun de 12 × 28, 29, 30 et 31 : les restes d'arrondi s'y additionnent sans erreur */
const COMMUN = 12 * 28 * 29 * 15 * 31;
/** Part du salaire annuel due pour `jours` d'un mois. Un mois entier vaut un douzième ; le reste attend dans `k`. */
export function partDuMois(k, jours, total) {
  const den = 12 * total,
    q = Math.floor((k.salaire * jours) / den),
    r = k.salaire * jours - q * den;
  k.reste = (k.reste ?? 0) + r * (COMMUN / den);
  if (k.reste < COMMUN) return q;
  k.reste -= COMMUN;
  return q + 1;
}
const moisSuivant = (d) => ajouterJours(`${d.slice(0, 7)}-01`, joursDansMois(+d.slice(0, 4), +d.slice(5, 7)));
/** Paie tout ce qui est dû jusqu'à `jusque`, ce jour exclu. Sans effet si c'est déjà fait. */
export function regler(m, jusque = m.date) {
  const k = m.poste.contrat,
    c = m.clubs.get(k?.clubId);
  if (!k?.payeJusque) return;
  while (k.payeJusque < jusque) {
    const de = k.payeJusque,
      a = [moisSuivant(de), jusque].sort()[0],
      jours = joursEntre(de, a),
      total = joursDansMois(+de.slice(0, 4), +de.slice(5, 7)),
      brut = partDuMois(k, jours, total);
    k.payeJusque = a;
    encaisser(m, {
      ...{ id: `sal|${k.id}|${de}`, type: 'salaire', brut, mandatId: k.id, clubId: c.id, contrepartie: c.nom },
      motif: jours === total ? `Salaire ${de.slice(5, 7)}/${de.slice(0, 4)}` : `Salaire, ${jours} jours sur ${total}`,
    });
    /* les charges du club couvrent déjà un entraîneur au tarif habituel : seul le supplément négocié s'ajoute */
    const plus = Math.max(0, k.salaire - (k.reference ?? k.salaire));
    if (plus) mouvement(c.fin, -Math.round((plus * jours) / (12 * total)), 'Contrat du manager');
  }
}
/** Dernier bulletin : jours restants, puis le centime que les arrondis ont laissé. */
export function solder(m) {
  regler(m);
  const k = m.poste.contrat;
  if (!k?.reste) return;
  const centime = k.reste * 2 >= COMMUN;
  k.reste = 0;
  if (centime)
    encaisser(m, {
      ...{ id: `arrondi|${k.id}`, type: 'salaire', brut: 1, mandatId: k.id, clubId: k.clubId },
      ...{ contrepartie: m.clubs.get(k.clubId).nom, motif: 'Solde des arrondis' },
    });
}

/* ---------- Le mois ---------- */
export const coutDeVie = (m) => K.TRAINS[m.carriere.compte.train][1];
/** Part des frais de vie due pour le mois `AAAA-MM`, d'un compte ouvert le `depuis`. */
export function fraisDuMois(cout, mois, depuis) {
  const total = joursDansMois(+mois.slice(0, 4), +mois.slice(5)),
    jours = joursEntre([`${mois}-01`, depuis].sort()[1], moisSuivant(`${mois}-01`));
  return Math.round((cout * jours) / total);
}
/** Frais de vie prélevés après `date` et jusqu'à `jusque` compris : un prélèvement chaque 1er du mois. */
export function fraisAVenir(cout, depuis, date, jusque) {
  const l = [];
  for (let d = moisSuivant(date); d <= jusque; d = moisSuivant(d))
    l.push({ date: d, montant: fraisDuMois(cout, ajouterJours(d, -1).slice(0, 7), depuis) });
  return l;
}
/** Ce que rapporte et coûte un mois ordinaire, ligne par ligne. */
export function previsions(m) {
  /* un seul employeur à la fois : le club, sinon la fédération */
  const brut = Math.round((m.poste.contrat?.salaire ?? m.sel?.poste?.salaire ?? 0) / 12),
    vie = coutDeVie(m),
    agent = m.carriere.agent?.cout ?? 0,
    recu = net(brut);
  return { brut, prelevement: brut - recu, net: recu, vie, agent, variation: recu - vie - agent };
}
/** Mois tenables au rythme actuel : null si le solde ne baisse pas. */
export function autonomie(m) {
  const { variation } = previsions(m);
  return variation >= 0 ? null : Math.floor(m.carriere.compte.solde / -variation);
}
export function changerTrain(m, id) {
  if (!K.TRAINS[id]) throw new Error('Ce train de vie n’existe pas.');
  m.carriere.compte.train = id;
}
/** Paie une dépense dans la limite du solde. Rend ce qui a été payé. */
export function payerAuMieux(m, x) {
  const v = Math.min(entier(x.montant), m.carriere.compte.solde);
  if (v > 0) operer(m, { ...x, montant: -v });
  return Math.max(0, v);
}
/**
 * Le 1er : salaire, frais de vie, puis rapprochement. Le solde ne passe jamais sous zéro : quand l'argent manque, les
 * dépenses se réduisent à ce qui reste, sans dette ni cadeau. `agent` : ce que coûte l'agent ce mois-ci.
 */
export function cloturer(m, payerAgent) {
  const c = m.carriere.compte,
    veille = ajouterJours(m.date, -1),
    mois = veille.slice(0, 7);
  if (c.dernier === mois || c.depuis >= m.date) return;
  regler(m);
  const total = joursDansMois(+mois.slice(0, 4), +mois.slice(5)),
    debut = [`${mois}-01`, c.depuis].sort()[1],
    jours = joursEntre(debut, m.date),
    du = fraisDuMois(coutDeVie(m), mois, c.depuis),
    id = `vie|${mois}`,
    paye = payerAuMieux(m, { id, type: 'vie', montant: du, motif: 'Frais de vie', contrepartie: 'Vie courante' });
  payerAgent(mois, jours / total);
  const { brut = 0, preleve = 0, ...flux } = c.flux,
    somme = Object.values(flux).reduce((s, v) => s + v, 0),
    { salaire = 0, vie = 0, agent = 0, ...autres } = flux;
  if (c.cloture + somme !== c.solde)
    m.incidents.push({ date: m.date, type: 'compte personnel', ecart: c.solde - c.cloture - somme });
  c.mois.push({
    ...{ mois, debut: c.cloture, fin: c.solde, brut, preleve, salaire, vie, agent },
    autres: Object.values(autres).reduce((s, v) => s + v, 0),
    ...(paye < du ? { reduit: true } : {}),
  });
  if (c.mois.length > 240) c.mois.shift();
  Object.assign(c, { dernier: mois, cloture: c.solde, flux: {} });
}
