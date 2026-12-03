// MinimapConfig.js — configurazione estetica di minimappa e mappa grande

import { SETTINGS } from '../settings.js';

const { MAPPA } = SETTINGS;

// ---- Configurazione estetica --------------------------------
export const CFG = {
  PICCOLA: { size: 160, padding: 14 },  // px
  GRANDE:  { size: 500 },               // px (si adatta al viewport)
  SCALA_MONDO: MAPPA.LARGHEZZA,         // unità mondo coperte
  VISTA_RUOTANTE: 40,                   // unità mondo visibili nella minimap ruotante (Hunter)

  SONAR: {
    freccia:        { col: '#ff9500', rings: 3, durata: 3.0, spessore: 1.6 },
    accetta:        { col: '#ff3c3c', rings: 3, durata: 2.4, spessore: 2.0 },
    trappola_scatta:{ col: '#cc55ff', rings: 3, durata: 3.5, spessore: 1.8 },
    danno:          { col: '#ff2222', rings: 3, durata: 2.0, spessore: 2.2 },
    pozzanghera:    { col: '#4aa8ff', rings: 2, durata: 2.0, spessore: 1.6 },
  },
  DIST_MAX: {          // distanza mondo oltre cui il sonar non appare sull'altro giocatore
    freccia: 35, accetta: 25, trappola_scatta: 40, danno: 30, pozzanghera: 30,
  },
};
