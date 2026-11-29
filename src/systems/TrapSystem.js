// ============================================================
// TrapSystem.js — Trappole dell'Hermit
//
// Tipi:
//   1 'mina'         — disco a terra (guarda il terreno), esplode per prossimità
//   2 'bomba_albero' — si aggancia al tronco mirato, esplode per prossimità
//   3 'tagliola'     — a terra, danno + immobilizza il bersaglio
//
// Controlli: 1/2/3 cambia tipo · click sinistro TENUTO 2s = innesca
//            E TENUTO 3s su una trappola = disinnesca
//            Z arma il rinforzo (costa 1 pietra): la prossima trappola è più forte
// Effetti, esplosioni e reazione a catena → TrapTrigger.js
//
// Visibilità: le mesh sono su SETTINGS.HERMIT.LAYER_TRAPPOLE (layer 1).
// ============================================================

import { SETTINGS } from '../settings.js';
import { creaMeshMina, creaMeshBomba, creaMeshTagliola, rinforzaMesh } from './TrapMeshes.js';
import { verificaTrigger } from './TrapTrigger.js';
import { AnteprimaTrappola } from './AnteprimaTrappola.js';

const H  = SETTINGS.HERMIT;
const LT = H.LAYER_TRAPPOLE;
const TIPI = ['mina', 'bomba_albero', 'tagliola'];
const NOMI = { mina: 'Mina', bomba_albero: 'Bomba albero', tagliola: 'Tagliola' };

class Trappola {
  constructor(tipo, mesh, posizione, albero = null) {
    this.tipo      = tipo;
    this.mesh      = mesh;
    this.posizione = posizione;
    this.albero    = albero;
    this.attiva    = true;
    this.rinforzata = false;
    this.miccia    = null;   // s alla detonazione a catena (null = nessuna)
  }

  aggiornaPostura() {
    if (!this.albero || !this.mesh.parent) return;
    this.mesh.getWorldPosition(this.posizione);
  }
}

export class TrapSystem {
  constructor(scena, mappa, opzioni = {}) {
    this.scena      = scena;
    this.mappa      = mappa;
    this._senzaLimite = opzioni.senzaLimite ?? false;
    this.trappole   = [];
    this.selezionata = 'mina';
    this._raycaster  = new THREE.Raycaster();
    this._raycaster.layers.set(LT);
    this._centro     = new THREE.Vector2(0, 0);
    this._tPrec      = performance.now();
    this._tasto      = { 1: false, 2: false, 3: false };
    this._innesco    = null;   // { chiave, punto, t } piazzamento in corso
    this._disinnesco = null;   // { trappola, t } disinnesco in corso
    this._attesaRilascio = false;
    this.progresso   = null;   // { testo, frazione } per l'HUD
    this.rinforzo    = false;  // prossima trappola rinforzata (Z)
    this.inventario  = null;   // impostato da Hermit (serve per il rinforzo)
    this._anteprima  = new AnteprimaTrappola(scena, p => this._quotaTerreno(p));
  }

  /** Z: arma/disarma il rinforzo del prossimo piazzamento (costa una pietra) */
  alternaRinforzo() {
    if (this.rinforzo) { this.rinforzo = false; return 'Rinforzo annullato'; }
    if (!this.inventario) return 'Rinforzo non disponibile';
    if (!this._senzaLimite && this.inventario.conta(H.RINFORZO.COSTO) < 1) return `Rinforzo: serve 1 ${H.RINFORZO.COSTO}`;
    this.rinforzo = true;
    return 'Rinforzo armato: la prossima trappola sarà più forte';
  }

  // Alla posa: se armato consuma la pietra e potenzia la trappola
  _applicaRinforzo(trappola) {
    if (!this.rinforzo) return;
    this.rinforzo = false;
    if (!this._senzaLimite && !this.inventario?.rimuovi(H.RINFORZO.COSTO)) return;
    trappola.rinforzata = true;
    rinforzaMesh(trappola.mesh);
  }

  impostaMinimap(mm) { this._minimap = mm; }

  get slotsLiberi() {
    if (this._senzaLimite) return Infinity;
    return H.MAX_TRAPPOLE - this.trappole.length;
  }
  get totaleAttive() { return this.trappole.length; }

  get statoHUD() {
    return {
      selezionata: this.selezionata,
      attive: this.trappole.length,
      max: this._senzaLimite ? '∞' : H.MAX_TRAPPOLE,
      totale: this._senzaLimite ? Math.max(3, this.trappole.length) : H.MAX_TRAPPOLE,
      rinforzo: this.rinforzo,
      trappole: this.trappole.map(t => t.tipo),
    };
  }

