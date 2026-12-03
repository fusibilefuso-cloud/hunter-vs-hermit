// AIHunterPercezione.js — arma, percezione (vista/udito), movimento e waypoint dell'AIHunter
// Mixin agganciato al prototype di AIHunter (vedi fondo di AIHunter.js)
import { SETTINGS } from '../settings.js';
import { CACCIA } from './AIHunterCostanti.js';

const { PLAYER, MAPPA } = SETTINGS;
const { ARCO, ACCETTA }  = SETTINGS.HUNTER;
const LOG                = SETTINGS.DEBUG.LOG_PREFIX;
const AI = SETTINGS.AI_HUNTER;

export const AIHunterPercezione = {
  // Scelta casuale arco/accetta, rilanciata dopo ogni attacco
  _scegliArma() {
    this._arma = Math.random() < 0.5 ? 'arco' : 'accetta';
    console.log(`${LOG} AIHunter arma scelta: ${this._arma}`);
  },

  _colpisciAccetta() {
    this._cooldown = ACCETTA.CADENZA;
    this._bersaglio.subiDanno(ACCETTA.DANNO);
    this.ultimaAzione = 'Accetta!';
    console.log(`${LOG} AIHunter colpisce con l'accetta (-${ACCETTA.DANNO})`);
    this._scegliArma();
    this._stato = 'insegue';
  },

  _spara() {
    this.frecce--;
    this._cooldown = AI.CADENZA_SPARO;
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.x += (Math.random() - 0.5) * AI.ERRORE_MIRA;
    dir.z += (Math.random() - 0.5) * AI.ERRORE_MIRA;
    dir.normalize();
    const origine = this.camera.position.clone().addScaledVector(dir, 0.6);
    this.combattimento.scocca(origine, dir, this);
    console.log(`${LOG} AIHunter spara — frecce rimaste: ${this.frecce}`);
    if (this.frecce <= 0) this.frecce = this.frecceMax;
    this._scegliArma();
  },

  // Visibilità: FOV ampio e raggio esteso
  _puoVedere(target) {
    if (this._accecato > 0) return false;   // nube di spore (Creazionista)
    const posAI  = this.camera.position;
    const posTgt = target.posizione;
    const dx = posTgt.x - posAI.x;
    const dz = posTgt.z - posAI.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    // Mimetizzato: si nota solo il bagliore degli hoken (raggio 0 = invisibile)
    if (this._nascostoNelGrano(target, dist)) return false;
    const raggio = target.mimetizzato ? (target.raggioBagliore ?? 0) : CACCIA.RAGGIO_VISIONE * this._fattoreVisibilita(target) * this._fattoreZona(target);
    if (dist > raggio) return false;
    // Sguardo/movimento = (-sin yaw, -cos yaw), coerente con camera e _muoviAvanti
    const dirAI  = new THREE.Vector3(-Math.sin(this._yawAI), 0, -Math.cos(this._yawAI));
    const dirTgt = new THREE.Vector3(dx / dist, 0, dz / dist);
    return dirAI.dot(dirTgt) > CACCIA.COS_FOV_AMPIO;
  },

  // "Udito": rileva il bersaglio vicino anche fuori FOV (simulazione passi/rumore)
  _puoSentire(target) {
    if (this._accecato > 0) return false;
    const posAI  = this.camera.position;
    const posTgt = target.posizione;
    const dx = posTgt.x - posAI.x;
    const dz = posTgt.z - posAI.z;
    if (this._nascostoNelGrano(target, Math.sqrt(dx * dx + dz * dz))) return false;
    return (dx * dx + dz * dz) < (CACCIA.DISTANZA_UDITO * this._fattoreUdito(target)) ** 2;
  },

  // Mimetizzato: da fermo non si sente; camminando solo da molto vicino
  _fattoreUdito(target) {
    if (!target.mimetizzato) return this._fattoreVisibilita(target);
    return target.inMovimento ? SETTINGS.POTENZIAMENTI.MIMETISTA.UDITO_MOV : 0;
  },

  // Accovacciato nel grano alto: invisibile e muto, salvo da molto vicino
  _nascostoNelGrano(target, dist) {
    if (!target.accovacciato || dist < SETTINGS.MAPPA.ZONE.SCOPERTA) return false;
    const p = target.posizione;
    return !!this.collisioni?.zoneIn(p.x, p.z).grano;
  },

  // Nebbia/ombra sul bersaglio riducono la visione
  _fattoreZona(target) {
    const p = target.posizione, z = this.collisioni?.zoneIn(p.x, p.z);
    if (!z) return 1;
    return (z.nebbia ? SETTINGS.MAPPA.ZONE.NEBBIA.FATTORE : 1) * (z.ombra ? SETTINGS.MAPPA.ZONE.OMBRA.FATTORE : 1);
  },

  // Un bersaglio accovacciato è meno visibile e più silenzioso
  _fattoreVisibilita(target) {
    return target.accovacciato ? PLAYER.VISIBILITA_ACCOVACCIATO : 1;
  },

  _ruotaVerso(dx, dz, delta, velocita) {
    const targetYaw = Math.atan2(dx, dz) + Math.PI;
    let diff = ((targetYaw - this._yawAI) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const maxRot = velocita * delta;
    diff = Math.max(-maxRot, Math.min(maxRot, diff));
    this._yawAI += diff;
  },

  _muoviAvanti(delta, velocita) {
    if (this._immobile > 0) return;
    velocita *= this._rallenta?.molt ?? 1;   // pozza di resina
    const mov = new THREE.Vector3(
      Math.sin(this._yawAI + Math.PI), 0,
      Math.cos(this._yawAI + Math.PI),
    ).multiplyScalar(velocita * delta);
    this.collisioni.muovi(this.camera.position, mov, PLAYER.RAGGIO_COLLISIONE);
    this._sincronizzaCorpo();
    this._aggiornaVerticale(delta);
  },

  // Waypoint sistematico: divide la mappa in 9 settori e li visita a rotazione
  _nextWaypointSistematico() {
    const settori = [
      [-40, -40], [0, -40], [40, -40],
      [-40,   0], [0,   0], [40,   0],
      [-40,  40], [0,  40], [40,  40],
    ];
    this._indiceSettore = (this._indiceSettore + 1) % settori.length;
    const [sx, sz] = settori[this._indiceSettore];
    // Offset casuale dentro il settore
    return new THREE.Vector3(
      sx + (Math.random() - 0.5) * 24,
      0,
      sz + (Math.random() - 0.5) * 24,
    );
  },

  _nuovoWaypoint() {
    const hx = MAPPA.LARGHEZZA / 2 - 5;
    const hz = MAPPA.PROFONDITA / 2 - 5;
    return new THREE.Vector3(
      (Math.random() * 2 - 1) * hx, 0,
      (Math.random() * 2 - 1) * hz,
    );
  },
};
