// Esegue gli scenari della simulazione economica: node tools/sim/esegui.mjs
import { BASE } from './config.mjs';
import { simula } from './motore.mjs';

const MIX = [{ profilo: 'normale', n: 80 }, { profilo: 'prudente', n: 60 }, { profilo: 'avido', n: 60 }];
const FR = [...MIX, { profilo: 'freeroller', n: 20 }];
const COL = [...MIX, { profilo: 'collusore', n: 20 }];
const SENZA = { TETTO_GIORNO: Infinity, COOLDOWN_ROUND: 0 };

// Base = valori correnti di config.mjs (cooldown 24 ore, missioni ogni 2 giorni, fasce di taglia con bonus)
const SCENARI = [
  { nome: 'A base', gruppi: MIX },
  { nome: 'B +free-roller', gruppi: FR },
  { nome: 'C +coppie', gruppi: COL },
  { nome: 'D +anelli da 4', gruppi: COL, cfg: { ANELLO: 4 } },
  { nome: 'E +coppie, nessun controllo', gruppi: COL, cfg: SENZA },
  { nome: 'F base senza vantaggio di taglia', gruppi: MIX, cfg: { BONUS_TIER: 0, GAP_TIER: 9 } },
  { nome: 'G base con missioni giornaliere', gruppi: MIX, cfg: { MISSIONE_OGNI: 1 } },
  { nome: 'H base, cooldown 6 ore + anelli da 4', gruppi: COL, cfg: { ANELLO: 4, COOLDOWN_ROUND: 6 } },
];
const SEMI = [1, 2, 3, 4, 5];

function media(righe) {
  const out = {};
  for (const k of new Set(righe.flatMap(Object.keys))) out[k] = righe.reduce((s, r) => s + (r[k] || 0), 0) / righe.length;
  return out;
}
const fmt = (v) => (v === undefined ? '-' : Math.round(v * 10) / 10);

const tab = SCENARI.map((s) => {
  const r = media(SEMI.map((seme) => simula({ ...BASE, ...s.cfg, SEME: seme }, s.gruppi)));
  return { scenario: s.nome, partite_gg: fmt(r.partite_gg), hoken_creati_gg: fmt(r.creati_gg), hoken_bruciati_gg: fmt(r.bruciati_gg),
    circolo_g10: fmt(r.circolo_g10), circolo_g30: fmt(r.circolo_fine), serie_max_E: fmt(r.serie_max_ermita), serie_max_H: fmt(r.serie_max_hunter) };
});
console.table(tab);

const tabH = SCENARI.map((s) => {
  const r = media(SEMI.map((seme) => simula({ ...BASE, ...s.cfg, SEME: seme }, s.gruppi)));
  return { scenario: s.nome, normale: fmt(r.haken_gg_normale), prudente: fmt(r.haken_gg_prudente), avido: fmt(r.haken_gg_avido),
    freeroller: fmt(r.haken_gg_freeroller), collusore: fmt(r.haken_gg_collusore) };
});
console.log('Haken guadagnati al giorno per giocatore (media su', SEMI.length, 'semi)');
console.table(tabH);
