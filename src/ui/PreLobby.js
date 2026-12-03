// ============================================================
// PreLobby.js — Ultimo passo prima della partita (slice offline)
// Sceglie quanti hoken portare in partita (fascia di taglia).
// La conversione hoken → haken NON è qui: sta nel menu principale
// (ui/ConversioneHoken.js), mai durante l'avvio di una partita.
// mostra() → Promise<{ taglia }> oppure null se si torna indietro.
// Il prelievo dallo stash lo fa game.js (_creaLoop).
// ============================================================

import { SETTINGS } from '../settings.js';
import { Salvataggio } from '../systems/loop/Salvataggio.js';
import { fascia } from '../systems/loop/RegoleLoop.js';
import { ramoDi } from '../systems/potenziamenti/Catalogo.js';
import { STILE_POT, htmlPotenziamenti, compraDaClick, rimuoviDaClick } from './PannelloPotenziamenti.js';

const L = SETTINGS.LOOP;

const STILE = `
  <style>
    #pl { position:fixed; inset:0; background:#0a1208; z-index:100; display:flex; flex-direction:column;
      align-items:center; justify-content:center; font-family:'Courier New',monospace; color:#c8d8b0; gap:14px; }
    #pl h1 { font-size:clamp(1.4rem,3.5vw,2.2rem); letter-spacing:.18em; color:#e0ecd0; margin:0; }
    #pl .pl-sub { font-size:.7rem; letter-spacing:.2em; opacity:.45; text-transform:uppercase; margin-bottom:10px; }
    #pl .pl-hoken { color:#ffd24a; font-size:1rem; letter-spacing:.1em; }
    #pl .pl-box { width:420px; max-width:calc(100vw - 32px); border:1px solid rgba(180,210,140,.2);
      padding:14px 18px; display:flex; flex-direction:column; align-items:center; gap:8px; }
    #pl .pl-tit { font-size:.68rem; letter-spacing:.2em; opacity:.5; text-transform:uppercase; }
    #pl .pl-step { display:flex; align-items:center; gap:14px; font-size:1.2rem; }
    #pl .pl-nota { font-size:.66rem; opacity:.55; text-align:center; line-height:1.6; }
    #pl button { border:1px solid rgba(180,210,140,.35); background:none; color:#c8d8b0; cursor:pointer;
      font-family:'Courier New',monospace; letter-spacing:.14em; text-transform:uppercase; padding:8px 16px;
      font-size:.74rem; transition:border-color .2s, background .2s; }
    #pl button:hover:not(:disabled) { border-color:rgba(180,210,140,.95); background:rgba(180,210,140,.08); }
    #pl button:disabled { opacity:.3; cursor:default; }
    #pl .pl-step button { padding:4px 12px; font-size:1rem; }
    #pl #pl-entra { padding:13px 44px; font-size:.82rem; border-color:rgba(255,210,74,.6); color:#ffe9a8; }
    #pl .pl-hard { border-color:rgba(220,90,80,.5); color:#e8a49c; }
    #pl .pl-azioni { display:flex; gap:14px; margin-top:6px; }
    #pl { overflow-y:auto; justify-content:flex-start; padding:24px 0; }
    ${STILE_POT}
  </style>`;

export class PreLobby {
  constructor(ruolo, opzione) {
    this.ruolo = ruolo;
    this.ramo = ramoDi(ruolo, opzione);   // ramo dei potenziamenti (arco/accetta/eremita)
    this.msgPot = '';
    this.porta = 0;      // hoken da portare in partita (selezione)
  }

  mostra() {
    return new Promise(risolvi => {
      this.risolvi = risolvi;
      this.el = document.createElement('div');
      this.el.id = 'pl';
      document.body.appendChild(this.el);
      this.porta = Math.min(Salvataggio.hoken, 2);
      this.el.onclick = e => this._click(e.target.closest('[data-az]')?.dataset.az);
      this._disegna();
    });
  }

  _disegna() {
    const stash = Salvataggio.hoken, max = Math.min(stash, L.PORTA_MAX);
    this.porta = Math.min(this.porta, max);
    const f = fascia(this.porta), bonus = Math.round(f * L.BONUS_FASCIA * 100);
    this.el.innerHTML = `${STILE}
      <h1>PRE-LOBBY</h1>
      <div class="pl-sub">${this.ruolo === 'hunter' ? '⦿ Hunter' : '⬟ Hermit'} — gli hoken che non porti restano al sicuro</div>
      <div class="pl-hoken">◈ Stash: <b>${stash}</b> hoken</div>
      <div class="pl-box">
        <div class="pl-tit">Hoken da portare in partita</div>
        <div class="pl-step">
          <button data-az="porta-" ${this.porta <= 0 ? 'disabled' : ''}>−</button>
          <span class="pl-hoken">◈ ${this.porta}</span>
          <button data-az="porta+" ${this.porta >= max ? 'disabled' : ''}>+</button>
        </div>
        <div class="pl-nota">Fascia ${f}${bonus ? ` — chi vince guadagna +${bonus}% sulla vincita` : ' — nessun bonus, nessun rischio'}.<br>
        Se muori li perdi: li prende l'avversario. Max ${L.PORTA_MAX}.</div>
      </div>
      <div class="pl-box">${htmlPotenziamenti(this.ramo, this.msgPot)}</div>
      <div class="pl-azioni">
        <button data-az="indietro">← Indietro</button>
        <button data-az="hard-reset" class="pl-hard">Hard reset</button>
        <button id="pl-entra" data-az="entra">Entra →</button>
      </div>`;
  }

  _click(az) {
    if (az?.startsWith('rimuovi:')) { this.msgPot = rimuoviDaClick(this.ramo, az); return this._disegna(); }
    if (az?.startsWith('pot:')) { this.msgPot = compraDaClick(this.ramo, az); return this._disegna(); }
    if (az === 'hard-reset') {
      if (!confirm(`HARD RESET: azzera hoken, haken e potenziamenti e ricomincia con ${L.STASH_HARD_RESET} hoken. Continuare?`)) return;
      Salvataggio.hardReset();
      this.msgPot = 'Reset completato';
      this.porta = Math.min(Salvataggio.hoken, 2);
      return this._disegna();
    }
    switch (az) {
      case 'porta-': this.porta--; break;
      case 'porta+': this.porta++; break;
      case 'indietro': return this._chiudi(null);
      case 'entra': return this._chiudi({ taglia: this.porta });
      default: return;
    }
    this._disegna();
  }

  _chiudi(risultato) {
    this.el.remove();
    this.risolvi(risultato);
  }
}
