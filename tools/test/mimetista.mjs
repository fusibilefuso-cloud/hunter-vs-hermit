// Test headless del Mimetista (trasformazione, bagliore, rottura): node tools/test/mimetista.mjs
import assert from 'node:assert/strict';

class Vec { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
class Nodo {
  constructor() { this.position = new Vec(); this.scale = { set() {}, setScalar(v) { this.v = v; } }; this.material = { opacity: 1, dispose() {} }; this.userData = {}; this.children = []; }
  add(...c) { this.children.push(...c); }
}
class Vuoto {}
globalThis.THREE = {
  Group: Nodo, Mesh: Nodo, MeshStandardMaterial: Vuoto, MeshBasicMaterial: Vuoto,
  DodecahedronGeometry: Vuoto, CylinderGeometry: Vuoto, IcosahedronGeometry: Vuoto, SphereGeometry: Vuoto,
};

const { SETTINGS } = await import('../../src/settings.js');
const M = await import('../../src/entities/HermitMimetista.js');
const MM = SETTINGS.POTENZIAMENTI.MIMETISTA;

let n = 0;
const prova = (nome, fn) => { fn(); n++; console.log('  ok —', nome); };

const hermit = (opz = {}) => {
  const premuti = new Set();
  const h = {
    scena: { aggiunti: 0, add() { this.aggiunti++; }, remove() { this.aggiunti--; } },
    locale: true, _mimFase: 'no', propScelto: 'cespuglio', mimetizzato: false, moltMovimento: 1, corsaBloccata: false,
    accovacciato: false, _aTerra: true, _immobile: 0, hokenInMano: 0, ultimaAzione: '',
    camera: { position: new Vec(3, 1.8, 4) }, _terreno: () => 0,
    movimento: { x: 0, z: 0 },
    input: { locked: true, leggiDirezione() { return h.movimento; }, premuto: c => premuti.delete(c) },
    ha: id => id === 'mimetista',
    notifica(t) { this.ultimaAzione = t; },
    premi: c => premuti.add(c),
    ...opz,
  };
  return h;
};
const passa = (h, s, passo = 0.1) => { for (let t = 0; t < s - 1e-9; t += passo) M.aggiornaMimetismo(h, passo); };

prova('senza il potenziamento non fa nulla', () => {
  const h = hermit({ ha: () => false }); h.premi('KeyX'); passa(h, 3);
  assert.equal(h._mimFase, 'no');
});
prova('X: trasformazione di TEMPO secondi da fermo, poi sagoma e abbassato', () => {
  const h = hermit(); h.premi('KeyX');
  passa(h, 1);
  assert.equal(h._mimFase, 'trasforma'); assert.match(M.testoMimetismo(h), /Mi mimetizzo/);
  passa(h, MM.TEMPO);
  assert.equal(h._mimFase, 'attiva'); assert.equal(h.mimetizzato, true);
  assert.equal(h.moltMovimento, MM.MOLT_VEL); assert.equal(h.corsaBloccata, true); assert.equal(h.accovacciato, true);
  assert.equal(h.scena.aggiunti, 1);
});
prova('muoversi durante la trasformazione la annulla', () => {
  const h = hermit(); h.premi('KeyX'); passa(h, 0.5);
  h.movimento = { x: 1, z: 0 }; passa(h, 0.2);
  assert.equal(h._mimFase, 'no'); assert.equal(h.mimetizzato, false); assert.match(h.ultimaAzione, /interrotto/);
});
prova('bagliore: raggio 0 senza hoken, cresce con gli hoken; sparisce se li lasci', () => {
  const h = hermit(); h.premi('KeyX'); passa(h, MM.TEMPO + 0.2);
  assert.equal(M.raggioBagliore(h), 0);                       // nessun hoken: invisibile
  h.hokenInMano = 1; const r1 = M.raggioBagliore(h);
  h.hokenInMano = 5; const r5 = M.raggioBagliore(h);
  assert.equal(r1, MM.BAGLIORE_BASE + MM.BAGLIORE_HOKEN); assert.ok(r5 > r1);
  assert.match(M.testoMimetismo(h), /lasciali con H/);
  h.hokenInMano = 0; assert.equal(M.raggioBagliore(h), 0);   // H: hoken a terra
  assert.match(M.testoMimetismo(h), /invisibile/);
  h.mimetizzato = false; h.hokenInMano = 5;
  assert.equal(M.raggioBagliore(h), 0);                       // non mimetizzato: nessun bagliore
});
prova('mimetizzato: da fermo non si muove, camminando inMovimento (l\'IA lo sente da vicino)', () => {
  const h = hermit(); h.premi('KeyX'); passa(h, MM.TEMPO + 0.2);
  assert.equal(h.inMovimento, false);
  h.movimento = { x: 0, z: -1 }; passa(h, 0.1);
  assert.equal(h.inMovimento, true); assert.equal(h._mimFase, 'attiva');   // muoversi non svela
});
prova('il danno (rompiMimetismo) svela, ripristina il movimento e impone il cooldown', () => {
  const h = hermit(); h.premi('KeyX'); passa(h, MM.TEMPO + 0.2);
  M.rompiMimetismo(h, '💥 Mimetismo rotto!');
  assert.equal(h.mimetizzato, false); assert.equal(h._mimFase, 'no');
  assert.equal(h.moltMovimento, 1); assert.equal(h.corsaBloccata, false); assert.equal(h.accovacciato, false);
  assert.equal(h.scena.aggiunti, 0);
  h.premi('KeyX'); passa(h, 0.1);
  assert.equal(h._mimFase, 'no'); assert.match(h.ultimaAzione, /Non ancora/);   // cooldown
  passa(h, MM.COOLDOWN + 0.2);
  h.premi('KeyX'); passa(h, 0.1);
  assert.equal(h._mimFase, 'trasforma');
});
prova('4/5/6 scelgono la sagoma; X di nuovo svela', () => {
  const h = hermit(); h.premi('Digit5'); passa(h, 0.1);
  assert.equal(h.propScelto, 'roccia');
  h.premi('Digit6'); passa(h, 0.1); assert.equal(h.propScelto, 'ceppo');
  h.premi('KeyX'); passa(h, MM.TEMPO + 0.2); assert.equal(h.mimetizzato, true);
  h.premi('KeyX'); passa(h, 0.1);
  assert.equal(h.mimetizzato, false); assert.equal(h.scena.aggiunti, 0);
});
console.log(`\n${n} test OK`);
