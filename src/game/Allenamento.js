// ============================================================
// game/Allenamento.js — avvio allenamento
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

// ---- Allenamento ------------------------------------------

export async function _avviaAllenamento(scelta) {
  if (scelta.ruolo === 'hunter') {
    // Hunter training: scena minimale, manichino, armi disponibili
    stato.hunter = new Hunter(
      stato.scena, stato.input,
      new THREE.Vector3(0, 0, 0),
      scelta.opzione
    );
    stato.hunter.locale = true;
    stato.hunter.vistaArma.m.gruppo.visible = true;

    // Sistema di collisioni vuoto (solo confini)
    stato.collisioni = new CollisionSystem(stato.scena);
    stato.hunter.impostaCollisioni(stato.collisioni);

    stato.combattimento = new CombatSystem(stato.scena, null, stato.collisioni);
    stato.hunter.impostaCombattimento(stato.combattimento);
    stato.hunter.impostaDropManager(stato.combattimento.dropManager);
    applicaPotenziamenti(stato.hunter, scelta, true); // allenamento: tutti sbloccati

    // TrainingSystem crea il manichino e la scena
    stato.training = TrainingSystem.creaHunter(
      stato.scena, stato.input, stato.hunter.camera, stato.hunter,
    );

    // Esponi il manichino al CombatSystem come bersaglio
    stato.combattimento.setBersagliAllenamento(stato.training.bersagliAllenamento);
    stato.training.impostaCombattimento(stato.combattimento);

    stato.hud = new HUD('hunter', false);

  } else {
    // Hermit training: mappa completa, trappole illimitate, ghost
    stato.mappa = new Map(stato.scena);
    stato.collisioni = new CollisionSystem(stato.scena);
    stato.collisioni.aggiungiAlberi(stato.mappa.alberi);
    stato.collisioni.impostaTerreno(stato.mappa);

    stato.hermit = new Hermit(
      stato.scena, stato.input,
      new THREE.Vector3(0, 0, 0),
      stato.mappa
    );
    stato.hermit.locale = true;
    stato.hermit.impostaCollisioni(stato.collisioni);
    applicaPotenziamenti(stato.hermit, scelta, true); // allenamento: tutti sbloccati

    stato.training = TrainingSystem.creaHermit(
      stato.scena, stato.input, stato.hermit.camera, stato.mappa, stato.hermit,
    );

    // Sostituisce il TrapSystem interno dell'Hermit con quello senza limiti
    stato.hermit.trappole.distruggi();
    stato.hermit.trappole = stato.training.trappole;
    stato.hermit.trappole.inventario = stato.hermit.inventario;
    stato.hermit.trappole.borsa = stato.hermit.borsa;   // Creazionista

    stato.hud = new HUD('hermit', false);
  }

  console.log(`${LOG} Allenamento avviato — ruolo: ${scelta.ruolo}`);
}

