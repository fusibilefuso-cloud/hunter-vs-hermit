// ============================================================
// PauseMenu.js — Menu di pausa (ESC) e schermata di fine partita
// Permette di riprendere o uscire tornando alla selezione ruolo
// ============================================================

import { creaPannello } from './SettingsPanel.js';

const STILE = `
  <style>
    .pm-overlay {
      position:fixed; inset:0; background:rgba(6,12,5,.82);
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      font-family:'Courier New',monospace; color:#c8d8b0; z-index:60;
      pointer-events:all; backdrop-filter:blur(2px);
    }
    .pm-titolo { font-size:clamp(1.4rem,3.5vw,2.4rem); letter-spacing:.18em; color:#e0ecd0; margin-bottom:6px; }
    .pm-sub { font-size:.72rem; letter-spacing:.22em; opacity:.45; text-transform:uppercase; margin-bottom:40px; }
    .pm-btn {
      width:320px; max-width:calc(100vw - 32px); margin-bottom:12px;
      border:1px solid rgba(180,210,140,.3); padding:13px 20px; background:none;
      font-family:'Courier New',monospace; font-size:.8rem; letter-spacing:.16em;
      color:#c8d8b0; cursor:pointer; text-transform:uppercase;
      transition:border-color .2s, background .2s;
    }
    .pm-btn:hover, .pm-btn:focus-visible { border-color:rgba(180,210,140,.9); background:rgba(180,210,140,.08); outline:none; }
    .pm-btn.pm-esci { border-color:rgba(220,140,110,.35); color:#e0b8a8; }
    .pm-btn.pm-esci:hover { border-color:rgba(220,140,110,.9); background:rgba(220,140,110,.08); }
    .pm-conferma { display:none; flex-direction:column; align-items:center; margin-top:8px; }
    .pm-conferma.vis { display:flex; }
    .pm-conferma-testo { font-size:.72rem; opacity:.6; letter-spacing:.08em; margin-bottom:14px; text-align:center; }
    .pm-riga { display:flex; gap:12px; }
    .pm-riga .pm-btn { width:154px; }
  </style>`;

export class PauseMenu {
  /**
   * @param {Object} callback
   * @param {Function} callback.onRiprendi — richiesto PointerLock per tornare in gioco
   * @param {Function} callback.onEsci     — uscita verso la selezione ruolo
   */
  constructor({ onRiprendi, onEsci }) {
    this.onRiprendi = onRiprendi;
    this.onEsci     = onEsci;
    this.el = null;
  }

  get visibile() { return this.el !== null; }

  // Menu di pausa: Riprendi / Torna alla selezione (con conferma)
  mostraPausa() {
    if (this.el) return;
    this._crea(`
      <div class="pm-titolo">PAUSA</div>
      <div class="pm-sub">Partita sospesa</div>
      <button class="pm-btn" data-az="riprendi">▶ Riprendi</button>
      <button class="pm-btn" data-az="impostazioni">⚙ Impostazioni</button>
      <button class="pm-btn pm-esci" data-az="chiedi">⟵ Torna alla selezione</button>
      <div class="pm-conferma">
        <div class="pm-conferma-testo">Abbandonare la partita?<br>I progressi andranno persi.</div>
        <div class="pm-riga">
          <button class="pm-btn pm-esci" data-az="esci">Sì, esci</button>
          <button class="pm-btn" data-az="annulla">Annulla</button>
        </div>
      </div>`);
    this.el.querySelector('[data-az="riprendi"]').focus();
  }

  // Schermata di fine partita: solo ritorno alla selezione
  mostraFine(vincitore) {
    this.nascondi();
    const nome = vincitore === 'hunter' ? '⦿ HUNTER' : '⬟ HERMIT';
    this._crea(`
      <div class="pm-titolo">${nome} VINCE</div>
      <div class="pm-sub">Partita terminata</div>
      <button class="pm-btn" data-az="esci">⟵ Torna alla selezione</button>`);
  }

  // Esito di una partita con il loop hoken: titolo, sottotitolo e righe di resoconto
  mostraRisultato({ titolo, sub, righe }) {
    this.nascondi();
    this._crea(`
      <div class="pm-titolo">${titolo}</div>
      <div class="pm-sub">${sub}</div>
      <div style="margin-bottom:32px;font-size:.8rem;line-height:1.9;letter-spacing:.06em;text-align:center">${righe.join('<br>')}</div>
      <button class="pm-btn" data-az="esci">⟵ Torna alla selezione</button>`);
  }

  // Scelta dell'Eremita dopo il bottino: resta nella lobby o esci (con pedaggio). cb('continua'|'esci')
  mostraScelta({ pila, tassa }, cb) {
    this.nascondi();
    this._cbScelta = cb;
    this._crea(`
      <div class="pm-titolo">HERMIT VINCE</div>
      <div class="pm-sub">Hai ${pila} hoken in mano</div>
      <button class="pm-btn" data-az="continua">▶ Continua (nuovo Hunter)</button>
      <button class="pm-btn pm-esci" data-az="lascia">⟵ Esci dalla lobby${tassa ? ` (pedaggio −${tassa})` : ''}</button>`);
    this.el.querySelector('[data-az="continua"]').focus();
  }

  nascondi() {
    this.el?.remove();
    this.el = null;
  }

  _crea(html) {
    this.el = document.createElement('div');
    this.el.className = 'pm-overlay';
    this.el.innerHTML = STILE + '<div class="pm-main" style="display:contents">' + html + '</div>';
    this.el.addEventListener('click', e => this._onClick(e));
    document.body.appendChild(this.el);
  }

  // Sostituisce temporaneamente il menu con il pannello impostazioni
  _apriImpostazioni() {
    const overlay = this.el, main = overlay?.querySelector('.pm-main');
    if (!main) return;
    main.style.display = 'none';
    const pannello = creaPannello({
      onChiudi: () => {
        pannello.remove();
        if (!overlay.isConnected) return;
        main.style.display = 'contents';
        overlay.querySelector('[data-az="impostazioni"]')?.focus();
      },
    });
    overlay.appendChild(pannello);
  }

  _onClick(e) {
    const az = e.target.closest('[data-az]')?.dataset.az;
    const conferma = this.el?.querySelector('.pm-conferma');
    switch (az) {
      case 'riprendi': this.onRiprendi(); break;
      case 'impostazioni': this._apriImpostazioni(); break;
      case 'chiedi':   conferma?.classList.add('vis'); break;
      case 'annulla':  conferma?.classList.remove('vis'); break;
      case 'esci':     this.nascondi(); this.onEsci(); break;
      case 'continua': case 'lascia': { const cb = this._cbScelta; this._cbScelta = null; this.nascondi(); cb?.(az === 'continua' ? 'continua' : 'esci'); break; }
    }
  }
}
