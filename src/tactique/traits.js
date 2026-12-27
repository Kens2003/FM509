/**
 * Caractéristiques de jeu : ce qu'un joueur aime faire, à côté de ses notes. Rien n'est écrit à la main pour un joueur
 * précis : ses qualités comparées à celles de son poste, sa génération et une part personnelle fixe donnent ses
 * habitudes. Elles pèsent sur les décisions du moteur (src/moteur/habitudes.js), jamais sur la réussite.
 * Aucun accès à la page.
 */
import { CLES_ATTRIBUTS } from '../donnees/configuration/attributs.js';
import { generateur, normale } from '../donnees/services/hasard.js';
import { estMultiplicateur } from '../moteur/habitudes.js';
import { GROUPE_DE, PROFILS } from './profilsPostes.js';

export const FAMILLES = {
  conduite: 'Balle au pied',
  creation: 'Passes et création',
  attaque: 'Devant le but',
  couloir: 'Couloirs',
  defense: 'Défense',
  gardien: 'Gardien',
};
const RANG = Object.fromEntries(CLES_ATTRIBUTS.map((c, i) => [c, i]));
/** 'dribble 2 force -1' → [[rang, poids], …] normés. */
function lireQualites(t) {
  const m = t.split(' '),
    l = [];
  for (let i = 0; i < m.length; i += 2) l.push([RANG[m[i]], +m[i + 1]]);
  const n = Math.sqrt(l.reduce((s, [, w]) => s + w * w, 0));
  return l.map(([r, w]) => [r, w / n]);
}
/**
 * Une ligne : nom, qualités qui y poussent, penchant par groupe de postes (G gardien, D défenseur central, L latéral,
 * B milieu défensif, M milieu, O milieu offensif, W ailier, A attaquant ; un groupe absent n'y a pas droit), effets
 * pour une habitude marquée, puis options : `contre` (habitudes incompatibles), `age` (plus de 0 : vient avec les
 * années), `pied` (réservée à un pied).
 */
