// ============================================================
// game/FineVsAI.js — fine partita vs AI, scelta Eremita, esito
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
import { avviaPartita } from './Partita.js';
import { terminaPartita } from './Smontaggio.js';
import { loop } from './Ciclo.js';

// ---- Fine partita vs AI ----------------------------------

export function verificaFinePartitaVsAI() {
  // Con il loop hoken è LoopPartita a decidere l'esito (uccisione, loot, timer)
  if (stato.loop) {
    if (stato.loop.fase === 'scelta') _mostraScelta(stato.loop);
    else if (stato.loop.esito) _mostraEsito(stato.loop.esito);
    return;
  }
  let vincitore = null;
  // Timer scaduto → se l'Hermit è sopravvissuto, vince
  if (stato.timer && stato.timer.secondi <= 0) {
    if (stato.ruoloLocale === 'hermit') {
      vincitore = stato.hermit?.vivo ? 'hermit' : 'ai_hunter';
    } else {
      vincitore = stato.aiHermit?.vivo ? 'ai_hermit' : 'hunter';
    }
  }

  if (!vincitore) {
    if (stato.ruoloLocale === 'hunter') {
      if (!stato.hunter?.vivo)         vincitore = 'ai_hermit';
      else if (!stato.aiHermit?.vivo)  vincitore = 'hunter';
    } else {
      if (!stato.hermit?.vivo)         vincitore = 'ai_hunter';
      else if (!stato.aiHunter?.vivo)  vincitore = 'hermit';
    }
  }

  if (!vincitore) return;

  stato.finita = true;
  stato.input.reset();
  document.body.classList.add('in-pausa');
  if (document.pointerLockElement) document.exitPointerLock();

  // Mostra "hai vinto" o "hai perso"
  const locale = stato.ruoloLocale;
  const haVinto = vincitore === locale;
  stato.pausa.mostraFine(haVinto ? locale : (locale === 'hunter' ? 'hermit' : 'hunter'));
  console.log(`${LOG} Fine vsAI — vincitore: ${vincitore}`);
}

// Eremita vincitore: resta nella lobby (nuovo Hunter) oppure esce
export function _mostraScelta(loop) {
  stato.finita = true;
  stato.input.reset();
  document.body.classList.add('in-pausa');
  if (document.pointerLockElement) document.exitPointerLock();
  stato.pausa.mostraScelta({ pila: loop.pila, tassa: loop.tassaUscita }, az => {
    loop.scegli(az);
    const e = loop.esito;
    if (e?.continua) _continuaSerie(e.portati);
    else _mostraEsito(e);
  });
}

export function _continuaSerie(taglia) {
  const { ruolo, opzione } = stato.ultimaScelta;
  document.body.classList.remove('in-pausa');
  terminaPartita();
  avviaPartita({ ruolo, opzione, taglia });
}

export function _mostraEsito(esito) {
  stato.finita = true;
  stato.input.reset();
  document.body.classList.add('in-pausa');
  if (document.pointerLockElement) document.exitPointerLock();
  stato.pausa.mostraRisultato(esito);
  console.log(`${LOG} Fine vsAI (loop) — ${esito.titolo}`);
}

