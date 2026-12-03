// ============================================================
// game/Ciclo.js — game loop (vs AI e allenamento)
// (parte di game.js, spezzato per tenere i file sotto 200 righe)
// ============================================================

import { SETTINGS }        from '../settings.js';
import { InputSystem }     from '../systems/InputSystem.js';
import { CollisionSystem } from '../systems/CollisionSystem.js';
import { CombatSystem }    from '../systems/CombatSystem.js';
import { TrainingSystem }  from '../systems/TrainingSystem.js';
import { AIHunter }        from '../entities/AIHunter.js';
import { AIHermit }        from '../entities/AIHermit.js';
import { Map }             from '../world/Map.js';
import { Hunter }          from '../entities/Hunter.js';
import { Hermit }          from '../entities/Hermit.js';
import { HUD }             from '../ui/HUD.js';
import { Menu }            from '../ui/Menu.js';
import { MinimapSystem }   from '../ui/MinimapSystem.js';
import { PauseMenu }       from '../ui/PauseMenu.js';
import { AudioSystem }     from '../systems/audio/AudioSystem.js';
import { Pioggia }         from '../systems/audio/Pioggia.js';
import { Impostazioni }    from '../systems/Impostazioni.js';
import { coloreCielo }     from '../world/Atmosfera.js';
import { Neve }             from '../world/Neve.js';
import { PreLobby }        from '../ui/PreLobby.js';
import { LoopHud }         from '../ui/LoopHud.js';
import { LoopPartita }     from '../systems/loop/LoopPartita.js';
import { Salvataggio }     from '../systems/loop/Salvataggio.js';
import { applicaPotenziamenti } from '../systems/potenziamenti/Applica.js';
import { stato, LOG } from './Stato.js';
import { _aggiornaTimer } from './Timer.js';
import { verificaFinePartitaVsAI } from './FineVsAI.js';

// ---- Game loop -------------------------------------------

export function loop() {
  if (!stato.inCorso) return;
  stato.rafId = requestAnimationFrame(loop);

  const delta = Math.min(stato.orologio.getDelta(), 0.1);

  if (!stato.finita && stato.input.locked) {
    if (stato.modalita === 'allenamento') {
      _loopAllenamento(delta);
    } else {
      _loopVsAI(delta);
    }
    stato.pioggia?.aggiorna(delta);
  }

  // Camera attiva: in allenamento Hermit può usare il POV ghost (tasto V)
  let cameraAttiva;
  if (stato.modalita === 'allenamento' && stato.ruoloLocale === 'hermit' && stato.training) {
    cameraAttiva = stato.training.cameraAttiva;
  } else {
    const locale = stato.ruoloLocale === 'hunter' ? stato.hunter : stato.hermit;
    cameraAttiva = locale?.camera;
  }

  stato.audio?.aggiornaAscoltatore(cameraAttiva); // orecchie = camera attiva
  if (cameraAttiva) stato.neve?.aggiorna(delta, cameraAttiva.position);
  if (cameraAttiva) stato.renderer.render(stato.scena, cameraAttiva);
}

export function _loopVsAI(delta) {
  let localeVsAI;
  if (stato.ruoloLocale === 'hunter') {
    // Umano = Hunter, AI = Hermit
    stato.hunter.aggiorna(delta, [stato.aiHermit]);
    stato.aiHermit?.aggiorna(delta, [stato.hunter]);
    stato.combattimento.aggiorna(delta, [stato.aiHermit]);
    stato.mappa?.aggiorna(delta, stato.hunter?.camera.position);
    stato.mappa?.atmosfera.impostaVisione(stato.hunter?.falco ?? 0);   // Vista di falco
    stato.hud.aggiorna(stato.hunter, delta);

    // Trappole AI Hermit: aggiorna animazioni e verifica trigger sul Hunter umano
    if (stato.aiHermit?.trappole && stato.hunter?.vivo) {
      stato.aiHermit.trappole.aggiorna(stato.aiHermit.camera, {}, stato.hunter);
    }
    localeVsAI = stato.hunter;

  } else {
    // Umano = Hermit, AI = Hunter
    stato.hermit.aggiorna(delta, [stato.aiHunter]);
    stato.aiHunter?.aggiorna(delta, [stato.hermit]);
    stato.combattimento.aggiorna(delta, [stato.hermit]);
    stato.mappa?.aggiorna(delta, stato.hermit?.camera.position);
    stato.hud.aggiorna(stato.hermit, delta);

    // Le trappole dell'Hermit umano triggerano sull'AIHunter:
    // Hermit.aggiorna() già chiama trappole.aggiorna(camera, tasti, bersaglio)
    // con il primo bersaglio vivo nella lista → già gestito sopra
    localeVsAI = stato.hermit;
  }

  if (stato.minimap && localeVsAI) {
    const euler = new THREE.Euler().setFromQuaternion(localeVsAI.camera.quaternion, 'YXZ');
    stato.minimap.aggiorna(delta, localeVsAI.camera.position, euler.y, stato.input.tasti);
  }

  _aggiornaTimer(delta);
  stato.loop?.aggiorna(delta, !!stato.timer && stato.timer.secondi <= 0);
  stato.loopHud?.aggiorna(stato.loop);
  verificaFinePartitaVsAI();
}

export function _loopAllenamento(delta) {
  if (stato.ruoloLocale === 'hunter') {
    // Il manichino va passato come bersaglio, altrimenti l'accetta non colpisce nulla
    stato.hunter.aggiorna(delta, stato.training.bersagliAllenamento);
    stato.combattimento.aggiorna(delta, stato.training.bersagliAllenamento);
    stato.training.aggiorna(delta);
    stato.training.impostaVisione(stato.hunter.falco ?? 0);   // Vista di falco
    stato.hud.aggiorna(stato.hunter, delta);
  } else {
    stato.hermit.aggiorna(delta, []);
    stato.mappa?.aggiorna(delta, stato.hermit?.camera.position);
    // Il TrainingSystem gestisce trappole e ghost internamente
    stato.training.aggiorna(delta, stato.hermit.camera);
    stato.hud.aggiorna(stato.hermit, delta);
  }
}

