// ============================================================
// HermitMimetista.js — Mimetismo dell'Eremita (potenziamento Mimetista)
//   4/5/6 scelgono la sagoma (cespuglio · roccia · ceppo) · X mimetizza / svela
//   • trasformazione: TEMPO secondi da fermo (se ti muovi si annulla)
//   • mimetizzato: lento (MOLT_VEL), niente corsa, niente trappole, passi muti, abbassato
//   • l'IA non ti vede né ti sente (da fermo); camminando ti sente solo da molto vicino
//   • l'indizio: con hoken in mano trapela un bagliore blu (raggio ∝ hoken). Lasciali (H) e sparisce
//   • qualsiasi danno ti svela; dopo COOLDOWN secondi puoi rimimetizzarti
// Stato sull'Hermit: mimetizzato, _mimFase ('no'|'trasforma'|'attiva'), _mimT, _prop, propScelto
// ============================================================

import { SETTINGS } from '../settings.js';
import { creaPropMimetico, aggiornaProp, rimuoviProp } from './MimetistaMesh.js';

const M = SETTINGS.POTENZIAMENTI.MIMETISTA;
export const PROPS = ['cespuglio', 'roccia', 'ceppo'];

/** Raggio entro cui l'IA nota il bagliore (0 = nessun bagliore: invisibile) */
export function raggioBagliore(h) {
  const n = h.hokenInMano ?? 0;
  return h.mimetizzato && n > 0 ? M.BAGLIORE_BASE + M.BAGLIORE_HOKEN * n : 0;
}

/** Un frame di mimetismo (da Hermit.aggiorna) */
export function aggiornaMimetismo(h, delta) {
  if (!h.ha('mimetista')) return;
  h._mimCooldown = Math.max(0, (h._mimCooldown ?? 0) - delta);
  const attivo = h.locale && h.input.locked;
  const { x, z } = h.input.leggiDirezione();
  h.inMovimento = attivo && (x !== 0 || z !== 0);

  if (attivo) {
    PROPS.forEach((p, i) => {
      if (h.input.premuto(`Digit${4 + i}`)) { h.propScelto = p; h.notifica(`Sagoma: ${p}`); }
    });
    if (h.input.premuto('KeyX')) {
      if (h._mimFase !== 'no') rompiMimetismo(h, 'Mimetismo annullato');
      else if (h._mimCooldown > 0) h.notifica('Non ancora: aspetta un attimo');
      else if (!h._aTerra || h._immobile > 0) h.notifica('Non puoi mimetizzarti ora');
      else { h._mimFase = 'trasforma'; h._mimT = 0; }
    }
  }

  if (h._mimFase === 'trasforma') {
    if (h.inMovimento) { h._mimFase = 'no'; h.notifica('Mimetismo interrotto: stai fermo'); return; }
    h._mimT += delta;
    if (h._mimT >= M.TEMPO) attiva(h);
  } else if (h._mimFase === 'attiva') {
    h.accovacciato = true;   // camera bassa (il toggle C non vale)
    const p = h.camera.position;
    aggiornaProp(h._prop, p.x, h._terreno(p.x, p.z), p.z, h.hokenInMano ?? 0, (h._mimClock = (h._mimClock ?? 0) + delta));
  }
}

function attiva(h) {
  h._mimFase = 'attiva';
  h.mimetizzato = true;
  h._prop = creaPropMimetico(h.scena, h.propScelto);
  h.moltMovimento = M.MOLT_VEL;
  h.corsaBloccata = true;
  h.accovacciato = true;
  h.notifica(`Mimetizzato: ${h.propScelto}`);
}

/** Svela l'Eremita (X, danno, morte, fine partita). `msg` vuoto = silenzioso */
export function rompiMimetismo(h, msg = '') {
  if (h._mimFase === 'no') return;
  if (h._prop) { rimuoviProp(h.scena, h._prop); h._prop = null; }
  if (h.mimetizzato) {   // ripristina il movimento normale
    h.mimetizzato = false; h.moltMovimento = 1; h.corsaBloccata = false; h.accovacciato = false;
    h._mimCooldown = M.COOLDOWN;
  }
  h._mimFase = 'no';
  h.inMovimento = false;
  if (msg) h.notifica(msg);
}

/** Testo HUD ('' se non c'entra) */
export function testoMimetismo(h) {
  if (h._mimFase === 'trasforma') return `Mi mimetizzo… ${Math.floor(Math.min(1, h._mimT / M.TEMPO) * 100)}% (stai fermo)`;
  if (h._mimFase !== 'attiva') return '';
  return raggioBagliore(h) > 0
    ? `Mimetizzato (${h.propScelto}) · ✨ gli hoken ti tradiscono: lasciali con H · X svela`
    : `Mimetizzato (${h.propScelto}) · invisibile · X svela`;
}
