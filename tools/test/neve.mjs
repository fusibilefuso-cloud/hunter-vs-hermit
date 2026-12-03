// Test headless di Neve: i fiocchi restano nella scatola attorno alla camera: node tools/test/neve.mjs
import assert from 'node:assert/strict';
class G { constructor() { this.attributes = {}; } setAttribute(k, v) { this.attributes[k] = v; v.needsUpdate = false; } dispose() {} }
globalThis.THREE = {
  BufferGeometry: G, BufferAttribute: class { constructor(a) { this.array = a; } },
  Points: class { constructor(g, m) { this.geometry = g; this.material = m; } },
  PointsMaterial: class { dispose() {} },
};
const { SETTINGS } = await import('../../src/settings.js');
const { Neve } = await import('../../src/world/Neve.js');
const N = SETTINGS.MAPPA.NEVE;
const scena = { add() {}, remove() {} };
const n = new Neve(scena);
const cam = { x: 0, y: 1.8, z: 0 };
for (let i = 0; i < 600; i++) {            // 10s, con la camera che si sposta
  cam.x += 0.3; cam.z -= 0.2;
  n.aggiorna(1 / 60, cam);
}
const p = n._pos;
for (let i = 0; i < N.NUM; i++) {
  assert.ok(Math.abs(p[i * 3] - cam.x) <= N.SCATOLA / 2 + 1e-6, 'x fuori scatola');
  assert.ok(Math.abs(p[i * 3 + 2] - cam.z) <= N.SCATOLA / 2 + 1e-6, 'z fuori scatola');
  assert.ok(p[i * 3 + 1] >= cam.y - 6 - 1e-6 && p[i * 3 + 1] <= cam.y - 6 + N.ALTEZZA + 1e-6, 'y fuori');
}
assert.equal(n.punti.geometry.attributes.position.needsUpdate, true);
console.log('  ok — i fiocchi restano nella scatola attorno alla camera\n\n1 test OK');
