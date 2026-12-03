// TrainingHunter.js — allenamento Hunter (campo prove con manichini, nebbia fitta)

import { SETTINGS } from '../settings.js';
import { Mannequin } from '../entities/Mannequin.js';
import { TrapSystem } from './TrapSystem.js';
import { PoligonoHunter } from './PoligonoHunter.js';


const LOG = SETTINGS.DEBUG.LOG_PREFIX;
const FOG_ALLENAMENTO = 0.08;   // densità della nebbia nel campo prove Hunter

export class HunterTraining {
  /**
   * @param {THREE.Scene}  scena
   * @param {InputSystem}  input
   * @param {THREE.Camera} camera
   * @param {Hunter}       hunter   — per resettare posizione / munizioni
   */
  constructor(scena, input, camera, hunter) {
    this.scena   = scena;
    this.input   = input;
    this.camera  = camera;
    this.hunter  = hunter;
    this._posIniziale = camera.position.clone();
    this._tasto_r = false;

    // Luce per vedere il manichino
    const luce = new THREE.DirectionalLight(0xffffff, 1.2);
    luce.position.set(5, 10, 5);
    scena.add(luce);
    scena.add(new THREE.AmbientLight(0x334422, 0.8));
    this._luci = [luce];

    // Nebbia fitta: serve a provare la Vista di falco (manichino oltre la nebbia)
    this._fog = new THREE.FogExp2(SETTINGS.MAPPA.COLORE_CIELO, FOG_ALLENAMENTO);
    scena.fog = this._fog;

    // Pavimento
    const geoP = new THREE.PlaneGeometry(80, 80);
    const matP = new THREE.MeshStandardMaterial({ color: 0x1a2e0a });
    this._pavimento = new THREE.Mesh(geoP, matP);
    this._pavimento.rotation.x = -Math.PI / 2;
    scena.add(this._pavimento);

    // Manichino a 8 unità di fronte
    const posMan = new THREE.Vector3(0, 0, -8);
    this.manichino = new Mannequin(scena, posMan);
    this.poligono = new PoligonoHunter(scena, hunter);   // campo prove dei potenziamenti
    this._bersagli = [this.manichino, ...this.poligono.manichini];

    this._creaHUDTesto();
    console.log(`${LOG} HunterTraining pronto`);
  }

  aggiorna(delta) {
    // R — reset completo
    const r = this.input.tasti?.r ?? false;
    if (r && !this._tasto_r) this._resetCompleto();
    this._tasto_r = r;

    this.manichino.aggiorna(delta, this.camera);
    this.poligono.aggiorna(delta, this.camera);
    this._aggiornaTesto();
  }

  _resetCompleto() {
    // Resetta manichino
    this.manichino.reset();
    this.poligono.reset();

    // Resetta posizione giocatore
    this.camera.position.copy(this._posIniziale);
    this.camera.position.y = SETTINGS.PLAYER.ALTEZZA;

    // Resetta vita e munizioni Hunter
    if (this.hunter) {
      this.hunter.vita  = SETTINGS.PLAYER.VITA_MAX;
      this.hunter.vivo  = true;
      if (this.hunter.tipoArma === 'arco') {
        this.hunter.frecce = this.hunter.frecceMax;
      } else {
        this.hunter.affilatura = SETTINGS.HUNTER.ACCETTA.AFFILATURA_MAX;
      }
      this.hunter.ultimaAzione = 'Reset completato';
    }
    console.log(`${LOG} HunterTraining: reset completo`);
  }

  // Espone il manichino come bersaglio per CombatSystem
  get bersagliAllenamento() { return this._bersagli; }

  // Vista di falco: 0 = nebbia piena, 1 = ridotta
  impostaVisione(f) {
    this._fog.density = FOG_ALLENAMENTO * (1 - f * (1 - SETTINGS.POTENZIAMENTI.VISTA_FALCO.FOG_MOLT));
  }

  // Il CombatSystem deve conoscere le trappole del campo prove (Giovanna d'Arco le fa esplodere)
  impostaCombattimento(c) { c.sistemiTrappole.push(this.poligono.trap); }

  distruggi() {
    this.manichino.distruggi();
    this.poligono.distruggi();
    this.scena.remove(this._pavimento);
    for (const l of this._luci) this.scena.remove(l);
    this._rimuoviHUDTesto();
  }

  _creaHUDTesto() {
    this._hudEl = document.createElement('div');
    this._hudEl.id = 'training-hud';
    this._hudEl.style.cssText = `
      position:fixed; bottom:40px; left:50%; transform:translateX(-50%);
      font-family:'Courier New',monospace; color:rgba(200,220,160,.85);
      font-size:12px; letter-spacing:.1em; text-align:center;
      text-shadow:0 1px 3px rgba(0,0,0,.9); pointer-events:none;
    `;
    document.body.appendChild(this._hudEl);
    this._aggiornaTesto();
  }

  _aggiornaTesto() {
    if (!this._hudEl) return;
    const v = Math.ceil(this.manichino.vita);
    const stato = this.manichino.vivo ? `HP: ${v} / 100` : '💀 ELIMINATO';
    this._hudEl.innerHTML =
      `⬟ ALLENAMENTO HUNTER · ${stato}<br>` +
      `Click / Spazio — spara · <b>R — reset completo</b> (manichini, trappole, scorta)<br>` +
      `Campo prove: lontano (−Z, uno oltre la nebbia: Vista di falco) · ambulante (Macellaio, pista di sangue) · trappole a sinistra (Giovanna d'Arco)`;
  }

  _rimuoviHUDTesto() {
    if (this._hudEl) { this._hudEl.remove(); this._hudEl = null; }
  }
}
