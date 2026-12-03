// ============================================================
// game/Stato.js — stato globale del gioco
// (parte di game.js, spezzato per tenere i file sotto 200 righe)
// ============================================================

import { SETTINGS } from '../settings.js';

export const LOG = SETTINGS.DEBUG.LOG_PREFIX;

// ---- Stato globale del gioco ------------------------------

export const stato = {
  // creati una sola volta e riusati tra le partite
  renderer: null, input: null, pausa: null, canvas: null,
  // ricreati a ogni partita/allenamento
  scena: null, orologio: null, mappa: null, collisioni: null, combattimento: null,
  hunter: null, hermit: null, hud: null,
  audio: null,          // AudioSystem (creato una volta, riusato)
  neve: null,           // Neve (impostazione «Neve», visiva)
  pioggia: null,        // Pioggia (suono ambientale della partita)
  minimap: null,        // MinimapSystem (minimap HUD)
  timer: null,          // { secondi, el } — conto alla rovescia vsAI
  training: null,       // TrainingSystem attivo (solo modalità allenamento)
  aiHunter: null,       // AIHunter (modalità vsAI)
  aiHermit: null,       // AIHermit (modalità vsAI)
  loop: null,           // LoopPartita (hoken, solo vsAI)
  loopHud: null,        // LoopHud (hoken in mano, loot, suggerimenti)
  taglia: 0,            // hoken portati in questa partita (scelti in pre-lobby)
  ruoloLocale: null,
  modalita: 'vsAI',     // 'allenamento' | 'vsAI'
  inCorso:  false,
  finita:   false,
  bloccato: false,
  rafId:    0,
};

