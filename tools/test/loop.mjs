// Test headless delle regole del loop hoken: node tools/test/loop.mjs
// THREE è sostituito da uno stub minimo (HokenDrop crea solo mesh); nessun DOM necessario.
import assert from 'node:assert/strict';

class Nodo {
  constructor() {
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.rotation = { y: 0 };
    this.scale = { setScalar() {} };
    this.geometry = { dispose() {} };
    this.material = { dispose() {} };
  }
  add() {}
}
class Vuoto { dispose() {} }
globalThis.THREE = { Group: Nodo, Mesh: Nodo, OctahedronGeometry: Vuoto, CylinderGeometry: Vuoto, MeshStandardMaterial: Vuoto, MeshBasicMaterial: Vuoto };

const { SETTINGS } = await import('../../src/settings.js');
const R = await import('../../src/systems/loop/RegoleLoop.js');
const { Salvataggio } = await import('../../src/systems/loop/Salvataggio.js');
const { LoopPartita } = await import('../../src/systems/loop/LoopPartita.js');
await import('../../src/ui/LoopHud.js');
await import('../../src/ui/PreLobby.js');

let n = 0;
const prova = (nome, fn) => { fn(); n++; console.log('  ok —', nome); };

// ---- Regole pure -----------------------------------------------
prova('fasce di taglia', () => {
  assert.deepEqual([0, 1, 2, 3, 5].map(R.fascia), [0, 1, 1, 2, 2]);
});
prova('drop minimo solo dopo 60s e senza carico', () => {
  assert.equal(R.dropMinimo(59, 0), 0);
  assert.equal(R.dropMinimo(60, 0), 1);
  assert.equal(R.dropMinimo(120, 2), 0);
});
prova('bonus di fascia', () => {
  assert.equal(R.bonusFascia(4, 0), 0);
  assert.equal(R.bonusFascia(4, 1), 1);
  assert.equal(R.bonusFascia(4, 3), 2);
});
prova('conversione con tetto giornaliero', () => {
  assert.equal(R.conversione(10, 0), 150);
  assert.equal(R.conversione(25, 0), 20 * 15 + 5 * 5);
  assert.equal(R.conversione(5, 18), 2 * 15 + 3 * 5);
});
prova('pedaggio solo se ha raccolto hoken', () => {
  assert.equal(R.pedaggio(0, 3), 0);
  assert.equal(R.pedaggio(2, 3), 1);
  assert.equal(R.pedaggio(2, 0), 0);
});
prova('hoken non trovati: circa 90/5/5', () => {
  const r = R.risolviNonTrovati(20000);
  assert.equal(r.svaniti + r.proprietario + r.altro, 20000);
  assert.ok(Math.abs(r.svaniti / 20000 - 0.9) < 0.02);
  assert.ok(Math.abs(r.proprietario / 20000 - 0.05) < 0.02);
});

// ---- Salvataggio -----------------------------------------------
prova('hard reset: tutto alla base con 2 hoken', () => {
  Salvataggio.reset(false); Salvataggio.d.haken = 5; Salvataggio.compraPotenziamento('arco', 'affilatura');
  Salvataggio.hardReset();
  assert.equal(Salvataggio.hoken, SETTINGS.LOOP.STASH_HARD_RESET); assert.equal(Salvataggio.hoken, 2);
  assert.equal(Salvataggio.haken, 0); assert.deepEqual(Salvataggio.potenziamenti('arco'), []);
});
prova('stash: preleva, converti, rientro', () => {
  Salvataggio.reset(false);
  assert.equal(Salvataggio.hoken, SETTINGS.LOOP.STASH_INIZIALE);
  assert.equal(Salvataggio.preleva(99), false);
  assert.equal(Salvataggio.preleva(2), true);
  assert.equal(Salvataggio.hoken, 1);
  assert.equal(Salvataggio.converti(1), 15);
  assert.equal(Salvataggio.haken, 15);
  assert.equal(Salvataggio.convertitiOggi, 1);
  Salvataggio.aggiungiHoken(4);
  assert.equal(Salvataggio.hoken, 4);
});