const CATALOGUE = {
  conduite: {
    porteBallon: [
      'Court souvent balle au pied',
      ...['dribble 2 acceleration 1 controle 1', { W: 0.5, O: 0.3, L: 0, M: 0, A: -0.2, B: -0.6, D: -0.9 }],
      ...[{ porter: 1.16 }, { contre: 'porteRarement evite', age: -0.4 }],
    ],
    porteRarement: [
      'Court rarement balle au pied',
      ...['dribble -2 vitesse -1 passesCourtes 1', { D: 0.5, B: 0.4, M: 0.1, A: 0, L: 0, O: -0.6, W: -0.8 }],
      ...[{ porter: 0.86 }, { contre: 'porteBallon provoque unContreUn', age: 0.4 }],
    ],
    courseAxe: [
      'Part balle au pied dans l’axe',
      ...['dribble 1 sangFroid 1 force 1', { M: 0.2, O: 0.4, A: 0.2, W: -0.3, B: -0.3 }],
      ...[{ axe: 1.12, dedans: 1.08 }, { contre: 'dehors' }],
    ],
    courseGauche: [
      'Part balle au pied vers la gauche',
      ...['dribble 1 vitesse 1', { W: -0.3, O: -0.2, L: -0.4, A: -0.4, M: -0.5 }],
      ...[{ gauche: 1.12 }, { contre: 'courseDroite' }],
    ],
    courseDroite: [
      'Part balle au pied vers la droite',
      ...['dribble 1 vitesse 1', { W: -0.3, O: -0.2, L: -0.4, A: -0.4, M: -0.5 }],
      ...[{ droite: 1.12 }, { contre: 'courseGauche' }],
    ],
    accelere: [
      'Accélère dès son premier contrôle',
      ...['acceleration 2 explosivite 1 controle 1', { W: 0.4, A: 0.1, O: 0, L: 0.1, M: -0.4 }],
      ...[
        { elan: 1.2, tempo: 0.88 },
        { contre: 'temporise attendOccasion', age: -0.5 },
      ],
    ],
    unContreUn: [
      'Cherche le un-contre-un',
      ...['dribble 3 agilite 1 courage 1', { W: 0.6, O: 0.1, A: 0, L: -0.6 }],
      ...[{ duel: 1.18 }, { contre: 'porteRarement evite', age: -0.4 }],
    ],
    parVitesse: [
      'Élimine par la vitesse',
      ...['vitesse 2 acceleration 2 technique -1', { W: 0.2, A: 0.1, L: 0, O: -0.4 }],
      ...[
        { parVitesse: 0.5, duel: 1.05 },
        { contre: 'parTechnique', age: -0.5 },
      ],
    ],
    parTechnique: [
      'Élimine par la technique',
      ...['technique 2 dribble 1 vitesse -1', { O: 0.3, W: 0.1, M: -0.3, A: -0.3 }],
      ...[{ parTechnique: 0.5, duel: 1.05 }, { contre: 'parVitesse' }],
    ],
    feintes: [
      'Use de feintes de corps',
      ...['agilite 2 equilibre 1 creativite 1', { W: 0.1, O: 0.2, A: 0, M: -0.2 }],
      { feinte: 2, duel: 1.06 },
    ],
    petitsEspaces: [
      'Dribble dans les petits espaces',
      ...['agilite 1 controle 2 dribble 1 force -1', { O: 0.2, W: 0.1, M: -0.4, A: -0.3 }],
      ...[{ serre: 1, osee: 1.12 }, { contre: 'evite porteRarement' }],
    ],
    evite: [
      'Évite les dribbles risqués',
      ...['decision 2 dribble -2 discipline 1', { D: 0.4, B: 0.4, M: 0.1, L: 0, A: -0.2, O: -0.5, W: -0.7 }],
      ...[
        { osee: 0.82, duel: 0.8 },
        { contre: 'porteBallon unContreUn petitsEspaces provoque', age: 0.5 },
      ],
    ],
    provoque: [
      'Provoque son adversaire direct',
      ...['agressivite 2 dribble 1 courage 1', { W: 0.1, O: 0, A: 0, L: -0.4 }],
      ...[{ duel: 1.12, osee: 1.08 }, { contre: 'evite porteRarement' }],
    ],
    protege: [
      'Protège son ballon',
      ...['force 2 equilibre 1 controle 1', { A: 0.4, M: 0, B: 0.1, O: -0.3, D: -0.5, W: -0.6 }],
      { garde: 1.14, corps: 1 },
    ],
    chercheFaute: [
      'Cherche à obtenir des fautes',
      ...['agilite 1 dribble 1 discipline -1 acceleration 1', { W: 0, O: 0, A: 0, M: -0.4 }],
      { faute: 1.18 },
    ],
    exterieurPied: [
      'Se dégage de l’extérieur du pied',
      ...['effet 3 technique 1', { O: 0, W: 0, M: -0.1, A: -0.3, L: -0.3, B: -0.4 }],
      { exterieur: 0.3 },
    ],
  },
  creation: {
    profondeur: [
      'Tente souvent la passe en profondeur',
      ...['vision 2 passesLongues 1 creativite 1', { O: 0.5, M: 0.3, B: 0, W: -0.1, A: -0.4 }],
      ...[{ profondeur: 1.12 }, { contre: 'passesSures recycle' }],
    ],
    courtes: [
      'Préfère les passes courtes',
      ...['passesCourtes 2 collectif 1 passesLongues -1', { M: 0.4, B: 0.3, O: 0.2, L: 0, D: 0, A: -0.1, W: -0.1 }],
      ...[{ court: 1.08, long: 0.88 }, { contre: 'longues renversements' }],
    ],
    longues: [
      'Recherche la passe longue',
      ...['passesLongues 3 passesCourtes -1', { B: 0.3, D: 0.2, M: 0, O: -0.4, L: -0.2 }],
      ...[{ long: 1.14, court: 0.96 }, { contre: 'courtes uneTouche' }],
    ],
    changeAile: [
      'Change souvent d’aile',
      ...['passesLongues 2 vision 2', { B: 0.3, M: 0.3, D: -0.2, O: 0, L: -0.3 }],
      ...[{ renverse: 1.18 }, { contre: 'courtes' }],
    ],
    dicteRythme: [
      'Dicte le rythme',
      ...['passesCourtes 1 intelligenceTactique 2 decision 1 leadership 1', { M: 0.1, B: 0.1, O: -0.2, D: -0.9 }],
      ...[
        { appui: 1.1, tempo: 1.08, court: 1.03 },
        { age: 0.8, contre: 'accelereJeu' },
      ],
    ],
    accelereJeu: [
      'Accélère les transitions',
      ...['reactivite 2 passesLongues 1 determination 1', { M: 0, B: 0, O: 0.1, W: -0.1, L: -0.3 }],
      ...[{ transition: 1.14, tempo: 0.9 }, { contre: 'temporise dicteRythme' }],
    ],
    temporise: [
      'Temporise le jeu',
      ...['sangFroid 2 concentration 1 vitesse -1', { B: 0.1, M: 0.1, D: -0.1, O: -0.1, A: -0.4 }],
      ...[
        { tempo: 1.2, garde: 1.05, transition: 0.92 },
        { contre: 'accelere accelereJeu uneTouche', age: 0.8 },
      ],
    ],
    troisiemeHomme: [
      'Cherche le troisième homme',
      ...['collectif 2 intelligenceTactique 1 vision 1', { M: 0.1, O: 0.1, B: -0.1, A: -0.3, W: -0.3 }],
      { troisieme: 1.15 },
    ],
    entreLignes: [
      'Passe entre les lignes',
      ...['vision 2 passesCourtes 2', { O: 0.2, M: 0.3, B: 0.2, D: -0.4, W: -0.4 }],
      ...[{ lignes: 1.1 }, { contre: 'passesSures' }],
    ],
    piquees: [
      'Pique ses passes par-dessus la défense',
      ...['technique 2 effet 1 creativite 1', { O: 0.1, M: 0, W: -0.3, B: -0.4 }],
      { pique: 1.15 },
    ],
    renversements: [
      'Guette le renversement de jeu',
      ...['passesLongues 2 anticipation 1 technique 1', { D: 0, B: 0.1, M: -0.1, L: -0.1, O: -0.3, W: -0.5 }],
      ...[{ renverse: 1.12, oppose: 1.05 }, { contre: 'courtes' }],
    ],
    passesSures: [
      'Privilégie la passe sûre',
      ...['decision 1 discipline 2 creativite -2', { D: 0.3, B: 0.3, L: 0.1, M: 0, W: -0.6, A: -0.3 }],
      ...[
        { surete: 0.4, profondeur: 0.92 },
        { contre: 'audacieuses profondeur entreLignes', age: 0.4 },
      ],
    ],
    audacieuses: [
      'Tente des passes audacieuses',
      ...['creativite 2 vision 1 discipline -1', { O: 0.4, M: 0, W: 0, A: -0.3, B: -0.4 }],
      ...[
        { surete: -0.3, profondeur: 1.08 },
        { contre: 'passesSures recycle', age: -0.3 },
      ],
    ],
    uneTouche: [
      'Joue souvent en une touche',
      ...['controle 1 passesCourtes 2 reactivite 1', { M: 0.1, O: 0.1, A: 0, B: -0.1, W: -0.3 }],
      ...[{ premiere: 0.15, tempo: 0.92 }, { contre: 'temporise longues' }],
    ],
    uneDeux: [
      'Recherche les une-deux',
      ...['appels 1 passesCourtes 1 agilite 1', { O: 0.3, W: 0.1, A: 0.1, M: 0, L: -0.2 }],
      { give: 1.4 },
    ],
    remises: [
      'Remise vite vers un partenaire',
      ...['controle 1 force 1 collectif 2', { A: 0.4, O: 0, M: -0.2, W: -0.4 }],
      { remise: 1.14, premiere: 0.08 },
    ],
    coteFaible: [
      'Oriente le jeu vers le côté faible',
      ...['vision 1 intelligenceTactique 2 anticipation 1', { B: 0.2, M: 0.1, D: -0.1, O: -0.2 }],
      { oppose: 1.1 },
    ],
    versAvant: [
      'Joue d’abord vers l’avant',
      ...['determination 1 passesLongues 1 courage 1', { M: 0, B: 0, O: 0.1, L: 0, D: -0.3, W: -0.1 }],
      ...[{ avant: 1.08 }, { contre: 'recycle' }],
    ],
    recycle: [
      'Préfère recycler le ballon',
      ...['passesCourtes 1 discipline 1 collectif 1 courage -1', { B: 0.2, M: 0.1, L: 0, D: 0, W: -0.4, O: -0.4 }],
      ...[{ recycle: 1.1, avant: 0.96 }, { contre: 'versAvant profondeur audacieuses' }],
    ],
  },
  attaque: {
    frappeLoin: [
      'Tente souvent sa chance de loin',
      ...['tirsLoin 3 puissanceFrappe 1', { M: 0.1, O: 0.3, W: 0, A: -0.2, B: -0.2, L: -0.6, D: -1 }],
      ...[{ loin: 0.006 }, { contre: 'frappePeuLoin' }],
    ],
    frappePeuLoin: [
      'Frappe rarement de loin',
      ...['tirsLoin -3 decision 1', { A: 0.2, W: 0, M: 0, L: 0, B: 0, O: -0.3 }],
      ...[{ loin: -0.008 }, { contre: 'frappeLoin' }],
    ],
    placeTirs: [
      'Place ses tirs',
      ...['finition 1 sangFroid 2 puissanceFrappe -1', { A: 0.2, O: 0.1, W: 0, M: -0.4 }],
      ...[{ place: 0.06 }, { contre: 'puissance' }],
    ],
    puissance: [
      'Frappe en puissance',
      ...['puissanceFrappe 3 force 1', { A: 0.2, M: -0.1, W: -0.2, O: -0.2, L: -0.6, B: -0.3 }],
      ...[{ puissance: 1.06 }, { contre: 'placeTirs enroule' }],
    ],
    enroule: [
      'Cherche la frappe enroulée',
      ...['effet 3 tirsLoin 1', { W: 0.3, O: 0.2, A: -0.3, M: -0.3 }],
      ...[{ enroule: 1.5 }, { contre: 'puissance' }],
    ],
    lobe: [
      'Tente le lob',
      ...['technique 2 creativite 1 sangFroid 1', { A: -0.1, O: -0.1, W: -0.2 }],
      ...[{ lob: 1.8 }, { contre: 'contourne' }],
    ],
    contourne: [
      'Cherche à contourner le gardien',
      ...['dribble 1 sangFroid 1 vitesse 1', { A: 0, W: -0.2, O: -0.3 }],
      ...[{ contourne: 0.4 }, { contre: 'lobe' }],
    ],
    projection: [
      'Se projette dans la surface',
      ...['appels 2 endurance 1 finition 1', { M: 0.4, O: 0.3, B: -0.6, W: 0, L: -0.7 }],
      ...[{ box: 1.22, depth: 1.05 }, { contre: 'enPosition' }],
    ],
    premierPoteau: [
      'Attaque le premier poteau',
      ...['acceleration 1 courage 1 appels 1 anticipation 1', { A: 0.2, W: -0.5, O: -0.6 }],
      ...[{ poteau: 1 }, { contre: 'secondPoteau' }],
    ],
    secondPoteau: [
      'Attaque le second poteau',
      ...['tete 1 detente 1 appels 1', { A: 0, W: -0.3, O: -0.6 }],
      ...[{ poteau: -1 }, { contre: 'premierPoteau' }],
    ],
    entreDefenseurs: [
      'Se glisse entre les défenseurs',
      ...['appels 2 intelligenceTactique 1 anticipation 1', { A: 0.3, W: 0, O: -0.2 }],
      ...[{ depth: 1.12, rayon: 1.08 }, { contre: 'enPosition' }],
    ],
    decroche: [
      'Décroche pour participer au jeu',
      ...['passesCourtes 2 vision 1 vitesse -1', { A: 0, O: 0.3, W: -0.2 }],
      ...[{ drop: 1.4, depth: 0.92, offX: -1 }, { contre: 'resteHaut dansLeDos' }],
    ],
    resteHaut: [
      'Reste haut entre les centraux',
      ...['finition 1 force 1 endurance -2', { A: 0.2, W: -0.6 }],
      ...[{ drop: 0.6, defX: 3 }, { contre: 'decroche revientDefendre' }],
    ],
    dansLeDos: [
      'Appelle le ballon dans le dos',
      ...['vitesse 2 appels 2', { A: 0.3, W: 0.2, O: -0.4 }],
      ...[{ depth: 1.2 }, { contre: 'decroche', age: -0.4 }],
    ],
    sertPartenaire: [
      'Préfère servir un partenaire',
      ...['collectif 2 vision 1 finition -1', { O: 0.3, W: 0.1, M: 0, A: -0.4 }],
      ...[{ tirer: 0.95 }, { contre: 'tireVite' }],
    ],
    tireVite: [
      'Tire sans attendre',
      ...['reactivite 1 finition 1 puissanceFrappe 1 collectif -1', { A: 0.2, W: -0.1, O: -0.2 }],
      ...[{ tirer: 1.05, vite: 0.06 }, { contre: 'sertPartenaire attendOccasion' }],
    ],
    attendOccasion: [
      'Attend une meilleure occasion',
      ...['sangFroid 1 decision 2 tirsLoin -1', { A: 0, O: 0, W: -0.1, M: -0.1 }],
      ...[{ attente: 0.14 }, { contre: 'tireVite frappeLoin accelere', age: 0.3 }],
    ],
    secondsBallons: [
      'Attaque les seconds ballons',
      ...['anticipation 1 reactivite 2 agressivite 1', { M: 0, B: 0.1, A: -0.1, O: -0.3 }],
      { rebond: 0.12 },
    ],
    volees: [
      'Tente la reprise de volée',
      ...['volees 3 coordination 1', { A: 0, O: -0.1, W: -0.2, M: -0.4 }],
      { volee: 0.15 },
    ],
    tetes: ['Cherche le but de la tête', ...['tete 3 detente 2', { A: 0.3, D: -0.1, M: -0.7 }], { tete: 0.08 }],
  },
  couloir: {
    repique: [
      'Repique vers l’intérieur',
      ...['tirsLoin 1 finition 1 dribble 1 centres -1', { W: 0.5, L: -0.8 }],
      ...[{ dedans: 1.16, offY: 2, interieur: 0.25 }, { contre: 'colleLigne dehors' }],
    ],
    colleLigne: [
      'Reste collé à la ligne',
      ...['centres 2 vitesse 1 finition -1', { W: 0.1, L: 0.1 }],
      ...[
        { dehors: 1.12, offY: -2.5, interieur: -0.25 },
        { contre: 'repique alterne', age: 0 },
      ],
    ],
    centreVite: [
      'Centre dès qu’il le peut',
      ...['centres 2 reactivite 1 dribble -1', { W: 0, L: 0.2 }],
      ...[{ centre: 1.1, precoce: 5 }, { contre: 'ligneDeBut' }],
    ],
    ligneDeBut: [
      'Cherche la ligne de but',
      ...['vitesse 1 dribble 1 endurance 1', { W: 0.1, L: 0 }],
      ...[{ fond: 1.12 }, { contre: 'centreVite centreRecule' }],
    ],
    enRetrait: [
      'Préfère le centre en retrait',
      ...['vision 2 passesCourtes 1', { W: 0.1, L: 0, O: -0.4 }],
      { retrait: 1.18 },
    ],
    centreRecule: [
      'Centre en position reculée',
      ...['centres 1 passesLongues 2 vitesse -1', { L: 0.2, W: -0.4, M: -0.8 }],
      ...[{ recule: 1.18, precoce: 4 }, { contre: 'ligneDeBut' }],
    ],
    centreTendu: [
      'Tend ses centres',
      ...['centres 1 puissanceFrappe 2', { W: 0, L: 0 }],
      ...[{ tendu: 1 }, { contre: 'centreAerien' }],
    ],
    centreAerien: [
      'Lève ses centres',
      ...['centres 1 effet 2', { W: 0, L: 0 }],
      ...[{ tendu: -1 }, { contre: 'centreTendu' }],
    ],
    dedouble: [
      'Multiplie les dédoublements',
      ...['endurance 2 vitesse 1 centres 1', { L: 0.6 }],
      ...[{ overlap: 1.3, offX: 1 }, { contre: 'enPosition sousDedouble' }],
    ],
    sousDedouble: [
      'Dédouble par l’intérieur',
      ...['passesCourtes 1 appels 1 intelligenceTactique 1', { L: 0 }],
      ...[{ overlap: 1.12, dedansOverlap: 1 }, { contre: 'enPosition dedouble' }],
    ],
    echange: [
      'Échange de côté avec l’autre ailier',
      ...['intelligenceTactique 1 creativite 1 agilite 1', { W: -0.1 }],
      { echange: 1 },
    ],
    revientDefendre: [
      'Revient défendre',
      ...['endurance 2 collectif 1 determination 1', { W: 0.2, O: -0.1, A: -0.4 }],
      ...[{ defX: -3 }, { contre: 'resteHaut partEnContre' }],
    ],
    partEnContre: [
      'Reste haut pour le contre',
      ...['vitesse 2 endurance -1 collectif -1', { W: 0, O: -0.4 }],
      ...[{ defX: 4, depth: 1.06 }, { contre: 'revientDefendre' }],
    ],
    alterne: [
      'Alterne intérieur et extérieur',
      ...['agilite 1 creativite 1 dribble 1', { W: 0.1, L: -0.5 }],
      ...[{ alterne: 0.12 }, { contre: 'colleLigne' }],
    ],
  },
  defense: {
    anticipePasses: [
      'Anticipe les passes',
      ...['anticipation 3 vitesse -1', { D: 0.2, L: 0, B: 0.2, M: -0.2 }],
      ...[{ coupe: 0.6 }, { contre: 'couverture', age: 0.4 }],
    ],
    interceptions: [
      'Cherche l’interception',
      ...['interceptions 3 reactivite 1', { B: 0.3, D: 0.1, L: 0.1, M: -0.3 }],
      { coupe: 0.8, rayon: 1.05 },
    ],
    sortPresser: [
      'Sort souvent au pressing',
      ...['agressivite 2 endurance 1 determination 1', { M: 0, B: 0, L: -0.1, D: -0.3, A: -0.1, W: -0.1, O: -0.1 }],
      ...[{ presse: 0.35 }, { contre: 'couverture temporiseDef protegeAxe', age: -0.3 }],
    ],
    couverture: [
      'Reste en couverture',
      ...['placementDefensif 2 vitesse 1 agressivite -1', { D: 0.4, B: -0.1, L: -0.2 }],
      ...[{ presse: -0.35, defX: -0.7 }, { contre: 'sortPresser anticipePasses' }],
    ],
    tacleSouvent: [
      'Tacle beaucoup',
      ...['taclesDebout 1 taclesGlisses 2 agressivite 2', { D: 0, B: 0.1, L: 0, M: -0.3 }],
      ...[{ tacle: 1 }, { contre: 'taclePrudent temporiseDef surAppuis', age: -0.4 }],
    ],
    taclePrudent: [
      'Tacle avec prudence',
      ...['discipline 2 agressivite -2', { D: 0.1, L: 0.1, B: 0, M: 0 }],
      ...[{ tacle: -1 }, { contre: 'tacleSouvent', age: 0.4 }],
    ],
    temporiseDef: [
      'Recule pour temporiser l’attaquant',
      ...['concentration 1 placementDefensif 2 taclesDebout -1', { D: 0.1, L: 0.1, B: -0.2 }],
      ...[{ tacle: -0.6, appuis: 0.6 }, { contre: 'tacleSouvent sortPresser' }],
    ],
    protegeAxe: [
      'Protège l’axe',
      ...['intelligenceTactique 2 marquage 1 placementDefensif 1', { D: 0, B: 0.3, L: -0.2, M: -0.2 }],
      ...[{ defY: 1.5 }, { contre: 'sortPresser' }],
    ],
    piedFaible: [
      'Oriente l’adversaire vers son pied faible',
      ...['intelligenceTactique 1 anticipation 1 taclesDebout 1', { D: -0.2, L: 0, B: -0.3 }],
      { piedFaible: 1 },
    ],
    surAppuis: [
      'Reste sur ses appuis',
      ...['equilibre 2 taclesDebout 1 taclesGlisses -1', { D: 0.1, L: 0, B: -0.1 }],
      ...[{ appuis: 1 }, { contre: 'tacleSouvent' }],
    ],
    duelsAeriens: [
      'Recherche le duel aérien',
      ...['tete 2 detente 1 force 1 courage 1', { D: 0.4, B: -0.2, A: -0.3 }],
      { tete: 0.06 },
    ],
    relanceCourte: [
      'Relance court',
      ...['passesCourtes 2 sangFroid 1', { D: 0.2, L: 0.1, B: 0 }],
      ...[{ court: 1.07, degage: -1 }, { contre: 'degageVite longues' }],
    ],
    degageVite: [
      'Dégage vite sous pression',
      ...['controle -2 sangFroid -1 force 1', { D: 0, L: -0.3 }],
      ...[{ degage: 1.5 }, { contre: 'relanceCourte sortBallon' }],
    ],
    sortBallon: [
      'Sort balle au pied de la défense',
      ...['dribble 1 controle 2 courage 1', { D: 0, L: -0.3 }],
      ...[{ porter: 1.14, axe: 1.06 }, { contre: 'degageVite porteRarement' }],
    ],
    casseLignes: [
      'Casse les lignes par la passe',
      ...['passesLongues 1 passesCourtes 1 vision 2', { D: 0.1, B: -0.3 }],
      ...[{ lignes: 1.12 }, { contre: 'passesSures degageVite' }],
    ],
    enPosition: [
      'Reste à sa place',
      ...['discipline 2 placementDefensif 1 appels -1', { B: 0.3, D: 0.1, L: 0, M: -0.3 }],
      ...[
        { box: 0.6, overlap: 0.65, rayon: 0.88 },
        { contre: 'projection dedouble monte', age: 0.4 },
      ],
    ],
    monte: [
      'Monte de temps en temps',
      ...['endurance 1 determination 1 passesCourtes 1 courage 1', { D: -0.3, B: -0.2 }],
      ...[{ offX: 2.5, porter: 1.05 }, { contre: 'enPosition couverture' }],
    ],
  },
  gardien: {
    gRelanceCourte: [
      'Relance au sol sur un partenaire proche',
      ...['jeuPied 2 sangFroid 1 degagement -1', { G: 0.6 }],
      ...[{ court: 1.12, long: 0.8 }, { contre: 'gDegageLong gAttaquants' }],
    ],
    gDegageLong: [
      'Dégage long',
      ...['degagement 3 jeuPied -1', { G: 0.3 }],
      ...[{ long: 1.3 }, { contre: 'gRelanceCourte gCentraux' }],
    ],
    gContre: [
      'Lance vite les contres',
      'relanceMain 1 vision 2',
      { G: 0.1 },
      { contre: 1.2 },
      { contre: 'gTemporise' },
    ],
    gSort: [
      'Sort souvent de sa surface',
      ...['sortiesHorsSurface 3 vitesse 1', { G: 0.2 }],
      ...[{ sort: 1, avance: 1.12 }, { contre: 'gLigne' }],
    ],
    gLigne: [
      'Reste près de sa ligne',
      ...['reflexes 2 sortiesHorsSurface -2', { G: 0.2 }],
      ...[
        { sort: -1, avance: 0.86 },
        { contre: 'gSort gAnticipe', age: 0.4 },
      ],
    ],
    gAnticipe: [
      'Anticipe les ballons en profondeur',
      ...['anticipation 2 sortiesHorsSurface 1', { G: 0 }],
      ...[{ sort: 0.7 }, { contre: 'gLigne' }],
    ],
    gMain: ['Relance vite à la main', 'relanceMain 3 reactivite 1', { G: 0.2 }, { main: 1 }, { contre: 'gTemporise' }],
    gTemporise: [
      'Prend son temps quand il mène',
      ...['sangFroid 1 leadership 1 concentration 1', { G: 0.2 }],
      ...[{ mene: 1.8 }, { contre: 'gMain gContre', age: 0.6 }],
    ],
    gCentraux: [
      'Cherche ses défenseurs centraux',
      ...['jeuPied 1 communication 2', { G: 0.2 }],
      ...[{ centraux: 1.14 }, { contre: 'gAttaquants gDegageLong' }],
    ],
    gAttaquants: [
      'Cherche directement ses attaquants',
      ...['degagement 1 vision 1 passesLongues 1', { G: 0 }],
      ...[{ pointes: 1.2, long: 1.1 }, { contre: 'gCentraux gRelanceCourte' }],
    ],
  },
};

