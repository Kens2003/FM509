/**
 * Étape 2 : assemblage. Transforme les faits bruts en entités avec identifiants permanents, statut et source.
 * Aucun accès au réseau. Les registres sont complétés, jamais réécrits.
 */
import { calculerAge, lireDate } from '../../src/donnees/services/calculAge.js';
import { normaliser } from '../../src/donnees/services/gestionIdentifiants.js';
import { CHAMPIONNATS, SAISON } from './championnats.js';
import { bilans } from './lecteurs.js';
import { codePays, depuisIso } from './pays.js';
import { REGLEMENTS } from './reglements.js';
import { titrePropre } from './wiki.js';

const HORS = 'hors-perimetre';
const premier = (l) => (l?.find((x) => x.pref) ?? l?.[0])?.v ?? null;
function dateWikidata(v) {
  if (!v?.t) return null;
  const m = /^\+(\d{4})-(\d{2})-(\d{2})/.exec(v.t);
  if (!m || v.p < 9) return null;
  return v.p >= 11 ? `${m[1]}-${m[2]}-${m[3]}` : v.p === 10 ? `${m[1]}-${m[2]}` : m[1];
}
const longueur = (v) =>
  v ? (v.u === 'Q11573' ? Math.round(v.n * 100) : v.u === 'Q174728' ? Math.round(v.n) : null) : null;
const entre = (v, a, b) => (v !== null && v >= a && v <= b ? v : null);
/** Ajoute une valeur et sa provenance. */
class Fiche {
  constructor(base) {
    this.o = base;
    this.p = {};
  }
  mettre(chemin, valeur, code) {
    if (valeur === null || valeur === undefined || (Array.isArray(valeur) && !valeur.length)) return this;
    const c = chemin.split('.'),
      d = c.pop();
    let o = this.o;
    for (const k of c) o = o[k] ??= {};
    o[d] = valeur;
    if (code) (this.p[code] ??= []).push(chemin);
    return this;
  }
  /** Compare deux sources et garde la première, en notant l'accord ou le désaccord. */
  croiser(chemin, wp, wd, conflits) {
    if (wp !== null && wp !== undefined && wd !== null && wd !== undefined) {
      const accord =
        wp === wd ||
        (typeof wp === 'number' && Math.abs(wp - wd) <= 1) ||
        (typeof wp === 'string' && typeof wd === 'string' && (wp.startsWith(wd) || wd.startsWith(wp)));
      const v = typeof wp === 'string' && String(wd).length > wp.length && accord ? wd : wp;
      if (!accord) conflits.push({ id: this.o.id, champ: chemin, wikipedia: wp, wikidata: wd });
      return this.mettre(chemin, v, accord ? 'wpwd' : 'wpx');
    }
    return wp !== null && wp !== undefined ? this.mettre(chemin, wp, 'wp') : this.mettre(chemin, wd, 'wd');
  }
  finir(date, sources) {
    const provenance = Object.fromEntries(Object.entries(this.p).map(([c, l]) => [c, l.join(' ')]));
    this.o.metadonnees = { dateActualisation: date, sources, provenance };
    return this.o;
  }
}
const jour = (iso) => iso?.slice(0, 10) ?? null;
const EQUIPE_B = /\b(?:II|III|B|C|U-?\d\d|Under-\d\d|Reserves?|Primavera|Youth|Academy|Atlètic|Promesas|Castilla)\b/;

