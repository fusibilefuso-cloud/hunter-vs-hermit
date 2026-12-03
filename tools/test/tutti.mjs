// Controllo pre-push: node tools/test/tutti.mjs  (npm test)
// 1) sintassi di ogni .js  2) import relativi esistenti  3) versione index.html aggiornata
// 4) tutti i test headless  5) file sorgente oltre 200 righe (solo avviso)
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const radice = resolve(import.meta.dirname, '../..');
const fallimenti = [], avvisi = [];
const elenca = (d, ris = []) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    statSync(p).isDirectory() ? elenca(p, ris) : f.endsWith('.js') && ris.push(p);
  }
  return ris;
};
const rel = p => p.slice(radice.length + 1).split(String.fromCharCode(92)).join('/');
const sorgenti = elenca(join(radice, 'src'));

// 1 + 2 + 5
for (const f of sorgenti) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) fallimenti.push(`sintassi ${rel(f)}: ${r.stderr.split('\n').find(l => /Error/.test(l))}`);
  const testo = readFileSync(f, 'utf8');
  for (const m of testo.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
    if (!existsSync(resolve(dirname(f), m[1]))) fallimenti.push(`import mancante in ${rel(f)}: ${m[1]}`);
  }
  if (testo.split('\n').length > 200) avvisi.push(`${rel(f)} supera 200 righe`);
}
console.log(`sintassi + import: ${sorgenti.length} file controllati`);

// 3: versione cambiata rispetto all'ultimo commit
const ver = t => t.match(/game\.js\?v=([\d.]+)/)?.[1];
const attuale = ver(readFileSync(join(radice, 'index.html'), 'utf8'));
let precedente = null;
try { precedente = ver(execFileSync('git', ['show', 'HEAD:index.html'], { cwd: radice, encoding: 'utf8' })); } catch {}
console.log(`versione index.html: ${attuale} (ultimo commit: ${precedente ?? 'n/d'})`);
if (!attuale) fallimenti.push('index.html senza ?v=X.Y');
else if (attuale === precedente) fallimenti.push(`versione index.html non aggiornata (${attuale}): cache busting`);

// 4
const test = readdirSync(import.meta.dirname).filter(f => f.endsWith('.mjs') && f !== 'tutti.mjs').sort();
for (const t of test) {
  const r = spawnSync(process.execPath, [join(import.meta.dirname, t)], { encoding: 'utf8' });
  const riga = (r.stdout.trim().split('\n').pop() || '').trim();
  console.log(`${r.status === 0 ? 'OK  ' : 'FAIL'} ${t} — ${riga}`);
  if (r.status !== 0) fallimenti.push(`test ${t}:\n${(r.stderr || r.stdout).split('\n').slice(0, 8).join('\n')}`);
}

avvisi.forEach(a => console.log('avviso:', a));
if (fallimenti.length) { console.log('\nFALLITO:\n- ' + fallimenti.join('\n- ')); process.exit(1); }
console.log('\nTutto a posto: puoi fare il push.');