export const TRAITS = {};
for (const [famille, l] of Object.entries(CATALOGUE))
  for (const [id, [nom, qualites, postes, effets, { contre = '', age = 0 } = {}]] of Object.entries(l))
    TRAITS[id] = {
      ...{ id, nom, famille, postes, effets, age },
      qualites: lireQualites(qualites),
      contre: new Set(contre.split(' ').filter(Boolean)),
    };
/* une incompatibilité vaut dans les deux sens, où qu'elle soit écrite */
for (const t of Object.values(TRAITS))
  for (const id of t.contre)
    if (TRAITS[id]) TRAITS[id].contre.add(t.id);
    else t.contre.delete(id);
export const LISTE = Object.values(TRAITS);
export const compatibles = (a, b) => !TRAITS[a].contre.has(b);
export const INTENSITES = ['', 'Parfois', 'Souvent', 'Très souvent'];

/* ---------- Attribution ---------- */
/** Écart ordinaire d'une qualité entre deux joueurs d'un même poste. */
const ECART = 3.6,
  SEUIL = 1.05,
  /** Points d'une habitude naturelle, selon sa force : le travail et l'expérience s'y ajoutent. */
  POINTS = [0, 42, 78, 108];
export const niveauDe = (points) => (points >= 100 ? 3 : points >= 62 ? 2 : points >= 25 ? 1 : 0);
/** Écarts d'un joueur avec son poste, qualité par qualité. */
function ecarts(notes, groupe) {
  const p = PROFILS[groupe],
    n = groupe === 'G' ? 58 : 46;
  let m = 0;
  for (let i = 0; i < n; i++) m += notes[i];
  m /= n;
  return p.map((v, i) => (notes[i] - m - v) / ECART);
}
const CACHE = new WeakMap();
/**
 * Habitudes naturelles : [[id, points]]. `annee` : année de naissance ; un joueur né tôt a pris des habitudes de métier,
 * un jeune tente davantage. Le résultat ne dépend que du joueur.
 */
