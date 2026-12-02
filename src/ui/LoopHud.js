// ============================================================
// LoopHud.js — Indicatori del loop in partita: hoken in mano, fascia,
// conto alla rovescia del loot, suggerimento E/H. DOM proprio (non tocca HUD.js).
// ============================================================

import { fascia } from '../systems/loop/RegoleLoop.js';

export class LoopHud {
  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'hud-loop';
    this.el.style.cssText = [
      'position:fixed', 'top:14px', 'left:50%', 'transform:translateX(-50%)',
      'text-align:center', 'font-family:"Courier New",monospace', 'pointer-events:none',
      'z-index:50', 'text-shadow:0 1px 4px rgba(0,0,0,.9)', 'color:#ffd24a',
    ].join(';');
    this.el.innerHTML = `
      <div data-r="hoken" style="font-size:1.05rem;letter-spacing:.14em"></div>
      <div data-r="loot" style="font-size:.9rem;letter-spacing:.12em;margin-top:6px;color:#ffe9a8"></div>
      <div data-r="hint" style="font-size:.72rem;letter-spacing:.1em;margin-top:6px;opacity:.8;color:#e8e8d8"></div>`;
    document.body.appendChild(this.el);
    this._r = {};
    for (const k of ['hoken', 'loot', 'hint']) this._r[k] = this.el.querySelector(`[data-r="${k}"]`);
    this._ultimo = {};
  }

  _scrivi(k, testo) {
    if (this._ultimo[k] === testo) return;
    this._ultimo[k] = testo;
    this._r[k].textContent = testo;
  }

  aggiorna(loop) {
    if (!loop) return;
    const mano = loop.pila, tot = mano + (loop.dropProprio?.quantita ?? 0);
    this._scrivi('hoken', `◈ ${mano} hoken${tot !== mano ? ` (+${tot - mano} a terra)` : ''} · fascia ${fascia(loop.taglia)}`);
    if (loop.fase === 'loot') {
      const s = Math.max(0, Math.ceil(loop.lootRestante));
      this._scrivi('loot', `RACCOGLI GLI HOKEN — ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    } else this._scrivi('loot', '');
    this._scrivi('hint', loop.fase === 'finita' ? '' : loop.suggerimento(loop.locale.posizione));
  }

  distruggi() { this.el.remove(); }
}
