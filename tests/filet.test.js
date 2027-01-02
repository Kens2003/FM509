import test from 'node:test';
import assert from 'node:assert/strict';
import { CAGE, SECOUSSE, ballonDansLeFilet, deformation, impactDe } from '../src/affichage/filet.js';
import { L, CY } from '../src/moteur/outils.js';

test('le filet secoue là où le ballon tape, puis se calme', () => {
  const i = impactDe({ x: L + 0.2, y: CY + 3, z: 0.5, vx: 5, vy: 0 });
  assert.equal(i.cote, 1);
  assert.ok(deformation(i, 0, 1, i.y) > 0.4);
  assert.ok(deformation(i, 0, 1, i.y) > deformation(i, 0, 1, CY - 3) * 5);
  assert.ok(Math.abs(deformation(i, 1.5, 1, i.y)) < 0.05);
  assert.equal(deformation(i, SECOUSSE, 1, i.y), 0);
});

test('le ballon affiché reste derrière la ligne et dans la cage, des deux côtés', () => {
  for (const x of [-0.2, L + 0.2]) {
    const i = impactDe({ x, y: CY - 9, z: 0, vx: 20, vy: 0 });
    assert.ok(Math.abs(i.y - CY) < CAGE.demi);
    for (let age = 0; age < SECOUSSE; age += 0.05) {
      const p = ballonDansLeFilet(x, CY, i, age),
        fond = i.cote ? p.x - L : -p.x;
      assert.ok(fond > 0.2 && fond < CAGE.profondeur + 1.2, `${age} ${fond}`);
    }
  }
});