  static configuraCameraHermit(camera) {
    camera.layers.enable(LT);
  }

  aggiorna(camera, tasti, hunter) {
    const ora = performance.now();
    const dt = Math.min((ora - this._tPrec) / 1000, 0.1);
    this._tPrec = ora;
    let azione = '';

    // 1/2/3 — cambio tipo
    for (const n of [1, 2, 3]) {
      if (tasti[n] && !this._tasto[n]) azione = this._seleziona(n) || azione;
      this._tasto[n] = !!tasti[n];
    }

    for (const t of this.trappole) t.aggiornaPostura();
    this._anteprima.nascondi();   // riattivata da _aggiornaInnesco se serve

    // E tenuto su una trappola = disinnesco; altrimenti click sinistro tenuto = innesco
    const risDis = this._aggiornaDisinnesco(camera, tasti.e, dt);
    if (risDis === 'fatto') azione = 'Trappola disinnescata';
    else if (!risDis) azione = this._aggiornaInnesco(camera, tasti.spazio, dt) || azione;

    azione = verificaTrigger(this, hunter, dt) || azione;
    return azione;
  }

  _seleziona(n) {
    if (n > H.TIPI_SBLOCCATI) return 'Trappola bloccata';
    this.selezionata = TIPI[n - 1];
    this._innesco = null;
    return `Selezionata: ${NOMI[this.selezionata]}`;
  }

  // false = nessun disinnesco, true = in corso, 'fatto' = completato ora
  _aggiornaDisinnesco(camera, premuto, dt) {
    const t = premuto ? this._trappola_vicina(camera) : null;
    if (!t) { this._disinnesco = null; return false; }
    if (this._disinnesco?.trappola !== t) this._disinnesco = { trappola: t, t: 0 };
    this._disinnesco.t += dt;
    this._innesco = null;
    const f = this._disinnesco.t / H.TEMPO_DISINNESCO;
    if (f >= 1) {
      this._rimuovi(t);
      this._disinnesco = null;
      this.progresso = null;
      return 'fatto';
    }
    this.progresso = { testo: `Disinnesco… ${Math.floor(f * 100)}%`, frazione: f };
    return true;
  }

  _aggiornaInnesco(camera, premuto, dt) {
    if (!premuto) { this._innesco = null; this._attesaRilascio = false; this.progresso = null; return ''; }
    if (this._attesaRilascio) return '';
    if (this.slotsLiberi <= 0) { this.progresso = null; return 'Limite trappole raggiunto (3/3)'; }

    const b = this._bersaglioPiazzamento(camera);
    if (!b) {
      this._innesco = null; this.progresso = null;
      return this.selezionata === 'bomba_albero' ? 'Mira un albero vicino' : 'Guarda il terreno vicino';
    }
    const stesso = this._innesco && this._innesco.chiave === b.chiave
      && (!b.punto || this._innesco.punto.distanceTo(b.punto) < 0.8);
    if (!stesso) this._innesco = { chiave: b.chiave, punto: b.punto, t: 0 };
    this._innesco.t += dt;

    const f = this._innesco.t / H.TEMPO_INNESCO;
    if (f < 1) {
      this._anteprima.mostra(this.selezionata, b, camera, f, this.rinforzo);
      this.progresso = { testo: `Innesco… ${Math.floor(f * 100)}%`, frazione: f };
      return '';
    }
    this._innesco = null; this.progresso = null;
    this._attesaRilascio = true;   // serve rilasciare il click prima del prossimo
    return b.punto ? this._piazzaATerra(this.selezionata, b.punto) : this._piazzaBomba(b.albero, camera);
  }

  // Cosa guardo per piazzare il tipo selezionato (null se non valido)
  _bersaglioPiazzamento(camera) {
    if (this.selezionata !== 'bomba_albero') {
      const p = this._puntoTerreno(camera);
      if (!p) return null;
      p.y += H.MINA.ALTEZZA / 2;
      return { chiave: this.selezionata, punto: p };
    }
    const albero = this._alberoMirato(camera);
    return albero ? { chiave: albero, albero } : null;
  }

  // Punto in cui lo sguardo incontra il terreno entro RAGGIO_PIAZZAMENTO
  _puntoTerreno(camera) {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    if (dir.y > -0.05) return null;
    const p = new THREE.Vector3();
    for (let d = 0.2; d <= H.RAGGIO_PIAZZAMENTO; d += 0.1) {
      p.copy(camera.position).addScaledVector(dir, d);
      const q = this._quotaTerreno(p);
      if (p.y <= q) { p.y = q; return p.clone(); }
    }
    return null;
  }

