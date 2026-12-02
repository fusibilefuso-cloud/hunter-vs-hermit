// ============================================================
// ConversioneHoken.js — Barra in alto a sinistra del menu + pannello di conversione
//
// montaBarraHoken(menuEl): bottone "Converti hoken" con a destra i contatori
// (hoken nello stash · haken). Il bottone apre il pannello a tutto schermo
// dove si convertono gli hoken in haken (tetto giornaliero a tasso pieno).
// Si usa solo dal menu principale, mai durante l'avvio di una partita.
// ============================================================

import { SETTINGS } from '../settings.js';
import { Salvataggio } from '../systems/loop/Salvataggio.js';
import { conversione } from '../systems/loop/RegoleLoop.js';

const L = SETTINGS.LOOP;

const STILE = `
  <style>
    .cv-barra { position:fixed; top:18px; left:18px; z-index:1; display:flex; align-items:center; gap:14px;
      font-family:'Courier New',monospace; font-size:.74rem; letter-spacing:.12em; }
    .cv-barra button, .cv-pannello button { border:1px solid rgba(255,210,74,.45); background:none; color:#ffe9a8;
      cursor:pointer; font-family:'Courier New',monospace; letter-spacing:.14em; text-transform:uppercase;
      padding:9px 16px; font-size:.68rem; transition:border-color .2s, background .2s; }
    .cv-barra button:hover, .cv-pannello button:hover:not(:disabled) { border-color:rgba(255,210,74,.95); background:rgba(255,210,74,.08); }
    .cv-hoken { color:#ffd24a; } .cv-haken { color:#9ad0ff; }
    .cv-velo { position:fixed; inset:0; background:#0a1208; z-index:5; display:flex; align-items:center; justify-content:center; }
    .cv-pannello { width:420px; max-width:calc(100vw - 32px); font-family:'Courier New',monospace; color:#c8d8b0;
      display:flex; flex-direction:column; align-items:center; gap:14px; }
    .cv-titolo { font-size:1.3rem; letter-spacing:.18em; color:#e0ecd0; }
    .cv-riga { display:flex; gap:28px; font-size:1rem; letter-spacing:.1em; }
    .cv-box { width:100%; border:1px solid rgba(180,210,140,.2); padding:16px 18px; display:flex;
      flex-direction:column; align-items:center; gap:10px; }
    .cv-step { display:flex; align-items:center; gap:14px; font-size:1.2rem; }
    .cv-step button { padding:4px 12px; font-size:1rem; }
    .cv-nota { font-size:.66rem; opacity:.55; text-align:center; line-height:1.6; }
    .cv-pannello button:disabled { opacity:.3; cursor:default; }
    .cv-reset { font-size:.58rem !important; opacity:.4; padding:5px 10px !important; border-color:rgba(180,210,140,.3) !important; color:#c8d8b0 !important; }
  </style>`;

/** Aggiunge la barra "Converti hoken" al menu (menuEl) */
export function montaBarraHoken(menuEl) {
  const barra = document.createElement('div');
  barra.className = 'cv-barra';
  barra.innerHTML = STILE + `
    <button data-az="apri">◈ Converti hoken</button>
    <span class="cv-hoken" data-r="hoken"></span>
    <span class="cv-haken" data-r="haken"></span>`;
  const aggiorna = () => {
    barra.querySelector('[data-r="hoken"]').textContent = `◈ ${Salvataggio.hoken} hoken`;
    barra.querySelector('[data-r="haken"]').textContent = `⬡ ${Salvataggio.haken} haken`;
  };
  aggiorna();
  barra.querySelector('[data-az="apri"]').addEventListener('click', () => {
    const velo = document.createElement('div');
    velo.className = 'cv-velo';
    velo.appendChild(creaPannelloConversione({
      onCambio: aggiorna,
      onChiudi: () => velo.remove(),
    }));
    menuEl.appendChild(velo);
  });
  menuEl.appendChild(barra);
}

function creaPannelloConversione({ onChiudi, onCambio }) {
  const el = document.createElement('div');
  el.className = 'cv-pannello';
  let n = 1;

  const disegna = () => {
    const stash = Salvataggio.hoken;
    n = Math.max(stash ? 1 : 0, Math.min(n, stash));
    const haken = n ? conversione(n, Salvataggio.convertitiOggi) : 0;
    el.innerHTML = STILE + `
      <div class="cv-titolo">CONVERTI HOKEN</div>
      <div class="cv-riga">
        <span class="cv-hoken">◈ <b>${stash}</b> hoken</span>
        <span class="cv-haken">⬡ <b>${Salvataggio.haken}</b> haken</span>
      </div>
      <div class="cv-box">
        <div class="cv-step">
          <button data-az="meno" ${n <= 1 ? 'disabled' : ''}>−</button>
          <span>${n}</span>
          <button data-az="piu" ${n >= stash ? 'disabled' : ''}>+</button>
          <button data-az="converti" ${stash ? '' : 'disabled'}>Converti → ${haken} haken</button>
        </div>
        <div class="cv-nota">Oggi a tasso pieno (1 → ${L.CONVERSIONE}): ${Salvataggio.convertitiOggi}/${L.TETTO_GIORNO} hoken,
          poi 1 → ${L.CONVERSIONE_ECCESSO}.<br>Gli hoken convertiti non tornano indietro.</div>
      </div>
      <button data-az="indietro">← Indietro</button>
      <button class="cv-reset" data-az="reset">Azzera salvataggio</button>`;
  };
  disegna();

  const chiudi = () => { document.removeEventListener('keydown', suTasto); onChiudi(); };
  const suTasto = e => { if (e.code === 'Escape') { e.preventDefault(); chiudi(); } };
  document.addEventListener('keydown', suTasto);   // vive finché il pannello è aperto

  el.addEventListener('click', e => {
    switch (e.target.closest('[data-az]')?.dataset.az) {
      case 'meno': n--; break;
      case 'piu': n++; break;
      case 'converti': if (Salvataggio.converti(n) === null) return; onCambio(); break;
      case 'reset': Salvataggio.reset(); onCambio(); break;
      case 'indietro': return chiudi();
      default: return;
    }
    disegna();
  });
  return el;
}
