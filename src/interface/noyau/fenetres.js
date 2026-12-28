/** Fenêtres, menus contextuels, messages brefs et bulles d'aide. */
import { h, brut } from './html.js';
import { icone } from './icones.js';

export function fenetre({
  titre,
  corps,
  boutons = [{ id: 'fermer', nom: 'Fermer' }],
  large,
  cls = '',
  surAction,
  monter,
}) {
  return new Promise((fini) => {
    const d = document.createElement('dialog'),
      avant = document.activeElement;
    d.className = `fenetre ${large ? 'large' : ''} ${cls}`;
    d.setAttribute('aria-labelledby', 'titre-fenetre');
    d.innerHTML = h`<form method="dialog"><header><h2 id="titre-fenetre">${titre}</h2><button type="button" class="btn-ic" data-f="" aria-label="Fermer">${icone('faXmark')}</button></header><div class="fenetre-corps">${corps}</div>${boutons.length ? h`<footer>${boutons.map((b) => h`<button type="button" class="btn ${b.genre || ''}" data-f="${b.id}"${b.raison ? brut(' disabled') : ''}>${b.nom}</button>`)}</footer>` : ''}</form>`;
    let clos = false,
      occupe = false;
    const fermer = (v) => {
      if (clos) return;
      clos = true;
      d.close();
      d.remove();
      if (avant?.isConnected) avant.focus({ preventScroll: true });
      fini(v || null);
    };
    /* le second clic d'un double-clic tombe sur la fenêtre qui vient de s'ouvrir : il ne doit ni la fermer ni décider */
    const ouverte = performance.now();
    d.addEventListener('click', async (e) => {
      if (performance.now() - ouverte < 400 && (e.target === d || e.detail > 1)) return e.preventDefault();
      const b = e.target.closest('[data-f]');
      if (b) {
        if (b.dataset.f && surAction) {
          if (occupe) return;
          occupe = true;
          b.disabled = true;
          try {
            if ((await surAction(b.dataset.f, d)) === false) return;
          } catch (x) {
            return erreurDans(d, x.message);
          } finally {
            occupe = false;
            b.disabled = false;
          }
        }
        return fermer(b.dataset.f);
      }
      if (e.target.closest('a[href]')) return fermer('lien');
      if (e.target === d) fermer(null);
    });
    d.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (!occupe) fermer(null);
    });
    d.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      d.querySelector('footer .btn.fort, footer .btn.danger')?.click();
    });
    /* touches annoncées sur les boutons ; celle qui a ouvert la fenêtre doit d'abord être relâchée */
    if (boutons.some((b) => b.touche)) {
      let pret = false;
      setTimeout(() => (pret = true), 250);
      d.addEventListener('keyup', () => (pret = true));
      d.addEventListener('keydown', (e) => {
        const b = boutons.find((x) => x.touche && x.touche === e.key.toLowerCase());
        if (!b || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, select, textarea, a[href]')) return;
        e.preventDefault();
        if (pret && !e.repeat && !b.raison) d.querySelector(`[data-f="${b.id}"]`).click();
      });
    }
    addEventListener('popstate', () => fermer(null), { once: true });
    document.body.append(d);
    d.showModal();
    monter?.(d, fermer);
    (d.querySelector('[autofocus]') || d.querySelector('footer .btn:last-child') || d.querySelector('button')).focus();
  });
}
export function erreurDans(el, texte) {
  let p = el.querySelector('.erreur-bloc');
  if (!p) {
    p = document.createElement('p');
    p.className = 'erreur-bloc';
    p.setAttribute('role', 'alert');
    (el.querySelector('.fenetre-corps') || el).append(p);
  }
  p.textContent = texte;
  return false;
}
export const confirmer = async ({ titre, texte, oui = 'Confirmer', non = 'Annuler', danger }) =>
  (await fenetre({
    titre,
    corps: h`<p>${texte}</p>`,
    boutons: [
      { id: 'non', nom: non },
      { id: 'oui', nom: oui, genre: danger ? 'danger' : 'fort' },
    ],
  })) === 'oui';
