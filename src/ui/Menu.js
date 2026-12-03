// ============================================================
// Menu.js — Schermata iniziale, restituisce Promise con scelta
//
// Nuovo flusso:
//   1. Scegli modalità: Allenamento · vs AI
//   2. Scegli ruolo: Hunter · Hermit
//   3. (Solo Hunter) Scegli arma: Arco · Accetta
//
// Risolve con:
//   { ruolo: 'hunter', opzione: 'arco'|'accetta', modalita: allenamento|vsAI }
//   { ruolo: 'hermit', opzione: 'trappole',        modalita: allenamento|vsAI }
// ============================================================

import { HTML_MENU } from './MenuStile.js';
import { creaPannello } from './SettingsPanel.js';
import { montaBarraHoken } from './ConversioneHoken.js';

export class Menu {
  mostra() {
    return new Promise(resolve => this._creaDOM(resolve));
  }

  _creaDOM(onScelta) {
    const el = document.createElement('div');
    el.id = 'menu';
    el.innerHTML = HTML_MENU;
    document.body.appendChild(el);
    montaBarraHoken(el); // in alto a sinistra: "Converti hoken" + contatori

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
