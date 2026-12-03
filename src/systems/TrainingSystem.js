// ============================================================
// TrainingSystem.js — Modalità allenamento
//
// Due varianti, una per ruolo:
//
//   TrainingSystem.creaHunter(scena, input, camera, hunter)
//     → scena minimale con manichino.
//       R  — reset completo: posizione, HP giocatore, munizioni, manichino
//
//   TrainingSystem.creaHermit(scena, input, camera, mappa, hermit)
//     → mappa completa con trappole illimitate + ghost Hunter.
//       T  — spawna / resetta ghost
//       B  (tieni premuto) — POV ghost (V = creazioni del Creazionista) (verifica invisibilità trappole)
//       R  — reset completo: posizione, trappole, ghost, HP giocatore
//
// Tasto E / F / Click dell'Hermit restano quelli normali di TrapSystem.
//
// Il TrainingSystem va aggiornato ogni frame:
//   sistema.aggiorna(delta, camera)
//
// Al termine chiamare sistema.distruggi().
// ============================================================

import { HunterTraining } from './TrainingHunter.js';
import { HermitTraining } from './TrainingHermit.js';

// ================================================================
// Factory pubblica
// ================================================================
export class TrainingSystem {
  /**
   * @param {THREE.Scene} scena
   * @param {InputSystem} input
   * @param {THREE.Camera} camera
   * @param {Hunter} hunter  — per reset posizione/munizioni
   */
  static creaHunter(scena, input, camera, hunter) {
    return new HunterTraining(scena, input, camera, hunter);
  }

  /**
   * @param {THREE.Scene} scena
   * @param {InputSystem} input
   * @param {THREE.Camera} camera
   * @param {Map} mappa
   * @param {Hermit} hermit  — per reset posizione/vita
   */
  static creaHermit(scena, input, camera, mappa, hermit) {
    return new HermitTraining(scena, input, camera, mappa, hermit);
  }
}
