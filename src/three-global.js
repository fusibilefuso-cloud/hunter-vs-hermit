// ============================================================
// three-global.js — Espone Three.js (modulo ES) come globale
// Da r160 il build UMD (three.min.js) non esiste più: si importa
// il modulo via import map e lo si assegna a window.THREE.
// ============================================================

import * as THREE from 'three';

window.THREE = THREE;