// ---- LoopPartita -----------------------------------------------
const pos = (x = 0, z = 0) => ({ x, y: 1.8, z });
const attore = (x, z) => ({ vivo: true, posizione: pos(x, z), notifica(t) { this.nota = t; } });

function crea(ruolo, taglia, { iaTaglia = 2, rng } = {}) {
  SETTINGS.LOOP.IA_TAGLIA = iaTaglia;
  Salvataggio.reset(false);
  Salvataggio.preleva(Salvataggio.hoken);                              // stash a zero
  Salvataggio.aggiungiHoken(taglia);                                   // stash = taglia
  assert.equal(Salvataggio.preleva(taglia), true);                     // come fa game.js
  const locale = attore(0, 0), ia = attore(5, 5);
  const scena = { add() {}, remove() {} };
  const l = new LoopPartita({ ruolo, taglia, scena, mappa: null, locale, ia, rng });
  return { l, locale, ia };
}

prova('Hunter vince dopo 90s: bonus di fascia, raccolta, stash', () => {
  const { l, locale, ia } = crea('hunter', 3);       // fascia 2: +50%
  l.aggiorna(90);
  ia.vivo = false;
  l.aggiorna(0.1);
  assert.equal(l.fase, 'loot');
  assert.equal(l.drops[0].quantita, 3);              // 2 dell'IA + 1 di bonus
  locale.posizione = pos(5, 5);
  assert.equal(l.raccogli(locale), true);
  assert.equal(l.pila, 6);
  l.aggiorna(0.1);
  assert.equal(l.fase, 'finita');
  assert.equal(l.esito.vince, true);
  assert.equal(Salvataggio.hoken, 6);
});

prova('Hunter vince prima di 60s contro IA senza carico: niente drop minimo', () => {
  const { l, ia } = crea('hunter', 1, { iaTaglia: 0 });
  l.aggiorna(30); ia.vivo = false; l.aggiorna(0.1);
  assert.equal(l.fase, 'finita');
  assert.equal(Salvataggio.hoken, 1);                // rientra solo il suo
});

prova('Hunter vince dopo 60s contro IA senza carico: drop minimo, non raccolto → 5% moneta', () => {
  const { l, ia } = crea('hunter', 0, { iaTaglia: 0, rng: () => 0.97 });
  l.aggiorna(70); ia.vivo = false; l.aggiorna(0.1);
  assert.equal(l.drops[0].quantita, 1);
  l.aggiorna(SETTINGS.LOOP.TEMPO_LOOT + 1);
  assert.equal(l.fase, 'finita');
  assert.equal(Salvataggio.hoken, 1);                // 0.97 → va all'avversario del morto, cioè a chi vince
});

prova('Hunter a timer scaduto: penale di 1 hoken bruciato, perde', () => {
  const { l } = crea('hunter', 3);
  l.aggiorna(10, true);
  assert.equal(l.esito.vince, false);
  assert.equal(Salvataggio.hoken, 2);
});

prova('Hunter muore: perde tutto ciò che portava', () => {
  const { l, locale } = crea('hunter', 3);
  l.aggiorna(80); locale.vivo = false; l.aggiorna(0.1);
  assert.equal(l.esito.vince, false);
  assert.equal(Salvataggio.hoken, 0);
});

prova('Hunter lascia gli hoken a terra: visibili, un solo mucchio, recuperabili', () => {
  const { l, locale } = crea('hunter', 3);
  l.lasciaHoken(locale);
  assert.equal(l.pila, 0);
  assert.equal(l.dropProprio.nascosto, false);
  l.lasciaHoken(locale);                              // secondo tentativo: bloccato
  assert.equal(l.drops.length, 1);
  assert.equal(l.raccogli(locale), true);
  assert.equal(l.pila, 3);
});