export function naturels(notes, poste, id, annee = null) {
  const groupe = GROUPE_DE[poste];
  if (!groupe || !notes || notes.length < 58) return [];
  const cle = `${id}|${poste}|${annee}`,
    memo = CACHE.get(notes);
  if (memo?.cle === cle) return memo.l;
  const z = ecarts(notes, groupe),
    R = generateur(id, 'habitudes'),
    generation = annee ? Math.max(-1, Math.min(1, (1999 - annee) / 6)) : 0,
    /* certains ont un jeu très personnel, d'autres simple et discipliné */
    caractere = normale(R),
    seuil = SEUIL - caractere * 0.35,
    plafond = Math.round(Math.max(2, Math.min(9, 5 + caractere * 2.2))),
    l = [];
  for (const t of LISTE) {
    const perso = normale(R),
      penchant = t.postes[groupe];
    if (penchant === undefined) continue;
    const s = t.qualites.reduce((n, [r, w]) => n + z[r] * w, 0) + penchant + perso * 0.5 + generation * t.age;
    if (s > seuil) l.push([t.id, s - seuil]);
  }
  l.sort((a, b) => b[1] - a[1]);
  const garde = [];
  for (const [t, s] of l)
    if (garde.length < plafond && garde.every(([x]) => compatibles(t, x)))
      garde.push([t, POINTS[s > 1.7 ? 3 : s > 0.6 ? 2 : 1]]);
  CACHE.set(notes, { cle, l: garde });
  return garde;
}
/**
 * Habitudes du moment : [{ id, nom, famille, niveau, points, naturel }], de la plus forte à la plus discrète. `acquis` :
 * { id: points } gagnés ou perdus pendant la carrière, par le travail, l'expérience et le style du club.
 */
