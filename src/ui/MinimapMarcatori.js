// MinimapMarcatori.js — onde sonar e segnali delle trappole sulla minimappa

import { SETTINGS } from '../settings.js';
import { CFG } from './MinimapConfig.js';

const { MAPPA } = SETTINGS;

// ---- Onda sonar ---------------------------------------------
export class OndaSonar {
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
export class SegnaTrappola {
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
