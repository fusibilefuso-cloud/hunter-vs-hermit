// ============================================================
// MinimapSystem.js — Minimappa HUD + mappa grande (tasto M)
//
// Minimap piccola: fisso in alto a destra, sempre visibile in partita.
//   • Sfondo scuro semitrasparente
//   • Alberi come punti verdi
//   • Giocatore locale: triangolo bianco orientato
//   • Trappole Hermit: rombi ciano (solo se ruoloLocale='hermit')
//   • Onde sonar: cerchi animati che si espandono (3 cicli, decrescenti)
//   • Trappole innescate: X rossa lampeggiante
//
// Mappa grande: si apre/chiude con M, mostra la stessa info a scala reale.
//
// API:
//   minimap.emetti(posizione, tipo)
//     tipo: 'freccia' | 'accetta' | 'trappola_scatta' | 'danno'
//
//   minimap.registraTrappola(trappola)   — chiamato da TrapSystem
//   minimap.rimuoviTrappola(trappola)    — chiamato da TrapSystem
//   minimap.trappolaInnescata(trappola)  — chiamato da TrapSystem
//
//   minimap.aggiorna(delta, posizioneLocale, rotazioneLocale)
//   minimap.distruggi()
// ============================================================

import { SETTINGS } from '../settings.js';

const { MAPPA } = SETTINGS;

// ---- Configurazione estetica --------------------------------
const CFG = {
  PICCOLA: { size: 160, padding: 14 },  // px
  GRANDE:  { size: 500 },               // px (si adatta al viewport)
  SCALA_MONDO: MAPPA.LARGHEZZA,         // unità mondo coperte
  VISTA_RUOTANTE: 40,                   // unità mondo visibili nella minimap ruotante (Hunter)

  SONAR: {
    freccia:        { col: '#ff9500', rings: 3, durata: 3.0, spessore: 1.6 },
    accetta:        { col: '#ff3c3c', rings: 3, durata: 2.4, spessore: 2.0 },
    trappola_scatta:{ col: '#cc55ff', rings: 3, durata: 3.5, spessore: 1.8 },
    danno:          { col: '#ff2222', rings: 3, durata: 2.0, spessore: 2.2 },
    pozzanghera:    { col: '#4aa8ff', rings: 2, durata: 2.0, spessore: 1.6 },
  },
  DIST_MAX: {          // distanza mondo oltre cui il sonar non appare sull'altro giocatore
    freccia: 35, accetta: 25, trappola_scatta: 40, danno: 30, pozzanghera: 30,
  },
};

// ---- Onda sonar ---------------------------------------------
class OndaSonar {
  constructor(wx, wz, tipo) {
    const def        = CFG.SONAR[tipo] ?? CFG.SONAR.freccia;
    this.wx          = wx;
    this.wz          = wz;
    this.col         = def.col;
    this.rings       = def.rings;
    this.durata      = def.durata;
    this.spessore    = def.spessore;
    this.t           = 0;
    this.finita      = false;
  }

  aggiorna(delta) {
    this.t += delta;
    if (this.t >= this.durata) this.finita = true;
  }

  /**
   * Disegna sul canvas 2D già trasformato (cx, cz = pixel del centro mondo sulla mappa).
   * scala: px per unità mondo.
   */
  disegna(ctx, cx, cz, scala) {
    const progresso = this.t / this.durata;        // 0..1
    for (let r = 0; r < this.rings; r++) {
      const fase    = (progresso * this.rings - r) % 1; // sfasamento tra anelli
      if (fase < 0) continue;
      const raggio  = fase * 12 * scala;             // px
      const alpha   = (1 - fase) * (1 - progresso * 0.6);
      if (alpha <= 0) continue;
      ctx.beginPath();
      ctx.arc(cx, cz, raggio, 0, Math.PI * 2);
      ctx.strokeStyle = this._conAlpha(this.col, alpha);
      ctx.lineWidth   = this.spessore;
      ctx.stroke();
    }
  }

