// Verifica che ogni modulo di src/ si carichi (import/export coerenti) con stub del browser. node tools/test/link-moduli.mjs
import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const P = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : P), apply: () => P, construct: () => P });
globalThis.THREE = P; globalThis.window = P; globalThis.document = P;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const src = resolve(import.meta.dirname, '../../src');
const elenca = (d, r = []) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? elenca(p, r) : f.endsWith('.js') && r.push(p); } return r; };
const file = elenca(src).filter(f => !f.endsWith('game.js') && !f.endsWith('three-global.js'));
let ko = 0;
for (const f of file) {
  try { await import(pathToFileURL(f).href); }
  catch (e) { ko++; console.log('FAIL', f.slice(src.length + 1), '—', e.message.split('\n')[0]); }
}
if (ko) process.exit(1);
console.log(`\n${file.length} moduli caricati OK`);
