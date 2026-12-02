// ============================================================
// game.js — Entry point: inizializza Three.js e gestisce il ciclo
// menu → partita|allenamento → (pausa / fine) → menu
// ============================================================

import './three-global.js'; // deve restare il primo import
import { SETTINGS }        from './settings.js';
import { InputSystem }     from './systems/InputSystem.js';
import { CollisionSystem } from './systems/CollisionSystem.js';
import { CombatSystem }    from './systems/CombatSystem.js';
import { TrainingSystem }  from './systems/TrainingSystem.js';
import { AIHunter }        from './entities/AIHunter.js';
import { AIHermit }        from './entities/AIHermit.js';
import { Map }             from './world/Map.js';
import { Hunter }          from './entities/Hunter.js';
import { Hermit }          from './entities/Hermit.js';
import { HUD }             from './ui/HUD.js';
import { Menu }            from './ui/Menu.js';
import { MinimapSystem }   from './ui/MinimapSystem.js';
import { PauseMenu }       from './ui/PauseMenu.js';
import { AudioSystem }     from './systems/audio/AudioSystem.js';
import { Pioggia }         from './systems/audio/Pioggia.js';
import { Impostazioni }    from './systems/Impostazioni.js';
import { coloreCielo }     from './world/Atmosfera.js';
import { PreLobby }        from './ui/PreLobby.js';
import { LoopHud }         from './ui/LoopHud.js';
import { LoopPartita }     from './systems/loop/LoopPartita.js';
import { Salvataggio }     from './systems/loop/Salvataggio.js';

const LOG = SETTINGS.DEBUG.LOG_PREFIX;

// ---- Stato globale del gioco ------------------------------

const stato = {
  // creati una sola volta e riusati tra le partite
  renderer: null, input: null, pausa: null, canvas: null,
  // ricreati a ogni partita/allenamento
  scena: null, orologio: null, mappa: null, collisioni: null, combattimento: null,
  hunter: null, hermit: null, hud: null,
  audio: null,          // AudioSystem (creato una volta, riusato)
  pioggia: null,        // Pioggia (suono ambientale della partita)
  minimap: null,        // MinimapSystem (minimap HUD)
  timer: null,          // { secondi, el } — conto alla rovescia vsAI
  training: null,       // TrainingSystem attivo (solo modalità allenamento)
  aiHunter: null,       // AIHunter (modalità vsAI)
  aiHermit: null,       // AIHermit (modalità vsAI)
  loop: null,           // LoopPartita (hoken, solo vsAI)
  loopHud: null,        // LoopHud (hoken in mano, loot, suggerimenti)
  taglia: 0,            // hoken portati in questa partita (scelti in pre-lobby)
  ruoloLocale: null,
  modalita: 'vsAI',     // 'allenamento' | 'vsAI'
  inCorso:  false,
  finita:   false,
  bloccato: false,
  rafId:    0,
};


// ---- Timer countdown (vsAI) ------------------------------

