// CombatOggetti.js — trappole colpite, alberi, oggetti lanciati e distrazioni
// Mixin agganciato al prototype di CombatSystem
import { SETTINGS }    from '../settings.js';
import { Arrow }       from '../entities/Arrow.js';
import { DropManager } from './DropManager.js';
import { FuocoSystem } from './FuocoSystem.js';
import { ZoneFuoco }   from './ZoneFuoco.js';
import { SangueSystem } from './SangueSystem.js';
import { applicaImpatto } from './ImpattoProiettile.js';
import { aggiornaAlberiCaduti, gestisciCaduta } from './AlberiSystem.js';

const { PLAYER, MAPPA, SANDBOX } = SETTINGS;
const { ARCO } = SETTINGS.HUNTER;


export const CombatOggetti = {
  /**
   * Trappola colpita dal raggio della camera, solo se la camera la può VEDERE (layer abilitati):
   * l'Hunter normale non vede le trappole, quindi non le colpisce.
   * @returns {null|{sys, trappola, distanza}}
   */
  trappolaColpita(camera, distanzaMax) {
    const r = (this._rayTrappole ??= new THREE.Raycaster());
    r.layers.mask = camera.layers.mask;
    r.setFromCamera(this._centro, camera);
    r.far = distanzaMax;
    let migliore = null;
    for (const sys of [...this.giocatori.map(g => g.trappole), ...this.sistemiTrappole]) {
      for (const t of sys?.trappole ?? []) {
        const hit = t.attiva ? r.intersectObject(t.mesh, true)[0] : null;
        if (hit && (!migliore || hit.distance < migliore.distanza)) migliore = { sys, trappola: t, distanza: hit.distance };
      }
    }
    return migliore;
  },


  /** Distrugge (disinnesca senza esplosione) la trappola trovata da trappolaColpita */
  distruggiTrappola({ sys, trappola }) {
    const i = sys.trappole.indexOf(trappola);
    if (i >= 0) sys._rimuoviTrappola(i);
  },


  /**
   * Colpo d'accetta su un albero; se cade lo toglie dalle collisioni.
   * @returns {boolean} true se l'albero è stato abbattuto
   */
  colpisciAlbero(albero, daPosizione) {
    const dir = new THREE.Vector3(
      albero.gruppo.position.x - daPosizione.x, 0,
      albero.gruppo.position.z - daPosizione.z,
    );
    if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
    dir.normalize();
    const abbattuto = albero.colpisci(dir);
    if (abbattuto) gestisciCaduta(this, albero);
    this._minimap?.emetti(daPosizione, 'accetta');
    return abbattuto;
  },

  /**
   * Lancia un oggetto dell'inventario (raycast immediato, gittata limitata).
   * Se colpisce un giocatore e fa danno lo consuma; altrimenti cade a terra.
   */
  lanciaOggetto(tipo, origine, direzione, tiratore, bersagli) {
    const danno = SANDBOX.DANNO_LANCIO[tipo] ?? 0;
    this._raycaster.set(origine, direzione);
    this._raycaster.far = SANDBOX.GITTATA_LANCIO;
    const vivi = bersagli.filter(b => b.vivo && b !== tiratore);
    const hit = this._raycaster.intersectObjects(vivi.map(b => b.corpo), false)[0];
    this._raycaster.far = Infinity;

    const g = hit && vivi.find(b => b.corpo === hit.object);
    if (g && danno > 0) {
      const morto = g.subiDanno(danno);
      tiratore.notifica(morto ? '💀 Eliminato!' : `${tipo} colpisce! (-${danno})`);
      return true;
    }
    // Atterra davanti al lanciatore (o sul bersaglio): resta raccoglibile
    const punto = g ? hit.point.clone() : origine.clone().addScaledVector(
      new THREE.Vector3(direzione.x, 0, direzione.z).normalize(), SANDBOX.DISTANZA_ATTERRAGGIO);
    this.dropManager.spawnSingolo(tipo, punto);
    // Una pietra che cade a terra fa rumore: esca per le IA
    if (tipo === 'pietra' && !g) this.creaDistrazione(punto.clone(), SANDBOX.RICHIAMO_PIETRA.DURATA);
    tiratore.notifica(g ? 'Nessun danno' : 'Mancato');
    return false;
  },


  // ---- Distrazioni (richiamo per le IA) --------------------

  creaDistrazione(pos, durata = SANDBOX.DISTRAZIONE.DURATA) {
    this.distrazioni.push({ pos, t: durata });
    this._minimap?.emetti(pos, 'freccia');
  },


  /** Posizione della distrazione attiva udibile da pos (null se nessuna) */
  distrazioneUdibile(pos) {
    const r2 = SANDBOX.DISTRAZIONE.RAGGIO ** 2;
    for (const d of this.distrazioni) {
      const dx = d.pos.x - pos.x, dz = d.pos.z - pos.z;
      if (dx * dx + dz * dz <= r2) return d.pos;
    }
    return null;
  },
};