  _conAlpha(hex, a) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${a.toFixed(3)})`;
  }
}

// ---- Trappola sulla mappa -----------------------------------
class SegnaTrappola {
  constructor(trappola) {
    this.trappola   = trappola;
    this.innescata  = false;
    this._lampeggio = 0;
    this._visibile  = true;
  }

  get posizione() { return this.trappola.posizione; }

  aggiorna(delta) {
    if (!this.innescata) return;
    this._lampeggio += delta;
    // lampeggia a ~4 Hz per 2 secondi, poi scompare
    this._visibile = Math.sin(this._lampeggio * 25) > 0;
    if (this._lampeggio > 2.0) this.finita = true;
  }

  disegna(ctx, px, pz, scala) {
    if (this.innescata) {
      if (!this._visibile) return;
      // X rossa
      const s = 5;
      ctx.strokeStyle = '#ff2200';
      ctx.lineWidth   = 2;
      ctx.beginPath();
      ctx.moveTo(px - s, pz - s); ctx.lineTo(px + s, pz + s);
      ctx.moveTo(px + s, pz - s); ctx.lineTo(px - s, pz + s);
      ctx.stroke();
    } else {
      // Rombo ciano
      const s = 4;
      ctx.fillStyle   = 'rgba(0,220,255,0.75)';
      ctx.strokeStyle = 'rgba(0,180,220,0.9)';
      ctx.lineWidth   = 1;
      ctx.beginPath();
      ctx.moveTo(px,     pz - s);
      ctx.lineTo(px + s, pz    );
      ctx.lineTo(px,     pz + s);
      ctx.lineTo(px - s, pz    );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

// ---- MinimapSystem ------------------------------------------
export class MinimapSystem {
  /**
   * @param {object}  mappa           — Map (con .alberi)
   * @param {string}  ruoloLocale     — 'hunter' | 'hermit'
   * @param {number}  distanzaMax     — distanza oltre cui il sonar non appare (u mondo)
   *                                    (non usato direttamente qui, gestito dal chiamante)
   */
  constructor(mappa, ruoloLocale) {
    this.mappa       = mappa;
    this.ruolo       = ruoloLocale;
    this._onde       = [];           // OndaSonar[]
    this._trappole   = [];           // SegnaTrappola[] (solo Hermit)
    this._mappaGrande = false;
    this._tasto_m    = false;

    // Posizione locale corrente (aggiornata ogni frame)
    this._posLocale  = new THREE.Vector3();
    this._rotLocale  = 0;            // yaw in radianti

    // Canvas piccolo
    this._canvasPiccolo = document.createElement('canvas');
    this._canvasPiccolo.id = 'minimap-piccola';
    const sz = CFG.PICCOLA.size;
    this._canvasPiccolo.width  = sz;
    this._canvasPiccolo.height = sz;
    Object.assign(this._canvasPiccolo.style, {
      position: 'fixed',
      top:   `${CFG.PICCOLA.padding}px`,
      right: `${CFG.PICCOLA.padding}px`,
      width:  `${sz}px`,
      height: `${sz}px`,
      borderRadius: this.ruolo === 'hunter' ? '50%' : '4px',
      border: '1px solid rgba(180,220,140,.3)',
      pointerEvents: 'none',
      zIndex: '50',
    });
    document.body.appendChild(this._canvasPiccolo);
    this._ctxP = this._canvasPiccolo.getContext('2d');

    // Canvas grande (nascosto di default)
    this._canvasGrande = document.createElement('canvas');
    this._canvasGrande.id = 'minimap-grande';
    Object.assign(this._canvasGrande.style, {
      position: 'fixed',
      top: '50%', left: '50%',
      transform: 'translate(-50%,-50%)',
      border: '1px solid rgba(180,220,140,.4)',
      borderRadius: '6px',
      pointerEvents: 'none',
      zIndex: '60',
      display: 'none',
    });
    document.body.appendChild(this._canvasGrande);
    this._ctxG = this._canvasGrande.getContext('2d');

    // Label "M — mappa"
    this._labelEl = document.createElement('div');
    Object.assign(this._labelEl.style, {
      position: 'fixed',
      top: `${CFG.PICCOLA.padding + sz + 4}px`,
      right: `${CFG.PICCOLA.padding}px`,
      fontFamily: "'Courier New', monospace",
      fontSize: '10px',
      color: 'rgba(180,220,140,.4)',
      letterSpacing: '.12em',
      pointerEvents: 'none',
      zIndex: '50',
    });
    this._labelEl.textContent = 'M — MAPPA';
    document.body.appendChild(this._labelEl);

    this._onResize = () => this._aggiornaCanvasGrande();
    window.addEventListener('resize', this._onResize);
    this._aggiornaCanvasGrande();
  }

  // ---- API pubblica ----------------------------------------

  /**
   * Emette un'onda sonar in posizione mondo (wx, wz).
   * Chiamato da CombatSystem / TrapSystem / Player.
   */
  emetti(posizione, tipo) {
    this._onde.push(new OndaSonar(posizione.x, posizione.z, tipo));
  }

  /** Registra una trappola sulla minimap (solo Hermit vede i rombi). */
  registraTrappola(trappola) {
    if (this.ruolo !== 'hermit') return;
    this._trappole.push(new SegnaTrappola(trappola));
  }

  /** Rimuove trappola rimossa manualmente (es. tasto E). */
  rimuoviTrappola(trappola) {
    this._trappole = this._trappole.filter(s => s.trappola !== trappola);
  }

  /** Marca una trappola come innescata (mostra X lampeggiante). */
  trappolaInnescata(trappola, posizione) {
    const segna = this._trappole.find(s => s.trappola === trappola);
    if (segna) {
      segna.innescata = true;
    } else if (this.ruolo === 'hermit') {
      // Safety: se non registrata, aggiungila già innescata
      const s = new SegnaTrappola(trappola);
      s.innescata = true;
      this._trappole.push(s);
    }
    // Emetti anche sonar
    this.emetti(posizione ?? trappola.posizione, 'trappola_scatta');
  }

  /** Chiamato ogni frame da game.js */
  aggiorna(delta, posLocale, yawLocale, tastiInput) {
    this._posLocale.copy(posLocale);
    this._rotLocale = yawLocale;

    // Toggle mappa grande
    const m = tastiInput?.m ?? false;
    if (m && !this._tasto_m) {
      this._mappaGrande = !this._mappaGrande;
      this._canvasGrande.style.display = this._mappaGrande ? 'block' : 'none';
    }
    this._tasto_m = m;

    // Aggiorna onde
    for (const o of this._onde) o.aggiorna(delta);
    this._onde = this._onde.filter(o => !o.finita);

    // Aggiorna trappole
    for (const s of this._trappole) s.aggiorna(delta);
    this._trappole = this._trappole.filter(s => !s.finita);

    // Ridisegna
    this._disegna(this._ctxP, CFG.PICCOLA.size, true);
    if (this._mappaGrande) {
      const sz = this._canvasGrande.width;
      this._disegna(this._ctxG, sz, false);
    }
  }

  distruggi() {
    this._canvasPiccolo.remove();
    this._canvasGrande.remove();
    this._labelEl.remove();
    window.removeEventListener('resize', this._onResize);
  }

  // ---- Disegno ---------------------------------------------

  _disegna(ctx, size, piccola) {
    ctx.clearRect(0, 0, size, size);

    // Hunter: minimappa piccola circolare e ruotante, centrata sul giocatore (zoom).
    // Hermit / mappa grande: quadrata, fissa col nord in alto.
    const ruota = piccola && this.ruolo === 'hunter';
    const forma = () => {
      if (ruota) { ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); }
      else this._roundRect(ctx, 0, 0, size, size, piccola ? 4 : 6);
    };

    // Sfondo
    ctx.fillStyle = piccola ? 'rgba(10,18,8,0.78)' : 'rgba(10,18,8,0.92)';
    forma();
    ctx.fill();

    const yaw   = this._rotLocale;
    const scala = ruota ? size / CFG.VISTA_RUOTANTE : size / CFG.SCALA_MONDO;
    const half  = CFG.SCALA_MONDO / 2;

    // Converte coordinate mondo → pixel (spazio mappa)
    const wx2px = (wx) => (wx + half) * scala;
    const wz2px = (wz) => (wz + half) * scala;

    ctx.save();
    forma();
    ctx.clip();
    if (ruota) {
      // La direzione di sguardo punta sempre verso l'alto
      ctx.translate(size / 2, size / 2);
      ctx.rotate(yaw);
      ctx.translate(-wx2px(this._posLocale.x), -wz2px(this._posLocale.z));
    }

    // Confini del mondo (rettangolo sottile)
    ctx.strokeStyle = 'rgba(120,180,100,.35)';
    ctx.lineWidth   = 1;
    ctx.strokeRect(0, 0, CFG.SCALA_MONDO * scala, CFG.SCALA_MONDO * scala);

    // Alberi
    for (const a of this.mappa.alberi) {
      if (!a.inPiedi) continue;
      const px = wx2px(a.gruppo.position.x);
      const pz = wz2px(a.gruppo.position.z);
      // BigTree più grande, MedTree medio, Tree piccolo
      const nome = a.constructor.name;
      let r;
      if (nome === 'WhiteTree') r = piccola ? 3 : 4.5;
      else if (nome === 'TallTree') r = piccola ? 2.5 : 3.5;
      else if (nome === 'BigTree') r = piccola ? 3.5 : 5;
      else if (a.constructor.name === 'MedTree') r = piccola ? 2.5 : 3.5;
      else r = piccola ? 1.5 : 2.5;

      ctx.beginPath();
      ctx.arc(px, pz, r, 0, Math.PI * 2);
      ctx.fillStyle = nome === 'WhiteTree' ? 'rgba(225,230,220,.85)'
        : nome === 'TallTree' ? 'rgba(130,85,45,.85)'
        : nome === 'VeinTree' ? 'rgba(150,200,150,.85)'
        : nome === 'BigTree'
        ? 'rgba(30,80,20,.85)'
        : a.constructor.name === 'MedTree'
          ? 'rgba(45,110,30,.8)'
          : 'rgba(60,140,40,.7)';
      ctx.fill();
    }

    // Trappole (solo Hermit)
    for (const s of this._trappole) {
      const px = wx2px(s.posizione.x);
      const pz = wz2px(s.posizione.z);
      s.disegna(ctx, px, pz, scala);
    }

    // Onde sonar
    for (const o of this._onde) {
      const px = wx2px(o.wx);
      const pz = wz2px(o.wz);
      o.disegna(ctx, px, pz, scala);
    }

    // Giocatore locale — triangolo orientato
    const px = wx2px(this._posLocale.x);
    const pz = wz2px(this._posLocale.z);
    // Nella mappa ruotante il triangolo punta sempre in alto (yaw già compensato)
    this._disegnaGiocatore(ctx, px, pz, yaw, piccola);
    ctx.restore();

    this._disegnaPuntiCardinali(ctx, size, ruota ? yaw : 0, piccola, ruota);

    // Label coordinate (solo mappa grande)
    if (!piccola) {
      ctx.fillStyle = 'rgba(180,220,140,.4)';
      ctx.font = '11px "Courier New"';
      ctx.textAlign = 'left';
      ctx.fillText(
        `X ${Math.round(this._posLocale.x)}  Z ${Math.round(this._posLocale.z)}`,
        10, size - 10,
      );
      ctx.textAlign = 'center';
      ctx.fillText('M — CHIUDI', size / 2, size - 10);
    }
  }

  // N/E/S/W lungo il bordo; angolo = rotazione della mappa (yaw se ruotante)
  _disegnaPuntiCardinali(ctx, size, angolo, piccola, cerchio) {
    const c = size / 2;
    const r = c - (piccola ? 9 : 14);
    const punti = [
      { t: 'N', x: 0,  z: -1, col: '#ff5a4a' },
      { t: 'E', x: 1,  z: 0,  col: '#c8e6b0' },
      { t: 'S', x: 0,  z: 1,  col: '#c8e6b0' },
      { t: 'W', x: -1, z: 0,  col: '#c8e6b0' },
    ];
    const cos = Math.cos(angolo), sin = Math.sin(angolo);
    ctx.font = `bold ${piccola ? 11 : 15}px "Courier New"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of punti) {
      // rotazione canvas di 'angolo' applicata al vettore del punto cardinale
      const dx = p.x * cos - p.z * sin;
      const dy = p.x * sin + p.z * cos;
      // cerchio: raggio fisso; quadrato: proietta sul bordo
      const k = cerchio ? r : r / Math.max(Math.abs(dx), Math.abs(dy));
      ctx.fillStyle = p.col;
      ctx.fillText(p.t, c + dx * k, c + dy * k);
    }
    ctx.textBaseline = 'alphabetic';
  }

  _disegnaGiocatore(ctx, px, pz, yaw, piccola) {
    const s = piccola ? 5 : 7;
    ctx.save();
    ctx.translate(px, pz);
    // forward = (-sin yaw, -cos yaw) → rotazione canvas = -yaw.
    // Con mappa ruotante (+yaw) i due effetti si annullano: triangolo in alto.
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.6);     // punta frontale
    ctx.lineTo(s * 0.8,  s);
    ctx.lineTo(-s * 0.8, s);
    ctx.closePath();
    ctx.fillStyle   = this.ruolo === 'hunter' ? '#ffffff' : '#00ffcc';
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.lineWidth   = 1;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _aggiornaCanvasGrande() {
    const maxSz = Math.min(window.innerWidth, window.innerHeight) * 0.75;
    const sz    = Math.min(CFG.GRANDE.size, maxSz);
    this._canvasGrande.width  = sz;
    this._canvasGrande.height = sz;
    Object.assign(this._canvasGrande.style, { width: `${sz}px`, height: `${sz}px` });
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y,     x + w, y + r,     r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x,     y + h, x,     y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x,     y,     x + r,   y,         r);
    ctx.closePath();
  }
}
