/** Physique du ballon : vol, rebond, roulement. */
import { CONFIG as C } from './config.js';
import { G, clamp, hyp } from './outils.js';

/* vol : gravité, traînée de l'air, effet */
export function airStep(b, dt) {
  const V = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz),
    k = 1 - C.ball.drag * V * dt;
  b.vx *= k;
  b.vy *= k;
  b.vz = b.vz * k - G * dt;
  if (b.curl) {
    const v = hyp(b.vx, b.vy) || 1,
      nx = -b.vy / v,
      ny = b.vx / v;
    b.vx += nx * b.curl * dt;
    b.vy += ny * b.curl * dt;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
}
/* vitesse de départ pour passer en (X,Y,Z) au bout de T secondes */
export function launch(b, X, Y, Z, T, curl) {
  const z0 = Math.min(b.z, 0.8),
    n = Math.max(3, Math.ceil(T / 0.05)),
    h = T / n;
  let vx = (X - b.x) / T,
    vy = (Y - b.y) / T,
    vz = (Z - z0) / T + 0.5 * G * T;
  for (let i = 0; i < 5; i++) {
    const c = { x: b.x, y: b.y, z: z0, vx, vy, vz, curl: curl || 0 };
    for (let j = 0; j < n; j++) airStep(c, h);
    vx += (X - c.x) / T;
    vy += (Y - c.y) / T;
    vz += (Z - c.z) / T;
  }
  return { vx, vy, vz };
}
export function stepBall(b, dt) {
  if (b.z > 0.02 || Math.abs(b.vz) > 0.3) {
    airStep(b, dt);
    if (b.z <= 0) {
      /* rebond : plus la chute est verticale, plus il freine ; l'effet s'use */
      b.z = 0;
      const h = hyp(b.vx, b.vy);
      if (b.vz < -1.2) {
        const f = clamp(0.93 - (0.3 * -b.vz) / (h + 2), 0.58, 0.9);
        b.vz = -b.vz * (C.ball.bounce - clamp((-b.vz - 6) * 0.012, 0, 0.1));
        b.vx *= f;
        b.vy *= f;
        b.curl *= 0.35;
      } else b.vz = 0;
    }
  } else {
    b.z = 0;
    b.vz = 0;
    const v = hyp(b.vx, b.vy);
    if (v > 0) {
      const nv = Math.max(0, v - (C.ball.k0 + C.ball.k1 * v) * dt),
        k = nv / v;
      b.vx *= k;
      b.vy *= k;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
}
/* vitesse initiale pour arriver à d avec la vitesse va */
export function groundV0(d, va) {
  let v = va;
  const n = Math.ceil(d),
    ds = d / n;
  for (let i = 0; i < n; i++) v += ((C.ball.k0 + C.ball.k1 * v) / v) * ds;
  return v;
}
