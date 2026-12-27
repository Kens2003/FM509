/**
 * Résultat rapide : le match est calculé une seule fois, pendant que le score défile. Le résultat est enregistré dès
 * qu'il est connu ; fermer la fenêtre ou passer l'animation ne change donc rien. Un calcul trop long s'arrête de
 * lui-même et le match se joue alors avec le calcul des autres rencontres.
 */
import { h } from '../noyau/html.js';
import { mouvementReduit } from '../noyau/preferences.js';
import { ecusson } from '../composants/dessins.js';
import { empreinte } from '../../donnees/services/hasard.js';
import { compteRendu, creerMatch } from '../match/adaptateur.js';

/** Durées d'affichage, en secondes. */
export const DUREES = { match: 9, prolongation: 3, tir: 0.55, silence: 1.1 };
/** Un match complet, prolongation et tirs au but compris, tient largement dessous. */
const PAS_MAX = 420_000,
  TRANCHE = 14;

/** Calcule le match par petites tranches. Rend { m } ou { trop: true } ; `suivre(m)` est appelé à chaque tranche. */
export async function calculer(m, { suivre, attendre = () => new Promise((r) => setTimeout(r)), max = PAS_MAX } = {}) {
  let pas = 0;
  while (m.phase !== 'end') {
    const limite = performance.now() + TRANCHE;
    while (m.phase !== 'end' && performance.now() < limite) {
      m.step();
      if (++pas > max) return { trop: true };
    }
    suivre?.(m);
    await attendre();
  }
  return { m };
}
/** Score à une minute donnée, d'après la liste des buts. */
export const scoreA = (buts, min) => [0, 1].map((i) => buts.filter((b) => b.camp === i && b.min <= min).length);

export async function resultatRapide(ctx, d, id) {
  const { s } = ctx;
  if (document.querySelector('.rapide')) return;
  let fermer = null,
    passer = false,
    connue = 0,
    cr = null,
    erreur = null;
  const fenetre = ctx.fenetre({
    titre: `${d.comp}, ${d.tour}`,
    cls: 'rapide',
    boutons: [],
    monter: (el, f) => {
      fermer = f;
      el.querySelector('[data-passer]').onclick = () => (passer = true);
    },
    corps: h`<div class="rapide-score"><div>${ecusson(d.clubs[0], 64)}<b>${d.clubs[0].court}</b></div><strong><span data-score>0 – 0</span><time data-minute>0’</time></strong><div>${ecusson(d.clubs[1], 64)}<b>${d.clubs[1].court}</b></div></div><i class="rapide-barre"><b data-barre></b></i><ol class="rapide-buts" aria-live="polite"></ol><ol class="rapide-tirs" hidden></ol><div class="rang fin"><button type="button" class="btn discret" data-passer>Voir le score final</button></div>`,
  });
  const calcul = (async () => {
    const eq = d.equipes(),
      /* la graine vient de la partie et du match : relancer après une coupure redonne le même résultat */
      graine = empreinte(`${s.monde?.graine ?? 0}|${id}|${s.date}|rapide`),
      r = await calculer(creerMatch(graine, eq, { regle: d.regle, cle: [id] }), {
        suivre: (m) => (connue = m.phase === 'end' ? 999 : m.minute()),
      });
    if (r.trop) {
      await ctx.agir('resultatSecours', { id });
      cr = s.match(id).cr;
    } else {
      cr = compteRendu(r.m, eq);
      await ctx.agir('resultat', { id, cr });
    }
    connue = 999;
  })().catch((e) => (erreur = e));
  const $ = (q) => document.querySelector(`.rapide ${q}`),
    image = () => new Promise((r) => (document.hidden ? setTimeout(r, 60) : requestAnimationFrame(r)));
  if (!mouvementReduit()) await defiler();
  await calcul;
  if (erreur) {
    fermer?.();
    await fenetre;
    console.error(erreur);
    return ctx.avis(erreur.message, 'mauvais');
  }
  fermer?.();
  await fenetre;
  ctx.remplacer(`final/${id}?rapide=1`);

  async function defiler() {
    let ecoule = 0,
      avant = performance.now(),
      vus = 0;
    /* la minute affichée ne dépasse jamais ce qui est déjà calculé */
    for (;;) {
      await image();
      if (passer || erreur || !$('[data-score]')) return;
      const t = performance.now(),
        prolonge = cr?.prolongation,
        fin = prolonge ? 120 : 90;
      ecoule += Math.min(0.1, (t - avant) / 1000);
      avant = t;
      const vise =
          ecoule <= DUREES.match
            ? (90 * ecoule) / DUREES.match
            : prolonge
              ? 90 + (30 * (ecoule - DUREES.match)) / DUREES.prolongation
              : 90,
        min = Math.floor(Math.min(vise, connue, fin));
      $('[data-minute]').textContent = `${min}’`;
      $('[data-barre]').style.width = `${(100 * min) / fin}%`;
      if (!cr) {
        /* le temps d'écran rattrape le calcul, sans le devancer */
        if (vise > connue) ecoule = (connue / 90) * DUREES.match;
        if (ecoule >= DUREES.match) ecoule = DUREES.match - 0.01;
        continue;
      }
      const buts = cr.buts.filter((b) => b.min <= min || (min === fin && b.min > min));
      if (buts.length !== vus) {
        for (const b of buts.slice(vus))
          $('.rapide-buts').insertAdjacentHTML(
            'beforeend',
            String(
              h`<li class="${b.camp ? 'ext' : 'dom'}"><b>${b.min}’</b> ${b.nom}${b.pen ? ' (pen.)' : ''}${b.csc ? ' (c.s.c.)' : ''}</li>`,
            ),
          );
        vus = buts.length;
        $('[data-score]').textContent = [0, 1].map((i) => buts.filter((b) => b.camp === i).length).join(' – ');
      }
      if (min >= fin) break;
    }
    if (cr.tab && !passer) await tirs();
    if (!passer) await new Promise((r) => setTimeout(r, DUREES.silence * 1000));
  }
  /** Les tirs au but, un par un. */
  async function tirs() {
    const zone = $('.rapide-tirs'),
      l = cr.faits.filter((x) => x.type === 'tir');
    zone.hidden = false;
    $('[data-minute]').textContent = 'Tirs au but';
    for (const x of l) {
      if (passer || !$('.rapide-tirs')) return;
      zone.insertAdjacentHTML('beforeend', String(h`<li class="${x.camp ? 'ext' : 'dom'}">${x.texte}</li>`));
      zone.scrollTop = zone.scrollHeight;
      await new Promise((r) => setTimeout(r, DUREES.tir * 1000));
    }
    $('[data-score]').textContent = `${cr.score.join(' – ')} (${cr.tab.join(' – ')})`;
  }
}