/** Nom de sélection → { pays, categorie } ; categorie vaut A, ou U17, U21, olympique, B… */
export function lireSelection(nom, page) {
  const t = `${page ?? ''} ${nom}`,
    pays = codePays(
      (page ?? nom)
        .replace(/ (?:men's )?national.*$/i, '')
        .replace(/ (?:U-?\d\d|B|Olympic|under).*$/i, '')
        .trim(),
    );
  const u = /under-(\d\d)|\bU-?(\d\d)\b/i.exec(t);
  if (u) return { pays, categorie: `U${u[1] ?? u[2]}` };
  if (/olympic/i.test(t)) return { pays, categorie: 'olympique' };
  if (/national (?:football )?B team|\bB\b/.test(t)) return { pays, categorie: 'B' };
  return { pays, categorie: /national/i.test(page ?? '') || pays ? 'A' : 'autre' };
}

const PRENOM_COMPOSE = /^(?:van|von|de|da|do|dos|del|della|di|el|al|la|le|ten|ter|bin|ben|abu|mc|st\.?|saint)$/i;
/** Prénom et nom, par découpage : la particule reste avec le nom. Null pour un nom unique. */
export function decouperNom(nom) {
  const m = nom.split(' ');
  if (m.length < 2) return { prenom: null, nom: null };
  const i = m.findIndex((x, k) => k > 0 && PRENOM_COMPOSE.test(x)),
    k = i > 0 ? i : 1;
  return { prenom: m.slice(0, k).join(' '), nom: m.slice(k).join(' ') };
}

export function assembler(brut, registres, { ancienne = null, rapproches = new Map() } = {}) {
  const conflits = [],
    alertes = [],
    noms = (q) => brut.noms.get(q)?.noms,
    libelle = (q) => noms(q)?.fr ?? noms(q)?.en ?? noms(q)?.mul ?? null,
    entite = (q) => (q ? (brut.entites.get(q) ?? null) : null),
    dateDonnees = jour(
      brut.saisons
        .map((s) => s.collecte)
        .sort()
        .at(-1),
    );

  /* ---------- clubs du périmètre ---------- */
  const clubParTitre = new Map(),
    clubParQid = new Map(),
    tousClubs = brut.saisons.flatMap((s) =>
      s.clubs.map((c) => ({ ...c, championnat: s.championnat, classement: s.classement })),
    );
  for (const c of tousClubs) {
    c.id = registres.club.attribuer({ wikidata: c.qid, wikipedia: c.titre });
    for (const t of [c.titre, titrePropre(c.page)]) clubParTitre.set(t, c.id);
    if (c.qid) clubParQid.set(c.qid, c.id);
  }
  const jouables = new Map(tousClubs.map((c) => [c.id, c]));

  /* ---------- clubs cités, hors périmètre ---------- */
  const references = new Map();
  /** Club cité dans une source → { id, nom, pays } ; id null quand aucune page ne l'identifie. */
  function club(page, nom) {
    if (!page) return { id: null, nom, pays: null };
    const t = titrePropre(page),
      vrai = brut.clubsCites.get(t) ? t : (brut.redirections.get(t) ?? null),
      r = brut.clubsCites.get(t) ?? (vrai ? brut.clubsRediriges.get(vrai) : null);
    if (!vrai) return { id: null, nom, pays: null };
    const direct = clubParTitre.get(vrai) ?? (r && clubParQid.get(r.qid));
    if (direct) {
      /* une équipe réserve qui renvoie vers la page du club n'est pas l'équipe première */
      if (t !== vrai && EQUIPE_B.test(nom) && !EQUIPE_B.test(jouables.get(direct).nom))
        return { id: null, nom, pays: null };
      return { id: direct, nom: jouables.get(direct).nom, pays: jouables.get(direct).championnat.pays };
    }
    if (/national.*team$|^list of|football in/i.test(vrai)) return { id: null, nom, pays: null };
    const id = registres.club.attribuer({ wikidata: r?.qid, wikipedia: vrai });
    if (!references.has(id)) references.set(id, { id, nom, pays: r?.iso === 'GBR' ? 'GBR' : depuisIso(r?.iso) });
    return references.get(id);
  }

  /* ---------- rattachement des joueurs ---------- */
  const candidats = new Map();
  for (const c of tousClubs)
    for (const j of c.fiche.joueurs) {
      const f = j.titre ? brut.fiches.get(j.titre) : null,
        local = `${c.id}|${normaliser(j.nom)}`,
        rap = !j.titre && !j.qid ? rapproches.get(`${c.titre}|${normaliser(j.nom)}`) : null,
        qid = j.qid ?? rap ?? null;
      const cles = { wikidata: qid, wikipedia: j.titre };
      let id;
      /* joueur d'abord connu par le seul effectif : il garde son identifiant quand un article apparaît */
      const ancien = registres.joueur.index.get(`effectif:${local}`),
        libre = ancien && !Object.keys(registres.joueur.entrees.get(ancien)).some((k) => k !== 'effectif');
      if (qid || j.titre)
        id = registres.joueur.attribuer(
          libre && !registres.joueur.trouver(Object.fromEntries(Object.entries(cles).filter(([, v]) => v)))
            ? { ...cles, effectif: local }
            : cles,
        );
      else id = registres.joueur.attribuer({ effectif: local });
      if (!candidats.has(id)) candidats.set(id, []);
      candidats.get(id).push({ j, f, c, qid, rap: !!rap });
    }

  /** Choisit la bonne ligne quand un joueur figure dans plusieurs effectifs. */
  function choisir(id, l) {
    if (l.length === 1) return l[0];
    const f = l.find((x) => x.f)?.f,
      actuels = new Set((f?.clubs ?? []).filter((x) => x.enCours).map((x) => club(x.page, x.nom).id)),
      note = (x) =>
        (!x.j.preteA && actuels.has(x.c.id) ? 4 : 0) +
        (x.j.pretDe.length ? 2 : 0) +
        (x.j.preteA ? 0 : 1) +
        (x.c.fiche.maj ?? '0').slice(0, 7).replace('-', '') / 1e6;
    const tri = [...l].sort((a, b) => note(b) - note(a)),
      presents = l.filter((x) => !x.j.preteA);
    if (new Set(presents.map((x) => x.c.id)).size > 1)
      alertes.push({
        id,
        nom: l[0].j.nom,
        type: 'deux effectifs',
        clubs: presents.map((x) => x.c.nom),
        retenu: tri[0].c.nom,
      });
    return tri[0];
  }

  const joueurs = [],
    contrats = [],
    historique = {},
    statistiques = {},
    transferts = {};
  for (const [id, l] of candidats) {
    const x = choisir(id, l),
      { j, c, f } = x,
      e = entite(x.qid),
      wd = x.rap ? 'rap' : 'wd',
      fr = brut.complements.get(x.qid) ?? null,
      fiche = new Fiche({ id }),
      m = (chemin, v, code) => fiche.mettre(chemin, v, code);
    const ext = {
      wikidata: x.qid,
      wikipedia: j.titre,
      transfermarkt: premier(e?.transfermarkt),
      fbref: premier(e?.fbref),
      soccerway: premier(e?.soccerway),
      uefa: premier(e?.uefa),
      nft: premier(e?.nft),
    };
    m('idsExternes', Object.fromEntries(Object.entries(ext).filter(([, v]) => v)));
    if (!Object.keys(fiche.o.idsExternes).length) delete fiche.o.idsExternes;

    /* situation */
    let actuel = c.id,
      proprietaire = c.id,
      enPret = false;
    if (j.preteA) {
      const v = club(j.preteA.page, j.preteA.nom);
      actuel = v.id;
      enPret = true;
      if (!actuel) alertes.push({ id, nom: j.nom, type: 'club de prêt inconnu', clubs: [c.nom, j.preteA.nom] });
    } else if (j.pretDe.length) {
      proprietaire = club(j.pretDe[0].page, j.pretDe[0].nom).id;
      enPret = true;
    }
    if (enPret && actuel && actuel === proprietaire) enPret = false;
    m('clubActuelId', actuel, 'wp');
    m('clubProprietaireId', proprietaire, 'wp');
    m('enPret', enPret, 'wp');

    /* identité */
    const nomUsuel = (f?.titre ?? j.nom).replace(/\s*\([^)]*\)$/, ''),
      d = decouperNom(nomUsuel);
    m('identite.nomUsuel', nomUsuel, 'wp');
    m('identite.prenom', d.prenom, 'calc');
    m('identite.nom', d.nom, 'calc');
    m('identite.nomComplet', f?.nomComplet ?? premier(e?.nomNaissance), f?.nomComplet ? 'wp' : wd);
    const naissanceWd = dateWikidata(premier(e?.naissance));
    if (f?.naissance || !x.rap)
      fiche.croiser('identite.dateNaissance', valable(f?.naissance), valable(naissanceWd), conflits);
    else m('identite.dateNaissance', valable(naissanceWd), 'rap');
    m(
      'identite.villeNaissance',
      f?.villeNaissance ?? libelle(premier(e?.lieuNaissance)),
      f?.villeNaissance ? 'wp' : wd,
    );
    m('identite.regionNaissance', f?.regionNaissance, 'wp');
    m('identite.paysNaissance', f?.paysNaissance, 'wp');
    const natWd = (e?.nationalites ?? []).map((n) => depuisIso(brut.noms.get(n.v)?.iso3?.[0]?.v)).filter(Boolean),
      nats = [...new Set([j.pays, ...natWd].filter(Boolean))];
    m('identite.nationalites', nats, j.pays ? 'wp' : wd);
    m('identite.langues', [...new Set((e?.langues ?? []).map((n) => libelle(n.v)).filter(Boolean))], wd);
    const tailleWd = entre(longueur(premier(e?.taille)), 150, 215);
    if (!x.rap) fiche.croiser('identite.tailleCm', f?.taille ?? fr?.taille ?? null, tailleWd, conflits);
    else m('identite.tailleCm', tailleWd, 'rap');
    const poids = premier(e?.poids);
    m('identite.poidsKg', poids?.u === 'Q11570' ? entre(Math.round(poids.n), 50, 125) : null, wd);
    const piedWd =
      { gauche: 'G', droit: 'D', deux: 'B' }[
        /left|gauch/i.test(anglais(premier(e?.pied)))
          ? 'gauche'
          : /right|droit/i.test(anglais(premier(e?.pied)))
            ? 'droit'
            : /both|two|ambi/i.test(anglais(premier(e?.pied)))
              ? 'deux'
              : ''
      ] ?? null;
    const [pied, codePied] = piedWd ? [piedWd, wd] : fr?.pied ? [fr.pied, 'wpfr'] : [f?.pied, 'txt'];
    m('identite.piedFort', pied, codePied);
    m('identite.statutProfessionnel', 'professionnel', 'calc');
    const debutPro = f?.clubs.find((k) => k.debut && !EQUIPE_B.test(k.nom))?.debut ?? null;
    m('identite.dateDebutPro', debutPro ? String(debutPro) : null, 'calc');

    /* sélections */
    const sel = (f?.selections ?? []).map((s) => ({
        ...lireSelection(s.nom, s.page),
        debut: s.debut,
        fin: s.fin,
        matchs: s.matchs,
        buts: s.buts,
        enCours: s.enCours,
      })),
      A = sel.filter((s) => s.categorie === 'A' && s.pays),
      a = A.at(-1);
    if (a) {
      m('international.selectionActuelle', a.enCours ? a.pays : null, 'wp');
      m('international.nombreSelections', a.matchs, 'wp');
      m('international.nombreButs', a.buts, 'wp');
      m('international.premiereSelection', a.debut ? String(a.debut) : null, 'wp');
    }
    m('international.selectionsAdmissibles', nats, 'calc');
    m('international.capitaine', f?.capitaineSelection ? true : null, 'txt');
    m('international.competitions', f?.competitions, 'wp');

    /* sport */
    m(
      'profilSportif.numero',
      entre(j.numero ?? (actuel === c.id && !j.preteA ? (f?.numero ?? null) : null), 1, 99),
      'wp',
    );
    let poste = f?.poste ?? null;
    if (!poste?.principal)
      poste = {
        principal: { GK: 'GK', DF: 'CB', MF: 'CM', FW: 'ST' }[j.poste] ?? null,
        secondaires: [],
        methode: j.poste === 'GK' ? 'infobox' : 'ligne',
      };
    if (poste.principal && j.poste && (poste.principal === 'GK') !== (j.poste === 'GK')) {
      alertes.push({ id, nom: nomUsuel, type: 'poste contradictoire', effectif: j.poste, article: poste.principal });
      poste = { principal: { GK: 'GK', DF: 'CB', MF: 'CM', FW: 'ST' }[j.poste], secondaires: [], methode: 'ligne' };
    }
    if (poste.methode === 'ligne' && fr?.postes?.length && (fr.postes[0] === 'GK') === (j.poste === 'GK'))
      poste = {
        principal: fr.postes[0],
        secondaires: fr.postes.slice(1).filter((p) => p !== 'GK'),
        methode: 'francais',
      };
    const codePoste = { infobox: 'wp', texte: 'txt', ligne: 'lig', francais: 'wpfr' }[poste.methode];
    m('profilSportif.postePrincipal', poste.principal, codePoste);
    m('profilSportif.postesSecondaires', poste.secondaires, codePoste);
    m(
      'profilSportif.capitaine',
      j.capitaine || c.capitaines.some((k) => k.page && titrePropre(k.page) === titrePropre(j.page ?? '')) || null,
      'wp',
    );
    m('profilSportif.editionsWikipedia', e && !x.rap ? e.liens : null, 'wd');

    /* parcours */
    const lien = (k) => {
      const v = club(k.page, k.nom);
      return {
        ...(v.id ? { clubId: v.id } : { nom: v.nom }),
        debut: k.debut,
        ...(k.enCours ? { enCours: true } : { fin: k.fin }),
      };
    };
    if (f) {
      const h = {
        jeunes: f.jeunes.map(lien),
        clubs: f.clubs.map((k) => ({ ...lien(k), ...(k.pret ? { pret: true } : {}), matchs: k.matchs, buts: k.buts })),
        selections: sel.map(({ enCours, fin, ...s }) => ({ ...s, ...(enCours ? { enCours: true } : { fin }) })),
      };
      if (Object.keys(f.palmares.collectif).length) h.palmares = f.palmares.collectif;
      if (Object.keys(f.palmares.individuel).length) h.recompenses = f.palmares.individuel;
      for (const k of Object.keys(h)) if (Array.isArray(h[k]) && !h[k].length) delete h[k];
      if (Object.keys(h).length) historique[id] = h;
      const forme = formation(f, c, actuel, club, fiche.o.identite.dateNaissance);
      m('profilSportif.formeAuClub', forme.club, 'calc');
      m('profilSportif.formeAuPays', forme.pays, 'calc');
      const st = f.statistiques.map((s) => {
        const v = club(s.page, s.club);
        return [s.saison, v.id ?? `=${v.nom}`, s.competition, s.nom, s.matchs, s.buts, s.passesDecisives];
      });
      if (st.length) statistiques[id] = st;
      const tr = transfertsDe(id, f, club, registres.transfert);
      if (tr.length) transferts[id] = tr;
    }

    /* contrat */
    const employeur = proprietaire;
    if (employeur) {
      const k = new Fiche({
          id: registres.contrat.attribuer({ cle: `${id}:${employeur}` }),
          joueurId: id,
          clubId: employeur,
        }),
        spell = f?.clubs.filter((s) => !s.pret && s.enCours).at(-1),
        memeClub = spell && club(spell.page, spell.nom).id === employeur;
      k.mettre('type', enPret ? 'pret' : 'professionnel', 'wp');
      if (enPret) {
        k.mettre('clubPretId', actuel, 'wp');
        k.mettre('finPret', valide(j.finPret), 'wp');
      }
      if (memeClub && spell.debut) k.mettre('dateDebut', String(spell.debut), 'wp');
      /* le contrat décrit doit avoir été signé dans le club actuel ; la signature la plus récente l'emporte, puis une
         échéance écrite en toutes lettres sur une durée */
      const rang = (x) => x.signature + (x.duree ? 0 : 0.5);
      const contrat = [f?.contrat, fr?.contrat]
        .filter((x) => x && memeClub && spell.debut && x.signature >= spell.debut)
        .reduce((a, b) => (!a || rang(b) > rang(a) ? b : a), null);
      if (contrat) k.mettre('dateExpiration', String(contrat.annee), contrat.duree ? 'dur' : 'txt');
      k.mettre('statut', k.o.dateExpiration ? 'en cours' : 'echeance inconnue', 'calc');
      contrats.push({ ...k.finir(jour(f?.collecte ?? c.collecte), ['wikipedia-en']) });
      fiche.o.contratActuelId = k.o.id;
    }
    const sources = ['wikipedia-en', ...(e ? ['wikidata'] : []), ...(fr ? ['wikipedia-fr'] : [])];
    const o = fiche.finir(jour(f?.collecte ?? c.collecte), sources);
    o._fichier = jouables.get(actuel)?.championnat.id ?? HORS;
    joueurs.push(o);
  }
  function anglais(q) {
    return noms(q)?.en ?? noms(q)?.fr ?? '';
  }
  /** Une date de naissance de joueur en activité : entre 14 et 48 ans. */
  function valable(d) {
    if (!d || !lireDate(d)) return null;
    const a = +dateDonnees.slice(0, 4) - +d.slice(0, 4);
    return a >= 14 && a <= 48 ? d : null;
  }

  /* un joueur sorti des dix championnats garde sa fiche et son identifiant */
  if (ancienne) {
    const vus = new Set(joueurs.map((j) => j.id));
    for (const a of ancienne.joueurs)
      if (!vus.has(a.id)) {
        const { clubActuelId, clubProprietaireId, contratActuelId, ...reste } = structuredClone(a);
        /* la provenance des champs retirés part avec eux */
        const p = reste.metadonnees.provenance;
        for (const [code, l] of Object.entries(p)) {
          const garde = l.split(' ').filter((c) => !/^(?:clubActuelId|clubProprietaireId|contratActuelId)$/.test(c));
          if (garde.length) p[code] = garde.join(' ');
          else delete p[code];
        }
        if ('enPret' in reste) reste.enPret = false;
        joueurs.push({ ...reste, _fichier: HORS });
        for (const [cible, source] of [
          [historique, ancienne.historique],
          [statistiques, ancienne.statistiques],
          [transferts, ancienne.transferts],
        ])
          if (source[a.id]) cible[a.id] = source[a.id];
      }
    for (const r of ancienne.references)
      if (!references.has(r[0]) && !jouables.has(r[0])) references.set(r[0], { id: r[0], nom: r[1], pays: r[2] });
    /* un club descendu sous les dix championnats reste cité dans les parcours, avec le même identifiant */
    for (const c of ancienne.clubs)
      if (!jouables.has(c.id) && !references.has(c.id))
        references.set(c.id, { id: c.id, nom: c.identite.nomCourt, pays: c.identite.pays });
  }
  /* numéros en double dans un club : signalés, et départagés seulement le temps d'un match par l'adaptateur */
  const numeros = new Map();
  for (const j of joueurs) {
    const n = j.profilSportif?.numero;
    if (!n || !j.clubActuelId) continue;
    const k = `${j.clubActuelId}#${n}`;
    if (numeros.has(k))
      alertes.push({ id: j.id, nom: j.identite.nomUsuel, type: 'numéro en double', numero: n, avec: numeros.get(k) });
    else numeros.set(k, j.id);
  }

  /* ---------- stades, entraîneurs, clubs ---------- */
  const stades = new Map(),
    entraineurs = [],
    clubs = [],
    parTitre = new Map([...candidats].flatMap(([id, l]) => l.filter((x) => x.j.titre).map((x) => [x.j.titre, id])));
  const rangs = brut.passe.map((s) => ({ ...s, bilans: bilans(s.classement) }));
  for (const c of tousClubs) {
    const k = new Fiche({ id: c.id }),
      f = c.fiche,
      e = entite(c.qid),
      abr = Object.entries(c.classement?.clubs ?? {}).find(
        ([, v]) => v.page && titrePropre(v.page) === titrePropre(c.page),
      )?.[0];
    k.mettre('idsExternes', {
      wikidata: c.qid,
      wikipedia: c.titre,
      ...(premier(e?.transfermarktClub) ? { transfermarkt: premier(e.transfermarktClub) } : {}),
    });
    k.mettre('identite.nomOfficiel', f.nomOfficiel, 'wp');
    k.mettre('identite.nomCourt', c.nom, 'wp');
    k.mettre(
      'identite.abreviation',
      (abr ?? normaliser(c.nom).replace(/ /g, '').slice(0, 3)).slice(0, 3).toUpperCase(),
      abr ? 'wp' : 'calc',
    );
    k.mettre('identite.surnoms', f.surnoms, 'wp');
    k.mettre('identite.pays', c.championnat.pays, 'wp');
    k.mettre('identite.ville', c.ville, 'wp');
    k.croiser('identite.dateFondation', f.fondation, dateWikidata(premier(e?.fondation)), conflits);
    k.mettre('identite.siteOfficiel', premier(e?.site) ?? f.site, premier(e?.site) ? 'wd' : 'wp');
    k.mettre('championnatActuelId', c.championnat.id, 'wp');
    k.mettre('division', c.championnat.niveau, 'wp');
    for (const [i, nom] of ['domicile', 'exterieur', 'troisieme'].entries())
      k.mettre(`couleurs.${nom}`, f.tenues[i], 'wp');
    k.mettre(
      'rivalites',
      [...new Set(f.rivaux.map((t) => clubParTitre.get(titrePropre(t))).filter((x) => x && x !== c.id))],
      'txt',
    );
    const divisions = {};
    for (const s of rangs) {
      const i = s.bilans.findIndex((b) => {
        const v = s.classement.clubs[b.abr];
        return v.page && club(v.page, v.nom).id === c.id;
      });
      if (i >= 0)
        divisions[s.saison] = {
          championnatId: s.championnat,
          rang: i + 1,
          points: s.bilans[i].pts,
          matchs: s.bilans[i].j,
          buts: [s.bilans[i].bp, s.bilans[i].bc],
        };
    }
    if (Object.keys(divisions).length) k.mettre('historiqueDivisions', divisions, 'res');
    if (Object.keys(f.palmares).length) k.mettre('palmares', f.palmares, 'wp');

    /* stade */
    const tp = c.stadePage ?? f.stadePage,
      s = tp ? brut.stades.get(tp) : null;
    if (s || c.stadeNom) {
      const cles = s ? { wikidata: s.qid, wikipedia: s.titre } : { club: c.id },
        id = registres.stade.attribuer(cles);
      k.mettre('stadeId', id, 'wp');
      if (!stades.has(id)) {
        const es = entite(s?.qid),
          z = new Fiche({ id }),
          geo = premier(es?.coordonnees);
        if (s) z.mettre('idsExternes', { ...(s.qid ? { wikidata: s.qid } : {}), wikipedia: s.titre });
        z.mettre('nom', c.stadeNom || s?.titre, 'wp');
        z.mettre('ville', c.ville ?? s?.ville, 'wp');
        z.mettre('pays', c.championnat.pays, 'wp');
        z.mettre('capacite', c.capacite ?? f.capacite ?? s?.capacite, 'wp');
        z.croiser('ouverture', s?.ouverture ?? null, dateWikidata(premier(es?.ouverture)), conflits);
        z.mettre('longueurM', s?.dimensions?.[0], 'wp');
        z.mettre('largeurM', s?.dimensions?.[1], 'wp');
        z.mettre('pelouse', s?.pelouse, 'wp');
        z.mettre('proprietaire', s?.proprietaire, 'wp');
        if (Array.isArray(geo)) {
          z.mettre('latitude', Math.round(geo[0] * 1e5) / 1e5, 'wd');
          z.mettre('longitude', Math.round(geo[1] * 1e5) / 1e5, 'wd');
        }
        stades.set(id, z.finir(jour(s?.collecte ?? c.collecte), ['wikipedia-en', ...(es ? ['wikidata'] : [])]));
      }
    }

    /* entraîneur : celui dont la propre fiche confirme le poste, sinon la page de saison, sinon la page du club */
    const liste = [...c.entraineurs, ...f.entraineurs],
      confirme = (x) => brut.personnes.get(x.titre)?.entraine.some((t) => t.enCours && club(t.page, t.nom).id === c.id),
      choix = liste.find(confirme) ?? liste[0];
    if (choix) {
      const p = choix.titre ? brut.personnes.get(choix.titre) : null,
        ep = entite(p?.qid),
        id = registres.entraineur.attribuer(
          p ? { wikidata: p.qid, wikipedia: p.titre } : { local: `${c.id}|${normaliser(choix.nom)}` },
        ),
        z = new Fiche({ id });
      if (p) z.mettre('idsExternes', { ...(p.qid ? { wikidata: p.qid } : {}), wikipedia: p.titre });
      z.mettre('joueurId', p ? parTitre.get(p.titre) : null, 'calc');
      z.mettre('identite.nomUsuel', p ? p.titre.replace(/\s*\([^)]*\)$/, '') : choix.nom, 'wp');
      z.mettre('identite.nomComplet', p?.nomComplet, 'wp');
      if (p) z.croiser('identite.dateNaissance', p.naissance, dateWikidata(premier(ep?.naissance)), conflits);
      z.mettre('identite.villeNaissance', p?.villeNaissance, 'wp');
      z.mettre(
        'identite.nationalites',
        [
          ...new Set(
            [
              choix.pays ?? liste.find((x) => x.titre === choix.titre && x.pays)?.pays,
              ...(ep?.nationalites ?? []).map((n) => depuisIso(brut.noms.get(n.v)?.iso3?.[0]?.v)),
            ].filter(Boolean),
          ),
        ],
        'wp',
      );
      z.mettre('clubActuelId', c.id, 'wp');
      z.mettre('interim', choix.interim, 'wp');
      const poste = p?.entraine.filter((t) => t.enCours && club(t.page, t.nom).id === c.id).at(-1);
      z.mettre('dateDebutContrat', poste?.debut ? String(poste.debut) : null, 'wp');
      const vieux = p?.entraine.filter((t) => t.debut) ?? [];
      if (vieux.length) {
        z.mettre('historique', { clubs: vieux.map(lienEntraineur) }, 'wp');
        z.mettre('anneesExperience', +dateDonnees.slice(0, 4) - Math.min(...vieux.map((t) => t.debut)), 'calc');
      }
      z.mettre('palmares', p?.palmares, 'wp');
      z.mettre('editionsWikipedia', ep?.liens, 'wd');
      entraineurs.push(z.finir(jour(p?.collecte ?? c.collecte), ['wikipedia-en', ...(ep ? ['wikidata'] : [])]));
      k.mettre('sportif.entraineurId', id, confirme(choix) ? 'wp' : 'wpx');
      const autres = [...new Set(c.entraineurs.filter((x) => x !== choix).map((x) => x.nom))];
      k.mettre('sportif.staff', autres, 'wp');
    } else alertes.push({ id: c.id, nom: c.nom, type: 'entraîneur inconnu' });
    const caps = [
      ...new Set(
        [
          ...c.capitaines.map(
            (x) => x.page && parTitre.get(brut.fiches.get(titrePropre(x.page))?.titre ?? titrePropre(x.page)),
          ),
          ...f.joueurs.filter((x) => x.capitaine && x.titre).map((x) => parTitre.get(x.titre)),
        ].filter(Boolean),
      ),
    ];
    k.mettre('sportif.capitaines', caps, 'wp');
    clubs.push(k.finir(jour(c.collecte), ['wikipedia-en', ...(e ? ['wikidata'] : [])]));
  }
  function lienEntraineur(t) {
    const v = club(t.page, t.nom);
    return {
      ...(v.id ? { clubId: v.id } : { nom: v.nom }),
      debut: t.debut,
      ...(t.enCours ? { enCours: true } : { fin: t.fin }),
    };
  }

  /* ---------- saison ---------- */
  const editions = brut.saisons.map((s) => {
    const k = new Fiche({ championnatId: s.championnat.id, saison: SAISON }),
      ids = s.clubs.map((c) => clubParTitre.get(c.titre)),
      r = REGLEMENTS[s.championnat.id];
    k.mettre('clubs', ids, 'wp');
    k.mettre('nombreEquipes', r.nombreEquipes, 'reg');
    k.mettre('nombreJournees', 2 * (r.nombreEquipes - 1), 'calc');
    k.mettre('dateDebut', s.debut, 'wp');
    k.mettre('dateFin', s.fin, 'wp');
    k.mettre('format', 'aller-retour', 'reg');
    k.mettre('points', { victoire: 3, nul: 1, defaite: 0 }, 'reg');
    for (const [champ, v] of Object.entries(r)) if (champ !== 'nombreEquipes') k.mettre(champ, v, 'reg');
    if (s.classement) {
      const b = bilans(s.classement),
        id = (a) => club(s.classement.clubs[a].page, s.classement.clubs[a].nom).id;
      k.mettre(
        'classement',
        {
          date: s.classement.maj,
          lignes: b.map((x) => ({ clubId: id(x.abr), j: x.j, g: x.g, n: x.n, p: x.p, bp: x.bp, bc: x.bc, pts: x.pts })),
          penalites: Object.fromEntries(Object.entries(s.classement.penalites ?? {}).map(([a, v]) => [id(a), v])),
        },
        'res',
      );
    }
    return k.finir(jour(s.collecte), ['wikipedia-en', 'reglements']);
  });
  const championnats = CHAMPIONNATS.map((c) => {
    const k = new Fiche({ id: c.id });
    k.mettre('idsExternes', { wikidata: c.qid });
    for (const champ of ['nomOfficiel', 'nomCourt', 'pays', 'niveau']) k.mettre(champ, c[champ], 'wp');
    k.mettre('jouable', true, 'calc');
    k.mettre('reputation', c.reputation, 'hyp');
    return k.finir(dateDonnees, ['wikipedia-en']);
  });
  /* les saisons déjà publiées restent dans la base */
  const autresSaisons = { ...ancienne?.autresSaisons };
  if (ancienne && ancienne.manifeste.saison !== editions[0].saison)
    autresSaisons[ancienne.manifeste.saison] = ancienne.editions;
  return {
    dateDonnees,
    championnats,
    editions,
    autresSaisons,
    clubs,
    joueurs,
    contrats,
    entraineurs,
    historique,
    statistiques,
    transferts,
    stades: [...stades.values()],
    references: [...references.values()].map((r) => [r.id, r.nom, r.pays]),
    rapport: { conflits, alertes },
  };
}
const valide = (d) => (d && lireDate(d) ? d : null);

