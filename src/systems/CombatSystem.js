// ============================================================
// CombatSystem.js — Frecce/accette lanciate in volo o conficcate e colpi corpo a corpo
// Gestisce gli impatti con giocatori (testa inclusa), alberi, terreno e confini,
// l'abbattimento degli alberi, il fuoco e i richiami sonori per le IA.
// ============================================================

import { SETTINGS }    from '../settings.js';
import { Arrow }       from '../entities/Arrow.js';
import { DropManager } from './DropManager.js';
import { FuocoSystem } from './FuocoSystem.js';
import { applicaImpatto } from './ImpattoProiettile.js';
import { aggiornaAlberiCaduti, gestisciCaduta } from './AlberiSystem.js';

const { PLAYER, MAPPA, SANDBOX } = SETTINGS;
const { ARCO } = SETTINGS.HUNTER;

export class CombatSystem {
  constructor(scena, mappa, collisioni) {
    this.scena      = scena;
    this.mappa      = mappa;
    this.collisioni = collisioni;
    this.frecce      = [];   // proiettili (frecce e accette lanciate)
    this.giocatori   = [];   // tutti i giocatori registrati (per caduta alberi e fuoco)
    this.distrazioni = [];   // { pos, t } richiami attivi
    this.fuoco       = new FuocoSystem(this);
    this.dropManager = new DropManager(scena, mappa);
    this.dropManager.spargiAmbiente();
    this._raycaster  = new THREE.Raycaster();
    this._centro     = new THREE.Vector2(0, 0);
  }

  /** Bersagli extra (manichini) usati in modalità allenamento */
  setBersagliAllenamento(bersagli) {
    this.bersagliAllenamento = bersagli;
  }

  impostaMinimap(mm) { this._minimap = mm; }

  /** Registra un giocatore (umano o IA) tra quelli colpibili da alberi e fuoco */
  registra(g) {
    if (!this.giocatori.includes(g)) this.giocatori.push(g);
  }

  // ---- Proiettili ------------------------------------------

  /** @param {Object} [opz] — { tipo, potenza, danno } vedi Arrow */
  scocca(origine, direzione, tiratore, opz = {}) {
    this.frecce.push(new Arrow(this.scena, origine, direzione, tiratore, opz));
    this._minimap?.emetti(origine, 'freccia');
  }

  /** @param {Array} bersagli — giocatori colpibili dalle frecce */
  aggiorna(delta, bersagli) {
    this.dropManager.aggiorna(delta);
    this.distrazioni.forEach(d => { d.t -= delta; });
    this.distrazioni = this.distrazioni.filter(d => d.t > 0);
    this.fuoco.aggiorna(delta);
    aggiornaAlberiCaduti(this);
    const vivi = bersagli.filter(b => b.vivo);
    const test = (x, y, z) => this._testImpatto(x, y, z, vivi);

    for (let i = this.frecce.length - 1; i >= 0; i--) {
      const f = this.frecce[i];

      // Albero abbattuto: il proiettile cade a terra e resta recuperabile
      if (f.albero && f.albero.stato === 'affonda') f.cadiATerra();
      if (f.stato !== 'volo') continue;

      const imp = f.aggiorna(delta, test);
      if (imp && applicaImpatto(this, f, imp)) this._elimina(i);
    }
  }

  _testImpatto(x, y, z, giocatori) {
    for (const g of giocatori) {
      const p = g.corpo.position;
      const r = PLAYER.RAGGIO_COLLISIONE + 0.05;
      const h = g._altezza ?? PLAYER.ALTEZZA;
      const piedi = p.y - h / 2;
      if (y >= piedi && y <= piedi + h && (x - p.x) ** 2 + (z - p.z) ** 2 <= r * r)
        return { tipo: 'giocatore', giocatore: g, testa: y >= piedi + h * ARCO.TESTA_QUOTA };
    }
    for (const a of this.mappa?.alberi ?? [])
      if (a.contienePunto(x, y, z)) return { tipo: 'albero', albero: a };
    if (y <= (this.mappa ? this.mappa.altezzaIn(x, z) : 0)) return { tipo: 'terreno' };
    if (Math.abs(x) > MAPPA.LARGHEZZA / 2 || Math.abs(z) > MAPPA.PROFONDITA / 2)
      return { tipo: 'fuori' };
    return null;
  }

