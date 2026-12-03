// Test headless zone occulte: node tools/test/zone.mjs
import assert from 'node:assert/strict';
const { SETTINGS } = await import('../../src/settings.js');
const { ZoneOcculte } = await import('../../src/world/ZoneOcculte.js');
const Z = SETTINGS.MAPPA.ZONE;
const rng = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
let n = 0;
const prova = (nome, fn) => { fn(); n++; console.log('  ok —', nome); };

const zo = new ZoneOcculte(SETTINGS.MAPPA.LARGHEZZA, rng(7));
const di = t => zo.zone.filter(o => o.tipo === t);

prova('genera le zone di ogni tipo, lontano dagli spawn', () => {
  for (const t of ['grano', 'nebbia', 'ombra']) assert.equal(di(t).length > 0, Z[t.toUpperCase()].NUM > 0, t);   // NUM 0 = disattivato
  for (const o of zo.zone) {
    assert.ok(Math.hypot(o.x + 15, o.z + 15) > o.r + Z.DIST_SPAWN - 1e-6);
    assert.ok(Math.hypot(o.x - 15, o.z - 15) > o.r + Z.DIST_SPAWN - 1e-6);
  }
});
prova('in(): flag corretti dentro e fuori', () => {
  const g = di('grano')[0];
  assert.equal(zo.in(g.x, g.z).grano, true);
  assert.equal(zo.in(g.x + g.r + 50, g.z).grano, false);
});
prova('granoVicino: trova il campo e rispetta le escluse', () => {
  const g = di('grano')[0];
  assert.equal(zo.granoVicino(g.x, g.z, 1)?.tipo, 'grano');
  assert.notEqual(zo.granoVicino(g.x, g.z, 500, new Set([g])), g);
  assert.equal(zo.granoVicino(g.x, g.z, 0.0001, new Set(di('grano'))), null);
});
prova('seed diversi → mappe diverse', () => {
  const b = new ZoneOcculte(SETTINGS.MAPPA.LARGHEZZA, rng(99));
  assert.notEqual(b.zone[0].x, zo.zone[0].x);
});
console.log(`\n${n} test OK`);
