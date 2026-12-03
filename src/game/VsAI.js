// ============================================================
// game/VsAI.js — avvio partita vs AI e loop hoken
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
import { _creaTimer } from './Timer.js';
import { loop } from './Ciclo.js';

// ---- vs AI ------------------------------------------------

export async function _avviaVsAI(scelta) {
  stato.mappa = new Map(stato.scena);
  stato.collisioni = new CollisionSystem(stato.scena);
  stato.collisioni.aggiungiAlberi(stato.mappa.alberi);
  stato.collisioni.impostaTerreno(stato.mappa);

  if (scelta.ruolo === 'hunter') {
    // Giocatore = Hunter umano, avversario = AI Hermit
    stato.hunter = new Hunter(
      stato.scena, stato.input,
      new THREE.Vector3(-15, 0, -15),
      scelta.opzione,
    );
    stato.hunter.locale = true;
    stato.hunter.vistaArma.m.gruppo.visible = true;
    stato.hunter.impostaCollisioni(stato.collisioni);

    stato.combattimento = new CombatSystem(stato.scena, stato.mappa, stato.collisioni);
    stato.hunter.impostaCombattimento(stato.combattimento);
    stato.hunter.impostaDropManager(stato.combattimento.dropManager);
    applicaPotenziamenti(stato.hunter, scelta);

    // AI Hermit come avversario
    stato.aiHermit = new AIHermit(
      stato.scena, stato.input,
      new THREE.Vector3(15, 0, 15),
      stato.mappa,
      stato.collisioni,
    );
    stato.combattimento.registra(stato.aiHermit);

    // NON chiamare camera.layers.enable(1) sul Hunter → trappole invisibili

    stato.hud = new HUD('hunter');

    // Minimap — Hunter vede sonar ma non trappole (Hermit è AI)
    stato.minimap = new MinimapSystem(stato.mappa, 'hunter');
    stato.combattimento.impostaMinimap(stato.minimap);
    stato.hunter.impostaMinimap(stato.minimap);
    stato.aiHermit?.trappole?.impostaMinimap(stato.minimap);

  } else {
    // Giocatore = Hermit umano, avversario = AI Hunter
    stato.hermit = new Hermit(
      stato.scena, stato.input,
      new THREE.Vector3(15, 0, 15),
      stato.mappa,
    );
    stato.hermit.locale = true;
    stato.hermit.impostaCollisioni(stato.collisioni);

    stato.combattimento = new CombatSystem(stato.scena, stato.mappa, stato.collisioni);
    stato.hermit.impostaCombattimento(stato.combattimento);
    stato.hermit.impostaDropManager(stato.combattimento.dropManager);
    applicaPotenziamenti(stato.hermit, scelta);

    // AI Hunter come avversario
    stato.aiHunter = new AIHunter(
      stato.scena, stato.input,
      new THREE.Vector3(-15, 0, -15),
      stato.combattimento,
      stato.collisioni,
    );

    stato.hud = new HUD('hermit');

    // Minimap — Hermit vede le proprie trappole
    stato.minimap = new MinimapSystem(stato.mappa, 'hermit');
    stato.combattimento.impostaMinimap(stato.minimap);
    stato.hermit.impostaMinimap(stato.minimap);
    stato.hermit.trappole?.impostaMinimap(stato.minimap);
  }

  _creaLoop(scelta.ruolo);

  // Timer 3 minuti
  stato.timer = _creaTimer();
  console.log(`${LOG} vsAI avviato — locale: ${scelta.ruolo}`);
}

// Loop hoken: preleva dallo stash la taglia scelta e crea regole + HUD
export function _creaLoop(ruolo) {
  const locale = ruolo === 'hunter' ? stato.hunter : stato.hermit;
  const ia     = ruolo === 'hunter' ? stato.aiHermit : stato.aiHunter;
  if (!stato.inSerie && !Salvataggio.preleva(stato.taglia)) stato.taglia = 0; // stash cambiato: si parte a mani vuote
  stato.loop = new LoopPartita({
    ruolo, taglia: stato.taglia, scena: stato.scena, mappa: stato.mappa, locale, ia,
  });
  stato.loopHud = new LoopHud();
}

