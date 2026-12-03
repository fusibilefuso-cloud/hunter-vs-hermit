// Test headless: zone occulte × percezione dell'AIHunter, Player.nelGrano, Passi. node tools/test/zone-ia.mjs
import assert from 'node:assert/strict';
class V { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } clone() { return new V(this.x, this.y, this.z); } dot(o) { return this.x * o.x + this.y * o.y + this.z * o.z; } }
globalThis.THREE = new Proxy({ Vector3: V }, { get: (t, k) => t[k] ?? class { constructor() { this.position = new V(); this.rotation = {}; this.scale = { set() {} }; } } });

const { SETTINGS } = await import('../../src/settings.js');
const { AIHunter } = await import('../../src/entities/AIHunter.js');
const { Player } = await import('../../src/entities/Player.js');
const Z = SETTINGS.MAPPA.ZONE;
let n = 0;
const prova = (nome, fn) => { fn(); n++; console.log('  ok —', nome); };

// Zone fisse: grano in (0,0) r4, nebbia in (50,0) r6, ombra in (0,50) r5
const zone = [{ tipo: 'grano', x: 0, z: 0, r: 4 }, { tipo: 'nebbia', x: 50, z: 0, r: 6 }, { tipo: 'ombra', x: 0, z: 50, r: 5 }];
const colli = {
  zoneIn: (x, z) => { const f = { grano: false, nebbia: false, ombra: false }; for (const o of zone) if ((x - o.x) ** 2 + (z - o.z) ** 2 < o.r ** 2) f[o.tipo] = true; return f; },
  granoVicino: (x, z, e, esc) => zone.find(o => o.tipo === 'grano' && !esc?.has(o) && Math.hypot(x - o.x, z - o.z) < e) ?? null,
};
// IA a distanza `d` dal bersaglio, guarda verso di esso (yaw 0 = guarda -Z)
const ia = (tx, tz, d) => {
  const a = Object.create(AIHunter.prototype);
  a.camera = { position: new V(tx, 1.8, tz + d) }; a._yawAI = 0; a._accecato = 0; a.collisioni = colli;
  return a;
};
const bers = (x, z, extra = {}) => ({ posizione: new V(x, 0, z), accovacciato: false, mimetizzato: false, ...extra });

prova('grano + accovacciato: invisibile e inudibile oltre SCOPERTA', () => {
  const t = bers(0, 0, { accovacciato: true }), d = Z.SCOPERTA + 1;
  assert.equal(ia(0, 0, d)._puoVedere(t), false);
  assert.equal(ia(0, 0, d)._puoSentire(t), false);
});
prova('grano + accovacciato: scoperto entro SCOPERTA', () => {
  const t = bers(0, 0, { accovacciato: true });
  assert.equal(ia(0, 0, Z.SCOPERTA - 0.5)._puoSentire(t), true);
});
prova('grano + in piedi: nessun effetto (si sente da vicino)', () => {
  assert.equal(ia(0, 0, Z.SCOPERTA + 1)._puoSentire(bers(0, 0)), true);
});
prova('accovacciato fuori dal grano: non nascosto dal grano', () => {
  assert.equal(ia(30, 30, 3)._nascostoNelGrano(bers(30, 30, { accovacciato: true }), 3), false);
});
prova('nebbia e ombra riducono il fattore di visione, fuori no', () => {
  assert.equal(ia(50, 0, 5)._fattoreZona(bers(50, 0)), Z.NEBBIA.FATTORE);
  assert.equal(ia(0, 50, 5)._fattoreZona(bers(0, 50)), Z.OMBRA.FATTORE);
  assert.equal(ia(20, 20, 5)._fattoreZona(bers(20, 20)), 1);
});
prova('nebbia/ombra: a 20u la IA vede fuori zona ma non dentro; da vicino vede comunque', () => {
  assert.equal(ia(20, 20, 20)._puoVedere(bers(20, 20)), true);      // raggio 36
  assert.equal(ia(50, 0, 20)._puoVedere(bers(50, 0)), false);       // 36×0.4 = 14.4
  assert.equal(ia(0, 50, 25)._puoVedere(bers(0, 50)), false);       // 36×0.55 = 19.8
  assert.equal(ia(50, 0, 8)._puoVedere(bers(50, 0)), true);
});
prova('senza collisioni (allenamento) le zone non fanno nulla', () => {
  const a = ia(0, 0, 8); a.collisioni = null;
  assert.equal(a._nascostoNelGrano(bers(0, 0, { accovacciato: true }), 8), false);
  assert.equal(a._fattoreZona(bers(0, 0)), 1);
});
prova('Player.nelGrano: solo accovacciato dentro il grano', () => {
  const g = Object.getOwnPropertyDescriptor(Player.prototype, 'nelGrano').get;
  const p = (x, z, acc) => ({ camera: { position: new V(x, 1, z) }, accovacciato: acc, collisioni: colli });
  assert.equal(g.call(p(0, 0, true)), true);
  assert.equal(g.call(p(0, 0, false)), false);
  assert.equal(g.call(p(20, 20, true)), false);
  assert.equal(g.call({ ...p(0, 0, true), collisioni: null }), false);
});
prova('AI: cerca controlla il campo di grano vicino alla fine, una sola volta', () => {
  const a = ia(0, 0, 0);
  a._stato = 'cerca'; a._bersaglio = null; a._tempoSenzaVista = 0;
  a._ultimaPosBersaglio = new V(6, 0, 0); a.camera.position = new V(6, 1.8, 0);
  a._ruotaVerso = () => {}; a._muoviAvanti = () => {};
  a._aggiornaCerca(0.1);
  assert.equal(a._stato, 'cerca'); assert.equal(a._ultimaPosBersaglio.x, 0);   // va al centro del campo
  a.camera.position = new V(0.5, 1.8, 0); a._aggiornaCerca(0.1);
  assert.equal(a._stato, 'pattuglia');                                          // campo già visto → rinuncia
});
console.log(`\n${n} test OK`);
