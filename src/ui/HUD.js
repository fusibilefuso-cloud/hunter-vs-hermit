// ============================================================
// HUD.js — Interfaccia in-game: vita, munizioni, trappole, fps
// ============================================================

import { RICETTE } from '../systems/creazionista/Ricette.js';
import { SETTINGS } from '../settings.js';
import { HUDDom } from './HUDDom.js';

export class HUD {
  constructor(ruolo, mostraObiettivo = true) {
    this.ruolo = ruolo;
    this.mostraObiettivo = mostraObiettivo; // false in allenamento
    this._fpsN = 0; this._fpsT = 0; this._fps = 0;
    this._ultimaAzione = '';
    this._creaDOM();
  }


  _scrivi(chiave, el, html) {
    if (!el || this._cache[chiave] === html) return;
    this._cache[chiave] = html;
    el.innerHTML = html;
  }

  _aggiornaArmaHunter(player) {
    const s = player.statoArma;
    if (!s) return;
    this._scrivi('nome', this._elArma, s.nome);
    this._scrivi('val',  this._elMun,  s.testo);
    this._elMun.classList.toggle('rotta', !!s.barra && s.frazione <= 0);
    const c = s.carica ?? 0;
    this._elCarica.style.opacity = c > 0 ? 1 : 0;
    this._elCaricaF.style.width = `${c * 100}%`;
    this._elCarica.classList.toggle('piena', c >= 1);
    this._elAffil.style.display = s.barra ? 'block' : 'none';
    if (s.barra) {
      this._elAffilF.style.width      = `${s.frazione * 100}%`;
      this._elAffilF.style.background = s.frazione > 0.5 ? '#c8d8e0' : s.frazione > 0.2 ? '#e8a020' : '#c0392b';
    }
  }

  _aggiornaTrappoleHermit(player) {
    const st = player.statoTrappole;
    if (!st) return;

    // Label tipo selezionato
    const nomi = { mina: '💣 MINA', bomba_albero: '🌲 BOMBA ALBERO', tagliola: '🪤 TAGLIOLA',
      ...Object.fromEntries(Object.entries(RICETTE).map(([k, r]) => [k, `${r.emoji} ${r.nome.toUpperCase()}`])) };
    const rinf = st.rinforzo ? ' · ⚙ RINFORZATA' : '';
    const ing = st.ingredienti ? ` · [V] creazioni · ${st.ingredienti}` : '';
    this._scrivi('sel', this._elTrapSel, `[1-3] ${nomi[st.selezionata] ?? st.selezionata}${rinf} · [Z] rinforza${ing}`);

    // Slot: riempiti con tipo, vuoti grigi
    const icone = { mina: '💣', bomba_albero: '🌲', tagliola: '🪤',
      ...Object.fromEntries(Object.entries(RICETTE).map(([k, r]) => [k, r.emoji])) };
    let html = '';
    for (let i = 0; i < st.totale; i++) {
      const tipo = st.trappole[i];
      if (tipo) {
        html += `<div class="trap-slot ${tipo}" title="${tipo}">${icone[tipo] ?? '?'}</div>`;
      } else {
        html += `<div class="trap-slot vuoto">·</div>`;
      }
    }
    this._scrivi('trap', this._elTrap, html);
  }

  _aggiornaInventario(player) {
    if (!this._elInv || !player.inventario) return;
    const slots = player.inventario.slots;
    const icone = { legno: '🪵', pietra: '🪨', foglia: '🍃', freccia: '🏹' };
    // Mostra sempre 3 slot
    let html = '';
    for (let i = 0; i < 3; i++) {
      const s = slots[i];
      if (s) {
        html += `<div class="inv-slot${i === player.inventario.indiceSel ? ' sel' : ''}">
          <span class="inv-ico">${icone[s.tipo] ?? '?'}</span>
          <span class="inv-qty">×${s.qty}</span>
        </div>`;
      } else {
        html += `<div class="inv-slot vuoto"><span class="inv-ico">·</span></div>`;
      }
    }
    this._scrivi('inv', this._elInv, html);

    // Hint comandi contestuali (Tab seleziona · Q lancia · F usa)
    const sel = player.inventario.tipoSelezionato;
    let hint = sel ? '[Tab] cambia · [Q] lancia' : '';
    if (player.tipoArma === 'arco') hint += (hint ? ' · ' : '') + '[R] tipo freccia';
    if (player.tipoArma === 'accetta') hint += (hint ? ' · ' : '') + '[G] lancia · [tasto dx] para';
    if (sel && player.tipoArma === 'accetta' && sel === 'pietra') hint += ' · [F] affila';
    else if (sel && player.tipoArma === 'arco' && sel !== 'legno') hint += ' · [F] freccia (2 pietre + foglia)';
    else if (sel) hint += ' · [F] distrazione (pietra + foglia + legno)';
    this._scrivi('craft', this._elCraft, hint);
  }

  aggiorna(player, delta) {
    // Vita
    const v = Math.max(0, player.vita);
    this._elVita.textContent = v;
    this._elFill.style.width      = `${v}%`;
    this._elFill.style.background = v > 50 ? '#5cb85c' : v > 25 ? '#e8a020' : '#c0392b';

    // Energia (corsa)
    if (player.energia !== undefined) {
      this._elEnergia.style.width = `${player.energia / SETTINGS.PLAYER.ENERGIA_MAX * 100}%`;
      this._elEnergia.classList.toggle('esausta', !!player._esausto);
    }

    // Arma / trappole
    this._scrivi('sugg', this._elSugg, player.suggerimento || '');
    if (this.ruolo === 'hunter' && this._elMun) this._aggiornaArmaHunter(player);
    else if (this.ruolo === 'hermit' && this._elTrap) this._aggiornaTrappoleHermit(player);
    this._aggiornaInventario(player);

    // Bordi rossi proporzionali alla vita persa (max 50%), centro invariato
    const f = v / SETTINGS.PLAYER.VITA_MAX;
    const a = (0.5 * (1 - f)).toFixed(3);
    if (a !== this._aFerito) {
      this._aFerito = a;
      this._elFerito.style.background =
        `radial-gradient(ellipse at center, rgba(160,0,0,0) 45%, rgba(160,0,0,${a}) 100%)`;
    }

    // Flash rosso al colpo subito
    if (player.ultimoColpo && player.ultimoColpo !== this._ultimoColpo) {
      this._ultimoColpo = player.ultimoColpo;
      this._elFlash.style.transition = 'none';
      this._elFlash.style.opacity = 1;
      void this._elFlash.offsetWidth; // forza il reflow per riavviare la transizione
      this._elFlash.style.transition = 'opacity .35s ease-out';
      this._elFlash.style.opacity = 0;
    }

    // Ultima azione
    const az = player.ultimaAzione || '';
    if (az !== this._ultimaAzione) {
      this._elAzione.textContent = az;
      this._ultimaAzione = az;
    }

    // FPS
    if (SETTINGS.DEBUG.MOSTRA_FPS) {
      this._fpsN++; this._fpsT += delta;
      if (this._fpsT >= 0.5) {
        this._elFPS.textContent = `${Math.round(this._fpsN / this._fpsT)} fps`;
        this._fpsN = 0; this._fpsT = 0;
      }
    }
  }

  distruggi() {
    document.getElementById('ui-layer').innerHTML = '';
  }
}

// Metodi spostati in HUDDom.js (file sotto 200 righe)
Object.defineProperties(HUD.prototype, Object.getOwnPropertyDescriptors(HUDDom));
