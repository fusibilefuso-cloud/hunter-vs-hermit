// ============================================================
// Player.js — Classe base: movimento FPS, camera, vita
// ============================================================

import { SETTINGS }      from '../settings.js';
import { SandboxSystem } from '../systems/SandboxSystem.js';
import { Energia }       from './Energia.js';
import { aggiornaVerticale } from './PlayerFisica.js';
import { immobilizza, brucia, rallenta, accieca, aggiornaStati } from './StatiPlayer.js';
import { Passi }         from '../systems/audio/Passi.js';
import { PlayerMovimento } from './PlayerMovimento.js';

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
    this.mimetizzato = false;     // Mimetista: travestito da sagoma (vedi HermitMimetista)
    this.moltMovimento = 1;       // moltiplicatore velocità (es. Vista di falco)
    this.corsaBloccata = false;   // true = non si può correre
    this.potenziamenti = new Set(); // id acquistati con gli hoken (vedi systems/potenziamenti)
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

    this.staCorrendo = this._energia.aggiorna(delta, this.input.inCorsa && muove && !this.accovacciato && !this.corsaBloccata);
  }

  // Quota del terreno sotto (x,z); 0 se non c'è mappa (allenamento)
  _terreno(x, z) {
    return this.collisioni?.altezzaTerreno(x, z) ?? 0;
  }

  // Gravità, salto (Spazio), altezza occhi e aderenza al terreno (vedi PlayerFisica.js)
  _aggiornaVerticale(delta) { aggiornaVerticale(this, delta); }


  impostaCombattimento(c) { this.combattimento = c; c?.registra?.(this); }
  immobilizza(s) { immobilizza(this, s); }
  brucia(s)      { brucia(this, s); }
  rallenta(s, m) { rallenta(this, s, m); }
  accieca(s)     { accieca(this, s); }
  // Hook: i ruoli possono ridurre il danno (es. parata dell'Hunter)
  _modificaDanno(q, fonte) { return q; }
  impostaDropManager(d)   { this.dropManager = d; }
  notifica(testo)         { this.ultimaAzione = testo; }
  get inventario()        { return this.sandbox.inventario; }

  // Potenziamenti: i ruoli reagiscono in impostaPotenziamenti (es. Hermit: slot trappole)
  impostaPotenziamenti(ids) { this.potenziamenti = new Set(ids); }
  ha(id)                  { return this.potenziamenti.has(id); }
  // Accovacciato nel grano alto: nascosto e muto (velocità invariata)
  get nelGrano() { const p = this.camera.position; return this.accovacciato && !!this.collisioni?.zoneIn(p.x, p.z).grano; }
  get silenzioso()        { return this.mimetizzato || (this.accovacciato && this.ha('passoSilenzioso')); } // Passo silenzioso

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

// Metodi spostati in PlayerMovimento.js (file sotto 200 righe)
Object.defineProperties(Player.prototype, Object.getOwnPropertyDescriptors(PlayerMovimento));