  /**
   * Proiettile conficcato più vicino raggiungibile da `pos`, o null.
   * @param {'freccia'|'accetta'} [genere] — filtra frecce o accette lanciate
   */
  frecciaVicina(pos, genere = 'freccia') {
    let migliore = null, dMin = ARCO.DISTANZA_RECUPERO ** 2;
    const w = new THREE.Vector3();
    for (const f of this.frecce) {
      if (f.stato !== 'conficcata' || f.isAccetta !== (genere === 'accetta')) continue;
      f.mesh.getWorldPosition(w);
      // In un albero in piedi l'altezza non conta (alberi alti: la freccia sta fuori portata)
      const inAlbero = f.albero && f.albero.stato === 'in_piedi';
      if (!inAlbero && w.y > ARCO.ALTEZZA_RECUPERO) continue;
      let d2 = (w.x - pos.x) ** 2 + (w.z - pos.z) ** 2;
      // Conficcata in un albero: il giocatore non può avvicinarsi oltre il tronco,
      // quindi la distanza si misura dalla superficie del tronco, non dal punto d'impatto
      if (f.albero && f.albero.stato === 'in_piedi') {
        const c = f.albero.gruppo.position;
        const dAsse = Math.hypot(c.x - pos.x, c.z - pos.z);
        const dSup = Math.max(0, dAsse - (f.albero.raggioTronco ?? 0) - 0.4);
        d2 = Math.min(d2, dSup ** 2);
      }
      if (d2 < dMin) { dMin = d2; migliore = f; }
    }
    return migliore;
  }

  // Rimuove il proiettile dal mondo (raccolta). Restituisce true se riuscito.
  raccogli(freccia) {
    const i = this.frecce.indexOf(freccia);
    if (i < 0) return false;
    this._elimina(i);
    return true;
  }

  _elimina(i) {
    this.frecce[i].rimuovi();
    this.frecce.splice(i, 1);
  }
  // ---- Corpo a corpo ---------------------------------------

  /**
   * Raycast dal centro della camera contro giocatori e tronchi in piedi.
   * @returns {null|{tipo:'giocatore',giocatore}|{tipo:'albero',albero}}
   */
  colpoRavvicinato(camera, bersagli, distanzaMax) {
    this._raycaster.setFromCamera(this._centro, camera);
    this._raycaster.far = distanzaMax;
    const vivi = bersagli.filter(b => b.vivo);
    const oggetti = [
      ...vivi.map(b => b.corpo),
      ...(this.mappa?.alberi ?? []).filter(a => a.inPiedi).map(a => a.meshTronco),
    ];
    const hit = this._raycaster.intersectObjects(oggetti, false)[0];
    this._raycaster.far = Infinity;
    if (!hit) return null;

    const albero = hit.object.userData.albero;
    if (albero) return { tipo: 'albero', albero };
    const giocatore = vivi.find(b => b.corpo === hit.object);
    if (!giocatore) return null;
    const h = giocatore._altezza ?? PLAYER.ALTEZZA;
    const piedi = giocatore.corpo.position.y - h / 2;
    return { tipo: 'giocatore', giocatore, testa: hit.point.y >= piedi + h * ARCO.TESTA_QUOTA };
  }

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
  }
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
  }

  // ---- Distrazioni (richiamo per le IA) --------------------

  creaDistrazione(pos, durata = SANDBOX.DISTRAZIONE.DURATA) {
    this.distrazioni.push({ pos, t: durata });
    this._minimap?.emetti(pos, 'freccia');
  }

  /** Posizione della distrazione attiva udibile da pos (null se nessuna) */
  distrazioneUdibile(pos) {
    const r2 = SANDBOX.DISTRAZIONE.RAGGIO ** 2;
    for (const d of this.distrazioni) {
      const dx = d.pos.x - pos.x, dz = d.pos.z - pos.z;
      if (dx * dx + dz * dz <= r2) return d.pos;
    }
    return null;
  }
}