export function habitudesDe(notes, poste, id, { annee = null, acquis = null } = {}) {
  const base = naturels(notes, poste, id, annee),
    pts = new Map(base);
  for (const [k, v] of Object.entries(acquis ?? {}))
    if (TRAITS[k]?.postes[GROUPE_DE[poste]] !== undefined) pts.set(k, (pts.get(k) ?? 0) + v);
  const l = [...pts]
      .map(([k, points]) => ({ id: k, points, niveau: niveauDe(points) }))
      .filter((x) => x.niveau)
      .sort((a, b) => b.points - a.points || (a.id < b.id ? -1 : 1)),
    r = [];
  for (const x of l)
    if (r.every((y) => compatibles(x.id, y.id)))
      r.push({ ...x, nom: TRAITS[x.id].nom, famille: TRAITS[x.id].famille, naturel: base.some(([k]) => k === x.id) });
  return r;
}
/** Force d'un effet selon l'intensité. */
const DOSE = [0, 0.55, 1, 1.4];
/** Habitudes → réglages lus par le moteur ; seuls ceux qui bougent sont donnés. */
export function effetsDe(habitudes) {
  if (!habitudes.length) return null;
  const e = {};
  for (const { id, niveau } of habitudes)
    for (const [k, v] of Object.entries(TRAITS[id].effets))
      if (estMultiplicateur(k)) e[k] = (e[k] ?? 1) * (1 + (v - 1) * DOSE[niveau]);
      else e[k] = (e[k] ?? 0) + v * DOSE[niveau];
  for (const k of Object.keys(e))
    e[k] = Math.round((estMultiplicateur(k) ? Math.max(0.5, Math.min(2.4, e[k])) : e[k]) * 1e4) / 1e4;
  return e;
}
/** Une habitude peut-elle s'apprendre à ce poste, sans contredire ce qu'il fait déjà fortement ? */
export function refusTravail(liste, poste, id) {
  const t = TRAITS[id];
  if (!t) return 'Cette habitude n’existe pas.';
  if (t.postes[GROUPE_DE[poste]] === undefined) return 'Elle ne correspond pas à son poste.';
  const gene = liste.find((x) => x.niveau >= 2 && !compatibles(id, x.id));
  return gene ? `Elle contredit une habitude ancrée : ${gene.nom.toLowerCase()}.` : null;
}
