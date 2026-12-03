// MinimapDisegno.js — disegno di minimappa e mappa grande
// Mixin agganciato al prototype di MinimapSystem
import { SETTINGS } from '../settings.js';
import { CFG } from './MinimapConfig.js';
import { OndaSonar, SegnaTrappola } from './MinimapMarcatori.js';

const { MAPPA } = SETTINGS;


// ---- MinimapSystem ------------------------------------------

export const MinimapDisegno = {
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
  },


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
  },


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
  },


  _aggiornaCanvasGrande() {
    const maxSz = Math.min(window.innerWidth, window.innerHeight) * 0.75;
    const sz    = Math.min(CFG.GRANDE.size, maxSz);
    this._canvasGrande.width  = sz;
    this._canvasGrande.height = sz;
    Object.assign(this._canvasGrande.style, { width: `${sz}px`, height: `${sz}px` });
  },


  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y,     x + w, y + r,     r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x,     y + h, x,     y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x,     y,     x + r,   y,         r);
    ctx.closePath();
  },
};
