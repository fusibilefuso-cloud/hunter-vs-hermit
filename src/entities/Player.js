// ============================================================
// Player.js — Classe base: movimento FPS, camera, vita
// ============================================================

import { SETTINGS }      from '../settings.js';
import { SandboxSystem } from '../systems/SandboxSystem.js';
import { Energia }       from './Energia.js';
import { aggiornaVerticale } from './PlayerFisica.js';
import { immobilizza, brucia, aggiornaStati } from './StatiPlayer.js';
import { Passi }         from '../systems/audio/Passi.js';

const { PLAYER } = SETTINGS;
const _PI_2 = Math.PI / 2;

export class Player {
  constructor(scena, input, posizioneIniziale) {
    this.scena = scena;
    this.input = input;
    this.vivo  = true;
    this.locale = true; // false = non legge l'input (avversario)
    this.vita  = PLAYER.VITA_MAX;
    this._velY  = 0;
    this._aTerra = true;
    this._energia = new Energia();
    this._immobile = 0;   // s di immobilizzazione (tagliola)
    this._ustione  = 0;   // s di ustione residua
    this.staCorrendo = false;
    this.accovacciato = false;
    this.passi = null;         // suono dei passi (solo giocatore locale, vedi impostaAudio)
    this.combattimento = null; // impostato da game.js (impostaCombattimento)
    this.dropManager   = null;
    this.loop          = null; // LoopPartita (hoken), impostato da game.js nel vs AI
    this.suggerimentoRaccolta = '';
    this.ultimaAzione  = '';
    this.sandbox = new SandboxSystem(this); // inventario, raccolta, lancio, uso
    this._altezza = PLAYER.ALTEZZA; // altezza occhi corrente (varia accovacciandosi)
    this._yaw   = 0;
    this._pitch = 0;
    this._dir   = new THREE.Vector3();
    this._lat   = new THREE.Vector3();
    this._mov   = new THREE.Vector3();

    // Camera FPS
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.copy(posizioneIniziale);
    this.camera.position.y = PLAYER.ALTEZZA;
    scena.add(this.camera);

    // Corpo (collisioni)
    const geo = new THREE.CylinderGeometry(PLAYER.RAGGIO_COLLISIONE, PLAYER.RAGGIO_COLLISIONE, PLAYER.ALTEZZA, 8);
    this.corpo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
    this.corpo.position.copy(posizioneIniziale);
    this.corpo.position.y = PLAYER.ALTEZZA / 2;
    scena.add(this.corpo);

    this._onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', this._onResize);

    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Player creato in`, posizioneIniziale);
  }

  // Collega il sistema di collisioni e corregge lo spawn se dentro un ostacolo
  impostaCollisioni(collisioni) {
    this.collisioni = collisioni;
    collisioni.risolvi(this.camera.position, PLAYER.RAGGIO_COLLISIONE);
    this.camera.position.y = this._terreno(this.camera.position.x, this.camera.position.z) + PLAYER.ALTEZZA;
    this._velY = 0;
    this._aTerra = true;
    this._sincronizzaCorpo();
  }

  aggiorna(delta, bersagli = []) {
    aggiornaStati(this, delta);
    if (!this.vivo || !this.locale || !this.input.locked) return;
    this._aggiornaRotazione();
    this._aggiornaStato(delta);
    this._aggiornaMovimento(delta);
    this._aggiornaVerticale(delta);
    this.passi?.aggiorna(delta);
    this.sandbox.aggiorna(delta, bersagli);
  }

  // Accovacciato (C, toggle) ed energia di corsa
  _aggiornaStato(delta) {
    if (this.input.premuto('KeyC')) this.accovacciato = !this.accovacciato;
    const { x, z } = this.input.leggiDirezione();
    const muove = x !== 0 || z !== 0;

    this.staCorrendo = this._energia.aggiorna(delta, this.input.inCorsa && muove && !this.accovacciato);
  }

  // Quota del terreno sotto (x,z); 0 se non c'è mappa (allenamento)
  _terreno(x, z) {
    return this.collisioni?.altezzaTerreno(x, z) ?? 0;
  }

  // Gravità, salto (Spazio), altezza occhi e aderenza al terreno (vedi PlayerFisica.js)
  _aggiornaVerticale(delta) { aggiornaVerticale(this, delta); }

  _aggiornaRotazione() {
    const { dx, dy } = this.input.leggiMouseDelta();
    this._yaw   -= dx * PLAYER.SENSIBILITA_MOUSE;
    this._pitch -= dy * PLAYER.SENSIBILITA_MOUSE;
    this._pitch  = Math.max(-_PI_2 + 0.01, Math.min(_PI_2 - 0.01, this._pitch));
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this._yaw;
    this.camera.rotation.x = this._pitch;
  }

  _aggiornaMovimento(delta) {
    const { x, z } = this.input.leggiDirezione();
    if ((x === 0 && z === 0) || this._immobile > 0) return;

    const vel = this.staCorrendo ? PLAYER.VELOCITA_CORSA
      : this.accovacciato ? PLAYER.VELOCITA_ACCOVACCIATO : PLAYER.VELOCITA;
    // Pozzanghera: rallenta; correndo fa rumore (onda sonar sulla minimappa)
    const pozza = this.collisioni?.inPozzanghera(this.camera.position.x, this.camera.position.z);
    this._rumorePozza = Math.max(0, (this._rumorePozza ?? 0) - delta);
    if (pozza && this.staCorrendo && this._rumorePozza <= 0) {
      this._rumorePozza = SETTINGS.MAPPA.POZZANGHERE.RUMORE_INTERVALLO;
      this._minimap?.emetti(this.camera.position, 'pozzanghera');
    }
    this.camera.getWorldDirection(this._dir);
    this._dir.y = 0;
    this._dir.normalize();
    this._lat.crossVectors(this._dir, new THREE.Vector3(0, 1, 0));

    this._mov.set(0, 0, 0)
      .addScaledVector(this._dir, -z)
      .addScaledVector(this._lat,  x)
      .normalize()
      .multiplyScalar(vel * delta * (pozza ? SETTINGS.MAPPA.POZZANGHERE.FATTORE_VELOCITA : 1));

    if (this.collisioni) {
      this.collisioni.muovi(this.camera.position, this._mov, PLAYER.RAGGIO_COLLISIONE);
    } else {
      this.camera.position.add(this._mov);
    }
    this._sincronizzaCorpo();
  }

  _sincronizzaCorpo() {
    this.corpo.position.x = this.camera.position.x;
    this.corpo.position.z = this.camera.position.z;
  }

  impostaCombattimento(c) { this.combattimento = c; c?.registra?.(this); }
  immobilizza(s) { immobilizza(this, s); }
  brucia(s)      { brucia(this, s); }
  // Hook: i ruoli possono ridurre il danno (es. parata dell'Hunter)
  _modificaDanno(q, fonte) { return q; }
  impostaDropManager(d)   { this.dropManager = d; }
  notifica(testo)         { this.ultimaAzione = testo; }
  get inventario()        { return this.sandbox.inventario; }

  // Hook per i ruoli: E senza drop vicino / F su oggetto selezionato
  _raccogliExtra() {}
  _usaOggetto(tipo, inventario) { return false; } // false → distrazione

  impostaMinimap(mm) { this._minimap = mm; }
  impostaAudio(audio, mappa) { this.passi = new Passi(audio, this, mappa); }

  // fonte: 'trappola' | 'fuoco' | 'albero' | undefined (colpo diretto)
  subiDanno(q, fonte) {
    if (!this.vivo) return false;
    q = this._modificaDanno(q, fonte);
    this.vita = Math.max(0, this.vita - q);
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Vita: ${this.vita}`);
    this._minimap?.emetti(this.camera.position, 'danno');
    this.ultimoColpo = performance.now(); // l'HUD ne ricava il flash rosso
    this._charBody?.tickRosso();          // tick rosso sul corpo (solo IA)
    if (this.vita <= 0) { this.vivo = false; this._onMorte(); return true; }
    return false;
  }

  _onMorte() {
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Giocatore eliminato`);
    this._charBody?.distruggi(); // l'IA morta sparisce (resta solo il bottino)
    this._charBody = null;
  }

  // Letti dall'HUD
  get energia()  { return this._energia.valore; }
  get _esausto() { return this._energia.esausto; }

  get posizione() { return this.camera.position; }

  // Rimuove oggetti di scena e listener globali (chiamato a fine partita)
  distruggi() {
    window.removeEventListener('resize', this._onResize);
    this.scena.remove(this.camera);
    this.scena.remove(this.corpo);
  }
}
