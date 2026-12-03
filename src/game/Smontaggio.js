// ============================================================
// game/Smontaggio.js — smontaggio, pausa e renderer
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
import { _distruggiTimer } from './Timer.js';
import { avviaPartita } from './Partita.js';
import { loop } from './Ciclo.js';

// ---- Smontaggio -------------------------------------------

export function terminaPartita() {
  stato.inCorso = false;
  cancelAnimationFrame(stato.rafId);
  stato.pausa.nascondi();
  document.body.classList.remove('in-pausa');

  stato.scena?.traverse(obj => {
    obj.geometry?.dispose();
    const mat = obj.material;
    (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach(m => m.dispose());
  });

  stato.hunter?.distruggi();
  stato.hermit?.distruggi();
  stato.training?.distruggi();
  stato.aiHunter?.distruggi();
  stato.aiHermit?.distruggi();
  stato.pioggia?.ferma();
  stato.neve?.distruggi();
  stato.neve = null;
  stato.audio?.sospendi();
  stato.hud?.distruggi();
  stato.minimap?.distruggi();
  stato.combattimento?.dropManager?.distruggi();
  _distruggiTimer();
  stato.loop?.distruggi();
  stato.loopHud?.distruggi();
  stato.loop = stato.loopHud = null;
  stato.renderer.renderLists.dispose();
  stato.renderer.clear();

  stato.collisioni = stato.combattimento = null;
  stato.scena = stato.mappa = stato.hunter = stato.hermit = stato.hud = stato.training = null;
  stato.aiHunter = stato.aiHermit = stato.minimap = stato.pioggia = null;
  console.log(`${LOG} Sessione terminata`);
}

export function esciAlMenu() {
  if (document.pointerLockElement) document.exitPointerLock();
  stato.loop?.abbandona(); // uscita a partita in corso: gli hoken in mano sono persi
  terminaPartita();
  avviaPartita();
}

// ---- Pausa ------------------------------------------------

export function onPointerLockChange() {
  if (!stato.inCorso || stato.finita) return;
  if (stato.input.locked) {
    stato.bloccato = true;
    stato.pausa.nascondi();
    document.body.classList.remove('in-pausa');
    stato.orologio.getDelta();
    stato.audio?.riprendi();
  } else if (stato.bloccato) {
    stato.audio?.sospendi();
    stato.input.reset();
    document.body.classList.add('in-pausa');
    stato.pausa.mostraPausa();
  }
}

export function riprendi() {
  const p = stato.canvas.requestPointerLock();
  p?.catch?.(() => console.warn(`${LOG} PointerLock rifiutato`));
}

// ---- Renderer ---------------------------------------------

export function inizializzaRenderer() {
  stato.renderer = new THREE.WebGLRenderer({ canvas: stato.canvas, antialias: true });
  stato.renderer.setSize(window.innerWidth, window.innerHeight);
  stato.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  stato.renderer.shadowMap.enabled = true;
  stato.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
  window.addEventListener('resize', () => {
    stato.renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

