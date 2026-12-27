/** Écran de fin de match : uniquement des chiffres simulés. */
const fr = (v, n) => v.toFixed(n).replace('.', ',');

export function afficherBilan(el, m) {
  const s = m.summary(),
    a = s.teams[0].stats,
    b = s.teams[1].stats,
    row = (n, x, y) => `<tr><td>${x}</td><th scope="row">${n}</th><td>${y}</td></tr>`,
    pc = (t) => (t.pass ? Math.round((100 * t.ok) / t.pass) : 0);
  const but = (t) =>
    s.goals
      .filter((q) => q.team === t)
      .map((q) => `${q.name} ${q.min}′${q.pen ? ' (pen.)' : ''}${q.own ? ' (c.s.c.)' : ''}`)
      .join(', ') || '–';
  const card = (p) =>
    (p.yellow ? '<span class="c" style="background:#ffd21f" title="Carton jaune"></span>' : '') +
    (p.red ? '<span class="c" style="background:#e0342b" title="Carton rouge"></span>' : '');
  /* un fait compté selon le poste : l'évaluation interne d'un joueur ne s'affiche pas */
  const fait = ({ s: x, gk }) =>
    x.goal
      ? `${x.goal} but${x.goal > 1 ? 's' : ''}`
      : x.assist
        ? `${x.assist} passe${x.assist > 1 ? 's' : ''} d.`
        : gk
          ? `${x.save} arrêt${x.save > 1 ? 's' : ''}`
          : x.tack + x.inter > 2
            ? `${x.tack + x.inter} reprises`
            : `${x.ok} passes`;
  const list = (t) =>
    `<table class="nt" aria-label="Joueurs, ${s.teams[t].name}">` +
    s.teams[t].players
      .map(
        (p) =>
          `<tr class="${p === s.best ? 'top' : ''}"><td>${p.num}</td><td>${p.name}${p.s.min0 ? ` <em>${p.s.min0}′</em>` : ''}${card(p)}</td><td>${fait(p)}</td></tr>`,
      )
      .join('') +
    '</table>';
  el.innerHTML =
    `<div><h2>${s.teams[0].name} ${s.score[0]} – ${s.score[1]} ${s.teams[1].name}</h2><div class="buteurs"><p>${but(0)}</p><p>${but(1)}</p></div><p class="hdm">Homme du match : <b>${s.best.name}</b></p><div class="corps">${list(0)}<table class="st">` +
    row('Possession', a.possPct + ' %', 100 - a.possPct + ' %') +
    row('Tirs', a.shot, b.shot) +
    row('Tirs cadrés', a.on, b.on) +
    row('xG', fr(a.xg, 2), fr(b.xg, 2)) +
    row('Passes réussies', `${a.ok}/${a.pass} (${pc(a)} %)`, `${b.ok}/${b.pass} (${pc(b)} %)`) +
    row('Corners', a.corner, b.corner) +
    row('Hors-jeu', a.off, b.off) +
    row('Fautes', a.foul, b.foul) +
    row('Cartons jaunes / rouges', a.yellow + ' / ' + a.red, b.yellow + ' / ' + b.red) +
    `</table>${list(1)}</div></div>`;
  el.hidden = false;
  el.scrollTop = 0;
}
