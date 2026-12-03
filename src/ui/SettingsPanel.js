// ============================================================
// SettingsPanel.js — Pannello impostazioni (usato da Menu e PauseMenu)
// creaPannello({ onChiudi }) → elemento DOM da inserire in un overlay.
// Legge/scrive tutto tramite Impostazioni (le modifiche sono immediate).
// Esc o "Indietro" chiudono il pannello.
// ============================================================

import { Impostazioni } from '../systems/Impostazioni.js';

const STILE = `
  <style>
    .im-pannello {
      width:420px; max-width:calc(100vw - 32px); font-family:'Courier New',monospace; color:#c8d8b0;
      display:flex; flex-direction:column;
    }
    .im-titolo { font-size:1.3rem; letter-spacing:.18em; color:#e0ecd0; text-align:center; margin-bottom:28px; }
    .im-riga {
      display:flex; align-items:center; justify-content:space-between; gap:16px;
      border:1px solid rgba(180,210,140,.2); padding:14px 16px; margin-bottom:10px; cursor:pointer;
      transition:border-color .2s, background .2s;
    }
    .im-riga:hover { border-color:rgba(180,210,140,.6); background:rgba(180,210,140,.04); }
    .im-nome { font-size:.8rem; letter-spacing:.1em; text-transform:uppercase; }
    .im-desc { font-size:.62rem; opacity:.45; margin-top:4px; letter-spacing:.04em; line-height:1.5; text-transform:none; }
    .im-riga input[type=checkbox] { width:20px; height:20px; accent-color:#9fc46a; cursor:pointer; flex:none; }
    .im-riga input[type=range] { width:150px; accent-color:#9fc46a; cursor:pointer; }
    .im-valore { font-size:.75rem; min-width:42px; text-align:right; }
    .im-riga.im-spento { opacity:.45; }
    .im-indietro {
      margin-top:14px; align-self:center; border:1px solid rgba(180,210,140,.4); padding:11px 30px;
      background:none; font-family:'Courier New',monospace; font-size:.78rem; letter-spacing:.16em;
      color:#c8d8b0; cursor:pointer; text-transform:uppercase; transition:border-color .2s, background .2s;
    }
    .im-indietro:hover, .im-indietro:focus-visible { border-color:rgba(180,210,140,.95); background:rgba(180,210,140,.08); outline:none; }
  </style>`;

export function creaPannello({ onChiudi }) {
  const el = document.createElement('div');
  el.className = 'im-pannello';
  el.innerHTML = STILE + `
    <div class="im-titolo">IMPOSTAZIONI</div>
    <label class="im-riga">
      <span><div class="im-nome">Disattiva audio</div><div class="im-desc">Silenzia pioggia, passi e ogni altro suono</div></span>
      <input type="checkbox" data-k="audioDisattivo">
    </label>
    <div class="im-riga" data-riga="volume">
      <span><div class="im-nome">Volume audio</div><div class="im-desc">Livello complessivo</div></span>
      <input type="range" min="0" max="100" step="1" data-k="volume">
      <span class="im-valore"></span>
    </div>
    <label class="im-riga">
      <span><div class="im-nome">Modalità giorno</div><div class="im-desc">Niente nebbia, cielo e luce chiari</div></span>
      <input type="checkbox" data-k="giorno">
    </label>
    <label class="im-riga">
      <span><div class="im-nome">Neve</div><div class="im-desc">Fiocchi che cadono attorno a te</div></span>
      <input type="checkbox" data-k="neve">
    </label>
    <button class="im-indietro">← Indietro</button>`;

  const cbMuto   = el.querySelector('[data-k="audioDisattivo"]');
  const cbGiorno = el.querySelector('[data-k="giorno"]');
  const cbNeve   = el.querySelector('[data-k="neve"]');
  const slider   = el.querySelector('[data-k="volume"]');
  const rigaVol  = el.querySelector('[data-riga="volume"]');
  const valore   = el.querySelector('.im-valore');

  const mostra = () => {
    cbMuto.checked = Impostazioni.audioDisattivo;
    cbGiorno.checked = Impostazioni.giorno;
    cbNeve.checked = Impostazioni.neve;
    slider.value = Math.round(Impostazioni.volume * 100);
    valore.textContent = `${slider.value}%`;
    rigaVol.classList.toggle('im-spento', Impostazioni.audioDisattivo);
  };
  mostra();

  cbMuto.addEventListener('change', () => { Impostazioni.imposta('audioDisattivo', cbMuto.checked); mostra(); });
  cbGiorno.addEventListener('change', () => Impostazioni.imposta('giorno', cbGiorno.checked));
  cbNeve.addEventListener('change', () => Impostazioni.imposta('neve', cbNeve.checked));
  slider.addEventListener('input', () => { Impostazioni.imposta('volume', slider.value / 100); mostra(); });
  slider.addEventListener('change', () => Impostazioni.anteprimaVolume()); // suono di prova al rilascio

  // Esc chiude; il listener vive finché il pannello è nel DOM
  const suTasto = e => { if (e.code === 'Escape') { e.preventDefault(); chiudi(); } };
  const chiudi = () => { document.removeEventListener('keydown', suTasto); onChiudi(); };
  document.addEventListener('keydown', suTasto);
  el.querySelector('.im-indietro').addEventListener('click', chiudi);

  setTimeout(() => el.querySelector('.im-indietro')?.focus(), 0);
  return el;
}