prova('Eremita muore con hoken nascosti: tutti svaniti (rng 0.5)', () => {
  const { l, locale } = crea('hermit', 2, { rng: () => 0.5 });
  l.lasciaHoken(locale);
  assert.equal(l.dropProprio.nascosto, true);
  assert.equal(l.dropProprio.visibilePer('hunter'), false);
  locale.vivo = false; l.aggiorna(0.1);
  assert.equal(l.esito.vince, false);
  assert.equal(Salvataggio.hoken, 0);
});

prova('Eremita muore con hoken nascosti: 5% tornano (rng 0.92)', () => {
  const { l, locale } = crea('hermit', 2, { rng: () => 0.92 });
  l.lasciaHoken(locale);
  locale.vivo = false; l.aggiorna(0.1);
  assert.equal(Salvataggio.hoken, 2);
});

prova('Eremita uccide l\'Hunter IA, raccoglie e paga il pedaggio', () => {
  const { l, locale, ia } = crea('hermit', 0);
  l.aggiorna(100); ia.vivo = false; l.aggiorna(0.1);
  locale.posizione = pos(5, 5);
  assert.equal(l.raccogli(locale), true);
  l.aggiorna(0.1);
  assert.equal(l.fase, 'scelta');                    // raccolto il bottino: si sceglie, la partita non è ancora chiusa
  assert.equal(l.esito, null);
  l.scegli('esci');
  assert.equal(l.esito.vince, true);
  assert.equal(l.esito.continua, false);
  assert.equal(Salvataggio.hoken, 1);                // 2 raccolti − 1 di pedaggio
});

prova('Eremita uccide l’Hunter IA e sceglie di continuare: niente pedaggio, hoken in mano', () => {
  const { l, locale, ia } = crea('hermit', 1);
  ia.vivo = false; l.aggiorna(0.1);
  locale.posizione = pos(5, 5);
  l.raccogli(locale); l.aggiorna(0.1);
  assert.equal(l.fase, 'scelta');
  assert.equal(l.tassaUscita, 1);
  l.scegli('continua');
  assert.equal(l.esito.continua, true);
  assert.equal(l.esito.portati, 4);                  // 1 portato + 3 raccolti (bonus fascia), nessun pedaggio
  assert.equal(Salvataggio.hoken, 0);                // restano in mano, non rientrano nello stash
});

prova('Con hoken lasciati a terra il bottino raccolto chiude comunque il loot', () => {
  const { l, locale, ia } = crea('hermit', 2);
  l.lasciaHoken(locale);                             // propri hoken nascosti
  ia.vivo = false; l.aggiorna(0.1);
  locale.posizione = pos(5, 5);
  l.raccogli(locale); l.aggiorna(0.1);
  assert.equal(l.fase, 'scelta');                    // non aspetta i 120s
  l.scegli('esci');
  assert.equal(Salvataggio.hoken, 3);                // 2 propri tornati + 2 raccolti − 1 pedaggio
});

prova('Loot non raccolto: anche l’Eremita arriva alla scelta a tempo scaduto', () => {
  const { l, ia } = crea('hermit', 0, { rng: () => 0.5 });
  ia.vivo = false; l.aggiorna(0.1);
  l.aggiorna(SETTINGS.LOOP.TEMPO_LOOT + 1);
  assert.equal(l.fase, 'scelta');
});

prova('Eremita sopravvive al timer: vince senza pedaggio', () => {
  const { l } = crea('hermit', 2);
  l.aggiorna(10, true);
  assert.equal(l.esito.vince, true);
  assert.equal(Salvataggio.hoken, 2);
});

prova('Morte simultanea: nessun vincitore, carico perso', () => {
  const { l, locale, ia } = crea('hunter', 2);
  locale.vivo = false; ia.vivo = false; l.aggiorna(0.1);
  assert.equal(l.esito.titolo, 'NESSUN VINCITORE');
  assert.equal(Salvataggio.hoken, 0);
});

prova('Abbandono a partita in corso: hoken in mano persi', () => {
  const { l } = crea('hunter', 3);
  l.abbandona();
  assert.equal(l.fase, 'finita');
  assert.equal(Salvataggio.hoken, 0);
});

console.log(`\n${n} test superati`);
