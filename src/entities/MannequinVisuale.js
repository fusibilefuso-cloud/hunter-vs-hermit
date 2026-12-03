// MannequinVisuale.js — colore, barra vita e numeri di danno del Mannequin
// Mixin agganciato al prototype di Mannequin
import { SETTINGS } from '../settings.js';
import { brucia, rallenta, accieca, aggiornaStati } from './StatiPlayer.js';

const VITA_MAX   = SETTINGS.PLAYER.VITA_MAX; // 100
const ALTEZZA    = SETTINGS.PLAYER.ALTEZZA;  // 1.8
const RAGGIO     = 0.4;

// Colori HP
const COL_OK     = 0x44aa44;  // verde
const COL_MEDIO  = 0xe89020;  // arancio
const COL_BASSO  = 0xc0392b;  // rosso
const COL_FLASH  = 0xff2020;  // rosso al colpo


export const MannequinVisuale = {
  // ---- Privato --------------------------------------------------
  _coloreBase() {
    if (!this.vivo)         return 0x444444;
    if (this.vita > 50)     return COL_OK;
    if (this.vita > 25)     return COL_MEDIO;
    return COL_BASSO;
  },


  _aggiornaColore() {
    if (this._flashTimer <= 0) this._mat.color.setHex(this._coloreBase());
  },


  _aggiornaBarraHP() {
    const ctx = this._hpCanvas.getContext('2d');
    const w = this._hpCanvas.width, h = this._hpCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Sfondo
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(4, 6, w - 8, h - 12);

    // Riempimento
    const frac = this.vita / VITA_MAX;
    const fill = frac > 0.5 ? '#44aa44' : frac > 0.25 ? '#e89020' : '#c0392b';
    ctx.fillStyle = fill;
    ctx.fillRect(4, 6, Math.round((w - 8) * frac), h - 12);

    // Testo HP
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(this.vita)} / ${VITA_MAX}`, w / 2, h - 10);

    this._hpTex.needsUpdate = true;
  },


  _mostraNumeroDanno(quantita) {
    // Sprite canvas con "-N" colorato
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.font = 'bold 36px monospace';
    ctx.fillStyle = quantita >= 60 ? '#ff4444' : '#ff8800';
    ctx.textAlign = 'center';
    ctx.fillText(`-${quantita}`, 64, 44);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.8, 0.4, 1);
    // Posizione sopra la testa + offset casuale sull'asse X per evitare sovrapposizioni
    sprite.position.set(
      this.corpo.position.x + (Math.random() - 0.5) * 0.4,
      ALTEZZA + RAGGIO * 2.5,
      this.corpo.position.z,
    );
    this.scena.add(sprite);
    this._labels.push({ mesh: sprite, t: 0 });
  },
};
