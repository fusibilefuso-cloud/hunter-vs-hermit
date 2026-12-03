// Test headless di Macellaio, Giovanna d'Arco e Ti prendo: node tools/test/potenziamenti-armi.mjs
import assert from 'node:assert/strict';

class Vec {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  clone() { return new Vec(this.x, this.y, this.z); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
}
class Nodo {
  constructor() {
    this.position = new Vec(); this.rotation = { x: 0 };
    this.scale = { x: 1, setScalar(v) { this.x = v; }, set() {} };
  }
  add() {}
}
class Vuoto { dispose() {} }
globalThis.THREE = { Vector3: Vec, Group: Nodo, Mesh: Nodo, CircleGeometry: Vuoto, ConeGeometry: Vuoto, MeshBasicMaterial: Vuoto };

const { SETTINGS } = await import('../../src/settings.js');
const { SangueSystem } = await import('../../src/systems/SangueSystem.js');
const { ZoneFuoco } = await import('../../src/systems/ZoneFuoco.js');
const { aggiornaStati } = await import('../../src/entities/StatiPlayer.js');
const { aggiornaAccetta } = await import('../../src/entities/HunterAccetta.js');
const { aggiornaFalco, testoFalco } = await import('../../src/entities/HunterFalco.js');

let n = 0;
const prova = (nome, fn) => { fn(); n++; console.log('  ok —', nome); };
const scena = { add() {}, remove() {} };

const persona = (x = 0, z = 0) => ({
  vivo: true, vita: 100, corpo: { position: new Vec(x, 0.9, z) }, _immobile: 0, get posizione() { return this.corpo.position; },
  notifica() {}, brucia(s) { this._ustione = s; },
  subiDanno(q, fonte) { this.vita -= q; this.ultimaFonte = fonte; if (this.vita <= 0) this.vivo = false; return !this.vivo; },
});

// ---- Macellaio ----
prova('sanguinamento: 25% della vita massima in 3s, non parabile, poi si ferma', () => {
  const s = new SangueSystem(scena, null), p = persona();
  s.applica(p);
  for (let i = 0; i < 61; i++) aggiornaStati(p, 0.05);        // 3s (+1 tick per l arrotondamento)
  assert.ok(p.vita >= 74 && p.vita <= 76, `vita ${p.vita}`);
  assert.equal(p.ultimaFonte, 'sangue');
  assert.equal(p._sangue, null);
  const dopo = p.vita;
  for (let i = 0; i < 20; i++) aggiornaStati(p, 0.05);
  assert.equal(p.vita, dopo);
});
prova('le gocce restano a terra ~20s poi spariscono, con tetto massimo', () => {
  const s = new SangueSystem(scena, null), p = persona();
  s.applica(p);
  for (let i = 0; i < 60; i++) { aggiornaStati(p, 0.05); s.aggiorna(0.05); }
  assert.ok(s.gocce.length >= 10, `gocce ${s.gocce.length}`);
  s.aggiorna(10); assert.ok(s.gocce.length > 0);
  s.aggiorna(11); assert.equal(s.gocce.length, 0);
  for (let i = 0; i < 400; i++) s._goccia(0, 0);
  assert.equal(s.gocce.length, SETTINGS.POTENZIAMENTI.MACELLAIO.MAX_GOCCE);
});
prova('il bersaglio muore se sanguina con poca vita', () => {
  const s = new SangueSystem(scena, null), p = persona(); p.vita = 10;
  s.applica(p);
  for (let i = 0; i < 60; i++) aggiornaStati(p, 0.05);
  assert.equal(p.vivo, false);
});

// ---- Giovanna d'Arco ----
const mina = (x, z) => ({ tipo: 'mina', posizione: { x, y: 0, z }, rinforzata: false, attiva: true, miccia: null });
const sistemaTrappole = (...t) => ({ trappole: t, _rimuoviTrappola(i) { this.trappole.splice(i, 1); } });
const combat = (sistemi, extra = {}) => ({
  scena, mappa: null, collisioni: null, giocatori: [], bersagliAllenamento: [], sistemiTrappole: sistemi,
  fuoco: { accendi() {} }, ...extra,
});

prova('zona di fuoco: fa esplodere solo le trappole nel raggio', () => {
  const dentro = mina(1, 1), fuori = mina(20, 20);
  const sys = sistemaTrappole(dentro, fuori);
  const z = new ZoneFuoco(combat([sys]));
  assert.equal(z.crea({ x: 0, y: 0, z: 0 }, persona(50, 50)), true);
  assert.deepEqual(sys.trappole, [fuori]);
});
prova('zona di fuoco: reazione a catena sulle esplosive vicine (miccia)', () => {
  const a = mina(0, 0), b = mina(4.5, 0);   // b fuori dal raggio della zona ma entro la catena (5u)
  const sys = sistemaTrappole(a, b);
  new ZoneFuoco(combat([sys])).crea({ x: 0, y: 0, z: 0 }, persona(50, 50));
  assert.deepEqual(sys.trappole, [b]);
  assert.ok(b.miccia > 0);
});
prova('zona di fuoco: brucia chi sta dentro, dura DURATA secondi', () => {
  const dentro = persona(1, 0), fuori = persona(10, 0);
  const z = new ZoneFuoco(combat([], { giocatori: [dentro, fuori] }));
  z.crea({ x: 0, y: 0, z: 0 }, fuori);
  z.aggiorna(0.1);
  assert.ok(dentro._ustione > 0); assert.equal(fuori._ustione, undefined);
  z.aggiorna(SETTINGS.POTENZIAMENTI.GIOVANNA.DURATA);
  assert.equal(z.zone.length, 0);
});
prova('zona di fuoco: non si forma in una pozzanghera', () => {
  const z = new ZoneFuoco(combat([], { collisioni: { inPozzanghera: () => true } }));
  assert.equal(z.crea({ x: 0, y: 0, z: 0 }, persona()), false);
  assert.equal(z.zone.length, 0);
});

// ---- Ti prendo ----
const hunter = (pot) => {
  const lanci = [];
  return {
    lanci, accettaInMano: true, parando: false, _caricaAccetta: 0, _cooldown: 0, affilatura: 100,
    _mira: new Vec(0, 0, -1), ultimaAzione: '',
    input: { tasti: { g: false, spazio: false, parata: false }, premuto: () => false },
    ha: id => pot.includes(id),
    notifica(t) { this.ultimaAzione = t; },
    camera: { position: new Vec(), getWorldDirection(v) { v.set(0, 0, -1); } },
    vistaArma: { m: { gruppo: { visible: true } }, attacca() {} },
    combattimento: { scocca(o, d, h, opz) { lanci.push(opz); } },
  };
};
prova('Ti prendo: senza potenziamento G non lancia', () => {
  const h = hunter([]); h.input.tasti.g = true; h.input.premuto = c => c === 'KeyG';
  aggiornaAccetta(h, [], 0.1);
  assert.equal(h.lanci.length, 0); assert.equal(h.accettaInMano, true);
  assert.match(h.ultimaAzione, /Ti prendo/);
});
prova('Ti prendo: tieni G per caricare, rilascia per lanciare (più carica = più danno)', () => {
  const corto = hunter(['tiPrendo']), lungo = hunter(['tiPrendo']);
  corto.input.tasti.g = true; aggiornaAccetta(corto, [], 0.05);
  corto.input.tasti.g = false; aggiornaAccetta(corto, [], 0.016);
  lungo.input.tasti.g = true; aggiornaAccetta(lungo, [], 1.0);
  assert.equal(lungo.lanci.length, 0);                     // ancora in carica
  lungo.input.tasti.g = false; aggiornaAccetta(lungo, [], 0.016);
  assert.equal(corto.lanci.length, 1); assert.equal(lungo.lanci.length, 1);
  assert.equal(lungo.accettaInMano, false);
  assert.ok(lungo.lanci[0].danno > corto.lanci[0].danno);
  assert.equal(lungo.lanci[0].potenza, 1);
  assert.equal(lungo.lanci[0].danno, SETTINGS.HUNTER.ACCETTA.LANCIO.DANNO);
});
// ---- Vista di falco ----
const arciere = (pot) => ({
  falco: 0, camera: { fov: 75, updateProjectionMatrix() {} }, input: { tasti: { parata: false } },
  ha: id => pot.includes(id),
});
const F = SETTINGS.POTENZIAMENTI.VISTA_FALCO;
prova('Vista di falco: senza potenziamento non fa nulla', () => {
  const h = arciere([]); h.input.tasti.parata = true;
  aggiornaFalco(h, 0.5);
  assert.equal(h.camera.fov, 75); assert.equal(h.falco, 0);
});
prova('Vista di falco: zoom, lento e senza corsa; si esaurisce dopo DURATA e poi ricarica', () => {
  const h = arciere(['vistaFalco']); h.input.tasti.parata = true;
  for (let i = 0; i < 40; i++) aggiornaFalco(h, 0.05);       // 2s
  assert.ok(h.camera.fov < 40, 'fov ' + h.camera.fov);
  assert.equal(h.moltMovimento, F.MOLT_VEL); assert.equal(h.corsaBloccata, true);
  for (let i = 0; i < 60; i++) aggiornaFalco(h, 0.05);       // oltre i 4s
  assert.equal(h._falcoBlocco, true);
  assert.equal(h.moltMovimento, 1);                           // esaurita: torna normale anche tenendo premuto
  assert.match(testoFalco(h), /ricarica/);
  h.input.tasti.parata = false;
  for (let i = 0; i < 400; i++) aggiornaFalco(h, 0.05);      // 20s: ricarica completa
  assert.equal(h._falcoEnergia, 1); assert.equal(h.camera.fov, 75); assert.equal(testoFalco(h), '');
});
console.log(`\n${n} test OK`);
