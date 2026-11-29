// ============================================================
// Menu.js — Schermata iniziale, restituisce Promise con scelta
//
// Nuovo flusso:
//   1. Scegli modalità: Partita · Allenamento · vs AI
//   2. Scegli ruolo: Hunter · Hermit
//   3. (Solo Hunter) Scegli arma: Arco · Accetta
//
// Risolve con:
//   { ruolo: 'hunter', opzione: 'arco'|'accetta', modalita: 'partita'|'allenamento'|'vsAI' }
//   { ruolo: 'hermit', opzione: 'trappole',        modalita: 'partita'|'allenamento'|'vsAI' }
// ============================================================

import { creaPannello } from './SettingsPanel.js';

export class Menu {
  mostra() {
    return new Promise(resolve => this._creaDOM(resolve));
  }

  _creaDOM(onScelta) {
    const el = document.createElement('div');
    el.id = 'menu';
    el.innerHTML = `
      <style>
        #menu {
          position:fixed; inset:0; background:#0a1208;
          display:flex; flex-direction:column; align-items:center; justify-content:center;
          font-family:'Courier New',monospace; color:#c8d8b0; z-index:100; gap:0;
        }
        #m-titolo { font-size:clamp(1.6rem,4vw,2.8rem); letter-spacing:.18em; margin-bottom:6px; color:#e0ecd0; }
        #m-sub { font-size:.75rem; letter-spacing:.22em; opacity:.4; margin-bottom:40px; text-transform:uppercase; }

        /* Step label */
        .m-step-label {
          font-size:.65rem; letter-spacing:.22em; opacity:.35; margin-bottom:16px;
          text-transform:uppercase; transition:opacity .3s;
        }

        /* Modalità — bottoni orizzontali grandi */
        #m-modalita { display:flex; gap:16px; margin-bottom:40px; }
        .m-mod-btn {
          width:160px; border:1px solid rgba(180,210,140,.2); padding:22px 16px;
          cursor:pointer; text-align:center; background:none; color:#c8d8b0;
          font-family:'Courier New',monospace;
          transition:border-color .2s, background .2s;
        }
        .m-mod-btn:hover, .m-mod-btn.sel {
          border-color:rgba(180,210,140,.7); background:rgba(180,210,140,.05);
        }
        .m-mod-btn.vsai { border-color:rgba(255,120,80,.25); color:rgba(255,180,140,.85); }
        .m-mod-btn.vsai:hover, .m-mod-btn.vsai.sel {
          border-color:rgba(255,120,80,.85); background:rgba(255,120,80,.07);
        }
        .m-mod-btn.allena { border-color:rgba(100,180,255,.25); color:rgba(160,210,255,.85); }
        .m-mod-btn.allena:hover, .m-mod-btn.allena.sel {
          border-color:rgba(100,180,255,.85); background:rgba(100,180,255,.07);
        }
        .m-mod-ico { font-size:1.6rem; margin-bottom:10px; }
        .m-mod-nome { font-size:.8rem; letter-spacing:.12em; margin-bottom:6px; }
        .m-mod-desc { font-size:.62rem; opacity:.45; line-height:1.6; }

        /* Ruolo — card selezionabili */
        #m-ruoli { display:none; flex-direction:row; gap:20px; margin-bottom:32px; }
        #m-ruoli.vis { display:flex; }
        .m-card {
          width:190px; border:1px solid rgba(180,210,140,.2); padding:22px 18px;
          cursor:pointer; text-align:center;
          transition:border-color .2s, background .2s;
        }
        .m-card:hover, .m-card.sel { border-color:rgba(180,210,140,.7); background:rgba(180,210,140,.05); }
        .m-card-ico { font-size:2rem; margin-bottom:10px; }
        .m-card-nome { font-size:.95rem; letter-spacing:.12em; margin-bottom:8px; }
        .m-card-desc { font-size:.68rem; opacity:.5; line-height:1.6; }

        /* Arma — opzioni Hunter */
        #m-opz { display:none; flex-direction:column; align-items:center; gap:10px; margin-bottom:28px; }
        #m-opz.vis { display:flex; }
        .m-opz-btn {
          width:400px; border:1px solid rgba(180,210,140,.2); padding:12px 18px;
          cursor:pointer; display:flex; gap:14px; align-items:flex-start;
          transition:border-color .2s, background .2s;
          background:none; color:#c8d8b0; font-family:'Courier New',monospace; text-align:left;
        }
        .m-opz-btn:hover, .m-opz-btn.sel { border-color:rgba(180,210,140,.7); background:rgba(180,210,140,.05); }
        .m-ico { font-size:1.1rem; min-width:26px; margin-top:1px; }
        .m-nome { font-size:.82rem; letter-spacing:.08em; margin-bottom:3px; }
        .m-desc { font-size:.66rem; opacity:.5; line-height:1.6; }

        /* Info Hermit */
        #m-hermit-info {
          display:none; width:400px; border:1px solid rgba(180,210,140,.18); padding:16px 18px;
          text-align:center; font-size:.7rem; opacity:.7; line-height:1.9; margin-bottom:28px;
        }
        #m-hermit-info.vis { display:block; }

        /* Bottone Inizia */
        #m-avvia-wrap { display:none; }
        #m-avvia-wrap.vis { display:flex; }
        #m-avvia {
          border:1px solid rgba(180,210,140,.5); padding:13px 44px;
          font-family:'Courier New',monospace; font-size:.82rem; letter-spacing:.2em;
          color:#c8d8b0; background:none; cursor:pointer; text-transform:uppercase;
          transition:border-color .2s, background .2s;
        }
        #m-avvia:hover { border-color:rgba(180,210,140,.95); background:rgba(180,210,140,.08); }

        .m-vista { display:flex; flex-direction:column; align-items:center; }
        #m-indietro {
          border:1px solid rgba(180,210,140,.25); padding:8px 18px; margin-bottom:28px;
          font-family:'Courier New',monospace; font-size:.68rem; letter-spacing:.15em;
          color:#c8d8b0; background:none; cursor:pointer; text-transform:uppercase;
          transition:border-color .2s, background .2s;
        }
        #m-indietro:hover { border-color:rgba(180,210,140,.8); background:rgba(180,210,140,.06); }

        #m-impostazioni {
          position:fixed; top:18px; right:18px; border:1px solid rgba(180,210,140,.3); padding:9px 16px;
          font-family:'Courier New',monospace; font-size:.68rem; letter-spacing:.15em; text-transform:uppercase;
          color:#c8d8b0; background:none; cursor:pointer; transition:border-color .2s, background .2s;
        }
        #m-impostazioni:hover { border-color:rgba(180,210,140,.9); background:rgba(180,210,140,.07); }
        #m-pannello-imp {
          position:fixed; inset:0; background:#0a1208; z-index:5;
          display:flex; align-items:center; justify-content:center;
        }

        #m-tasti { position:fixed; bottom:20px; font-size:.62rem; opacity:.28; letter-spacing:.1em; }
      </style>

      <button id="m-impostazioni">⚙ Impostazioni</button>
      <div id="m-titolo">HUNTER VS HERMIT</div>
      <div id="m-sub">1 vs 1 — Prototype</div>

      <!-- Step 1: Modalità -->
      <div id="m-v-mod" class="m-vista">
      <div class="m-step-label" id="m-lbl-mod">Scegli la modalità</div>
      <div id="m-modalita">
        <button class="m-mod-btn" data-mod="partita">
          <div class="m-mod-ico">⚔</div>
          <div class="m-mod-nome">PARTITA</div>
          <div class="m-mod-desc">1 vs 1 locale.<br>Due giocatori.</div>
        </button>
        <button class="m-mod-btn allena" data-mod="allenamento">
          <div class="m-mod-ico">⬡</div>
          <div class="m-mod-nome">ALLENAMENTO</div>
          <div class="m-mod-desc">Pratica da solo.<br>Nessun avversario.</div>
        </button>
        <button class="m-mod-btn vsai" data-mod="vsAI">
          <div class="m-mod-ico">🤖</div>
          <div class="m-mod-nome">VS AI</div>
          <div class="m-mod-desc">Gioca contro la CPU.<br>AI difficile.</div>
        </button>
      </div>
      </div>

      <!-- Step 2: Ruolo -->
      <div id="m-v-ruolo" class="m-vista" style="display:none">
      <button id="m-indietro">← Cambia modalità</button>
      <div class="m-step-label" id="m-lbl-ruolo">Scegli il tuo ruolo</div>
      <div id="m-ruoli">
        <div class="m-card" data-ruolo="hunter">
          <div class="m-card-ico">⦿</div>
          <div class="m-card-nome">HUNTER</div>
          <div class="m-card-desc">Combattimento diretto.<br>Trova ed elimina l'eremita.</div>
        </div>
        <div class="m-card" data-ruolo="hermit">
          <div class="m-card-ico">⬟</div>
          <div class="m-card-nome">HERMIT</div>
          <div class="m-card-desc">Trappole e astuzia.<br>Sopravvivi 3 minuti.</div>
        </div>
      </div>

      <!-- Step 3: Arma (solo Hunter) -->
      <div id="m-opz">
        <div class="m-step-label" style="margin-bottom:10px">Scegli la tua arma</div>
      </div>

      <!-- Info Hermit -->
      <div id="m-hermit-info">
        💣 <b>Mina</b> — disco a terra · 60 danni<br>
        🌲 <b>Bomba albero</b> — si aggancia al tronco · 80 danni<br>
        <br>
        3 trappole totali · <b>1 2 3</b> tipo (3 bloccata) · tieni <b>click sx</b> 2s piazza · tieni <b>E</b> 3s disinnesca<br>
        <span style="opacity:.5">Visibili solo a te · Sopravvivi 3 minuti per vincere</span>
      </div>

      <!-- Bottone finale -->
      <div id="m-avvia-wrap">
        <button id="m-avvia">Inizia →</button>
      </div>
      </div>

      <div id="m-tasti">WASD movimento · Mouse mira · Click / Spazio azione · E piazza-raccogli · F alterna arma/trappola · ESC pausa</div>
    `;
    document.body.appendChild(el);

    // Impostazioni: pannello a tutto schermo sopra il menu
    el.querySelector('#m-impostazioni').addEventListener('click', () => {
      const velo = document.createElement('div');
      velo.id = 'm-pannello-imp';
      velo.appendChild(creaPannello({ onChiudi: () => velo.remove() }));
      el.appendChild(velo);
    });

    let modalita = null, ruolo = null, opzione = null;

    const elModBtns    = el.querySelectorAll('.m-mod-btn');
    const elRuoli      = el.querySelector('#m-ruoli');
    const elCards      = el.querySelectorAll('.m-card');
    const elOpz        = el.querySelector('#m-opz');
    const elHermitInfo = el.querySelector('#m-hermit-info');
    const elAvviaWrap  = el.querySelector('#m-avvia-wrap');
    const elAvvia      = el.querySelector('#m-avvia');
    const elLblRuolo   = el.querySelector('#m-lbl-ruolo');

    const opzioniHunter = [
      { id: 'arco',    ico: '🏹', nome: 'ARCO — Distanza',       desc: '8 frecce con traiettoria a parabola. Si piantano negli alberi: recuperale con E.' },
      { id: 'accetta', ico: '🪓', nome: 'ACCETTA — Ravvicinato', desc: 'Colpi pesanti e abbatte gli alberi. Ogni colpo consuma affilatura: a 0 è rotta.' },
    ];

    const elVMod   = el.querySelector('#m-v-mod');
    const elVRuolo = el.querySelector('#m-v-ruolo');

    const mostraStepRuolo = () => {
      elRuoli.classList.add('vis');
      elVMod.style.display = 'none';
      elVRuolo.style.display = 'flex';
    };

    // Indietro: torna alla scelta modalità
    el.querySelector('#m-indietro').addEventListener('click', () => {
      resetRuolo();
      modalita = null;
      elModBtns.forEach(b => b.classList.remove('sel'));
      elVRuolo.style.display = 'none';
      elVMod.style.display = 'flex';
    });

    const resetRuolo = () => {
      ruolo = null; opzione = null;
      elCards.forEach(c => c.classList.remove('sel'));
      elOpz.classList.remove('vis');
      elHermitInfo.classList.remove('vis');
      elAvviaWrap.classList.remove('vis');
      // Rimuovi bottoni arma dinamici
      elOpz.querySelectorAll('.m-opz-btn').forEach(b => b.remove());
    };

    // Step 1 — Modalità
    elModBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        elModBtns.forEach(b => b.classList.remove('sel'));
        btn.classList.add('sel');
        modalita = btn.dataset.mod;
        resetRuolo();
        mostraStepRuolo();
      });
    });

    // Step 2 — Ruolo
    elCards.forEach(card => {
      card.addEventListener('click', () => {
        if (!modalita) return;
        elCards.forEach(c => c.classList.remove('sel'));
        card.classList.add('sel');
        ruolo = card.dataset.ruolo;
        opzione = null;

        elOpz.classList.remove('vis');
        elHermitInfo.classList.remove('vis');
        elAvviaWrap.classList.remove('vis');
        elOpz.querySelectorAll('.m-opz-btn').forEach(b => b.remove());

        if (ruolo === 'hunter') {
          // Step 3 — Arma
          opzioniHunter.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'm-opz-btn';
            btn.dataset.opzione = opt.id;
            btn.innerHTML = `
              <span class="m-ico">${opt.ico}</span>
              <span>
                <div class="m-nome">${opt.nome}</div>
                <div class="m-desc">${opt.desc}</div>
              </span>`;
            btn.addEventListener('click', () => {
              elOpz.querySelectorAll('.m-opz-btn').forEach(b => b.classList.remove('sel'));
              btn.classList.add('sel');
              opzione = opt.id;
              elAvviaWrap.classList.add('vis');
            });
            elOpz.appendChild(btn);
          });
          elOpz.classList.add('vis');
        } else {
          // Hermit: nessuna scelta d'arma
          opzione = 'trappole';
          elHermitInfo.classList.add('vis');
          elAvviaWrap.classList.add('vis');
        }
      });
    });

    // Bottone Inizia
    elAvvia.addEventListener('click', () => {
      if (!modalita || !ruolo || !opzione) return;
      el.remove();
      onScelta({ ruolo, opzione, modalita });
    });
  }
}
