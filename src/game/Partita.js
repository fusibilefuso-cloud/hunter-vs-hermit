// ============================================================
// game/Partita.js — avvio, impostazioni, neve, audio, ciclo di una partita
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
import { _avviaVsAI } from './VsAI.js';
import { _avviaAllenamento } from './Allenamento.js';
import { esciAlMenu, onPointerLockChange, riprendi, inizializzaRenderer } from './Smontaggio.js';
import { loop } from './Ciclo.js';

// ---- Avvio (una sola volta) -------------------------------

export function inizializza() {
  stato.canvas = document.getElementById('game-canvas');
  inizializzaRenderer();
  stato.input = new InputSystem();
  stato.pausa = new PauseMenu({ onRiprendi: riprendi, onEsci: esciAlMenu });
  document.addEventListener('pointerlockchange', onPointerLockChange);
  collegaImpostazioni();
  avviaPartita();
}

// Impostazioni: i cambi (anche da pausa) si applicano subito a audio e atmosfera
export function collegaImpostazioni() {
  Impostazioni.suCambio(chiave => {
    if (chiave === 'giorno') {
      if (stato.scena) stato.scena.background = new THREE.Color(coloreCielo(Impostazioni.giorno));
      stato.mappa?.atmosfera.applica(Impostazioni.giorno); // luci + fog (assente in allenamento Hunter)
    } else if (chiave === 'neve') {
      _aggiornaNeve();
    } else {
      stato.audio?.aggiornaVolume();
    }
  });
  // Slider rilasciato: suono di prova (l'audio è sospeso in menu e pausa)
  Impostazioni.suAnteprima(() => {
    try {
      stato.audio ??= new AudioSystem(); // creato da un gesto utente, quindi consentito
      stato.audio.anteprima();
    } catch (e) { console.warn(`${LOG} Audio non disponibile:`, e); }
  });
}

// Neve: la crea/rimuove in base all'impostazione (anche a partita in corso)
export function _aggiornaNeve() {
  if (Impostazioni.neve && stato.scena && !stato.neve) stato.neve = new Neve(stato.scena);
  else if (!Impostazioni.neve && stato.neve) { stato.neve.distruggi(); stato.neve = null; }
}

// ---- Ciclo di una partita ---------------------------------

// serie: { ruolo, opzione, taglia } → nuova partita vs AI senza passare dai menu (hoken già in mano)
export async function avviaPartita(serie = null) {
  let scelta, taglia = 0;
  if (serie) {
    scelta = { ruolo: serie.ruolo, opzione: serie.opzione, modalita: 'vsAI' };
    taglia = serie.taglia;
  } else {
    document.body.classList.add('in-menu');
    for (;;) {
      scelta = await new Menu().mostra();
      if (scelta.modalita !== 'vsAI') break;
      const pre = await new PreLobby(scelta.ruolo, scelta.opzione).mostra(); // stash, conversione, hoken da portare
      if (pre) { taglia = pre.taglia; break; }                // null = indietro al menu
    }
    document.body.classList.remove('in-menu');
  }
  stato.taglia = taglia;
  stato.inSerie = !!serie;   // hoken già in mano: non prelevarli di nuovo dallo stash
  stato.ultimaScelta = scelta;
  console.log(`${LOG} Scelta: ruolo=${scelta.ruolo} opzione=${scelta.opzione} modalita=${scelta.modalita}`);

  stato.ruoloLocale = scelta.ruolo;
  stato.modalita    = scelta.modalita;
  stato.finita      = false;
  stato.bloccato    = false;
  stato.input.reset();

  // Scena comune
  stato.scena = new THREE.Scene();
  stato.scena.background = new THREE.Color(coloreCielo(Impostazioni.giorno));
  stato.orologio = new THREE.Clock();
  stato.inCorso  = true;

  if (stato.modalita === 'allenamento') {
    await _avviaAllenamento(scelta);
  } else {
    await _avviaVsAI(scelta);
  }

  _aggiornaNeve();
  if (stato.modalita !== 'allenamento') _avviaAudio(); // allenamento: silenzio
  stato.rafId = requestAnimationFrame(loop);
}

// Audio: contesto creato una volta (dopo il click del menu), pioggia e passi a ogni partita.
// Un errore audio non deve mai fermare il gioco.
export function _avviaAudio() {
  try {
    stato.audio ??= new AudioSystem();
    stato.audio.riprendi();
    stato.pioggia = new Pioggia(stato.audio);
    stato.pioggia.avvia();
    const locale = stato.ruoloLocale === 'hunter' ? stato.hunter : stato.hermit;
    locale?.impostaAudio(stato.audio, stato.mappa);
    // Avversari IA: i loro passi sono sorgenti 3D
    stato.aiHunter?.impostaAudio(stato.audio, stato.mappa);
    stato.aiHermit?.impostaAudio(stato.audio, stato.mappa);
  } catch (e) {
    console.warn(`${LOG} Audio non disponibile:`, e);
  }
}

