// TrapPiazzamento.js — disinnesco, innesco, piazzamento e rimozione trappole
// Mixin agganciato al prototype di TrapSystem
import { SETTINGS } from '../settings.js';
import { creaMeshMina, creaMeshBomba, creaMeshTagliola, rinforzaMesh } from './TrapMeshes.js';
import { Trappola } from './Trappola.js';
import { verificaTrigger } from './TrapTrigger.js';
import { AnteprimaTrappola } from './AnteprimaTrappola.js';
import { RICETTE, ID_RICETTE, eCreata, testoRicetta } from './creazionista/Ricette.js';
import { creaMeshCreata } from './creazionista/MeshCreate.js';

const H  = SETTINGS.HERMIT;
const LT = H.LAYER_TRAPPOLE;
const TIPI = ['mina', 'bomba_albero', 'tagliola'];
const NOMI = { mina: 'Mina', bomba_albero: 'Bomba albero', tagliola: 'Tagliola' };


export const TrapPiazzamento = {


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
  },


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
  },


  // Versione pubblica per AI: riceve la posizione world direttamente
  piazzaMinaInPos(pos) {
    const posFixed = pos.clone();
    posFixed.y = this._quotaTerreno(pos) + H.MINA.ALTEZZA / 2;
    return this._piazzaMinaRaw(posFixed);
  },


  _quotaTerreno(pos) {
    return this.mappa?.altezzaIn?.(pos.x, pos.z) ?? 0;
  },


  _piazzaMinaRaw(pos) { return this._piazzaATerra('mina', pos); },


  // Mina o tagliola appoggiata sul terreno
  _piazzaATerra(tipo, pos) {
    const creata = eCreata(tipo);
    if (creata && !this._senzaLimite && !this.borsa?.consuma(tipo, this.inventario)) return 'Ingredienti finiti';
    const mesh = creata ? creaMeshCreata(tipo) : tipo === 'tagliola' ? creaMeshTagliola() : creaMeshMina();
    mesh.position.copy(pos);
    this.scena.add(mesh);
    const t = new Trappola(tipo, mesh, pos.clone());
    this.trappole.push(t);
    this._applicaRinforzo(t);
    const nome = NOMI[tipo] ?? RICETTE[tipo].nome;
    if (tipo === 'esca') this.combattimento?.creaDistrazione(pos.clone(), SETTINGS.POTENZIAMENTI.CREAZIONISTA.ESCA.RICHIAMO);   // l'IA va a controllare
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} ${nome} piazzata${t.rinforzata ? ' (rinforzata)' : ''}`);
    return `${nome} piazzata${t.rinforzata ? ' e rinforzata' : ''}`;
  },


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
  },


  _trappola_vicina(camera) {
    this._raycaster.setFromCamera(this._centro, camera);
    const meshes = this.trappole.filter(t => t.attiva).map(t => t.mesh);
    const hit = this._raycaster.intersectObjects(meshes, true)[0];
    if (!hit) return null;
    const dist = camera.position.distanceTo(hit.point);
    if (dist > H.RAGGIO_INTERAZIONE) return null;
    return this.trappole.find(t => t.mesh === hit.object || t.mesh.children?.includes(hit.object));
  },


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
  },


  _rimuovi(trappola) {
    const i = this.trappole.indexOf(trappola);
    if (i >= 0) this._rimuoviTrappola(i);
  },


  _rimuoviTrappola(i) {
    const t = this.trappole[i];
    t.attiva = false;
    if (t.albero) {
      t.albero.gruppo.remove(t.mesh);
    } else {
      this.scena.remove(t.mesh);
    }
    this.trappole.splice(i, 1);
  },


  distruggi() {
    this._anteprima.distruggi();
    for (let i = this.trappole.length - 1; i >= 0; i--) {
      this._rimuoviTrappola(i);
    }
  },
};
