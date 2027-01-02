/**
 * Carrière réelle : la sauvegarde, la base de données et le monde vivant (src/carriere/monde.js). Les écrans lisent des
 * copies traduites ; toute décision passe par `agir`, qui rend une raison précise en cas de refus.
 */
import * as analyste from '../../carriere/analyste.js';
import * as medical from '../../carriere/medical.js';
import * as projet from '../../carriere/projet.js';
import * as rotation from '../../carriere/rotation.js';
import * as chronique from '../../carriere/chronique.js';
import { NON_INTEGRE } from './source.js';
import { SourceBase } from './avecBase.js';
import { conseils } from './conseils.js';
import { attentes } from '../../carriere/attentes.js';
import * as A from '../../carriere/avance.js';
import * as R from './raccordement.js';
import * as T from './traduction.js';
import * as sauvegardes from '../noyau/sauvegardes.js';
import { nomPays } from '../composants/dessins.js';
import { alertesChoisies, preferences } from '../noyau/preferences.js';
import { jourSemaine } from '../noyau/format.js';
import { normaliser } from '../tactique/composition.js';
import { joursEntre } from '../../donnees/services/calculAge.js';
import { empreinte } from '../../donnees/services/hasard.js';
import { Monde } from '../../carriere/monde.js';
import * as B from '../../carriere/budgets.js';
import * as N from '../../carriere/negociations.js';
import * as mercato from '../../carriere/mercato.js';
import * as C from '../../carriere/competitions.js';
import { changerDeSaison, moyennesParGroupe, ordreParPays, saisonFinie } from '../../carriere/saisons.js';
import { etatDefi, lancerDefi } from '../../carriere/defis.js';
import { lireObjectifs } from '../../carriere/objectifs.js';
import * as entrainement from '../../carriere/entrainement.js';
import * as ballonOr from '../../carriere/recompenses/ballonOr.js';
import * as H from '../../carriere/habitudes.js';
import * as personnel from '../../carriere/personnel.js';
import * as bancs from '../../carriere/banc.js';
import { nomDe } from '../../carriere/banc.js';
import * as confiance from '../../carriere/confiance.js';
import { besoins, statutPour } from '../../carriere/marche.js';
import * as E from '../../carriere/recruteur.js';
import { peutPreSigner } from '../../carriere/regles.js';
import { signature } from '../../tactique/signature.js';
import { ageDe, ficheDe } from '../../carriere/joueurs.js';
import * as formation from '../../carriere/formation.js';
import * as mandats from '../../carriere/mandats.js';
import * as budget from '../../carriere/direction.js';
import { texteDe } from '../../carriere/manager/engagements.js';
import * as courrier from '../../carriere/courrier.js';
import * as europe from '../../carriere/europe.js';
import * as contrats from '../../carriere/contrats.js';
import * as valeurs from '../../carriere/valeurs.js';
import * as prets from '../../carriere/prets.js';
import * as pronostics from '../../carriere/pronostics.js';
import * as suites from '../../carriere/suites.js';
import * as temps from '../../carriere/tempsDeJeu.js';
import * as transit from '../../carriere/transit.js';
import * as echanges from '../../carriere/echanges.js';
import { notesRecentes } from '../../carriere/presse/faits.js';
import * as presse from '../../carriere/presse/entretien.js';
import { motDe } from '../../carriere/presse/relations.js';
import { repondrePresse } from '../../carriere/vie.js';
import * as pro from './professionnel.js';
import * as SEL from './selections.js';
import * as X from '../../selections/index.js';
import { NATION } from '../../donnees/configuration/associations.js';
import { equiperNations } from '../../donnees/adaptateurs/adaptateurMoteur.js';

const CENT = 100;
const enCentimes = (x) => Object.fromEntries(Object.entries(x ?? {}).map(([k, v]) => [k, v * CENT]));
/** Conditions d'une offre saisies en euros ; un champ absent garde sa valeur dans le dossier. */
function conditions(x) {
  const r = {};
  for (const k of ['montant', 'bonus', 'option']) if (x[k] !== undefined) r[k] = x[k] * CENT;
  for (const k of ['revente', 'versements', 'condition', 'part']) if (x[k] !== undefined) r[k] = x[k];
  if (x.clauses) r.clauses = enCentimes(x.clauses);
  if (x.tranches !== undefined) r.tranches = x.tranches?.map((v) => v * CENT) ?? null;
  return r;
}
/** Vitesse de circulation du ballon par pays, à peine différente : elle colore le match sans favoriser personne. */
const RYTHMES = { ENG: 1.05, GER: 1.03, ITA: 0.98 };
/** Choix du manager qui ne changent rien au monde : inutile de le relire ou de le réécrire. */
const LEGERES = ['compo', 'planMatch', 'tactique', 'guide'];
const PAUSE = () => new Promise((ok) => setTimeout(ok));
/** Au-delà, « Continuer » rend la main même s'il ne s'est rien passé. */
const JOURS_MAX = 10,
  JOURS_CALMES = 24,
  JOURS_LIBRES = 90;
/** Une longue avance s'enregistre à chaque arrêt, et toutes les semaines simulées en route. */
const JOURS_ENTRE_SAUVEGARDES = 7;