  // Versione pubblica per AI: riceve la posizione world direttamente
  piazzaMinaInPos(pos) {
    const posFixed = pos.clone();
    posFixed.y = this._quotaTerreno(pos) + H.MINA.ALTEZZA / 2;
    return this._piazzaMinaRaw(posFixed);
  }

  _quotaTerreno(pos) {
    return this.mappa?.altezzaIn?.(pos.x, pos.z) ?? 0;
  }

  _piazzaMinaRaw(pos) { return this._piazzaATerra('mina', pos); }

  // Mina o tagliola appoggiata sul terreno
  _piazzaATerra(tipo, pos) {
    const mesh = tipo === 'tagliola' ? creaMeshTagliola() : creaMeshMina();
    mesh.position.copy(pos);
    this.scena.add(mesh);
    const t = new Trappola(tipo, mesh, pos.clone());
    this.trappole.push(t);
    this._applicaRinforzo(t);
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} ${NOMI[tipo]} piazzata${t.rinforzata ? ' (rinforzata)' : ''}`);
    return `${NOMI[tipo]} piazzata${t.rinforzata ? ' e rinforzata' : ''}`;
  }

  _piazzaBomba(albero, camera) {
    const gruppo = creaMeshBomba(albero.raggioTronco);
    albero.gruppo.add(gruppo);

    // Sul lato del tronco rivolto verso l'Hermit (l'albero ha rotazione casuale)
    // e sopra il terreno (gli alberi stanno a y=0 anche sulle colline)
    const tp = albero.gruppo.position;
    const dir = new THREE.Vector3(camera.position.x - tp.x, 0, camera.position.z - tp.z);
    if (dir.lengthSq() > 1e-6) {
      dir.normalize().multiplyScalar(albero.raggioTronco + 0.08).add(tp);
      albero.gruppo.updateMatrixWorld(true);
      // worldToLocal modifica il vettore: va chiamato una volta sola
      const locale = albero.gruppo.worldToLocal(dir);
      gruppo.position.x = locale.x;
      gruppo.position.z = locale.z;
    }
    gruppo.position.y = Math.max(H.BOMBA_ALBERO.OFFSET_Y,
      this._quotaTerreno(tp) - tp.y + H.BOMBA_ALBERO.OFFSET_Y);

    const posWorld = new THREE.Vector3();
    gruppo.getWorldPosition(posWorld);
    const trapBomba = new Trappola('bomba_albero', gruppo, posWorld.clone(), albero);
    this.trappole.push(trapBomba);
    this._applicaRinforzo(trapBomba);
    this._minimap?.registraTrappola(trapBomba);
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Bomba albero piazzata`);
    return 'Bomba albero piazzata';
  }

  _trappola_vicina(camera) {
    this._raycaster.setFromCamera(this._centro, camera);
    const meshes = this.trappole.filter(t => t.attiva).map(t => t.mesh);
    const hit = this._raycaster.intersectObjects(meshes, true)[0];
    if (!hit) return null;
    const dist = camera.position.distanceTo(hit.point);
    if (dist > H.RAGGIO_INTERAZIONE) return null;
    return this.trappole.find(t => t.mesh === hit.object || t.mesh.children?.includes(hit.object));
  }

  _alberoMirato(camera) {
    const ray = new THREE.Raycaster();
    ray.layers.enableAll();
    ray.setFromCamera(this._centro, camera);
    const meshes = this.mappa.alberi
      .filter(a => a.inPiedi)
      .map(a => a.meshTronco);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) return null;
    const dist = camera.position.distanceTo(hit.point);
    if (dist > H.RAGGIO_INTERAZIONE * 2) return null;
    return hit.object.userData.albero ?? null;
  }

  _rimuovi(trappola) {
    const i = this.trappole.indexOf(trappola);
    if (i >= 0) this._rimuoviTrappola(i);
  }

  _rimuoviTrappola(i) {
    const t = this.trappole[i];
    t.attiva = false;
    if (t.albero) {
      t.albero.gruppo.remove(t.mesh);
    } else {
      this.scena.remove(t.mesh);
    }
    this.trappole.splice(i, 1);
  }

  distruggi() {
    this._anteprima.distruggi();
    for (let i = this.trappole.length - 1; i >= 0; i--) {
      this._rimuoviTrappola(i);
    }
  }
}
