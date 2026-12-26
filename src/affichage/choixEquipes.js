/**
 * Choix des deux équipes : la France et le Brésil d'origine, ou deux clubs de la base de données.
 * La base n'est chargée qu'à l'ouverture de cet écran, puis un championnat à la fois.
 */
const $ = (id) => document.getElementById(id);
const SELECTIONS = 'selections';

const element = (balise, props = {}, ...enfants) => {
  const e = Object.assign(document.createElement(balise), props);
  e.append(...enfants);
  return e;
};
const lien = (textContent, href) => element('a', { textContent, href, target: '_blank', rel: 'noopener' });
const options = (select, liste, choisi) => {
  select.replaceChildren(...liste.map(([value, textContent]) => element('option', { value, textContent })));
  if (choisi !== undefined) select.value = choisi;
};

/** selections : équipes d'origine ; changer(equipes) prépare le match choisi. */
export function installerChoix(selections, changer) {
  const panneau = $('choix'),
    message = element('p', { id: 'choix-message', role: 'status' }),
    valider = element('button', { className: 'fort', textContent: 'Valider' }),
    cotes = ['Domicile', 'Extérieur'].map((titre, i) => {
      const championnat = element('select'),
        club = element('select'),
        fiche = element('p', { className: 'fiche-club' });
      return {
        i,
        championnat,
        club,
        fiche,
        bloc: element(
          'fieldset',
          {},
          element('legend', { textContent: titre }),
          element('label', { textContent: 'Championnat' }, championnat),
          element('label', { textContent: 'Équipe' }, club),
          fiche,
        ),
      };
    }),
    fermerBouton = element('button', { type: 'button', textContent: 'Annuler' }),
    formulaire = element(
      'form',
      {},
      element('h2', { textContent: 'Choisir les équipes' }),
      element('div', { className: 'cotes' }, ...cotes.map((c) => c.bloc)),
      message,
      element('div', { className: 'actions' }, valider, fermerBouton),
      /* mention exigée par la licence des données */
      element(
        'p',
        { className: 'credit' },
        'Clubs et joueurs d’après ',
        lien('Wikipédia', 'https://en.wikipedia.org/'),
        ' et ',
        lien('Wikidata', 'https://www.wikidata.org/'),
        ', ',
        lien('CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr'),
        '. Notes estimées par le jeu, sans lien avec les clubs ni les joueurs.',
      ),
    );
  panneau.append(formulaire);
  let base = null,
    adaptateur = null,
    tour = 0;

  /* pendant le choix, les boutons du match sont hors d'atteinte */
  const ouvrir = (oui) => {
    panneau.hidden = !oui;
    document.querySelector('footer').inert = oui;
  };
  const fermer = () => {
    tour++;
    ouvrir(false);
    $('equipes').focus({ preventScroll: true });
  };
  function montrerClubs(c, choisi) {
    const l = c.championnat.value;
    options(
      c.club,
      l === SELECTIONS
        ? selections.map((e, i) => [String(i), e.name])
        : base
            .clubsDe(l)
            .map((x) => [x.id, x.identite.nomCourt])
            .sort((a, b) => a[1].localeCompare(b[1], 'fr')),
      choisi,
    );
    montrerFiche(c);
  }
  async function montrerFiche(c) {
    const id = c.club.value;
    c.fiche.textContent = '';
    if (c.championnat.value === SELECTIONS) return;
    const club = base.club(id),
      [entraineur, stade] = await Promise.all([
        club.sportif?.entraineurId ? base.entraineur(club.sportif.entraineurId) : null,
        club.stadeId ? base.stade(club.stadeId) : null,
      ]);
    if (c.club.value !== id) return;
    c.fiche.textContent = [
      club.sportif?.niveauEquipe != null && `Niveau estimé ${club.sportif.niveauEquipe}`,
      entraineur && `Entraîneur : ${entraineur.identite.nomUsuel}`,
      stade?.nom,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  /** Équipe choisie d'un côté : équipe d'origine, ou club de la base avec son effectif. */
  async function choisie(c) {
    if (c.championnat.value === SELECTIONS) return { origine: selections[Number(c.club.value)] };
    return { club: base.club(c.club.value), joueurs: await base.effectif(c.club.value) };
  }

  for (const c of cotes) {
    c.championnat.onchange = () => montrerClubs(c);
    c.club.onchange = () => montrerFiche(c);
  }
  fermerBouton.onclick = fermer;
  panneau.onkeydown = (e) => {
    if (e.key === 'Escape') fermer();
  };
  $('equipes').onclick = async () => {
    ouvrir(true);
    message.textContent = base ? '' : 'Chargement des championnats…';
    valider.disabled = !base;
    const n = ++tour;
    fermerBouton.focus({ preventScroll: true });
    if (base) return;
    try {
      const [lecteur, a] = await Promise.all([
        import('../donnees/services/lecteurNavigateur.js'),
        import('../donnees/adaptateurs/adaptateurMoteur.js'),
      ]);
      base = await lecteur.ouvrirBase();
      adaptateur = a;
      const championnats = [
        [SELECTIONS, 'Sélections'],
        ...[...base.championnats.values()].map((x) => [x.id, x.nomCourt]),
      ];
      for (const c of cotes) {
        options(c.championnat, championnats, SELECTIONS);
        montrerClubs(c, String(c.i));
      }
      valider.disabled = false;
      if (n === tour) {
        message.textContent = '';
        cotes[0].championnat.focus({ preventScroll: true });
      }
    } catch (e) {
      console.error(e);
      message.textContent = 'Les clubs ne peuvent pas être chargés. Vérifiez la connexion, puis rouvrez cet écran.';
    }
  };
  formulaire.onsubmit = async (e) => {
    e.preventDefault();
    if (cotes[0].championnat.value === cotes[1].championnat.value && cotes[0].club.value === cotes[1].club.value) {
      message.textContent = 'Choisissez deux équipes différentes.';
      return;
    }
    const n = ++tour;
    valider.disabled = true;
    message.textContent = 'Préparation des équipes…';
    try {
      const [a, b] = await Promise.all(cotes.map(choisie));
      if (n !== tour) return;
      const equipes = adaptateur.preparerMatch(a, b);
      message.textContent = '';
      ouvrir(false);
      changer(equipes);
    } catch (erreur) {
      console.error(erreur);
      message.textContent =
        erreur.name === 'EffectifIncomplet' ? erreur.message : 'Les équipes ne peuvent pas être préparées.';
    } finally {
      valider.disabled = false;
    }
  };
}
