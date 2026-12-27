/** Paiement d'un transfert : calendrier exact sous le montant, montants libres et risque de trésorerie. */
import { h, brut } from '../noyau/html.js';
import { icone } from '../noyau/icones.js';
import { date, euros } from '../noyau/format.js';
import { anniversaire, echeancier } from '../../carriere/finances.js';

const CHOIX = [
  ['1', 'En une fois'],
  ['2', 'En deux ans, parts égales'],
  ['3', 'En trois ans, parts égales'],
  ['libre', 'En trois ans, montants choisis'],
];
/** Échéances d'un prix en euros : [{ date, montant }]. La somme vaut toujours le prix. */
export const calendrier = (jour, { montant, versements = 1, tranches = null }) =>
  echeancier(Math.round(montant * 100), versements, tranches?.map((v) => Math.round(v * 100)) ?? null).map((v, k) => ({
    date: anniversaire(jour, k),
    montant: v / 100,
  }));
/**
 * Ce que l'achat laisse en caisse. `ventes` : accords de vente pas encore conclus ; on ne compte jamais dessus.
 * Rend une phrase, ou null si rien ne presse.
 */
export function risque(s, echeances, { sauf = null } = {}) {
  const f = s.finances;
  if (!f?.mois) return null;
  const fin = anniversaire(s.date, 1),
    dues = -(f.echeances ?? []).filter((x) => x.montant < 0 && x.date < fin).reduce((t, x) => t + x.montant, 0),
    /* accords d'achat en attente du contrat du joueur : leur première part partira aussi */
    promis = s.offres
      .filter((o) => o.sens === 'envoyee' && o.statut === 'acceptee' && o.id !== sauf)
      .reduce((t, o) => t + (o.montant ? calendrier(s.date, o)[0].montant : 0), 0),
    reste = f.tresorerie - echeances[0].montant - dues - promis,
    ventes = s.offres.filter((o) => o.sens === 'recue' && o.accord && o.statut === 'attente'),
    attendu = ventes.reduce((t, o) => t + calendrier(s.date, o)[0].montant, 0),
    seuil = f.salaires.utilise / 12;
  if (reste >= seuil) return null;
  return ventes.length
    ? `Sans la vente de ${ventes.map((o) => s.joueur(o.joueurId)?.court).join(' et ')} (${euros(attendu)}), la caisse descendrait à ${euros(reste)}. Attendez qu’elle soit signée.`
    : `La caisse descendrait à ${euros(reste)}, avec les paiements déjà promis pour l’année. Une vente serait prudente.`;
}
/** Tableau des échéances, total garanti et marge. */
export function apercu(s, x, { recue = false, marge = null, sauf = null } = {}) {
  if (!x.montant) return h`<p class="doux">Aucune indemnité à payer.</p>`;
  const l = calendrier(s.date, x),
    alerte = recue ? null : risque(s, l, { sauf });
  return h`<ol class="echeancier">${l.map((e, k) => h`<li><small>${k ? date(e.date) : recue ? 'À la signature' : 'Aujourd’hui'}</small><b>${euros(e.montant)}</b></li>`)}</ol><dl class="echeancier-total"><div><dt>Total garanti</dt><dd>${euros(x.montant)}</dd></div>${x.bonus ? h`<div><dt>Bonus, si les conditions sont remplies</dt><dd>${euros(x.bonus)}</dd></div>` : ''}${marge === null ? '' : h`<div><dt>Marge restante</dt><dd>${euros(marge - x.montant)}</dd></div>`}</dl>${alerte ? h`<p class="alerte">${icone('faTriangleExclamation')}<span>${alerte}</span></p>` : ''}`;
}
/** Champ « Paiement » et ses montants libres, avec l'aperçu juste dessous. */
export function champsPaiement(s, o, options) {
  const libre = Boolean(o.tranches),
    [a = Math.round(o.montant / 2), b = Math.round(o.montant / 4)] = o.tranches ?? [];
  return h`<div class="paiement"><label class="champ"><span>Paiement</span><select name="versements" data-a-change="paiement">${CHOIX.map(
    ([v, n]) =>
      h`<option value="${v}"${v === (libre ? 'libre' : String(o.versements ?? 1)) ? brut(' selected') : ''}>${n}</option>`,
  )}</select></label><div class="champs tranches"${libre ? '' : brut(' hidden')}>${[
    ['tranche1', 'Première année', a],
    ['tranche2', 'Deuxième année', b],
  ].map(
    ([k, n, v]) =>
      h`<label class="champ"><span>${n}</span><span class="champ-ic apres"><input type="number" name="${k}" min="0" step="50000" value="${v}"${o.tranches ? '' : h` data-auto="${v}"`} inputmode="numeric" data-a-change="paiement" /><i>€</i></span></label>`,
  )}<p class="doux">Le solde est payé la troisième année.</p></div><div class="apercu-paiement" aria-live="polite">${apercu(s, o, options)}</div></div>`;
}
const champ = (n) => document.querySelector(`[name="${n}"]`);
/** { versements, tranches } en euros. Le solde complète toujours le prix. */
export function lirePaiement(montant) {
  const v = champ('versements')?.value ?? '1';
  if (v !== 'libre') return { versements: Number(v), tranches: null };
  const [a, b] = ['tranche1', 'tranche2'].map((n) => Math.round(Number(champ(n).value) || 0));
  if (a < 0 || b < 0 || a + b > montant) {
    champ('tranche1').setAttribute('aria-invalid', 'true');
    throw new Error(`Les deux premiers paiements dépassent le prix de ${euros(montant)}.`);
  }
  for (const n of ['tranche1', 'tranche2']) champ(n).removeAttribute('aria-invalid');
  return { versements: 3, tranches: [a, b, montant - a - b] };
}
/** Redessine l'aperçu après une saisie. */
export function rafraichir(s, options) {
  const zone = document.querySelector('.apercu-paiement');
  if (!zone) return;
  const libre = champ('versements').value === 'libre',
    montant = Math.max(0, Math.round(Number(champ('offreMontant')?.value) || 0));
  document.querySelector('.tranches').hidden = !libre;
  /* tant qu'ils n'ont pas été touchés, les deux premiers paiements suivent le prix */
  const libres = [champ('tranche1'), champ('tranche2')];
  if (libres.every((c) => c.value === c.dataset.auto))
    [2, 4].forEach((part, k) => {
      libres[k].value = libres[k].dataset.auto = String(Math.round(montant / part));
    });
  try {
    zone.innerHTML = apercu(s, { montant, ...lirePaiement(montant) }, options);
  } catch (e) {
    zone.innerHTML = h`<p class="alerte urgente">${icone('faTriangleExclamation')}<span>${e.message}</span></p>`;
  }
}
