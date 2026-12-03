// ============================================================
// game/Timer.js — conto alla rovescia (vsAI)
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

// ---- Timer countdown (vsAI) ------------------------------

export function _creaTimer() {
  const el = document.createElement('div');
  el.id = 'timer-vsai';
  el.style.cssText = [
    'position:fixed',
    'top:196px',       // sotto la minimappa (160px + padding) e la sua etichetta
    'right:14px',
    'font-family:"Courier New",monospace',
    'font-size:1.1rem',
    'letter-spacing:.12em',
    'color:rgba(200,220,180,.85)',
    'text-shadow:0 1px 4px rgba(0,0,0,.9)',
    'pointer-events:none',
    'z-index:50',
    'line-height:1',
  ].join(';');
  el.textContent = '3:00';
  document.body.appendChild(el);
  return { secondi: 180, el };
}

export function _aggiornaTimer(delta) {
  if (!stato.timer) return;
  stato.timer.secondi -= delta;
  if (stato.timer.secondi < 0) stato.timer.secondi = 0;
  const s = Math.ceil(stato.timer.secondi);
  const mm = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, '0');
  // Colore rosso lampeggiante negli ultimi 30s
  if (s <= 30) {
    stato.timer.el.style.color = stato.timer.secondi % 1 < 0.5
      ? 'rgba(255,80,60,.95)' : 'rgba(200,220,180,.6)';
  }
  stato.timer.el.textContent = `${mm}:${ss}`;
}

export function _distruggiTimer() {
  stato.timer?.el?.remove();
  stato.timer = null;
}