export class SourceCarriere extends SourceBase {
  /** `raccord` : { base, catalogue, profils }, voir base.js. Sans lui, la carrière s'ouvre sans clubs ni joueurs. */
  constructor(sauvegarde, raccord = null) {
    super(raccord?.base ?? null);
    this.sauvegarde = sauvegarde;
    this.raccord = raccord;
    this.modifie = false;
    /* comptes rendus déjà relus, joueurs déjà traduits */
    this.relus = new Map();
    this.traduits = new Map();
    this.monde = null;
    this.echecSauvegarde = null;
    Object.assign(this, {
      date: sauvegarde.date,
      saison: sauvegarde.saison,
      manager: { ...sauvegarde.manager },
      clubId: sauvegarde.clubId,
      tactiques: sauvegarde.donnees.tactiques || [],
      compo: sauvegarde.donnees.compo || null,
      planMatch: sauvegarde.donnees.planMatch || null,
      /* premier jour : absent des carrières d'avant, qui n'ont rien à revoir */
      guide: sauvegarde.donnees.guide || null,
      /* longue avance interrompue : proposée au retour, jamais relancée d'elle-même */
      trajet: A.relireTrajet(sauvegarde.donnees.trajet),
      defi: null,
    });
    /* fiches au format de la base, calculées seulement pour les joueurs demandés */
    this.origines = { get: (id) => this.fiche(id) };
    this.ouvertA = Date.now();
  }
  /** Ouvre une carrière complète : dix championnats, contrats, puis le monde sauvegardé ou neuf. */
  static async ouvrir(sauvegarde, raccord) {
    const s = new SourceCarriere(sauvegarde, raccord);
    await s.creerMonde();
    return s;
  }
  async creerMonde() {
    const { base, profils = [] } = this.raccord,
      fournies = this.raccord.selections ?? null,
      selections = typeof fournies === 'function' ? await fournies() : fournies,
      d = this.sauvegarde.donnees,
      contrats = new Map();
    await Promise.all(
      [...base.editions.keys()].map(async (l) => {
        const [, c] = await Promise.all([base.chargerChampionnat(l), base.contratsDe(l)]);
        for (const x of c) contrats.set(x.id, x);
      }),
    );
    const stades = await base.lire('stades.json');
    this.stades = new Map(stades.map((x) => [x.id, x]));
    const commun = {
        base,
        contrats,
        profils,
        selections,
        manager: this.manager.nom,
        personne: R.personne(this.manager),
      },
      connu = base.club(this.clubId)?.championnatActuelId ? this.clubId : null,
      jouee = d.saison && Object.values(d.saison.championnats ?? {}).some((c) => c.resultats?.some(Boolean));
    try {
      if (d.monde) this.monde = new Monde({ ...commun, etat: d.monde });
      else if (d.defi) {
        this.monde = new Monde({ ...commun, graine: empreinte(this.sauvegarde.id), date: '2026-07-01' });
        lancerDefi(this.monde, d.defi);
      } else {
        this.monde = new Monde({
          ...{ ...commun, graine: empreinte(this.sauvegarde.id), date: '2026-07-01', moi: connu },
          ancienne: jouee ? d.saison : null,
        });
        /* sauvegarde d'avant les coupes : résultats gardés, le reste du monde rejoint la date */
        this.monde.rattraper(this.sauvegarde.date);
        /* une carrière neuve peut commencer directement à la tête d'une sélection */
        if (d.nation && this.monde.sel) X.poste.commencer(this.monde, d.nation);
      }
    } catch (e) {
      console.error(e);
      throw new sauvegardes.ErreurSauvegarde('Le calendrier de cette sauvegarde est endommagé.');
    }
    const ids = [...this.monde.clubs.values()].map((c) => c.fiche.sportif?.entraineurId).filter(Boolean),
      noms = await Promise.all(ids.map(async (id) => [id, (await base.entraineur(id))?.identite.nomUsuel ?? null]));
    this.monde.nomsCoachs = new Map(noms);
    this.installer();
  }
  /** Tout ce qui ne change qu'avec la saison ou le club dirigé. */
  installer() {
    const m = this.monde,
      nom = (id) => m.clubs.get(id)?.nom ?? '';
    this.saison = `${m.annee}-${m.annee + 1}`;
    this.relus.clear();
    this.clubs = [...m.clubs.values()].map((c) => T.club(m, c, this.stades));
    this.championnats = [...m.base.championnats.keys()].map((id) => T.championnat(m, id, nom));
    this.pays = [...this.raccord.catalogue.pays, { id: 'EUR', nom: 'Europe' }];
    this.passe = [
      ...R.palmares(this.clubs, this.championnats, '2026-2027'),
      ...T.anciensTitres(m, C.TITRES, '2026-2027'),
    ].sort((a, b) => (a.saison < b.saison ? 1 : -1));
    this.synchroniser();
  }
  /** Relit le monde après une action ou une avance du temps. */
  synchroniser() {
    const m = this.monde;
    this.date = m.date;
    this.clubId = m.moi;
    this.selection = SEL.poste(this);
    this.groupeNational = null;
    for (const c of m.clubs.values())
      if (!this.clubs.some((x) => x.id === c.id)) this.clubs.push(T.club(m, c, this.stades));
    for (const x of this.clubs) {
      const c = m.clubs.get(x.id);
      Object.assign(x, {
        entraineur: nomDe(m, c.coach.id),
        entraineurId: c.coach.id,
        interim: Boolean(c.interim),
        grade: c.coach.grade,
      });
      x.jeu = { ...T.jeu(c.coach), formation: c.coach.formation };
    }
    this.competitions = [...this.championnats, ...Object.values(m.epreuves).map((e) => T.epreuve(m, e))];
    this.joueurs = [];
    for (const j of m.joueurs.values()) {
      if (j.retraite) continue;
      const u = T.joueur(m, j, this.traduits.get(j.id));
      this.traduits.set(j.id, u);
      this.joueurs.push(u);
    }
    const source = this;
    for (const x of m.saison.matchs)
      if (!Object.hasOwn(x, 'cr'))
        Object.defineProperty(x, 'cr', {
          configurable: true,
          get() {
            return source.compteRendu(this);
          },
        });
    for (const [id, r] of Object.entries(m.reports)) {
      const x = m.saison.parId.get(id);
      if (x && !r.nonResolu)
        Object.assign(x, { dateInitiale: r.initiale, statut: x.score ? 'termine' : 'reprogramme' });
    }
    this.matchs = m.saison.matchs;
    this.messages = m.messages;
    this.articles = m.articles;
    this.heure = N.dernierJour(m) ? (m.heure ?? N.PREMIERE_HEURE) : null;
    this.offres = m.dossiers.map((o) => T.offre(m, o));
    this.histoire ??= [];
    this.transferts = [...m.transferts.map(T.transfert).reverse(), ...this.histoire];
    this.palmares = [...C.titres(m), ...this.passe];
    this.defi = etatDefi(m);
    this.change();
    this.finances = T.finances(m);
    this.semaine = entrainement.semaine(m);
    this.programme = m.moi ? [...entrainement.programme(m)] : null;
    this.staff = (personnel.equipe(m)?.membres ?? []).map((p) => T.membre(m, p));
    this.objectifs = m.moi ? lireObjectifs(m) : [];
    this.direction = this.lireDirection();
    this.formation = formation.vue(m);
    this.mandats = m.mandats.map((x) => ({
      ...x,
      nomEtat: mandats.ETATS[x.etat],
      actif: mandats.actif(x),
      ...{ garanti: R.enEuros(mandats.garanti(x)), montant: R.enEuros(x.montant), maximum: R.enEuros(x.maximum) },
      salaire: R.enEuros(x.salaire),
    }));
    this.demandes = m.demandes.map((d) => ({
      ...d,
      ...{ montant: R.enEuros(d.montant), minimum: R.enEuros(d.minimum), accorde: R.enEuros(d.accorde ?? 0) },
      condition: d.condition && {
        ...d.condition,
        montant: R.enEuros(d.condition.montant),
        texte: texteDe(d.condition),
      },
    }));
    this.arriveesPrevues = m.futurs
      .filter((f) => f.vers === m.moi)
      .map((f) => ({ joueurId: f.joueurId, date: f.arrivee, salaire: R.enEuros(f.salaire ?? 0) }));
    this.opportunites = pro.opportunites(m, bancs.postesOuverts(m));
    this.lireParcours();
    /* un club quitté en cours de route : sa composition ne sert plus */
    if (!this.equipeId) Object.assign(this, { compo: null, planMatch: null });
    this.presse = m.moi
      ? {
          relations: ['medias', 'supporters', 'image'].map((k) => [k, motDe(k, m.presse[k])]),
          historique: presse.historique(m),
          attente: presse.enCours(m)?.id ?? null,
        }
      : null;
    /* jeunes formés chez nous : arrivés pendant la carrière, encore au club et âgés de 21 ans au plus */
    this.academie = m.moi
      ? [...m.effectif(m.moi), ...m.jeunesDe(m.moi)]
          .filter((j) => j.jeuneDuClub === m.moi && ageDe(j, m.date) <= 21)
          .map((j) => this.joueur(j.id))
      : [];
    this.reprises = m.moi
      ? m
          .effectif(m.moi)
          .filter((j) => j.reprise)
          .map((j) => ({ joueurId: j.id, ...j.reprise }))
      : [];
    this.rotation = rotation.conseils(m);
    this.projet = m.projet?.clubId === m.moi ? m.projet : null;
    this.medical = this.effectif()
      .filter((j) => j.blessure)
      .map((j) => ({
        joueurId: j.id,
        ...j.blessure,
        ...(m.joueurs.get(j.id)
          ? {
              phase: medical.phaseDe(m.joueurs.get(j.id), m.date),
              risque: medical.risqueEnMots(m, m.joueurs.get(j.id)),
              anticipable: medical.peutAnticiper(m, m.joueurs.get(j.id)),
            }
          : {}),
        progres: Math.min(
          98,
          Math.max(
            2,
            Math.round(
              (100 * joursEntre(j.blessure.debut, m.date)) /
                Math.max(1, joursEntre(j.blessure.debut, j.blessure.retourMax)),
            ),
          ),
        ),
      }));
    if (this.compo) this.compo = normaliser(this.compo, this.effectif());
    this.manager.age = this.pro.personne.age ?? this.manager.age;
    const { miennes, debut } = pro.saisonsDirigees(m);
    this.manager.saisonEnCours = miennes.find((x) => x.enCours) ?? null;
    /* les saisons d'avant cette version ne sont connues que par le classement final du club */
    const anciennes = m.archives
      .filter((a) => a.moi && +a.saison.slice(0, 4) < debut)
      .map((a) => {
        const l = Object.values(a.classements).find((x) => x.some((y) => y[0] === a.moi)),
          i = l.findIndex((y) => y[0] === a.moi);
        return {
          saison: a.saison,
          clubId: a.moi,
          resultat: `${i + 1}${i ? 'e' : 're'} place`,
          v: l[i][2],
          n: l[i][3],
          d: l[i][4],
        };
      })
      .reverse();
    this.manager.carriere = [...miennes.filter((x) => !x.enCours), ...anciennes];
    const comp = this.monClub && this.competition(this.monClub.comp);
    this.evenements = [
      ...this.evenementsNationaux(),
      ...(comp ? R.evenements(comp) : []),
      ...this.medical.map((x) => ({
        ...{ id: `b${x.joueurId}`, date: x.retourMin, type: 'blessure', joueurId: x.joueurId, ic: 'faKitMedical' },
        titre: `Retour possible : ${this.joueur(x.joueurId).court}`,
      })),
      ...m.futurs
        .filter((f) => f.vers === m.moi)
        .map((f) => ({
          ...{ id: `f${f.joueurId}`, date: f.arrivee, type: 'transfert', joueurId: f.joueurId, ic: 'faRightLeft' },
          titre: `Arrivée de ${this.joueur(f.joueurId)?.court ?? 'la recrue'}`,
        })),
    ];
    this.conseils = this.monClub ? conseils(this) : [];
    const a = m.annee + 1;
    this.bilanSaison = saisonFinie(m)
      ? {
          ...{ saison: this.saison, prochaine: `${a}-${a + 1}` },
          joueurId: this.clubId ? (this.meilleurs('decisif', { clubId: this.clubId, n: 1 })[0]?.j.id ?? null) : null,
        }
      : null;
    this.rapports = null;
  }
  get rapportsRecrutement() {
    if (!this.monde?.moi) return [];
    return (this.rapports ??= this.observer());
  }
  set rapportsRecrutement(l) {
    this.rapports = l?.length ? l : null;
  }
  /** Joueurs repérés pour nos trois besoins les plus pressants. Le recruteur donne des tendances, pas de potentiel. */
  observer() {
    const m = this.monde,
      c = m.clubs.get(m.moi),
      vus = new Set();
    return besoins(m, m.moi)
      .slice(0, 3)
      .flatMap((b, k) =>
        m
          .parPoste(b.base)
          .filter((j) => j.clubId !== m.moi && !j.fictif && !j.pret && j.moy >= c.niveau - 6 && !vus.has(j.id))
          .map((j) => [j.moy + (empreinte(`${m.graine}|${j.id}|${m.date.slice(0, 7)}`) % 100) / 9, j])
          .sort((x, y) => y[0] - x[0])
          .slice(0, 2)
          .map(([, j]) => {
            vus.add(j.id);
            const notes = Object.entries(
              Object.assign(
                {},
                ...Object.entries(this.joueur(j.id).attributs).map(([g, l]) =>
                  g === 'gardien' && j.poste !== 'GK' ? {} : l,
                ),
              ),
            )
              .filter(([, v]) => v !== null)
              .sort((x, y) => y[1] - x[1]);
            return {
              ...{ id: `r-${j.id}`, joueurId: j.id, date: `${m.date.slice(0, 7)}-01`, besoin: b.poste },
              ...{ forces: notes.slice(0, 3).map(([n]) => n), faiblesses: notes.slice(-2).map(([n]) => n) },
              certitude: ['Élevée', 'Moyenne', 'Faible'][k],
            };
          }),
      );
  }
  /** Les plans viennent du monde : l'adversaire joue ce match comme il jouerait les autres. */
  plansAdverses(m) {
    return this.monde.plans(m);
  }
  regleDuMatch(m) {
    const rythme = RYTHMES[this.monde.base.championnats.get(m.comp)?.pays];
    return { ...(this.monde.regleDe(m) ?? {}), ...(rythme ? { rythme } : {}) };
  }
  compteRendu(m) {
    if (this.relus.has(m.id)) return this.relus.get(m.id);
    const saison = this.monde.international(m) ? this.monde.sel.saison : this.monde.saison,
      cr = saison.compteRendu(
        m,
        (id) => {
          const j = this.joueur(id);
          return { nom: j?.court ?? 'Joueur inconnu', num: j?.numero ?? null };
        },
        (id) => this.club(id)?.nom ?? 'Club inconnu',
      );
    if (cr) this.relus.set(m.id, cr);
    return cr;
  }

