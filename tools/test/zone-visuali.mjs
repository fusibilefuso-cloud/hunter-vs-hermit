// Smoke test headless di ZoneVisuali (stub THREE/canvas): crea e distrugge senza errori. node tools/test/zone-visuali.mjs
import assert from 'node:assert/strict';
const ctx = new Proxy({}, { get: (t, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
class Nodo {
  constructor() { this.position = { set: (x, y, z) => Object.assign(this.position, { x, y, z }), x: 0, y: 0, z: 0 }; this.rotation = {}; this.scale = { setScalar() {}, set() {} }; this.userData = {}; this.count = 0; this.geometry = { dispose() {} }; this.material = { dispose() {} }; }
  setMatrixAt() {} 
}
class Vec { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
globalThis.THREE = new Proxy({ Vector3: Vec, DoubleSide: 2, InstancedMesh: Nodo, Mesh: Nodo, Sprite: Nodo,
  Matrix4: class { compose() { return this; } }, Quaternion: class { setFromAxisAngle() { return this; } } },
  { get: (t, k) => t[k] ?? class {} });

const { ZoneOcculte } = await import('../../src/world/ZoneOcculte.js');
const { ZoneVisuali } = await import('../../src/world/ZoneVisuali.js');
const { SETTINGS } = await import('../../src/settings.js');
const rng = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const scena = { n: 0, add() { this.n++; }, remove() { this.n--; } };
const mappa = { altezzaIn: () => 0.5, alberi: [{ gruppo: { position: { x: 1000, z: 1000 } } }] };
const zo = new ZoneOcculte(SETTINGS.MAPPA.LARGHEZZA, rng(3));
const zv = new ZoneVisuali(scena, mappa, zo.zone, rng(4));
assert.ok(scena.n >= zo.zone.length, 'ogni zona aggiunge almeno un oggetto');
zv.aggiorna(0.5);
zv.distruggi();
assert.equal(scena.n, 0, 'distruggi rimuove tutto dalla scena');
console.log('  ok — ZoneVisuali: crea, anima e distrugge\n\n1 test OK');
