// ============================================================
// HUD.js — Interfaccia in-game: vita, munizioni, trappole, fps
// ============================================================

import { SETTINGS } from '../settings.js';

export class HUD {
  constructor(ruolo, mostraObiettivo = true) {
    this.ruolo = ruolo;
    this.mostraObiettivo = mostraObiettivo; // false in allenamento
    this._fpsN = 0; this._fpsT = 0; this._fps = 0;
    this._ultimaAzione = '';
    this._creaDOM();
  }

  _creaDOM() {
    document.getElementById('ui-layer').innerHTML = `
      <style>
        #hud {
          position:absolute; inset:0;
          display:grid; grid-template-rows:1fr auto;
          padding:16px 20px;
          font-family:'Courier New',monospace; font-size:13px;
          color:rgba(230,230,220,.9);
          text-shadow:0 1px 3px rgba(0,0,0,.8);
          pointer-events:none;
        }
        #hud-top { display:flex; justify-content:space-between; align-items:flex-start; }
        #hud-vita-wrapper { display:flex; flex-direction:column; gap:6px; min-width:160px; }
        #hud-ruolo { font-size:11px; letter-spacing:.12em; opacity:.6; text-transform:uppercase; }
        #hud-vita-numero { font-size:20px; font-weight:bold; }
        #hud-vita-barra { width:160px; height:6px; background:rgba(255,255,255,.15); border-radius:3px; overflow:hidden; }
        #hud-vita-fill { height:100%; background:#5cb85c; border-radius:3px; transition:width .2s, background .3s; }
        #hud-energia-barra { width:160px; height:5px; background:rgba(255,255,255,.15); border-radius:3px; overflow:hidden; }
        #hud-energia-fill { height:100%; background:#e8c84a; border-radius:3px; }
        #hud-energia-fill.esausta { background:#c0392b; }
        #hud-fps { font-size:11px; opacity:.4; text-align:right; }
        #hud-bottom { display:flex; justify-content:space-between; align-items:flex-end; }
        #hud-arma { font-size:15px; letter-spacing:.06em; }
        #hud-munizioni { font-size:24px; font-weight:bold; }
        #hud-munizioni span { font-size:13px; opacity:.5; }
        #hud-azione { font-size:12px; opacity:.7; text-align:right; max-width:200px; }
        #hud-munizioni.rotta { color:#e05a40; }
        #hud-affilatura { width:120px; height:5px; margin-top:6px; background:rgba(255,255,255,.15); border-radius:3px; overflow:hidden; display:none; }
        #hud-affilatura-fill { height:100%; background:#c8d8e0; transition:width .2s, background .3s; }
        /* Obiettivo del ruolo: scritta centrale che svanisce dopo qualche secondo */
        #hud-obiettivo { position:absolute; left:50%; top:9%; transform:translateX(-50%);
          font-size:30px; font-weight:bold; letter-spacing:.14em; text-transform:uppercase;
          white-space:nowrap; text-shadow:0 2px 10px rgba(0,0,0,.95);
          animation:hud-obiettivo 7s ease-in forwards; }
        @keyframes hud-obiettivo { 0%,70% { opacity:1; } 100% { opacity:0; } }
        #hud-suggerimento { position:absolute; left:50%; top:58%; transform:translateX(-50%);
          font-size:12px; letter-spacing:.08em; opacity:.85; white-space:nowrap; }

        /* Trappole Hermit */
        #hud-trappole-wrap { display:flex; flex-direction:column; gap:5px; }
        #hud-trap-sel { font-size:11px; letter-spacing:.08em; opacity:.7; }
        #hud-trappole { display:flex; gap:6px; }
        .trap-slot {
          width:28px; height:28px;
          border:1px solid rgba(255,255,255,.35);
          border-radius:3px;
          display:flex; align-items:center; justify-content:center;
          font-size:14px;
          background:rgba(255,255,255,.07);
        }
        .trap-slot.mina        { background:rgba(255,100,0,.35); border-color:rgba(255,120,0,.7); }
        .trap-slot.bomba_albero{ background:rgba(100,180,50,.3); border-color:rgba(130,200,60,.7); }
        .trap-slot.vuoto       { opacity:.35; }

        /* Inventario risorse (Hunter sandbox) */
        #hud-inventario { display:flex; gap:5px; margin-top:8px; }
        .inv-slot {
          display:flex; flex-direction:column; align-items:center; gap:2px;
          background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.25);
          border-radius:4px; padding:3px 7px; min-width:36px;
          font-size:11px; letter-spacing:.05em;
        }
        .inv-slot .inv-ico { font-size:14px; line-height:1; }
        .inv-slot .inv-qty { opacity:.75; }
        .inv-slot.vuoto    { opacity:.3; border-style:dashed; }
        .inv-slot.sel      { border-color:#e8c84a; background:rgba(232,200,74,.18); }
        /* Ferito (<50% vita): bordi rossi e schermo più scuro */
        #hud-ferito { position:absolute; inset:0; pointer-events:none; }
        #hud-flash  { position:absolute; inset:0; pointer-events:none; opacity:0; background:rgba(220,0,0,.35); }
        /* Barra di carica (arco / colpo carico), sotto il mirino */
        #hud-carica { position:absolute; left:50%; top:54%; transform:translateX(-50%);
          width:90px; height:5px; background:rgba(255,255,255,.15); border-radius:3px;
          overflow:hidden; opacity:0; transition:opacity .15s; }
        #hud-carica-fill { height:100%; width:0; background:#e8c84a; }
        #hud-carica.piena #hud-carica-fill { background:#ff7a30; }
        .trap-slot.tagliola    { background:rgba(180,180,200,.3); border-color:rgba(200,200,220,.7); }
        #hud-craft-hint   { font-size:10px; opacity:.5; margin-top:3px; letter-spacing:.06em; }
      </style>
      <div id="hud-ferito"></div>
      <div id="hud-flash"></div>
      <div id="hud">
        <div id="hud-top">
          <div id="hud-vita-wrapper">
            <div id="hud-ruolo">${this.ruolo === 'hunter' ? '⦿ HUNTER' : '⬟ HERMIT'}</div>
            <div id="hud-vita-numero">100</div>
            <div id="hud-vita-barra"><div id="hud-vita-fill" style="width:100%"></div></div>
            <div id="hud-energia-barra"><div id="hud-energia-fill" style="width:100%"></div></div>
          </div>
          <div id="hud-fps">-- fps</div>
        </div>
        <div id="hud-bottom">
          <div>
            <div id="hud-arma">${this.ruolo === 'hunter' ? '' : ''}</div>
            ${this.ruolo === 'hunter'
              ? `<div id="hud-munizioni"></div>
                 <div id="hud-affilatura"><div id="hud-affilatura-fill"></div></div>
                 `
              : `<div id="hud-trappole-wrap">
                   <div id="hud-trap-sel"></div>
                   <div id="hud-trappole"></div>
                 </div>`}
            <div id="hud-inventario"></div>
            <div id="hud-craft-hint"></div>
          </div>
          <div id="hud-azione"></div>
        </div>
        ${this.mostraObiettivo ? `<div id="hud-obiettivo">${this.ruolo === 'hunter' ? "Trova e uccidi l'eremita" : 'Nasconditi dal cacciatore'}</div>` : ''}
        <div id="hud-suggerimento"></div>
        <div id="hud-carica"><div id="hud-carica-fill"></div></div>
      </div>`;

    this._elVita   = document.getElementById('hud-vita-numero');
    this._elFill   = document.getElementById('hud-vita-fill');
    this._elEnergia = document.getElementById('hud-energia-fill');
    this._elFPS    =document.getElementById('hud-fps');
    this._elAzione = document.getElementById('hud-azione');
    this._elMun    = document.getElementById('hud-munizioni');
    this._elTrap   = document.getElementById('hud-trappole');
    this._elTrapSel= document.getElementById('hud-trap-sel');
    this._elArma   = document.getElementById('hud-arma');
    this._elAffil  = document.getElementById('hud-affilatura');
    this._elAffilF = document.getElementById('hud-affilatura-fill');
    this._elSugg   = document.getElementById('hud-suggerimento');
    this._elInv    = document.getElementById('hud-inventario');
    this._elCraft  = document.getElementById('hud-craft-hint');
    this._elFerito = document.getElementById('hud-ferito');
    this._elFlash  = document.getElementById('hud-flash');
    this._elCarica = document.getElementById('hud-carica');
    this._elCaricaF = document.getElementById('hud-carica-fill');
    this._cache    = {};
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
    const nomi = { mina: '💣 MINA', bomba_albero: '🌲 BOMBA ALBERO', tagliola: '🪤 TAGLIOLA' };
    const rinf = st.rinforzo ? ' · ⚙ RINFORZATA' : '';
    this._scrivi('sel', this._elTrapSel, `[1-3] ${nomi[st.selezionata] ?? st.selezionata}${rinf} · [Z] rinforza`);

    // Slot: riempiti con tipo, vuoti grigi
    const icone = { mina: '💣', bomba_albero: '🌲', tagliola: '🪤' };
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
