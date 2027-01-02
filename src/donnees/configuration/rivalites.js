/**
 * Derbys et rivalités historiques, par nom court de club, en plus de celles de la base. Elles existent dès le premier jour
 * et ne s'éteignent jamais ; une rivalité née en carrière demande plusieurs saisons d'affrontements.
 */
const PAIRES =
  `Real Madrid|Barcelona, Liverpool|Manchester United, Liverpool|Everton, Arsenal|Tottenham Hotspur, Inter Milan|AC Milan,
Inter Milan|Juventus, Paris Saint-Germain|Marseille, Borussia Dortmund|Schalke 04, Borussia Dortmund|Bayern Munich, Roma|Lazio,
Manchester United|Manchester City, Real Madrid|Atlético Madrid, Sevilla|Real Betis, Athletic Bilbao|Real Sociedad,
Juventus|Torino, Genoa|Sampdoria, Lyon|Saint-Étienne, Hamburger SV|Werder Bremen, Borussia Mönchengladbach|1. FC Köln,
Nice|Monaco, Lens|Lille, Newcastle United|Sunderland, Nantes|Rennes, Napoli|Juventus, Valencia|Villarreal`
    .split(',')
    .map((t) => t.trim().split('|'));
/** Rivaux historiques d'un club : noms courts. */
export const rivauxDe = (nom) => PAIRES.filter((p) => p.includes(nom)).map(([a, b]) => (a === nom ? b : a));
