/** Mémoire compacte du football international : un fait, une ligne, une seule fois. Aucun accès à la page. */
const MAX = 700;
export function noter(m, fait) {
  const S = m.sel,
    cle = fait.cle ?? `${fait.genre}-${fait.nations.join('-')}-${m.date}`;
  if (S.journal.some((x) => x.cle === cle)) return false;
  S.journal.push({ date: m.date, ...fait, cle });
  if (S.journal.length > MAX) {
    /* les faits mineurs les plus anciens s'effacent d'abord ; un titre ne disparaît jamais */
    const i = S.journal.findIndex((x) => (x.poids ?? 1) < 3);
    S.journal.splice(i < 0 ? 0 : i, 1);
  }
  return true;
}
