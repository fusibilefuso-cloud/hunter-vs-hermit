// ============================================================
// TrapTrigger.js — Innesco ed effetti delle trappole dell'Hermit
//   mina         — esplode per prossimità
//   bomba_albero — esplode e abbatte l'albero addosso al bersaglio
//   tagliola     — danno + immobilizza
// Le esplosioni (mina, bomba) innescano a catena le trappole esplosive vicine.
// Trappola rinforzata: danno e raggio maggiorati.
// ============================================================

import { SETTINGS } from '../settings.js';
import { eCreata } from './creazionista/Ricette.js';
import { aggiornaCreata } from './creazionista/EffettiCreati.js';

const H = SETTINGS.HERMIT;

// Parametri di una trappola: raggio di innesco, raggio d'esplosione, danno
function parametri(t) {
  const mr = t.rinforzata ? H.RINFORZO.MOLT_RAGGIO : 1;
  const md = t.rinforzata ? H.RINFORZO.MOLT_DANNO : 1;
  switch (t.tipo) {
    case 'mina':
      return { trigger: H.MINA.RAGGIO_ESPLOSIONE * mr, blast: H.MINA.RAGGIO_ESPLOSIONE * mr,
               danno: Math.round(H.MINA.DANNO * md), nome: 'Mina' };
    case 'bomba_albero':
      return { trigger: H.BOMBA_ALBERO.RAGGIO_TRIGGER * mr, blast: H.BOMBA_ALBERO.RAGGIO_ESPLOSIONE * mr,
               danno: Math.round(H.BOMBA_ALBERO.DANNO * md), nome: 'Bomba albero' };
    default:
      return { trigger: H.TAGLIOLA.RAGGIO_TRIGGER * mr, blast: H.TAGLIOLA.RAGGIO_TRIGGER * mr,
               danno: Math.round(H.TAGLIOLA.DANNO * md), nome: 'Tagliola' };
  }
}

// Centro di innesco: per la bomba è il tronco, altrimenti la trappola
function centro(t) {
  return t.tipo === 'bomba_albero' ? (t.albero?.gruppo.position ?? t.posizione) : t.posizione;
}

const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/**
 * @param {TrapSystem} sys
 * @returns {string} messaggio se il bersaglio è stato colpito
 */
export function verificaTrigger(sys, hunter, dt) {
  let messaggio = '';
  for (let i = sys.trappole.length - 1; i >= 0; i--) {
    const t = sys.trappole[i];
    if (!t.attiva) continue;
    t.aggiornaPostura();
    if (eCreata(t.tipo)) { messaggio = aggiornaCreata(sys, i, hunter, dt) || messaggio; continue; }   // Creazionista

    // Miccia della reazione a catena
    if (t.miccia != null) {
      t.miccia -= dt;
      if (t.miccia <= 0) messaggio = detona(sys, i, hunter, true) || messaggio;
      continue;
    }
    if (!hunter?.vivo) continue;
    const p = parametri(t);
    if (dist2(hunter.posizione, centro(t)) <= p.trigger ** 2)
      messaggio = detona(sys, i, hunter, false) || messaggio;
  }
  return messaggio;
}

export function detona(sys, i, hunter, daCatena) {
  if (eCreata(sys.trappole[i].tipo)) { sys._rimuoviTrappola(i); return ''; }   // il fuoco distrugge le trappole create
  const t = sys.trappole[i];
  const p = parametri(t);
  const c = centro(t);
  let msg = '';

  sys._minimap?.trappolaInnescata(t, t.posizione);

  // Colpisce se il bersaglio è nel raggio (in catena: raggio d'esplosione)
  const colpito = hunter?.vivo && dist2(hunter.posizione, c) <= (daCatena ? p.blast : p.trigger) ** 2;
  if (colpito) {
    hunter.subiDanno(p.danno, 'trappola');
    if (t.tipo === 'tagliola') hunter.immobilizza?.(H.TAGLIOLA.IMMOBILE);
    msg = `${p.nome}${daCatena ? ' (a catena)' : ''}! (-${p.danno})`;
  }

  // La bomba abbatte l'albero verso il bersaglio
  if (t.tipo === 'bomba_albero' && t.albero?.inPiedi && hunter) {
    const d = new THREE.Vector3(hunter.posizione.x - c.x, 0, hunter.posizione.z - c.z);
    if (d.lengthSq() < 1e-6) d.set(1, 0, 0);
    t.albero.abbatti(d.normalize());
  }

  // Reazione a catena sulle trappole esplosive vicine
  if (t.tipo !== 'tagliola') {
    for (const altra of sys.trappole) {
      if (altra === t || !altra.attiva || altra.miccia != null || altra.tipo === 'tagliola' || eCreata(altra.tipo)) continue;
      if (dist2(altra.posizione, t.posizione) <= H.CATENA.RAGGIO ** 2) altra.miccia = H.CATENA.RITARDO;
    }
  }
  sys._rimuoviTrappola(i);
  return msg;
}