/**
 * Règle de l'UEFA : formé au club (ou dans le pays) après trois saisons entre 15 et 21 ans.
 * Null si la date de naissance ou les années de formation manquent.
 */
function formation(f, c, actuelId, club, naissance) {
  const n = lireDate(naissance);
  if (!n || !actuelId || ![...f.jeunes, ...f.clubs].some((k) => k.debut)) return { club: null, pays: null };
  const de = n.a + 15,
    a = n.a + 21,
    annees = (k) => (k.debut ? Math.max(0, Math.min(k.fin ?? 2027, a) - Math.max(k.debut, de)) : 0),
    base = normaliser(c.nom);
  let auClub = 0,
    auPays = 0;
  for (const k of [...f.jeunes, ...f.clubs.filter((x) => !x.pret)]) {
    const v = club(k.page, k.nom);
    if (v.id === actuelId || normaliser(`${k.page ?? ''} ${k.nom}`).includes(base)) auClub += annees(k);
    if (v.pays && c.championnat && samePays(v.pays, c.championnat.pays)) auPays += annees(k);
  }
  const incomplet = f.jeunes.some((k) => !k.debut) || !f.jeunes.length;
  return {
    club: auClub >= 3 ? true : incomplet ? null : false,
    pays: auPays >= 3 || auClub >= 3 ? true : incomplet ? null : false,
  };
}
/* les clubs cités n'ont que le pays de Wikidata : « GBR » recouvre l'Angleterre, le pays de Galles, l'Écosse… */
const samePays = (a, b) => a === b || (a === 'GBR' && b === 'ENG');

