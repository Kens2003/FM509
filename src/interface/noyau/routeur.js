/** Adresses de la forme #/apercu/joueur/12?onglet=stats. Garde l'ordre des pages et leur défilement. */
export function lire(hash) {
  const [chemin, requete = ''] = hash.replace(/^#\/?/, '').split('?');
  const parts = chemin.split('/').filter(Boolean).map(decoder);
  const espace = parts[0] === 'carriere' || parts[0] === 'apercu' ? parts.shift() : null;
  return {
    espace,
    page: parts[0] || (espace ? 'quartier' : 'menu'),
    id: parts[1] ?? null,
    sous: parts[2] ?? null,
    q: Object.fromEntries(new URLSearchParams(requete)),
  };
}
function decoder(t) {
  try {
    return decodeURIComponent(t);
  } catch {
    return t;
  }
}
export function ecrireAdresse({ espace, page, id, sous, q = {} }) {
  const chemin = [espace, page === 'menu' && !espace ? null : page, id, sous].filter(
    (x) => x !== null && x !== undefined,
  );
  const r = new URLSearchParams(
    Object.entries(q).filter(([, v]) => v !== '' && v !== null && v !== undefined),
  ).toString();
  return '#/' + chemin.map(encodeURIComponent).join('/') + (r ? '?' + r : '');
}

let espaceCourant = null;
/** Lien vers une page du même espace (carrière ou aperçu). */
export const lien = (chemin) => '#/' + (espaceCourant ? espaceCourant + '/' : '') + chemin;

export function creerRouteur(afficher) {
  const defilement = new Map();
  let i = history.state?.i ?? 0,
    max = Number(sessionStorageLire('max') ?? i),
    seuil = Number(sessionStorageLire('seuil') ?? 0);
  if (max < i) max = i;
  history.scrollRestoration = 'manual';
  if (history.state?.i === undefined) history.replaceState({ i }, '');

  function noter() {
    sessionStorageEcrire('max', max);
    sessionStorageEcrire('seuil', seuil);
  }
  function rendre(retour) {
    const r = lire(location.hash);
    if (r.espace !== espaceCourant) {
      espaceCourant = r.espace;
      if (!retour) seuil = i;
    }
    noter();
    afficher(r, { retour, y: retour ? (defilement.get(i) ?? 0) : 0 });
  }
  addEventListener('scroll', () => defilement.set(i, scrollY), { passive: true });
  addEventListener('popstate', () => {
    if (history.state?.i === undefined) {
      i += 1;
      max = i;
      defilement.delete(i);
      history.replaceState({ i }, '');
      rendre(false);
    } else {
      i = history.state.i;
      rendre(true);
    }
  });
  return {
    demarrer: () => rendre(false),
    aller(adresse) {
      if (location.hash === adresse) return rendre(false);
      location.hash = adresse;
    },
    remplacer(adresse) {
      history.replaceState({ i }, '', adresse);
      rendre(true);
    },
    /** Change les filtres ou l'onglet sans ajouter d'étape ni bouger la page. */
    maj(q) {
      const r = lire(location.hash);
      history.replaceState({ i }, '', ecrireAdresse({ ...r, q: { ...r.q, ...q } }));
      return lire(location.hash);
    },
    get peutReculer() {
      return i > seuil;
    },
    get peutAvancer() {
      return i < max;
    },
  };
}
function sessionStorageLire(c) {
  try {
    return sessionStorage.getItem('fm509.nav.' + c);
  } catch {
    return null;
  }
}
function sessionStorageEcrire(c, v) {
  try {
    sessionStorage.setItem('fm509.nav.' + c, v);
  } catch {
    /* sans mémoire de session, seules les flèches perdent leur état au rechargement */
  }
}
