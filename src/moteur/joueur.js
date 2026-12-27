/** Transforme une fiche de joueur en joueur sur le terrain. */
import { CONFIG as C } from './config.js';
import { W, clamp } from './outils.js';
import { habitudes } from './habitudes.js';

export const KIND = {
  GK: 'GK',
  RB: 'FB',
  LB: 'FB',
  RCB: 'CB',
  LCB: 'CB',
  DM: 'DM',
  CM: 'CM',
  RW: 'W',
  LW: 'W',
  AM: 'AM',
  ST: 'ST',
};

let uid = 0;
/** Qualités précises, sur 20. Une fiche qui ne les donne pas les reçoit de ses notes générales. */
const precis = (d, { tec, tir, loi, tet, pas }) => ({
  volee: d.q?.volee ?? (tir + tec) / 2,
  effet: d.q?.effet ?? (d.tr.curl ? 17.5 : tec * 0.85),
  cf: d.q?.cf ?? loi * 0.6 + tec * 0.4,
  pen: d.q?.pen ?? tir * 0.7 + tec * 0.3,
  corner: d.q?.corner ?? pas * 0.6 + tec * 0.4,
  centre: d.q?.centre ?? pas,
  detente: d.q?.detente ?? tet,
});
export function mkPlayer(d, team, slot, R) {
  const gk = d.a[0] === 'GK';
  const v = gk ? [13, 14, 16, +d.a[3], 13, 13, 9, 5, 5, 14, 13, d.a[4]] : d.a.map((x, i) => (i < 11 ? +x : x));
  const [vit, acc, end, pas, vis, tec, dri, tir, loi, tet, def, pied] = v,
    /* fraîcheur au coup d'envoi, pour un joueur de la carrière ; 100 par défaut */
    st = d.cond === undefined ? 1 : clamp(0.55 + d.cond * 0.0045, 0.6, 1);
  return {
    id: uid++,
    team,
    slot,
    /* place dans la formation : deux joueurs peuvent avoir le même type de poste */
    cle: d.cle ?? slot,
    rang: d.rang ?? 0,
    kind: d.genre ?? KIND[slot],
    num: d.num,
    name: d.name,
    tr: d.tr,
    gk,
    n: d.tr.n || {},
    k: d.tr.k || {},
    pl: d.tr.pl || {},
    e: habitudes(d.tr.e),
    role: d.slot,
    vit,
    acc,
    end,
    pas,
    vis,
    tec,
    dri,
    tir,
    loi,
    tet,
    def,
    pied,
    q: precis(d, { tec, tir, loi, tet, pas }),
    /* mauvais pied : 0, il ne s'en sert presque pas ; 1, il vaut l'autre */
    faible: d.faible === undefined ? 0.56 : clamp(d.faible / 100, 0, 1),
    /* forme du moment : un petit plus ou un petit moins dans la précision, jamais davantage */
    forme: d.forme === undefined ? 1 : clamp(1 - (d.forme - 60) * 0.0013, 0.95, 1.07),
    ref: gk ? +d.a[1] : 0,
    sor: gk ? +d.a[2] : 0,
    vm0: 8.05 + 0.11 * vit + (d.tr.turbo ? 0.55 : 0),
    vm: 8.05 + 0.11 * vit,
    am: 2.2 + 0.09 * acc + (d.tr.turbo ? 0.5 : 0),
    fov: Math.min(2.45, C.sight.base + C.sight.vis * (gk ? 18 : Math.max(vis, def * 0.85))),
    memT: C.sight.memBase + C.sight.memVis * vis,
    scan: 3.4 - 0.11 * Math.max(vis, def * 0.85),
    mt: [],
    ms: [],
    skill: 0,
    skCd: 0,
    flair: 0,
    /* éclair en attente (il viendra au prochain ballon utile), puis en cours */
    idee: 0,
    eclair: 0,
    jump: -9,
    down: 0,
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    vx: 0,
    vy: 0,
    face: 0,
    tx: 0,
    ty: 0,
    sp: 0,
    moving: false,
    h: [],
    hi: 0,
    delay: clamp(Math.round((0.34 - vis * 0.012) / 0.05), 2, 6),
    intent: 'place',
    since: 0,
    adj: { x: 0, y: 0 },
    adjT: -9,
    wake: false,
    res: 1,
    st,
    stun: 0,
    noTouch: 0,
    tackCd: 0,
    tokCd: 0,
    /* écart passager pour laisser un espace à un partenaire : { x, y, fin } */
    ecart: null,
    dice: { s: 0, lucid: true, vision: true, cool: true, until: R() * 12 },
    holdT: 0,
    recv: 0,
    carry: null,
    act: null,
    meet: null,
    yellow: 0,
    off: false,
    press: 0,
    s: {
      pass: 0,
      ok: 0,
      shot: 0,
      on: 0,
      goal: 0,
      assist: 0,
      xg: 0,
      tack: 0,
      inter: 0,
      lost: 0,
      foul: 0,
      save: 0,
      conc: 0,
      key: 0,
      pre: 0,
      occ: 0,
      cross: 0,
      crossOk: 0,
      dist: 0,
      min0: 0,
      min1: null,
    },
    rating: 6,
  };
}

export function razIds() {
  uid = 0;
}
