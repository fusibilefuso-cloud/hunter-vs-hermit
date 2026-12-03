// Test headless del Creazionista (ricette, borsa, effetti, selezione con V): node tools/test/creazionista.mjs
import assert from 'node:assert/strict';

class Vec { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
class Nodo {
  constructor() { this.position = new Vec(); this.scale = { setScalar(v) { this.v = v; } }; this.layers = { set() {} }; this.rotation = { x: 0, y: 0 }; this.material = { opacity: 1, dispose() {} }; }
  add() {} traverse() {}
}
class Vuoto { rotateZ() { return this; } rotateX() { return this; } dispose() {} }
class Raycaster { constructor() { this.layers = { set() {} }; } }
globalThis.THREE = {
  Vector3: Vec, Vector2: Vec, Raycaster, Group: Nodo, Mesh: Nodo,
  SphereGeometry: Vuoto, ConeGeometry: Vuoto, IcosahedronGeometry: Vuoto, CylinderGeometry: Vuoto, MeshBasicMaterial: Vuoto, MeshStandardMaterial: Vuoto,
};
globalThis.performance ??= { now: () => 0 };

const { SETTINGS } = await import('../../src/settings.js');
const R = await import('../../src/systems/creazionista/Ricette.js');
const { Borsa } = await import('../../src/systems/creazionista/Borsa.js');
const { aggiornaCreata } = await import('../../src/systems/creazionista/EffettiCreati.js');
const { IngredientiMondo } = await import('../../src/systems/creazionista/IngredientiMondo.js');
const { TrapSystem } = await import('../../src/systems/TrapSystem.js');
const { verificaTrigger, detona } = await import('../../src/systems/TrapTrigger.js');
const { aggiornaStati } = await import('../../src/entities/StatiPlayer.js');
const C = SETTINGS.POTENZIAMENTI.CREAZIONISTA;

let n = 0;
const prova = (nome, fn) => { fn(); n++; console.log('  ok —', nome); };

const inventario = (o = {}) => ({
  q: { ...o }, conta(t) { return this.q[t] ?? 0; }, rimuovi(t, k = 1) { this.q[t] -= k; return true; },
});
const bersaglio = (x = 0, z = 0) => ({
  vivo: true, vita: 100, posizione: new Vec(x, 1.8, z), _immobile: 0, notifica() {},
  subiDanno(q) { this.vita -= q; return false; },
  rallenta(s, m) { this._rallenta = { t: s, molt: m }; }, accieca(s) { this._accecato = s; },
});
const sistema = (...t) => ({ trappole: t, pings: [], _minimap: { emetti: (p, k) => sistema.pings.push(k), trappolaInnescata() {} },
  _rimuoviTrappola(i) { this.trappole.splice(i, 1); } });
sistema.pings = [];
const trap = (tipo, x = 0, z = 0) => ({ tipo, attiva: true, posizione: { x, y: 0, z }, mesh: new Nodo(), aggiornaPostura() {} });

prova('ricette: eCreata e testo', () => {
  assert.equal(R.eCreata('pozza'), true); assert.equal(R.eCreata('mina'), false);
  assert.equal(R.testoRicetta('pozza'), '2× Resina + 1× legno');
  assert.equal(R.ID_RICETTE.length, 4);
});
prova('borsa: tetto per tipo, mancanti e consumo (ingredienti + risorse comuni)', () => {
  const b = new Borsa(), inv = inventario({ legno: 1 });
  for (let i = 0; i < C.MAX_PER_TIPO; i++) assert.equal(b.aggiungi('resina'), true);
  assert.equal(b.aggiungi('resina'), false);
  assert.deepEqual(b.mancanti('spore', inv), ['1× Fungo', '1× foglia']);
  assert.equal(b.consuma('spore', inv), false);                 // niente consumato se manca qualcosa
  assert.equal(b.conta('resina'), 5);
  assert.equal(b.consuma('pozza', inv), true);
  assert.equal(b.conta('resina'), 3); assert.equal(inv.conta('legno'), 0);
  assert.match(b.testo, /🟠3/);
});
prova('pozza: rallenta chi ci passa, poi sparisce dopo DURATA', () => {
  const t = trap('pozza'), sys = sistema(t), h = bersaglio(1, 0);
  assert.match(aggiornaCreata(sys, 0, h, 0.1), /rallentato/);
  assert.equal(h._rallenta.molt, C.POZZA.MOLT);
  assert.equal(aggiornaCreata(sys, 0, h, 0.1), '');            // messaggio una volta sola
  aggiornaCreata(sys, 0, bersaglio(20, 0), C.POZZA.DURATA);
  assert.equal(sys.trappole.length, 0);
});
prova('spore: nube all\'innesco, accieca dentro, poi svanisce', () => {
  const t = trap('spore'), sys = sistema(t), lontano = bersaglio(10, 0), h = bersaglio(1, 0);
  assert.equal(aggiornaCreata(sys, 0, lontano, 0.1), '');
  assert.equal(t.nube, undefined);
  assert.equal(aggiornaCreata(sys, 0, h, 0.1), 'Nube di spore!');
  aggiornaCreata(sys, 0, h, 0.5);
  assert.equal(h._accecato, C.SPORE.ACCECA);
  aggiornaCreata(sys, 0, h, C.SPORE.DURATA_NUBE);
  assert.equal(sys.trappole.length, 0);
});
prova('campanello: segnala il cacciatore sulla minimappa per DURATA secondi', () => {
  sistema.pings.length = 0;
  const t = trap('campanello'), sys = sistema(t), h = bersaglio(2, 0);
  assert.match(aggiornaCreata(sys, 0, h, 0.1), /campanello/);
  for (let i = 0; i < 10; i++) aggiornaCreata(sys, 0, h, 0.5);   // 5s
  assert.ok(sistema.pings.length >= 5, 'ping ' + sistema.pings.length);
  aggiornaCreata(sys, 0, h, 1.5);
  assert.equal(sys.trappole.length, 0);
});
prova('esca: scoppia a chi si avvicina, non da lontano', () => {
  const t = trap('esca'), sys = sistema(t);
  assert.equal(aggiornaCreata(sys, 0, bersaglio(5, 0), 0.1), '');
  const h = bersaglio(0.5, 0);
  assert.match(aggiornaCreata(sys, 0, h, 0.1), /35/);
  assert.equal(h.vita, 100 - C.ESCA.DANNO); assert.equal(sys.trappole.length, 0);
});
prova('TrapTrigger: le create non danno danno da tagliola, il fuoco/la catena le distrugge senza effetti', () => {
  const sys = sistema(trap('pozza', 0, 0), { ...trap('mina', 1, 0), rinforzata: false, miccia: null });
  const h = bersaglio(30, 30);
  verificaTrigger(sys, h, 0.1);
  assert.equal(h.vita, 100);
  detona(sys, 1, h, true);                                        // esplode la mina: catena
  assert.equal(sys.trappole[0].miccia ?? null, null);             // la pozza non entra in catena
  const sys2 = sistema(trap('esca', 0, 0));
  detona(sys2, 0, bersaglio(0, 0), true);                         // fuoco su una creata
  assert.equal(sys2.trappole.length, 0);
});
prova('stati: rallentato e accecato scadono', () => {
  const p = { vivo: true, _immobile: 0, subiDanno() {}, notifica() {} };
  p._rallenta = { t: 1, molt: 0.4 }; p._accecato = 1;
  aggiornaStati(p, 0.6); assert.ok(p._rallenta && p._accecato > 0);
  aggiornaStati(p, 0.6); assert.equal(p._rallenta, null); assert.ok(p._accecato <= 0);
});
prova('ingredienti nel mondo: numero giusto, raccolta con tetto borsa', () => {
  const scena = { add() {}, remove() {} };
  const m = new IngredientiMondo(scena, null, null, () => 0.5);   // rng fisso: tutti nello stesso punto (0,0)
  const tot = Object.values(C.INGREDIENTI_MONDO).reduce((a, b) => a + b, 0);
  assert.equal(m.items.length, tot);
  const b = new Borsa();
  assert.match(m.raccogli(new Vec(0, 0, 0), b), /^\+1 /);
  assert.equal(m.items.length, tot - 1);
  assert.equal(m.raccogli(new Vec(500, 0, 0), b), '');            // troppo lontano
});
prova('TrapSystem: V cicla le creazioni e poi torna alla mina; senza ingredienti non si piazza', () => {
  const ts = new TrapSystem({ add() {}, remove() {} }, null);
  ts.borsa = new Borsa(); ts.inventario = inventario();
  const visti = [];
  for (let i = 0; i < 5; i++) { ts.ciclaCreazione(); visti.push(ts.selezionata); }
  assert.deepEqual(visti, [...R.ID_RICETTE, 'mina']);
  ts.selezionata = 'esca';
  assert.match(ts.ciclaCreazione.call({ ...ts, selezionata: 'campanello', borsa: ts.borsa, inventario: ts.inventario, _senzaLimite: false }), /mancano/);
  assert.match(ts._aggiornaInnesco({ position: new Vec(), getWorldDirection() {} }, true, 0.1), /Mancano/);
  ts.selezionata = 'mina';
  assert.equal(ts.statoHUD.ingredienti, ts.borsa.testo);
});
console.log(`\n${n} test OK`);