export const demanderTexte = async ({ titre, etiquette, valeur = '', oui = 'Enregistrer', max = 60 }) => {
  let r = null;
  const c = await fenetre({
    titre,
    corps: h`<label class="champ"><span>${etiquette}</span><input name="texte" maxlength="${max}" value="${valeur}" autofocus autocomplete="off" /></label>`,
    boutons: [
      { id: 'non', nom: 'Annuler' },
      { id: 'oui', nom: oui, genre: 'fort' },
    ],
    surAction(id, d) {
      if (id !== 'oui') return true;
      r = d.querySelector('input').value.trim();
      return r ? true : erreurDans(d, 'Ce champ ne peut pas être vide.');
    },
    monter: (d) => d.querySelector('input').select(),
  });
  return c === 'oui' ? r : null;
};

let toastEl, minuterie;
/** Un seul message bref à la fois : le suivant remplace le précédent. */
export function avis(texte, ton = '') {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.setAttribute('role', 'status');
    document.body.append(toastEl);
  }
  toastEl.className = `avis ${ton}`;
  toastEl.innerHTML = h`${icone(ton === 'mauvais' ? 'faTriangleExclamation' : 'faCheck')}<span>${texte}</span>`;
  requestAnimationFrame(() => toastEl.classList.add('vu'));
  clearTimeout(minuterie);
  minuterie = setTimeout(() => toastEl.classList.remove('vu'), 3600);
}

let menu;
export function fermerMenu() {
  if (!menu) return;
  const { el, retour } = menu;
  menu = null;
  el.remove();
  if (retour?.isConnected) retour.focus({ preventScroll: true });
}
/** groupes = [{ nom, entrees: [{ nom, ic, href | faire, raison, aide }] }] */
export function ouvrirMenu(x, y, titre, groupes, retour = document.activeElement) {
  fermerMenu();
  const el = document.createElement('div'),
    entrees = groupes.flatMap((g) => g.entrees);
  el.className = 'menu-contexte';
  el.setAttribute('role', 'menu');
  el.setAttribute('aria-label', titre);
  el.innerHTML = h`<p>${titre}</p><div class="menu-groupes">${groupes.map(
    (g) =>
      h`<div role="group" aria-label="${g.nom}"><h3 aria-hidden="true">${g.nom}</h3>${g.entrees.map((e) =>
        e.href
          ? h`<a role="menuitem" tabindex="-1" href="${e.href}">${icone(e.ic)}<span>${e.nom}</span></a>`
          : h`<button type="button" role="menuitem" tabindex="-1" data-i="${entrees.indexOf(e)}"${e.raison ? h` aria-disabled="true"` : ''}>${icone(e.ic)}<span>${e.nom}${(e.raison || e.aide) && h`<small>${e.raison || e.aide}</small>`}</span></button>`,
      )}</div>`,
  )}</div>`;
  document.body.append(el);
  const r = el.getBoundingClientRect();
  el.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  el.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
  menu = { el, retour };
  const items = [...el.querySelectorAll('[role=menuitem]')];
  items[0]?.focus({ preventScroll: true });
  el.addEventListener('keydown', (e) => {
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      items.at(e.key === 'Home' ? 0 : -1).focus();
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      fermerMenu();
    }
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[role=menuitem]');
    if (!b || b.getAttribute('aria-disabled')) return;
    const entree = entrees[b.dataset.i];
    fermerMenu();
    /* une action qui échoue le dit : rien ne se perd en silence */
    Promise.resolve(entree?.faire?.()).catch((x) => avis(x.message, 'mauvais'));
  });
}
addEventListener('pointerdown', (e) => menu && !menu.el.contains(e.target) && fermerMenu(), true);
addEventListener('scroll', () => menu && fermerMenu(), { passive: true });

let bulle;
export function montrerBulle(cible, contenu, cls = '') {
  cacherBulle();
  bulle = document.createElement('div');
  bulle.className = `bulle ${cls}`;
  bulle.setAttribute('role', 'tooltip');
  bulle.innerHTML = contenu;
  document.body.append(bulle);
  const c = cible.getBoundingClientRect(),
    r = bulle.getBoundingClientRect(),
    dessus = c.top - r.height - 8;
  bulle.style.left = `${Math.max(8, Math.min(c.left + c.width / 2 - r.width / 2, innerWidth - r.width - 8))}px`;
  bulle.style.top = `${dessus > 8 ? dessus : c.bottom + 8}px`;
}
export function cacherBulle() {
  bulle?.remove();
  bulle = null;
}
