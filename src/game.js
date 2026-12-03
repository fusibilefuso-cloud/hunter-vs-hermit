// ============================================================
// game.js — Entry point: inizializza Three.js e gestisce il ciclo
// menu → partita|allenamento → (pausa / fine) → menu
// ============================================================


import './three-global.js'; // deve restare il primo import
import { inizializza } from './game/Partita.js';

// ---- Avvio -----------------------------------------------

inizializza();