function transfertsDe(id, f, club, registre) {
  const r = [],
    cles = new Map(); // deux arrivées la même année au même club restent deux transferts
  let parent = null;
  for (const [i, k] of f.clubs.entries()) {
    if (EQUIPE_B.test(k.nom) && !k.pret) continue;
    const v = club(k.page, k.nom),
      cle = v.id ?? normaliser(v.nom);
    if (!k.debut) {
      if (!k.pret) parent = v;
      continue;
    }
    if (!k.pret && parent && parent.id && parent.id === v.id) continue;
    const ind = f.indemnites[i],
      formeIci = !parent && f.jeunes.length && normaliser(f.jeunes.at(-1).nom) === normaliser(k.nom),
      base = `${id}:${cle}:${k.debut}:${k.pret ? 'p' : 'd'}`,
      rang = (cles.get(base) ?? 0) + 1,
      t = { id: registre.attribuer({ cle: rang > 1 ? `${base}${rang}` : base }), date: String(k.debut) };
    cles.set(base, rang);
    if (parent?.id) t.deClubId = parent.id;
    if (v.id) t.versClubId = v.id;
    t.type = k.pret ? 'pret' : formeIci ? 'formation' : (ind?.type ?? 'inconnu');
    if (!k.pret && ind?.montant) Object.assign(t, { montant: ind.montant, devise: ind.devise });
    if (t.versClubId || t.deClubId) r.push(t);
    if (!k.pret) parent = v;
  }
  return r;
}
