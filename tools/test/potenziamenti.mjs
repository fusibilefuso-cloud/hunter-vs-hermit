// Test headless dei potenziamenti (catalogo, acquisto, perdita, affilatura): node tools/test/potenziamenti.mjs
import assert from 'node:assert/strict';
globalThis.THREE = {};
const { Salvataggio } = await import('../../src/systems/loop/Salvataggio.js');
const C = await import('../../src/systems/potenziamenti/Catalogo.js');
const { SETTINGS } = await import('../../src/settings.js');
const { avviaAffilatura, aggiornaAffilatura, progressoAffilatura } = await import('../../src/entities/HunterAffilatura.js');

let n = 0;
const prova = (nome, fn) => { fn(); n++; console.log('  ok —', nome); };
const MAX = SETTINGS.HUNTER.ACCETTA.AFFILATURA_MAX;

prova('costo progressivo 1,2,3 e ramo completo', () => {
  assert.deepEqual([0, 1, 2, 3].map(C.costoProssimo), [1, 2, 3, null]);
});
prova('ramoDi', () => {
  assert.equal(C.ramoDi('hermit', 'trappole'), 'eremita');
  assert.equal(C.ramoDi('hunter', 'accetta'), 'accetta');
  assert.equal(C.ramoDi('hunter', 'arco'), 'arco');
});
prova('acquisto: il primo costa 1, il secondo 2, ordine libero', () => {
  Salvataggio.reset(false); Salvataggio.d.hoken = 10;
  assert.equal(Salvataggio.compraPotenziamento('arco', 'passoSilenzioso').costo, 1);
  assert.equal(Salvataggio.hoken, 9);
  assert.equal(Salvataggio.compraPotenziamento('accetta', 'affilatura').costo, 1); // altro ramo: riparte da 1
  assert.equal(Salvataggio.compraPotenziamento('arco', 'passoSilenzioso').ok, false); // già preso
});
prova('non acquistabile: non pronto, hoken insufficienti, sconosciuto', () => {
  Salvataggio.reset(false); Salvataggio.d.hoken = 1;
  const voce = C.trova('arco', 'vistaFalco'); voce.pronto = false;   // simula un potenziamento non ancora disponibile
  assert.equal(Salvataggio.compraPotenziamento('arco', 'vistaFalco').ok, false);
  voce.pronto = true;
  assert.equal(Salvataggio.hoken, 1);
  Salvataggio.compraPotenziamento('eremita', 'mimetista');           // primo: 1 hoken → stash 0
  assert.equal(Salvataggio.hoken, 0);
  assert.equal(Salvataggio.compraPotenziamento('eremita', 'tradizionale').ok, false); // il secondo costerebbe 2
  assert.equal(Salvataggio.compraPotenziamento('eremita', 'xxx').ok, false);
  assert.equal(Salvataggio.hoken, 0);
});
prova('rimozione: rende gli hoken pagati per quel potenziamento (anche fuori ordine)', () => {
  Salvataggio.reset(false); Salvataggio.d.hoken = 10;
  Salvataggio.compraPotenziamento('eremita', 'tradizionale');   // 1
  Salvataggio.compraPotenziamento('eremita', 'creazionista');   // 2
  Salvataggio.compraPotenziamento('eremita', 'mimetista');      // 3
  assert.equal(Salvataggio.hoken, 4);
  assert.equal(Salvataggio.costoPagato('eremita', 'creazionista'), 2);
  assert.deepEqual(Salvataggio.rimuoviPotenziamento('eremita', 'creazionista'), { ok: true, rimborso: 2 });
  assert.equal(Salvataggio.hoken, 6);
  assert.deepEqual(Salvataggio.potenziamenti('eremita'), ['tradizionale', 'mimetista']);
  assert.equal(Salvataggio.rimuoviPotenziamento('eremita', 'mimetista').rimborso, 3);   // paga ancora il suo 3
  assert.equal(Salvataggio.rimuoviPotenziamento('eremita', 'tradizionale').rimborso, 1);
  assert.equal(Salvataggio.hoken, 10);                                                   // tutto recuperato
  assert.equal(Salvataggio.rimuoviPotenziamento('eremita', 'tradizionale').ok, false);
  assert.equal(Salvataggio.compraPotenziamento('eremita', 'tradizionale').costo, 1);     // si riparte da 1
});
prova('morte: il ramo perde tutto, gli altri restano', () => {
  Salvataggio.reset(false); Salvataggio.d.hoken = 10;
  Salvataggio.compraPotenziamento('arco', 'passoSilenzioso');
  Salvataggio.compraPotenziamento('accetta', 'affilatura');
  assert.equal(Salvataggio.perdiPotenziamenti('arco'), 1);
  assert.deepEqual(Salvataggio.potenziamenti('arco'), []);
  assert.deepEqual(Salvataggio.potenziamenti('accetta'), ['affilatura']);
});

// ---- Affilatura ----
const falso = (pot) => {
  const inv = { tipoSelezionato: 'pietra', n: 1, conta() { return this.n; }, rimuovi() { this.n--; } };
  return { affilatura: 20, accettaInMano: true, inventario: inv, input: { tasti: { f: true } },
    ha: id => pot.includes(id), ultimaAzione: '', _affilando: null };
};
prova('affilatura base: 3s tenuto → +40%', () => {
  const h = falso([]); avviaAffilatura(h);
  assert.equal(aggiornaAffilatura(h, 2.9), true);
  assert.ok(progressoAffilatura(h) > 0.9);
  aggiornaAffilatura(h, 0.2);
  assert.equal(h.affilatura, 60); assert.equal(h.inventario.n, 0); assert.equal(h._affilando, null);
});
prova('affilatura potenziata: 1s → 100%', () => {
  const h = falso(['affilatura']); avviaAffilatura(h);
  aggiornaAffilatura(h, 1.05);
  assert.equal(h.affilatura, MAX);
});
prova('affilatura annullata rilasciando F: nessuna pietra consumata', () => {
  const h = falso(['affilatura']); avviaAffilatura(h);
  aggiornaAffilatura(h, 0.5);
  h.input.tasti.f = false;
  assert.equal(aggiornaAffilatura(h, 0.1), false);
  assert.equal(h._affilando, null); assert.equal(h.inventario.n, 1); assert.equal(h.affilatura, 20);
});
prova('già affilata: non parte', () => {
  const h = falso([]); h.affilatura = MAX; avviaAffilatura(h);
  assert.equal(h._affilando, null);
});
console.log(`\n${n} test OK`);
