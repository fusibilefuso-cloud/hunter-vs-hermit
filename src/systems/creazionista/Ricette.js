// ============================================================
// Ricette.js — Potenziamento Creazionista: ingredienti e trappole create
// Gli ingredienti (resina, fungo, osso, bacche) li vede e li raccoglie solo l'Eremita
// creazionista. Ogni ricetta unisce ingredienti rari a risorse comuni (legno, foglia, pietra).
// Le trappole create si selezionano con V e si piazzano come le altre (click tenuto).
// ============================================================

export const INGREDIENTI = {
  resina: { nome: 'Resina', emoji: '🟠', colore: 0xffa020 },
  fungo:  { nome: 'Fungo',  emoji: '🍄', colore: 0xb060ff },
  osso:   { nome: 'Osso',   emoji: '🦴', colore: 0xe8e4d0 },
  bacche: { nome: 'Bacche', emoji: '🍒', colore: 0xff3050 },
};

export const RICETTE = {
  pozza: {
    nome: 'Pozza di resina', emoji: '🟠', ing: { resina: 2 }, comuni: { legno: 1 },
    desc: 'rallenta chi ci passa (15s)',
  },
  spore: {
    nome: 'Nube di spore', emoji: '🍄', ing: { fungo: 1 }, comuni: { foglia: 1 },
    desc: "al passaggio sprigiona una nube: chi è dentro non vede e non sente",
  },
  campanello: {
    nome: "Campanello d'osso", emoji: '🔔', ing: { osso: 1 }, comuni: { pietra: 1 },
    desc: 'silenzioso: segna sulla minimappa dove passa il cacciatore (6s)',
  },
  esca: {
    nome: 'Falso mucchio di hoken', emoji: '💎', ing: { bacche: 1, resina: 1 }, comuni: {},
    desc: "attira l'IA e scoppia (35) a chi si avvicina",
  },
};

export const ID_RICETTE = Object.keys(RICETTE);

/** true se `tipo` è una trappola creata (e non mina/bomba/tagliola) */
export const eCreata = tipo => Object.prototype.hasOwnProperty.call(RICETTE, tipo);

/** "2× Resina + 1× legno" */
export function testoRicetta(id) {
  const r = RICETTE[id];
  return [
    ...Object.entries(r.ing).map(([t, q]) => `${q}× ${INGREDIENTI[t].nome}`),
    ...Object.entries(r.comuni).map(([t, q]) => `${q}× ${t}`),
  ].join(' + ');
}
