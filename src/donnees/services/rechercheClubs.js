/** Retrouve un club des dix championnats par identifiant, nom, surnom ou abréviation, sans tenir compte des accents. */
import { normaliser } from './gestionIdentifiants.js';

export function trouverClub(base, texte) {
  if (!texte) throw new Error('Nom de club manquant');
  if (base.club(texte)) return base.club(texte);
  const t = normaliser(texte),
    noms = (c) =>
      [c.identite.nomCourt, c.identite.nomOfficiel, c.identite.abreviation].filter(Boolean).map((n) => normaliser(n)),
    clubs = [...base.clubs.values()],
    exacts = clubs.filter((c) => noms(c).includes(t)),
    proches = exacts.length ? exacts : clubs.filter((c) => noms(c).some((n) => ` ${n} `.includes(` ${t} `)));
  if (proches.length === 1) return proches[0];
  throw new Error(
    proches.length
      ? `« ${texte} » désigne plusieurs clubs : ${proches.map((c) => `${c.identite.nomCourt} (${c.id})`).join(', ')}`
      : `Club introuvable : « ${texte} »`,
  );
}
