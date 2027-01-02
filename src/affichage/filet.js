/**
 * Les deux cages vues de dessus et la secousse du filet. Tout est du dessin : rien ici ne lit ni ne change la règle du
 * but. Le calcul de la déformation est pur, pour être vérifié sans écran.
 */
import { L, CY, clamp } from '../moteur/outils.js';

/** Largeur réglementaire entre les montants et profondeur dessinée derrière la ligne, en mètres. */
export const CAGE = { demi: 3.66, profondeur: 2.3 };
/** Durée de la secousse, en secondes réelles. */
export const SECOUSSE = 1.6;

/** Déplacement vers le fond (m) d'un nœud : `u` profondeur de 0 à 1, `y` en mètres, `age` en secondes. */
export function deformation(impact, age, u, y) {
  if (!impact || age < 0 || age >= SECOUSSE) return 0;
  const d = (y - impact.y) / 1.5,
    proche = Math.exp(-d * d) * (0.25 + 0.75 * u * u);
  return impact.force * proche * Math.exp(-2.6 * age) * Math.cos(11 * age);
}

/** Impact d'après la position du ballon au moment du but : `cote` vaut 0 (à gauche) ou 1 (à droite). */
export function impactDe(b) {
  const vitesse = Math.hypot(b.vx || 0, b.vy || 0);
  return {
    cote: b.x > L / 2 ? 1 : 0,
    y: clamp(b.y, CY - CAGE.demi + 0.3, CY + CAGE.demi - 0.3),
    z: clamp(b.z || 0, 0, 2.44),
    /* un ballon roulant pousse moins qu'une frappe */
    force: clamp(0.35 + vitesse * 0.12 + (b.z || 0) * 0.08, 0.4, 1.1),
  };
}

/** Le fond sombre et le cadre, dessinés une fois avec la pelouse. `P(x, y)` rend le point à l'écran. */
export function fondCage(g, P, S, cote) {
  const X = (u) => (cote ? L + u * CAGE.profondeur : -u * CAGE.profondeur),
    h = CY - CAGE.demi,
    b = CY + CAGE.demi;
  g.save();
  g.fillStyle = '#16301f';
  g.beginPath();
  g.moveTo(...P(X(0), h));
  g.lineTo(...P(X(1), h));
  g.lineTo(...P(X(1), b));
  g.lineTo(...P(X(0), b));
  g.closePath();
  g.fill();
  /* l'ombre sous la barre donne la profondeur */
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = Math.max(2, S * 0.5);
  g.beginPath();
  g.moveTo(...P(X(0.12), h));
  g.lineTo(...P(X(0.12), b));
  g.stroke();
  g.restore();
}

/** Mailles, montants et poteaux, redessinés à chaque image pour que le filet puisse bouger. */
export function dessinerCage(g, P, S, cote, impact, age) {
  const sens = cote ? 1 : -1,
    ligne = cote ? L : 0,
    h = CY - CAGE.demi,
    actif = impact && impact.cote === cote ? impact : null;
  const noeud = (u, v) => {
    const y = h + v * 2 * CAGE.demi,
      pousse = u > 0 ? deformation(actif, age, u, y) : 0;
    return P(ligne + sens * (u * CAGE.profondeur + pousse), y);
  };
  const trait = (points) => {
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.stroke();
  };
  const NU = 5,
    NV = 14;
  g.save();
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(232,240,236,.5)';
  g.lineWidth = Math.max(0.6, S * 0.05);
  for (let i = 1; i < NU; i++) trait(Array.from({ length: NV + 1 }, (_, j) => noeud(i / NU, j / NV)));
  for (let j = 1; j < NV; j++) trait(Array.from({ length: NU + 1 }, (_, i) => noeud(i / NU, j / NV)));
  /* armature : deux côtés et la face arrière */
  g.strokeStyle = '#dfe7e3';
  g.lineWidth = Math.max(1.4, S * 0.16);
  trait([
    noeud(0, 0),
    ...Array.from({ length: NU }, (_, i) => noeud((i + 1) / NU, 0)),
    ...Array.from({ length: NV - 1 }, (_, j) => noeud(1, (j + 1) / NV)),
    ...Array.from({ length: NU + 1 }, (_, i) => noeud(1 - i / NU, 1)),
  ]);
  /* barre et poteaux */
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  g.lineWidth = Math.max(2.4, S * 0.3);
  trait([noeud(0, 0), noeud(0, 1)]);
  g.fillStyle = '#fff';
  for (const v of [0, 1]) {
    g.beginPath();
    g.arc(...noeud(0, v), Math.max(2.6, S * 0.38), 0, 7);
    g.fill();
  }
  g.restore();
}

/** Où montrer le ballon une fois entré : jamais au-delà du filet, qui le retient. Purement visuel. */
export function ballonDansLeFilet(x, y, impact, age) {
  if (!impact || age >= SECOUSSE) return { x, y };
  const sens = impact.cote ? 1 : -1,
    ligne = impact.cote ? L : 0,
    /* il arrive au fond en un quart de seconde, puis suit la maille qui le renvoie */
    entre = clamp(age / 0.22, 0, 1),
    /* il file au fond, puis reste contre la maille, jamais au travers */
    u = Math.min(0.35 + CAGE.profondeur * entre, CAGE.profondeur - 0.6 + deformation(impact, age, 1, impact.y));
  return { x: ligne + sens * u, y: impact.y };
}
