/** Dessine le terrain, les joueurs, le ballon et les noms sur un canvas. */
import { L, W } from '../moteur/outils.js';

export function creerTerrain(cv) {
  const g = cv.getContext('2d');
  let m = null,
    S = 1,
    ox = 0,
    oy = 0,
    up = false,
    cw = 0,
    ch = 0,
    field = null;
  const names = [
    { p: null, a: 0, t: 9 },
    { p: null, a: 0, t: 9 },
  ];

  function resize() {
    const r = cv.parentElement.getBoundingClientRect(),
      d = Math.min(3, window.devicePixelRatio || 1);
    cw = r.width;
    ch = r.height;
    if (cw < 2 || ch < 2) return;
    cv.width = Math.round(cw * d);
    cv.height = Math.round(ch * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    up = ch > cw;
    const mg = 2.6,
      w = up ? W : L,
      h = up ? L : W;
    S = Math.min(cw / (w + 2 * mg), ch / (h + 2 * mg));
    ox = (cw - w * S) / 2;
    oy = (ch - h * S) / 2;
    field = document.createElement('canvas');
    field.width = cv.width;
    field.height = cv.height;
    const k = field.getContext('2d');
    k.setTransform(d, 0, 0, d, 0, 0);
    drawField(k);
  }
  const X = (x, y) => (up ? ox + y * S : ox + x * S),
    Y = (x, y) => (up ? oy + (L - x) * S : oy + y * S),
    ang = (a) => (up ? a - Math.PI / 2 : a);
  function rect(k, x, y, w, h, fill) {
    const a = X(x, y),
      b = Y(x, y),
      c = X(x + w, y + h),
      d = Y(x + w, y + h);
    const p = [Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b)];
    if (fill) k.fillRect(...p);
    else k.strokeRect(...p);
  }
  function drawField(k) {
    k.fillStyle = '#2f6d3f';
    rect(k, -2.6, -2.6, L + 5.2, W + 5.2, true);
    for (let i = 0; i < 14; i++) {
      k.fillStyle = i % 2 ? '#357a47' : '#3b834d';
      rect(k, i * 7.5, 0, 7.5, W, true);
    }
    k.strokeStyle = 'rgba(255,255,255,.78)';
    k.lineWidth = Math.max(1, S * 0.14);
    k.fillStyle = 'rgba(255,255,255,.85)';
    rect(k, 0, 0, L, W);
    rect(k, 0, 0, L / 2, W);
    const circ = (x, y, r, a, b) => {
        k.beginPath();
        k.arc(X(x, y), Y(x, y), r * S, a, b);
        k.stroke();
      },
      dot = (x, y) => {
        k.beginPath();
        k.arc(X(x, y), Y(x, y), Math.max(1.4, S * 0.22), 0, 7);
        k.fill();
      };
    circ(52.5, 34, 9.15, 0, 7);
    dot(52.5, 34);
    const q = Math.acos(5.5 / 9.15);
    for (const s of [0, 1]) {
      const x = (v) => (s ? L - v : v);
      rect(k, x(0), 13.84, s ? -16.5 : 16.5, 40.32);
      rect(k, x(0), 24.84, s ? -5.5 : 5.5, 18.32);
      dot(x(11), 34);
      const c = ang(s ? Math.PI : 0);
      circ(x(11), 34, 9.15, c - q, c + q);
      k.save();
      k.fillStyle = 'rgba(255,255,255,.25)';
      rect(k, s ? L : -2, 30.34, 2, 7.32, true);
      k.lineWidth = Math.max(1.5, S * 0.22);
      /* filet : mailles fines, puis cadre et montants bien visibles */
      k.strokeStyle = 'rgba(255,255,255,.45)';
      k.lineWidth = Math.max(0.5, S * 0.05);
      k.beginPath();
      const maille = (a, b, c, d) => {
        k.moveTo(X(x(a), b), Y(x(a), b));
        k.lineTo(X(x(c), d), Y(x(c), d));
      };
      for (let i = 1; i < 4; i++) maille(-i * 0.5, 30.34, -i * 0.5, 37.66);
      for (let i = 1; i < 12; i++) maille(0, 30.34 + i * 0.61, -2, 30.34 + i * 0.61);
      k.stroke();
      k.strokeStyle = '#fff';
      k.lineWidth = Math.max(1.5, S * 0.2);
      rect(k, s ? L : -2, 30.34, 2, 7.32);
      k.lineWidth = Math.max(2.2, S * 0.34);
      k.beginPath();
      maille(0, 30.34, 0, 37.66);
      k.stroke();
      k.fillStyle = '#fff';
      for (const y of [30.34, 37.66]) {
        k.beginPath();
        k.arc(X(x(0), y), Y(x(0), y), Math.max(2.4, S * 0.36), 0, 7);
        k.fill();
      }
      k.restore();
      for (const y of [0, W]) {
        const a0 = s ? (y ? Math.PI : Math.PI / 2) : y ? -Math.PI / 2 : 0;
        circ(x(0), y, 1, ang(a0), ang(a0) + Math.PI / 2);
      }
    }
  }
  function disc(p, k, R, al) {
    const x = p.px + (p.x - p.px) * k,
      y = p.py + (p.y - p.py) * k,
      sx = X(x, y),
      sy = Y(x, y),
      c = m.data[p.team].couleurs,
      a = ang(p.face),
      j = m.t - p.jump;
    g.globalAlpha = al;
    if (j >= 0 && j < 0.45) R *= 1 + 0.16 * Math.sin((j / 0.45) * Math.PI);
    if (p.gk && (m.t < p.dive || m.t < p.down) && Math.hypot(p.dvx || 0, p.dvy || 0) > 0.5) {
      const d = Math.atan2(Y(p.x + p.dvx, p.y + p.dvy) - Y(p.x, p.y), X(p.x + p.dvx, p.y + p.dvy) - X(p.x, p.y));
      g.lineCap = 'round';
      g.lineWidth = R * 1.15;
      g.strokeStyle = c.gardien;
      g.beginPath();
      g.moveTo(sx - Math.cos(d) * R * 0.9, sy - Math.sin(d) * R * 0.9);
      g.lineTo(sx + Math.cos(d) * R * 1.3, sy + Math.sin(d) * R * 1.3);
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.beginPath();
    g.arc(sx + R * 0.14, sy + R * 0.2, R * 1.04, 0, 7);
    g.fill();
    const f = p.gk ? c.gardien : c.maillot;
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(sx + Math.cos(a) * R * 1.48, sy + Math.sin(a) * R * 1.48);
    g.lineTo(sx + Math.cos(a + 0.55) * R, sy + Math.sin(a + 0.55) * R);
    g.lineTo(sx + Math.cos(a - 0.55) * R, sy + Math.sin(a - 0.55) * R);
    g.fill();
    g.fillStyle = f;
    g.beginPath();
    g.arc(sx, sy, R, 0, 7);
    g.fill();
    g.lineWidth = Math.max(1, R * 0.11);
    g.strokeStyle = 'rgba(8,20,14,.55)';
    g.stroke();
    g.fillStyle = p.gk ? c.numeroGardien : c.numero;
    g.font = '700 ' + (R * 1.12).toFixed(1) + 'px "Avenir Next","Segoe UI",Roboto,Arial,sans-serif';
    g.fillText(p.num, sx, sy + R * 0.06);
    g.globalAlpha = 1;
    return [sx, sy];
  }
  function draw(match, k, dt, started) {
    m = match;
    if (!field) return;
    g.clearRect(0, 0, cw, ch);
    g.drawImage(field, 0, 0, cw, ch);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const R = Math.max(6.6, Math.min(15, S * 1.32)),
      b = m.b,
      own = b.owner;
    if (m.arbitre && m.phase !== 'tab') {
      /* l'arbitre : plus petit, sans numéro, pour ne jamais passer pour un joueur */
      const a = m.arbitre,
        x = a.px + (a.x - a.px) * k,
        y = a.py + (a.y - a.py) * k;
      g.fillStyle = '#111';
      g.strokeStyle = '#ffd21f';
      g.lineWidth = Math.max(1.4, R * 0.2);
      g.beginPath();
      g.arc(X(x, y), Y(x, y), R * 0.62, 0, 7);
      g.fill();
      g.stroke();
    }
    for (const p of m.leavers) disc(p, k, R, 0.7);
    for (const p of m.pl) if (p !== own) disc(p, k, R, 1);
    if (own) disc(own, k, R, 1);
    /* ballon */
    const bx = b.px + (b.x - b.px) * k,
      by = b.py + (b.y - b.py) * k,
      z = b.pz + (b.z - b.pz) * k,
      r = Math.max(2.9, S * 0.5) * (1 + Math.min(z, 12) * 0.1),
      sx = X(bx, by),
      sy = Y(bx, by),
      o = b.held ? 0 : z * S * 0.3;
    g.globalAlpha = b.show;
    g.fillStyle = 'rgba(0,0,0,.38)';
    g.beginPath();
    g.arc(sx + o + r * 0.2, sy + o + r * 0.3, r, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(sx, sy, r, 0, 7);
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(0,0,0,.6)';
    g.stroke();
    g.globalAlpha = 1;
    /* deux noms au plus, un par équipe */
    const f = started ? m.focus() : [null, null],
      want = [null, null];
    for (const p of f) if (p) want[p.team] = p;
    names.forEach((n, i) => {
      n.t += dt;
      if (n.p !== want[i] && (n.t >= 0.6 || !n.p)) {
        n.a -= dt / 0.14;
        if (n.a <= 0 || !n.p) {
          n.p = want[i];
          n.a = 0;
          n.t = 0;
        }
      } else if (n.p) n.a = Math.min(1, n.a + dt / 0.16);
      if (!n.p || n.a <= 0) return;
      const p = n.p,
        x = p.px + (p.x - p.px) * k,
        y = p.py + (p.y - p.py) * k;
      g.font =
        '650 ' +
        Math.max(11, Math.min(15, S * 1.45)).toFixed(1) +
        'px "Avenir Next","Segoe UI",Roboto,Arial,sans-serif';
      const w = g.measureText(p.name).width / 2 + 4,
        X0 = Math.max(w, Math.min(cw - w, X(x, y)));
      let dn = i === 0 ? 1 : -1;
      const q = names[1 - i].p;
      if (q) {
        const d = Y(q.x, q.y) - Y(p.x, p.y);
        if (Math.abs(d) > 4) dn = d > 0 ? -1 : 1;
      }
      let Y0 = Y(x, y) + dn * (R * 1.5 + 8);
      if (Y0 < 9) Y0 = Y(x, y) + R * 1.5 + 8;
      if (Y0 > ch - 9) Y0 = Y(x, y) - R * 1.5 - 8;
      g.globalAlpha = Math.max(0, n.a);
      g.lineWidth = 3;
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(10,28,18,.8)';
      g.strokeText(p.name, X0, Y0);
      g.fillStyle = '#fff';
      g.fillText(p.name, X0, Y0);
      g.globalAlpha = 1;
    });
    if (started && m.fade > 0) {
      g.globalAlpha = m.fade;
      g.fillStyle = '#0f1d17';
      g.fillRect(0, 0, cw, ch);
      g.globalAlpha = 1;
    }
  }

  const reset = () =>
    names.forEach((n) => {
      n.p = null;
      n.a = 0;
      n.t = 9;
    });
  return { resize, draw, reset };
}