  /* ---------- Chargement ---------- */
  /** Ce qu'un écran doit avoir en mémoire avant de s'afficher. */
  async preparer({ page, id, sous }) {
    if (!this.monde) return;
    if (page === 'joueur' && this.joueur(id)) await this.chargerFiche(id);
    if (page === 'comparer')
      await Promise.all([id, sous].filter((x) => this.joueur(x)).map((x) => this.chargerFiche(x)));
  }
  async chargerFiche(id) {
    if (!this.monde.fiches.has(id)) return;
    await super.chargerFiche(id);
    const connus = new Set(this.histoire.map((t) => t.id));
    this.histoire.push(...this.fiches.get(id).transferts.filter((t) => !connus.has(t.id)));
  }
  async rechercherJoueurs(texte, n) {
    const t = texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
    if (!t) return [];
    this.recherche ??= new Map();
    const cle = (j) => {
      if (!this.recherche.has(j.id))
        this.recherche.set(j.id, j.nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
      return this.recherche.get(j.id);
    };
    return this.joueurs
      .filter((j) => cle(j).includes(t))
      .sort(
        (a, b) =>
          (cle(b)
            .split(/[\s-]/)
            .some((x) => x.startsWith(t))
            ? 1
            : 0) -
            (cle(a)
              .split(/[\s-]/)
              .some((x) => x.startsWith(t))
              ? 1
              : 0) || b.moy - a.moy,
      )
      .slice(0, n);
  }

  /* ---------- Lecture ---------- */
  fiche(id) {
    return this.memo(`fiche${id}`, () => {
      const j = this.monde?.joueurs.get(id);
      return j ? ficheDe(j, this.monde.fiches.get(id) ?? null, this.date) : null;
    });
  }
  fichesDuClub(clubId) {
    return (this.monde?.effectif(clubId) ?? []).map((j) => this.fiche(j.id));
  }
  /** Un joueur retraité garde un nom dans les anciens documents. */
  joueur(id) {
    /* notre sélection : numéro, forme et suspensions propres au groupe réuni */
    if (this.selection) {
      this.groupeNational ??= new Map(this.groupeDe(this.selection.nation.id).joueurs.map((x) => [x.j.id, x.j]));
      if (this.groupeNational.has(id)) return this.groupeNational.get(id);
    }
    const j = super.joueur(id);
    if (!j && this.monde?.sel && !this.monde.joueurs.has(id))
      return this.memo(`exterieur${id}`, () => SEL.joueur(this, id));
    if (j || !this.monde?.joueurs.has(id)) return j;
    return this.memo(`ancien${id}`, () => T.joueur(this.monde, this.monde.joueurs.get(id)));
  }
  effectif(clubId = this.equipeId) {
    if (clubId === null) return [];
    if (this.estNation(clubId))
      return this.memo(`effectif${clubId}`, () => this.groupeDe(clubId).joueurs.map((x) => x.j));
    return this.memo(`effectif${clubId}`, () => super.effectif(clubId));
  }

  /* ---------- Sélections ---------- */
  /** Notre équipe du moment : le club, ou la sélection. */
  get equipeId() {
    return this.clubId ?? this.selection?.nation.id ?? null;
  }
  get monEquipe() {
    return this.club(this.equipeId);
  }
  /** Vrai si cet identifiant est celui d'une nation du jeu. */
  estNation(id) {
    return Boolean(this.monde?.sel) && NATION.has(id);
  }
  club(id) {
    return this.estNation(id) ? SEL.nation(id) : super.club(id);
  }
  joueurClub(id) {
    return super.joueur(id);
  }
  competition(id) {
    return super.competition(id) ?? SEL.competition(this, String(id ?? ''));
  }
  match(id) {
    return super.match(id) ?? SEL.match(this, id);
  }
  groupeDe(code) {
    return this.memo(`groupe${code}`, () => SEL.groupe(this, code));
  }
  /** Lecture des sélections par les écrans ; null sans données internationales. */
  get international() {
    if (!this.monde?.sel) return null;
    return this.memo('international', () => {
      const garder = (cle, f) => this.memo(`sel-${cle}`, f);
      return {
        zones: SEL.zones,
        classement: () => garder('classement', () => SEL.classement(this)),
        editions: () => garder('editions', () => SEL.editions(this)),
        edition: (id) => garder(`edition-${id}`, () => SEL.edition(this, id)),
        fiche: (code) => garder(`fiche-${code}`, () => SEL.fiche(this, code)),
        groupe: (code) => this.groupeDe(code),
        matchs: () => garder('matchs', () => SEL.tousLesMatchs(this)),
        mondial2026: () => garder('2026', () => SEL.mondial2026(this)),
        records: () => garder('records', () => SEL.records(this)),
        journal: () => garder('journal', () => SEL.journal(this)),
        archives: () => garder('archives', () => SEL.archives(this)),
        joueur: (id) => garder(`joueur-${id}`, () => SEL.international(this, id)),
        vivier: () => garder('vivier', () => SEL.vivier(this)),
        creneaux: () => garder('creneaux', () => SEL.creneauxLibres(this)),
        emplois: () => garder('emplois', () => SEL.emplois(this)),
        proposition: () => X.poste.proposer(this.monde),
      };
    });
  }
  /** Saisons terminées dont les totaux individuels sont encore archivés. */
  get saisonsArchivees() {
    return [...(this.monde?.archives ?? [])].reverse();
  }
  nomPays(code) {
    return nomPays(code);
  }
  /** Relit un match sans le garder en mémoire : sert aux grands périmètres. */
  lireMatch = (m) =>
    this.relus.get(m.id) ??
    this.monde.saison.compteRendu(
      m,
      () => ({ nom: '', num: null }),
      () => '',
    );
  evenementsNationaux() {
    const r = this.selection?.rassemblement;
    return r
      ? [
          {
            id: 'sel-liste',
            date: r.limite,
            type: 'marche',
            titre: `Dernier jour pour la liste : ${r.objet}`,
            ic: 'faClipboardList',
          },
          { id: 'sel-debut', date: r.debut, type: 'marche', titre: `Rassemblement : ${r.objet}`, ic: 'faFlag' },
        ]
      : [];
  }
  /** Les deux équipes d'un match de sélections : mêmes plans, mêmes fiches, maillots nationaux. */
  equipesDuMatch(m, compo) {
    if (!this.monde.international(m)) return super.equipesDuMatch(m, compo);
    const camps = [m.dom, m.ext];
    return this.assemblerEquipes(m, compo, {
      ...{ camps, nous: camps.indexOf(this.equipeId), plans: this.monde.plans(m) },
      tenues: equiperNations(...camps.map((c) => SEL.nation(c))),
      fiche: (id) => this.ficheInternationale(id),
      /* les numéros du rassemblement, pas ceux des clubs */
      numeros: new Map(camps.flatMap((c) => (this.monde.sel.appels[c]?.liste ?? []).map((x) => [x.id, x.numero]))),
    });
  }
  ficheInternationale(id) {
    return this.fiche(id) ?? this.memo(`ficheN${id}`, () => ficheDe(X.personne(this.monde, id), null, this.date));
  }
  matchsDe(clubId) {
    if (this.estNation(clubId)) return this.memo(`matchs${clubId}`, () => SEL.matchsDe(this, clubId));
    return this.memo(`matchs${clubId}`, () => super.matchsDe(clubId));
  }
  competitionsDuJoueur(id) {
    const j = this.monde?.joueurs.get(id);
    return j ? j.comps.map((c) => this.competition(c)).filter(Boolean) : [];
  }
  classement(comp, options = {}) {
    if (!this.monde) return null;
    return this.memo(`cl${comp}|${options.journee}|${options.lieu}`, () => C.classementDe(this.monde, comp, options));
  }
  parcours(comp) {
    return this.monde ? C.parcoursDe(this.monde, comp) : [];
  }
  saisonsJoueur(id) {
    return this.monde ? [...C.saisonsPassees(this.monde, id), ...super.saisonsJoueur(id)] : [];
  }
  /** Progression enregistrée à la fin de chaque saison, puis valeur du jour. */
  evolution(id) {
    const j = this.monde?.joueurs.get(id),
      l = j ? this.monde.archives.filter((a) => a.effectif?.[id]) : [];
    if (!l.length) return null;
    const v = [...l.map((a) => a.effectif[id]), moyennesParGroupe(j.notes)],
      serie = (k) => v.map((x) => x[k]);
    return {
      saisons: [...l.map((a) => a.saison.slice(2, 5) + a.saison.slice(7)), 'Auj.'],
      ...{ physique: serie(0), technique: serie(1), mental: serie(2) },
    };
  }
  /** Entraînement, blessés et marché : où peut partir un joueur en prêt. */
  destinations(id, n = 3) {
    return N.destinations(this.monde, id, n);
  }
  /** Ce que coûte un prêt à chaque club, par semaine et au total, en euros. */
  coutDuPret({ salaire, part, montant = 0 }) {
    const semaines = Math.max(1, Math.round(joursEntre(this.date, this.monde.finSaison()) / 7));
    return { ...prets.cout({ salaire, accueil: part, frais: montant, semaines }), semaines };
  }
  /** Joueurs cités par un message dont la situation a changé depuis. */
  ciblesPerimees(cibles) {
    return this.monde ? courrier.perimees(this.monde, cibles) : [];
  }
  /** Places européennes si la saison s'arrêtait aujourd'hui : club → { comp, acces, raison, provisoire }. */
  /** Le marché des autres clubs : réactions en chaîne, dernières décisions et raisons des dossiers refermés. */
  get mouvements() {
    const m = this.monde,
      { compte = {}, traces = [] } = m.mercato ?? {},
      blocages = Object.fromEntries(
        ['prix', 'salaire', 'interet', 'budget', 'surenchere', 'reglement'].flatMap((k) =>
          compte[k] ? [[k, compte[k]]] : [],
        ),
      );
    return {
      chaines: mercato.chaines(m, 8).map((l) => l.map(T.transfert)),
      reactions: traces
        .map((x) => ({
          ...x,
          issue: String(x.issue).startsWith('Prêt') ? 'pret' : x.issue,
          montant: R.enEuros(x.montant ?? 0),
        }))
        .filter((x) => ['interne', 'attente', 'surenchere', 'pret'].includes(x.issue))
        .slice(-8)
        .reverse(),
      ...{ blocages, dossiers: Object.values(blocages).reduce((t, v) => t + v, 0) },
    };
  }
  get placesEurope() {
    return this.memo('placesEurope', () =>
      this.monde ? europe.attribuer(this.monde, ordreParPays(this.monde)).infos : null,
    );
  }
  /** Raisons d'une mise à l'écart, et réactions possibles du joueur envoyé avec les jeunes. */
  get motifsEcart() {
    return Object.entries(formation.MOTIFS).map(([id, x]) => ({ id, nom: x.nom }));
  }
  /** Temps de jeu lu sur les derniers matchs possibles d'un joueur, avec la promesse en cours. */
  tempsDeJeu(id) {
    const j = this.monde?.joueurs.get(id);
    if (!j || j.clubId !== this.monde.moi) return null;
    const x = temps.lire(j);
    return { ...(x ?? {}), lu: Boolean(x), promesse: j.suivi?.promesse ?? null };
  }
  /** Où en est une arrivée : en route, en cours d'inscription, ou null une fois disponible. */
  transit(id) {
    const j = this.monde?.joueurs.get(id);
    return j ? transit.etat(j, this.date) : null;
  }
  /** Mouvement de la valeur d'un joueur ce mois-ci et cette saison, en pour cent, avec sa raison. */
  coursDe(id) {
    const j = this.monde?.joueurs.get(id);
    return j ? valeurs.lireCours(j) : null;
  }
  variationValeur(id) {
    return this.coursDe(id)?.saison ?? 0;
  }
  /** Ce que l'on sait d'un entraîneur, en poste ou non : son jeu, son club, ses passages. */
  entraineur(id) {
    const m = this.monde,
      nom = m && (id === 'moi' ? m.manager : nomDe(m, id));
    if (!nom) return null;
    const c = [...m.clubs.values()].find((x) => x.coach.id === id),
      p = m.profils.get(id),
      jeu = c?.coach ?? p ?? null,
      passages = [...m.clubs.values()]
        .flatMap((x) => (x.bancs ?? []).filter((b) => b.id === id).map((b) => ({ ...b, clubId: x.id })))
        .sort((a, b) => (a.fin < b.fin ? 1 : -1));
    return {
      ...{ id, nom, pays: p?.pays ?? null, grade: jeu?.grade ?? null, passages, clubId: c?.id ?? null },
      ...{ formation: jeu?.formation ?? null, variante: c?.coach.variante ?? null, motif: c?.coach.motif ?? null },
      ...{ jeu: jeu?.attaque ? T.jeu(jeu) : null, interim: Boolean(c?.interim), bilan: c?.bilan ?? null },
      ...{ contrat: c?.contratCoach ?? null, depuis: c?.siege?.depuis ?? null },
    };
  }
  /** Chances de titre, de places hautes et de descente. */
  pronostic(comp) {
    return this.monde ? this.memo(`pron${comp}`, () => pronostics.pronostic(this.monde, comp)) : null;
  }
  /** Prix, salaire et rôle raisonnables pour remplir un mandat, en euros. */
  estimationMandat(id) {
    const m = this.monde,
      j = m?.moi && m.joueurs.get(id);
    if (!j) return null;
    const x = mandats.estimation(m, j),
      p = j.clubId ? E.fourchette(m, j) : [0, 0];
    return { salaire: R.enEuros(x.salaire), prix: p.map(R.enEuros), statut: statutPour(m, j, m.moi) };
  }
  /* ----- Recruteurs : ce qui est inconnu le reste jusqu'à une observation ----- */
  interet(id) {
    return this.memo(`interet${id}`, () => {
      const j = this.monde?.joueurs.get(id);
      return j ? E.interetConnu(this.monde, j) : null;
    });
  }
  observation(id) {
    const m = this.monde,
      j = m?.moi && m.joueurs.get(id);
    if (!j || j.clubId === m.moi) return null;
    const r = E.renseignement(m, j);
    return { ...r, nom: E.NIVEAUX[r.niveau], prix: j.clubId ? E.fourchette(m, j).map(R.enEuros) : null };
  }
  /** Rôle qu'il aurait chez nous aujourd'hui, d'après la concurrence. */
  statutPrevu(id) {
    const m = this.monde,
      j = m?.moi && m.joueurs.get(id);
    return j ? statutPour(m, j, m.moi) : null;
  }
  /** Séances que le manager peut choisir, et programmes tout prêts. */
  get seances() {
    return entrainement.AU_CHOIX.map((id) => ({ id, ...entrainement.SEANCES[id] }));
  }
  get programmes() {
    return Object.entries(entrainement.PROGRAMMES).map(([id, p]) => ({ id, ...p }));
  }
  /** Postes à pourvoir, avec les candidats du mois. */
  get postesLibres() {
    const m = this.monde;
    if (!m?.moi) return [];
    return this.memo('postes', () =>
      Object.entries(personnel.METIERS)
        .filter(([k]) => personnel.places(m, k) > 0)
        .map(([metier, x]) => ({
          ...{ metier, nom: x.nom, role: x.role },
          candidats: personnel.candidats(m, metier).map((p) => T.membre(m, p)),
        })),
    );
  }
  signature(id) {
    const j = this.monde?.joueurs.get(id);
    return j ? signature(j.notes, j.poste) : null;
  }
  /** Caractéristiques de jeu, avec le travail individuel en cours pour nos joueurs. */
  habitudes(id) {
    const m = this.monde,
      j = m?.joueurs.get(id);
    if (!j) return null;
    const mien = m.moi && j.clubId === m.moi;
    return {
      liste: H.habitudesDuJoueur(j),
      choix: mien ? H.travaillables(j) : null,
      travail: mien && j.apprend ? { ...j.apprend, semaines: H.semainesRestantes(m, j) } : null,
    };
  }
  get enTravail() {
    return this.monde ? H.enTravail(this.monde).map((j) => j.id) : [];
  }
  /** Ce que le staff dit d'un de nos joueurs, sans rien de ce qui doit rester inconnu. */
  rapportDuStaff(id) {
    const m = this.monde,
      j = m?.joueurs.get(id);
    if (!j || j.clubId !== m.moi) return null;
    const l = notesRecentes(m, id, 5),
      moyenne = l.reduce((s, x) => s + x, 0) / Math.max(1, l.length),
      ecart = echanges.ecartTemps(j);
    return {
      prestations: !l.length ? null : moyenne >= 7 ? 'Très convaincantes' : moyenne >= 6.3 ? 'Correctes' : 'Décevantes',
      temps: j.matchsEquipe >= 4 ? Math.round((100 * j.minutes) / (90 * j.matchsEquipe)) : null,
      promesse: ecart < -0.2 ? 'moins' : ecart > 0.2 ? 'plus' : 'conforme',
    };
  }
  /** Ce que pense la direction, en mots : jamais de nombre de confiance à l'écran. */
  lireDirection() {
    const m = this.monde,
      c = m.clubs.get(m.moi);
    if (!c?.ligue) return null;
    const { l } = confiance.elements(m, c),
      s = confiance.siegeDe(m, c),
      { nom, texte } = confiance.DIRECTIONS[confiance.caractere(m, c)];
    return {
      ...{ nom, texte, confiance: confiance.motConfiance(s.confiance), niveau: s.confiance },
      ...{ pour: confiance.raisons(l, 1), contre: confiance.raisons(l, -1), sursis: bancs.suiviSursis(m) },
      demission: bancs.refusDemission(m),
    };
  }
  /** Espace professionnel : argent, réputation, compétences, agent, formations et parcours. */
  get pro() {
    return this.monde ? this.memo('pro', () => pro.lirePro(this.monde)) : null;
  }
  /** Dossiers d'emploi, du plus récent au plus ancien. */
  get dossiers() {
    return this.monde ? this.memo('dossiers', () => pro.lireEmplois(this.monde)) : [];
  }
  get comparaison() {
    return this.monde ? this.memo('comparaison', () => pro.comparer(this.monde)) : [];
  }
  /** Ce que la direction pourrait penser d'une demande, avant de l'envoyer. Montants en euros. */
  avisBudget(x) {
    const r = budget.avis(this.monde, { ...x, ...enCentimes({ montant: x.montant, minimum: x.minimum ?? 0 }) });
    return r && { ...r, limite: R.enEuros(r.limite) };
  }
  lireParcours() {
    const { poste } = this.monde,
      k = poste.contrat;
    this.manager.contrats = k ? [{ ...k, salaire: R.enEuros(k.salaire) }] : [];
    this.manager.postes = [...poste.historique].reverse().map((h) => ({ ...h, motif: pro.SORTIES[h.motif] }));
  }
  /** Entraîneurs passés par un club, intérim en cours et profils étudiés. */
  bancsDuClub(id) {
    const m = this.monde,
      c = m?.clubs.get(id);
    if (!c) return null;
    const s = c.siege,
      etudie = (x) => ({ ...x, salaire: R.enEuros(x.salaire), jeu: T.jeu({ attaque: x.attaque }).attaque });
    return {
      passes: [...(c.bancs ?? [])].reverse(),
      depuis: s && (c.bancs?.length || c.id === m.moi) ? s.depuis : null,
      contrat: c.contratCoach && !c.interim ? { ...c.contratCoach, salaire: R.enEuros(c.contratCoach.salaire) } : null,
      interim: c.interim ? { ...c.interim, candidats: (c.interim.candidats ?? []).map(etudie) } : null,
    };
  }
  /** Un entretien avec la presse : question en cours, échanges passés, bilan en mots. */
  entretien(id) {
    return this.monde ? presse.vue(this.monde, id) : null;
  }
  /** Vrai si le joueur peut signer sans indemnité : libre, ou à moins de six mois de la fin de son contrat. */
  libreDeSigner(id) {
    const j = this.monde?.joueurs.get(id);
    return Boolean(j && peutPreSigner(j, this.date));
  }
  /** Rapport de l'analyste sur un adversaire. */
  rapportAdverse(clubId) {
    return analyste.rapport(this.monde, clubId);
  }
  estRival(a, b) {
    return chronique.estRival(this.monde, a, b);
  }
  /** Faits du monde en clair, rivalités et trajectoires. */
  get chronique() {
    return this.memo('chronique', () => {
      const m = this.monde;
      return {
        faits: chronique.chercher(m).map((f) => ({
          ...{ date: f.date, annee: f.annee, genre: f.genre, clubs: f.clubs, joueurs: f.joueurs },
          texte: chronique.enClair(m, f),
        })),
        rivalites: Object.entries(m.chronique.rivalites)
          .filter(([, r]) => chronique.nee(r))
          .sort((a, b) => b[1].s - a[1].s)
          .slice(0, 12)
          .map(([k, r]) => ({ clubs: k.split('|'), force: r.s })),
        trajectoires: Object.entries(m.chronique.clubs)
          .filter(([, c]) => c.phase && c.phase !== 'stable')
          .map(([id, c]) => ({ id, phase: chronique.PHASES[c.phase], titres: c.titres.length })),
      };
    });
  }
  get musee() {
    return this.memo('musee', () => C.musee(this.monde));
  }
  /** Éditions du Ballon d'or, la plus récente en premier, sans rien de ce qui n'est pas encore public. */
  get ballonDor() {
    return this.memo('ballonDor', () =>
      [...(this.monde?.recompenses ?? [])].reverse().map((r) => ballonOr.vuePublique(r, this.date)),
    );
  }
  prixDuJoueur(id) {
    return this.monde ? ballonOr.prixDuJoueur(this.monde, id) : [];
  }
  prixDuClub(id) {
    return this.monde ? ballonOr.prixDuClub(this.monde, id) : [];
  }
  /** Prochaine ouverture ou fermeture du marché, en clair. */
  get marche() {
    return this.monde?.moi ? this.monde.horizon(this.monde.moi) : null;
  }

  /* ---------- Le temps ---------- */
  get matchDuJour() {
    return this.monde?.matchDuJour ?? null;
  }
  get arret() {
    if (!this.monde) return { type: 'indisponible', raison: 'Les championnats n’ont pas pu être chargés.' };
    const [d] = attentes(this.monde);
    if (d) return d;
    const m = this.matchDuJour;
    if (m) return { type: 'match', id: m.id };
    return this.bilanSaison && this.date >= `${this.monde.annee + 1}-07-01` && this.monClub ? { type: 'saison' } : null;
  }
  /** Avance jusqu'au prochain événement utile : match, message important, date du calendrier ou journée terminée. */
  async avancer(heure = true, longtemps = false) {
    const m = this.monde,
      /* sans club, on peut filer jusqu'à la prochaine nouvelle ou la prochaine échéance */
      loin = longtemps && !this.equipeId,
      dates = new Set([
        ...this.evenements.map((e) => e.date),
        ...(this.pro?.echeances ?? []).filter((e) => e.date > m.date).map((e) => e.date),
      ]),
      connus = new Set(m.messages.map((x) => x.id));
    let matchs = 0;
    try {
      /* dernier jour du marché : une heure, puis une demi-heure à la fois */
      if (heure && !attentes(m).length && !m.matchDuJour && N.avancerHeure(m)) return { matchs, heure: m.heure };
      const h = m.moi ? m.horizon(m.moi) : null,
        /* les trois derniers jours du marché se jouent un par un ; marché fermé, on file au prochain fait utile */
        max = loin ? JOURS_LIBRES : h?.ouvert && h.jours <= 3 ? 1 : h && !h.ouvert ? JOURS_CALMES : JOURS_MAX;
      for (let k = 0; k < max; k++) {
        const { joues, saison, heure: h2 } = A.pas(m, { heures: heure });
        if (h2) return { matchs, heure: h2 };
        matchs += joues.length;
        if (saison) this.installer();
        if (saison || attentes(m).length || A.saisonAOuvrir(m)) break;
        if (m.matchDuJour || dates.has(m.date)) break;
        if (m.messages.some((x) => !connus.has(x.id) && ['offre', 'blessure', 'club'].includes(x.type))) break;
        if (!this.equipeId ? !loin && joues.length && jourSemaine(m.date) === 0 : this.journeeFinie(joues)) break;
        await PAUSE();
      }
    } finally {
      this.synchroniser();
    }
    return { matchs };
  }
  /** Destinations du menu, avec la raison de celles qui sont fermées. */
  get destinations() {
    return this.monde ? A.destinations(this.monde) : [];
  }
  refusDate(date) {
    return A.refusDate(this.monde, date);
  }
  /** La longue avance en cours ou en pause : ses compteurs, et sa cible relue aujourd'hui. */
  get voyage() {
    return this.trajet && this.monde ? { ...this.trajet, ...A.situer(this.monde, this.trajet) } : null;
  }
  /** « pause » garde la cible, « arreter » l'oublie. Entre deux journées, jamais au milieu d'une. */
  interrompre(choix) {
    if (this.avance) this.demande = choix;
    else if (choix === 'arreter') {
      this.trajet = null;
      this.garder(true);
    }
  }
  /**
   * Suit la cible journée par journée jusqu'à un arrêt : { type, evenements, raison, voyage }. La page reprend la main
   * entre deux journées. `suivi` reçoit l'avancement.
   */
  async voyager() {
    const m = this.monde,
      c = this.trajet,
      alertes = alertesChoisies();
    let valide = m.date,
      ecrit = m.date,
      immobile = 0,
      fin;
    this.demande = null;
    c.etat = 'cours';
    c.repere = m.compteur;
    if (['date', 'diplome'].includes(c.genre)) c.clubId = this.equipeId;
    try {
      fin = A.arret(m, c, alertes, { depart: true });
      while (!fin && !this.demande) {
        const { heure, saison } = A.avancerTrajet(m, c);
        immobile = m.date === valide && !heure ? immobile + 1 : 0;
        if (immobile > 2) throw new Error('Le calendrier n’avance plus.');
        if (saison) this.installer();
        fin = A.arret(m, c, alertes);
        valide = m.date;
        this.suivi?.(this.voyage);
        if (!fin && joursEntre(ecrit, m.date) >= JOURS_ENTRE_SAUVEGARDES) {
          ecrit = m.date;
          this.synchroniser();
          this.garder();
        }
        await PAUSE();
      }
    } catch (e) {
      /* la journée est restée au milieu : rien de cet état ne doit s'enregistrer */
      console.error(e);
      this.abime = `L’avance s’est arrêtée sur une erreur. Dernier jour validé : ${valide.split('-').reverse().join('/')}.`;
      throw Object.assign(new Error(this.abime), { valide });
    }
    A.retenir(m, c);
    c.etat = 'pause';
    const voyage = this.voyage;
    fin ??= { type: this.demande, evenements: [], raison: null };
    if (['arrivee', 'impossible', 'arreter'].includes(fin.type)) this.trajet = null;
    this.synchroniser();
    return { ...fin, voyage };
  }
  journeeFinie(joues) {
    const fin = joues.find((x) => x.comp === this.monClub?.comp);
    return Boolean(
      fin &&
      !this.monde.saison.championnats
        .get(fin.comp)
        .matchs.some((x) => x.journee === fin.journee && !x.score && x.date >= fin.date),
    );
  }

  /* ---------- Actions ---------- */
  refus(action, x = {}) {
    if (!this.monde) return NON_INTEGRE;
    if (this.abime) return this.abime;
    const m = this.monde,
      j = m.joueurs.get(x.joueurId);
    if (pro.connait(action)) return pro.refus(m, action, x);
    switch (action) {
      case 'tactique':
      case 'compo':
      case 'guide':
      case 'planMatch':
      case 'lire':
      case 'message':
      case 'evenementVu':
        return null;
      case 'soin':
        return medical.refusSoin(m, x);
      case 'projet':
        return projet.refusProjet(m, x);
      case 'parler':
        return echanges.refusEchange(m, x.joueurId);
      case 'avancer': {
        const a = this.arret;
        if (!a) return null;
        return (
          a.raison ??
          {
            match: 'Un match vous attend aujourd’hui.',
            saison: 'La saison est terminée : ouvrez le bilan pour commencer la suivante.',
            decision: 'Une décision importante attend votre réponse.',
            offre: 'Une offre formelle attend votre réponse.',
            presse: 'La presse attend votre réponse.',
          }[a.type]
        );
      }
      case 'voyager': {
        const d = this.destinations.find((y) => y.id === x.destination);
        if (!d) return 'Cette destination n’existe pas.';
        return d.raison ?? A.refusDate(m, d.id === 'date' ? x.date : d.date);
      }
      case 'reprendre':
        return this.trajet ? null : 'Aucune avance n’est en pause.';
      case 'saison':
        return this.arret?.type === 'saison' ? null : 'La saison en cours n’est pas terminée.';
      case 'resultat':
      case 'resultatSecours':
        return this.equipeId ? null : 'Vous n’avez pas de club.';
      case 'postulerSelection':
        return X.poste.refusPostuler(m, x.nation);
      case 'entretienSelection':
        return X.poste.refusRepondre(m, x.id);
      case 'negocierSelection':
        return X.poste.refusNegocier(m, { id: x.id, salaire: x.salaire === undefined ? undefined : x.salaire * CENT });
      case 'signerSelection':
        return X.poste.refusSigner(m, x.id);
      case 'declinerSelection':
        return null;
      case 'quitterSelection':
        return X.poste.refusDemission(m);
      case 'listeSelection':
        return X.poste.refusListe(m, x.ids);
      case 'remplacerAppele':
        return X.poste.refusRemplacer(m, x.id);
      case 'amical':
        return X.poste.refusAmical(m, x);
      case 'offre':
        return N.refusOffre(m, x.joueurId);
      case 'repondreOffre':
        if (x.choix === 'encherir') return N.refusEnchere(m, x.id);
        return N.refusReponse(m, x.id);
      case 'basculerBudget':
        return B.refusBascule(m, x.montant === undefined ? undefined : x.montant * CENT);
      case 'demanderSalaires':
        return B.refusDemande(m, x.montant === undefined ? undefined : x.montant * CENT);
      case 'contrat':
        return N.refusContrat(m, x.joueurId, x.offreId);
      case 'deleguerContrat':
        return N.refusContrat(m, x.joueurId);
      case 'laisserContrat':
        if (!m.moi || j?.clubId !== m.moi || j.pret) return 'Ce contrat ne dépend pas de votre club.';
        return null;
      case 'liste':
        if (!m.moi || j?.clubId !== m.moi) return 'Ce joueur n’est pas dans votre club.';
        return j.pret ? 'Un joueur prêté ne peut pas être vendu.' : null;
      case 'pret':
        if (!m.moi || j?.clubId !== m.moi) return 'Ce joueur n’est pas dans votre club.';
        if (j.pret) return 'Ce joueur est déjà prêté.';
        return this.marche.ouvert ? null : 'Le marché est fermé : le prêt est impossible à cette date.';
      case 'intransferable':
        if (!m.moi || j?.clubId !== m.moi) return 'Ce joueur n’est pas dans votre club.';
        return j.pret ? 'Ce joueur appartient à un autre club.' : null;
      case 'envoyerJeunes':
        return formation.refusEnvoi(m, x.joueurId, x.motif ?? null);
      case 'revenirPro':
        return formation.refusRetour(m, x.joueurId);
      case 'mandat':
        return mandats.refus(m, { ...x, ...enCentimes(x.limites) });
      case 'annulerMandat':
        return m.mandats.some((y) => y.id === x.id && mandats.actif(y)) ? null : 'Ce mandat est déjà clos.';
      case 'demanderBudget':
        return budget.refus(
          m,
          x.montant === undefined ? {} : { ...x, ...enCentimes({ montant: x.montant, minimum: x.minimum }) },
        );
      case 'rappel':
        return N.refusRappel(m, x.joueurId);
      case 'leverOption':
        return N.refusOption(m, x.joueurId);
      case 'leverOption':
        return N.refusOption(m, x.joueurId);
      case 'suivre':
        return E.refusSuivi(m, x.joueurId);
      case 'habitude':
        return H.refusHabitude(m, j, x);
      case 'presse':
        return presse.refus(m, x);
      case 'postuler':
        return bancs.refusCandidature(m, x.clubId);
      case 'demissionner':
        return bancs.refusDemission(m);
      case 'programme':
        return entrainement.refusProgramme(m, x.jours);
      case 'embaucher':
        return personnel.refusEmbauche(m, x.id);
      case 'ceremonie':
      case 'passerCeremonie':
        return ['ceremonie', 'revele', 'archive'].includes(m.recompenses.find((r) => r.annee === x.annee)?.etat)
          ? null
          : 'La cérémonie n’a pas encore lieu.';
      case 'separer':
        return personnel.refusDepart(m, x.id);
      default:
        return NON_INTEGRE;
    }
  }
  async agir(action, donnees = {}) {
    const x = donnees ?? {};
    /* un retrait reste possible tant que le dossier est ouvert */
    const non = action === 'repondreOffre' && x.choix === 'retirer' ? null : this.refus(action, x);
    if (non) throw new Error(non);
    const m = this.monde;
    if (action === 'avancer') {
      /* un second appel pendant l'avance attend le premier, sans avancer deux fois */
      this.avance ??= this.avancer(!x.journee, Boolean(x.longtemps)).finally(() => {
        this.avance = null;
        /* on y est arrivé au clic : la cible n'a plus rien à proposer */
        if (this.trajet && A.situer(m, this.trajet).atteinte) this.trajet = null;
        this.garder();
      });
      return this.avance;
    }
    if (['voyager', 'reprendre'].includes(action)) {
      if (this.avance) return this.avance;
      if (action === 'voyager') this.trajet = A.viser(m, x.destination, x.date);
      this.avance = this.voyager().finally(() => {
        this.avance = null;
        if (!this.abime) this.garder();
      });
      return this.avance;
    }
    if (pro.connait(action)) {
      const r = pro.agir(m, action, x);
      if (action === 'signerPoste') this.changerDeBanc();
      this.synchroniser();
      this.garder();
      return r;
    }
    let retour = null;
    switch (action) {
      case 'compo':
        this.compo = donnees;
        break;
      case 'planMatch':
        this.planMatch = donnees;
        break;
      case 'tactique':
        this.tactiques = donnees;
        break;
      case 'soin':
        m.appliquer({ type: 'soin', joueurId: x.joueurId, protocole: x.protocole, limite: x.limite });
        break;
      case 'projet':
        projet.repondre(m, x);
        break;
      case 'guide':
        this.guide = { ...this.guide, ...donnees };
        break;
      case 'lire':
        for (const y of m.messages) if (!x.id || y.id === x.id) y.lu = true;
        break;
      case 'evenementVu':
        for (const y of m.messages) if (y.evenement && x.ids?.includes(y.id)) y.evenement.vu = true;
        break;
      case 'parler':
        retour = echanges.parler(m, x.joueurId, x.sujet);
        break;
      case 'message':
        this.repondre(x);
        break;
      case 'resultat':
        this.noterResultat(x);
        break;
      case 'resultatSecours': {
        /* le direct n'a pas abouti : la rencontre se joue comme celles des autres clubs */
        const y = m.matchDuJour;
        if (y?.id === x.id) m.simuler(y);
        break;
      }
      case 'saison':
        changerDeSaison(m);
        this.installer();
        break;
      case 'liste': {
        const j = m.joueurs.get(x.joueurId);
        j.liste = !j.liste;
        j.prixListe = j.liste && x.prix ? x.prix * CENT : null;
        break;
      }
      case 'offre':
        retour = N.offrir(m, { joueurId: x.joueurId, type: x.type, echangeId: x.echangeId || null, ...conditions(x) });
        break;
      case 'repondreOffre':
        N.repondre(m, { id: x.id, choix: x.choix, ...conditions(x) });
        break;
      case 'contrat': {
        const r = N.contracter(m, {
          ...{ joueurId: x.joueurId, salaire: x.salaire * CENT, duree: x.duree, prime: (x.prime ?? 0) * CENT },
          ...{ primes: enCentimes(x.primes), statut: x.statut || undefined, offreId: x.offreId ?? null },
          clause: x.clause ? x.clause * CENT : null,
        });
        retour = {
          ...r,
          contre: r.contre && {
            ...{ ...r.contre, salaire: R.enEuros(r.contre.salaire), prime: R.enEuros(r.contre.prime ?? 0) },
            primes: undefined,
          },
        };
        break;
      }
      case 'deleguerContrat':
        retour = contrats.deleguer(m, { joueurId: x.joueurId, maximum: x.maximum * CENT, duree: x.duree });
        for (const k of ['salaire', 'demande']) if (retour[k]) retour[k] = R.enEuros(retour[k]);
        break;
      case 'laisserContrat':
        contrats.laisser(m, x.joueurId, !m.joueurs.get(x.joueurId).sansSuite);
        break;
      case 'basculerBudget':
        retour = R.enEuros(B.basculer(m, x.montant * CENT));
        break;
      case 'demanderSalaires': {
        const r = B.demander(m, x.montant * CENT);
        retour = { accorde: R.enEuros(r.accorde), motif: r.motif };
        break;
      }
      case 'pret':
        retour = N.preter(m, x.joueurId, x.clubId, {
          part: x.part ?? 50,
          ...enCentimes({ montant: x.montant ?? 0, option: x.option ?? 0 }),
        });
        if (retour.contre) retour.contre.montant = R.enEuros(retour.contre.montant);
        break;
      case 'intransferable':
        N.declarerIntransferable(m, x.joueurId, x.oui ?? !m.joueurs.get(x.joueurId).intransferable);
        break;
      case 'envoyerJeunes':
        retour = formation.envoyer(m, x.joueurId, x.motif);
        break;
      case 'revenirPro':
        retour = formation.revenir(m, x.joueurId);
        break;
      case 'mandat':
        retour = mandats.confier(m, { ...x, ...enCentimes(x.limites) });
        break;
      case 'annulerMandat':
        mandats.annuler(m, x.id);
        break;
      case 'demanderBudget':
        retour = budget.demander(m, { ...x, ...enCentimes({ montant: x.montant, minimum: x.minimum ?? 0 }) });
        break;
      case 'rappel':
        N.rappeler(m, x.joueurId);
        break;
      case 'leverOption':
        N.leverOption(m, x.joueurId);
        break;
      case 'suivre':
        E.suivre(m, x.joueurId);
        break;
      case 'habitude':
        H.travailler(m, m.joueurs.get(x.joueurId), x);
        break;
      case 'postuler':
        bancs.postuler(m, x.clubId, { baisse: Boolean(x.baisse), publique: Boolean(x.publique) });
        break;
      case 'demissionner':
        bancs.demissionner(m);
        this.installer();
        break;
      case 'presse':
        retour = presse.decider(m, x);
        break;
      case 'programme':
        entrainement.choisirProgramme(m, x.jours);
        break;
      case 'embaucher':
        personnel.embaucher(m, x.id);
        break;
      case 'ceremonie':
        ballonOr.avancerCeremonie(m, x);
        break;
      case 'passerCeremonie':
        ballonOr.passerCeremonie(m, x);
        break;
      case 'postulerSelection':
        X.poste.postuler(m, x.nation);
        break;
      case 'entretienSelection':
        X.poste.repondre(m, x);
        break;
      case 'negocierSelection': {
        const r = X.poste.negocier(m, { id: x.id, salaire: x.salaire * CENT });
        retour = { ...r, accorde: R.enEuros(r.accorde) };
        break;
      }
      case 'signerSelection':
        X.poste.signer(m, x.id);
        this.changerDeBanc();
        break;
      case 'declinerSelection':
        X.poste.decliner(m, x.id);
        break;
      case 'quitterSelection':
        X.poste.demissionner(m);
        this.changerDeBanc();
        break;
      case 'listeSelection':
        X.poste.enregistrerListe(m, x.ids);
        break;
      case 'remplacerAppele':
        retour = X.poste.remplacer(m, x.id);
        break;
      case 'amical':
        retour = X.poste.demanderAmical(m, x);
        break;
      case 'separer':
        personnel.separer(m, x.id);
        break;
    }
    /* une composition ne change rien au monde : inutile de tout relire */
    if (LEGERES.includes(action)) this.change();
    else this.synchroniser();
    this.garder(LEGERES.includes(action));
    return retour;
  }
  repondre({ id, reponse }) {
    const x = this.monde.messages.find((y) => y.id === id);
    if (!x?.decision || x.decision.reponse) return;
    if (!x.decision.options.some((o) => o.id === reponse)) throw new Error('Cette réponse n’existe pas.');
    if (x.decision.poste && reponse === 'accepter') {
      const non = x.decision.dossier && pro.refus(this.monde, 'signerPoste', { id: x.decision.dossier });
      if (non) throw new Error(non);
      bancs.changerDeClub(this.monde, x.decision.poste);
      this.changerDeBanc();
    }
    if (x.decision.dossier && reponse === 'refuser') pro.agir(this.monde, 'declinerPoste', { id: x.decision.dossier });
    if (x.decision.presse) repondrePresse(this.monde, x, reponse);
    if (x.decision.suite) suites.repondre(this.monde, x.decision.suite, reponse);
    if (x.decision.reunion) bancs.repondreReunion(this.monde, reponse);
    if (x.decision.prolongation) bancs.repondreProlongation(this.monde, x, reponse);
    if (x.decision.staff) {
      /* une ancienne proposition ne réactive rien */
      if (personnel.equipe(this.monde)?.approche?.id !== x.decision.staff) reponse = 'expire';
      else if (reponse === 'retenir') personnel.retenir(this.monde);
      else personnel.laisser(this.monde);
    }
    if (x.decision.projet) {
      const p = this.monde.projet;
      if (p?.saison !== x.decision.projet || p.clubId !== this.monde.moi) reponse = 'expire';
      else projet.repondre(this.monde, { reponse });
    }
    Object.assign(x, { lu: true });
    x.decision.reponse = reponse;
  }
  /** Nouveau club : rien de l'ancienne équipe ne reste ouvert. */
  changerDeBanc() {
    Object.assign(this, { compo: null, planMatch: null });
    this.installer();
  }
  noterResultat({ id, cr }) {
    const m = this.match(id);
    if (!m || (m.dom !== this.equipeId && m.ext !== this.equipeId))
      throw new Error('Cette rencontre n’est pas la vôtre.');
    /* une seconde validation du même match ne change rien */
    if (m.score) return;
    if (m.date !== this.date) throw new Error('Cette rencontre ne se joue pas aujourd’hui.');
    this.monde.noter(m, structuredClone(cr));
    /* un plan prévu pour ce seul match ne sert plus */
    if (this.planMatch?.matchId === id) this.planMatch = null;
  }

  /* ---------- Sauvegarde ---------- */
  /** Sauvegarde automatique. Un stockage plein ne fait pas perdre l'action : il est signalé à l'écran. */
  garder(leger = false) {
    this.modifie = true;
    this.echecSauvegarde = null;
    if (!leger) this.etatMonde = null;
    if (!preferences.sauvegardeAuto) return;
    try {
      this.sauvegarder();
    } catch (e) {
      if (!(e instanceof sauvegardes.ErreurSauvegarde)) throw e;
      this.echecSauvegarde = e.message;
    }
  }
  sauvegarder() {
    if (this.abime) throw new sauvegardes.ErreurSauvegarde(this.abime);
    const t = Date.now(),
      { saison: ancienne, ...reste } = this.sauvegarde.donnees;
    this.etatMonde ??= this.monde?.enregistrer() ?? null;
    this.sauvegarde = sauvegardes.ecrire({
      ...this.sauvegarde,
      date: this.date,
      saison: this.saison,
      clubId: this.monde ? (this.clubId ?? this.sauvegarde.clubId) : this.sauvegarde.clubId,
      clubNom: this.monEquipe?.nom ?? (this.clubId ? this.sauvegarde.clubNom : null) ?? null,
      nation: this.selection?.nation.id ?? null,
      tempsJeu: this.sauvegarde.tempsJeu + Math.round((t - this.ouvertA) / 1000),
      donnees: {
        ...reste,
        /* sans monde ouvert, l'ancienne saison reste telle quelle */
        ...(this.etatMonde ? { monde: this.etatMonde } : ancienne ? { saison: ancienne } : {}),
        versionDonnees: this.base?.manifeste.versionDonnees ?? reste.versionDonnees ?? null,
        tactiques: this.tactiques,
        compo: this.compo,
        planMatch: this.planMatch,
        guide: this.guide,
        trajet: this.trajet,
      },
    });
    this.ouvertA = t;
    this.modifie = false;
  }
}
