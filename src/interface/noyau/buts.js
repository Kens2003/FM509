/** Un but raconté en quelques mots : manière, provenance, passeur. Rien n'est ajouté à ce que le match a noté. */
const MANIERES = {
  tete: 'de la tête',
  tetePlongeante: 'tête plongeante',
  volee: 'de volée',
  demiVolee: 'demi-volée',
  retourne: 'retourné acrobatique',
  reprise: 'en une touche',
  enroule: 'frappe enroulée',
  exterieur: 'extérieur du pied',
  lob: 'lob',
  pichenette: 'ballon piqué',
  loin: 'frappe de loin',
  talonnade: 'talonnade',
  penalty: 'penalty',
  panenka: 'penalty en panenka',
  coupFranc: 'coup franc direct',
  conduite: 'en portant le ballon dans le but',
  centreTir: 'centre rentrant',
};
const ORIGINES = {
  corner: 'sur corner',
  freekick: 'après un coup franc',
  throw: 'après une touche',
  contre: 'en contre',
  pressing: 'après une récupération haute',
};
export function direBut(b) {
  if (b.csc || !b.type) return b.passeur ? `passe de ${b.passeur.nom}` : '';
  return [
    MANIERES[b.type],
    b.rebond ? 'sur un ballon repoussé' : b.type === 'coupFranc' ? null : ORIGINES[b.origine],
    b.passeur && `${b.centre ? 'centre' : 'passe'} de ${b.passeur.nom}`,
  ]
    .filter(Boolean)
    .join(', ');
}