function _creaTimer() {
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

function _aggiornaTimer(delta) {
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

function _distruggiTimer() {
  stato.timer?.el?.remove();
  stato.timer = null;
}

// ---- Avvio (una sola volta) -------------------------------

function inizializza() {
  stato.canvas = document.getElementById('game-canvas');
  inizializzaRenderer();
  stato.input = new InputSystem();
  stato.pausa = new PauseMenu({ onRiprendi: riprendi, onEsci: esciAlMenu });
  document.addEventListener('pointerlockchange', onPointerLockChange);
  collegaImpostazioni();
  avviaPartita();
}

// Impostazioni: i cambi (anche da pausa) si applicano subito a audio e atmosfera
function collegaImpostazioni() {
  Impostazioni.suCambio(chiave => {
    if (chiave === 'giorno') {
      if (stato.scena) stato.scena.background = new THREE.Color(coloreCielo(Impostazioni.giorno));
      stato.mappa?.atmosfera.applica(Impostazioni.giorno); // luci + fog (assente in allenamento Hunter)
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

// ---- Ciclo di una partita ---------------------------------

// serie: { ruolo, opzione, taglia } → nuova partita vs AI senza passare dai menu (hoken già in mano)
async function avviaPartita(serie = null) {
  let scelta, taglia = 0;
  if (serie) {
    scelta = { ruolo: serie.ruolo, opzione: serie.opzione, modalita: 'vsAI' };
    taglia = serie.taglia;
  } else {
    document.body.classList.add('in-menu');
    for (;;) {
      scelta = await new Menu().mostra();
      if (scelta.modalita !== 'vsAI') break;
      const pre = await new PreLobby(scelta.ruolo).mostra(); // stash, conversione, hoken da portare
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

  if (stato.modalita !== 'allenamento') _avviaAudio(); // allenamento: silenzio
  stato.rafId = requestAnimationFrame(loop);
}

// Audio: contesto creato una volta (dopo il click del menu), pioggia e passi a ogni partita.
// Un errore audio non deve mai fermare il gioco.
function _avviaAudio() {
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

// ---- vs AI ------------------------------------------------

async function _avviaVsAI(scelta) {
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
function _creaLoop(ruolo) {
  const locale = ruolo === 'hunter' ? stato.hunter : stato.hermit;
  const ia     = ruolo === 'hunter' ? stato.aiHermit : stato.aiHunter;
  if (!stato.inSerie && !Salvataggio.preleva(stato.taglia)) stato.taglia = 0; // stash cambiato: si parte a mani vuote
  stato.loop = new LoopPartita({
    ruolo, taglia: stato.taglia, scena: stato.scena, mappa: stato.mappa, locale, ia,
  });
  stato.loopHud = new LoopHud();
}

// ---- Allenamento ------------------------------------------

async function _avviaAllenamento(scelta) {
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

    // TrainingSystem crea il manichino e la scena
    stato.training = TrainingSystem.creaHunter(
      stato.scena, stato.input, stato.hunter.camera, stato.hunter,
    );

    // Esponi il manichino al CombatSystem come bersaglio
    stato.combattimento.setBersagliAllenamento(stato.training.bersagliAllenamento);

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

    stato.training = TrainingSystem.creaHermit(
      stato.scena, stato.input, stato.hermit.camera, stato.mappa, stato.hermit,
    );

    // Sostituisce il TrapSystem interno dell'Hermit con quello senza limiti
    stato.hermit.trappole.distruggi();
    stato.hermit.trappole = stato.training.trappole;
    stato.hermit.trappole.inventario = stato.hermit.inventario;

    stato.hud = new HUD('hermit', false);
  }

  console.log(`${LOG} Allenamento avviato — ruolo: ${scelta.ruolo}`);
}

// ---- Smontaggio -------------------------------------------

function terminaPartita() {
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

function esciAlMenu() {
  if (document.pointerLockElement) document.exitPointerLock();
  stato.loop?.abbandona(); // uscita a partita in corso: gli hoken in mano sono persi
  terminaPartita();
  avviaPartita();
}

// ---- Pausa ------------------------------------------------

function onPointerLockChange() {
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

function riprendi() {
  const p = stato.canvas.requestPointerLock();
  p?.catch?.(() => console.warn(`${LOG} PointerLock rifiutato`));
}

// ---- Renderer ---------------------------------------------

function inizializzaRenderer() {
  stato.renderer = new THREE.WebGLRenderer({ canvas: stato.canvas, antialias: true });
  stato.renderer.setSize(window.innerWidth, window.innerHeight);
  stato.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  stato.renderer.shadowMap.enabled = true;
  stato.renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
  window.addEventListener('resize', () => {
    stato.renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// ---- Game loop -------------------------------------------

function loop() {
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
  if (cameraAttiva) stato.renderer.render(stato.scena, cameraAttiva);
}

function _loopVsAI(delta) {
  let localeVsAI;
  if (stato.ruoloLocale === 'hunter') {
    // Umano = Hunter, AI = Hermit
    stato.hunter.aggiorna(delta, [stato.aiHermit]);
    stato.aiHermit?.aggiorna(delta, [stato.hunter]);
    stato.combattimento.aggiorna(delta, [stato.aiHermit]);
    stato.mappa?.aggiorna(delta, stato.hunter?.camera.position);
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

function _loopAllenamento(delta) {
  if (stato.ruoloLocale === 'hunter') {
    // Il manichino va passato come bersaglio, altrimenti l'accetta non colpisce nulla
    stato.hunter.aggiorna(delta, stato.training.bersagliAllenamento);
    stato.combattimento.aggiorna(delta, stato.training.bersagliAllenamento);
    stato.training.aggiorna(delta);
    stato.hud.aggiorna(stato.hunter, delta);
  } else {
    stato.hermit.aggiorna(delta, []);
    stato.mappa?.aggiorna(delta, stato.hermit?.camera.position);
    // Il TrainingSystem gestisce trappole e ghost internamente
    stato.training.aggiorna(delta, stato.hermit.camera);
    stato.hud.aggiorna(stato.hermit, delta);
  }
}

// ---- Fine partita vs AI ----------------------------------

function verificaFinePartitaVsAI() {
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
function _mostraScelta(loop) {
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

function _continuaSerie(taglia) {
  const { ruolo, opzione } = stato.ultimaScelta;
  document.body.classList.remove('in-pausa');
  terminaPartita();
  avviaPartita({ ruolo, opzione, taglia });
}

function _mostraEsito(esito) {
  stato.finita = true;
  stato.input.reset();
  document.body.classList.add('in-pausa');
  if (document.pointerLockElement) document.exitPointerLock();
  stato.pausa.mostraRisultato(esito);
  console.log(`${LOG} Fine vsAI (loop) — ${esito.titolo}`);
}

// ---- Avvio -----------------------------------------------

inizializza();
