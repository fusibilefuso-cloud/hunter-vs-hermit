// Motore della simulazione economica del loop (docs/LOOP.md). Nessuna dipendenza dal gioco.
import { PROFILI } from './config.mjs';

export function creaRng(seme) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const chiave = (a, b) => (a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`);
const mescola = (S, v) => { for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(S.rng() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v; };

export function simula(cfg, gruppi) {
  const S = { cfg, rng: creaRng(cfg.SEME), cd: new Map(), giocatori: [],
    st: { partite: 0, timeouts: 0, creati: { minimo: 0, bonus: 0, missioni: 0 },
      bruciati: { pedaggio: 0, timeout: 0, svaniti: 0, spese: 0, convertiti: 0 },
      haken: {}, serie: { hunter: [], ermita: [] }, circolo: [] } };
  let id = 0, anello = 0;
  for (const g of gruppi) {
    const prof = PROFILI[g.profilo];
    for (let i = 0; i < g.n; i++) {
      const r = S.rng();
      const livello = prof.livello0 ? 0 : r < 0.4 ? 0 : r < 0.7 ? 1 : r < 0.9 ? 2 : 3;
      S.giocatori.push({ id: id++, nome: g.profilo, profilo: prof, livello, stash: cfg.STASH_INIZIO,
        stato: null, run: null, anello: prof.collusore ? Math.floor(anello++ / cfg.ANELLO) : -1, turno: i % 2 === 0 });
    }
  }
  const iniziale = circolo(S);
  for (let g = 1; g <= cfg.GIORNI; g++) {
    for (let r = 0; r < cfg.ROUND_GIORNO; r++) giro(S);
    S.giorno = g;
    fineGiorno(S);
    S.st.circolo.push(circolo(S));
  }
  return riepilogo(S, iniziale);
}

const tier = (S, pile) => S.cfg.SOGLIE_TIER.filter((s) => pile >= s).length;

const circolo = (S) => S.giocatori.reduce((s, p) => s + p.stash + (p.run ? p.run.pile : 0), 0);

function entra(S, p) {
  p.stato = S.rng() < p.profilo.ermita ? 'ermita' : 'hunter';
  const porta = Math.min(p.stash, p.profilo.porta);
  p.stash -= porta;
  p.run = { pile: porta, serie: 0, raccolti: 0 };
}

function giro(S) {
  const { cfg, rng, giocatori } = S;
  giocatori.forEach((p) => { p.occupato = false; });
  amici(S);
  for (const p of giocatori) if (!p.stato && !p.occupato && !p.profilo.collusore && rng() < cfg.P_GIOCA) entra(S, p);
  const eremiti = giocatori.filter((p) => p.stato === 'ermita' && !p.occupato);
  const hunters = mescola(S, giocatori.filter((p) => p.stato === 'hunter' && !p.occupato));
  const liberi = new Set(eremiti);
  for (const h of hunters) {
    const gap = rng() < cfg.P_SFIDA ? 3 : cfg.GAP_MATCH;
    const th = tier(S, h.run.pile);
    const cand = [...liberi].filter((e) => Math.abs(e.livello - h.livello) <= gap && !S.cd.has(chiave(h, e))
      && Math.abs(tier(S, e.run.pile) - th) <= cfg.GAP_TIER);
    if (!cand.length) { esci(S, h, false); continue; }
    const e = cand[Math.floor(rng() * cand.length)];
    liberi.delete(e);
    partita(S, h, e, false);
  }
  for (const e of liberi) esci(S, e, false);          // nessun Hunter in 1 minuto: esce gratis
  for (const [k, v] of S.cd) { if (v <= 1) S.cd.delete(k); else S.cd.set(k, v - 1); }
}

// Collusori: si accordano e si abbinano tra loro (aspettano la durata minima se DURATA_AMICI >= DURATA_MIN)
function amici(S) {
  const { cfg, rng } = S;
  for (const p of mescola(S, S.giocatori.filter((x) => x.profilo.collusore))) {
    if (p.stato || p.occupato || rng() >= cfg.P_GIOCA_AMICI) continue;
    const cand = S.giocatori.filter((q) => q.anello === p.anello && q !== p && !q.stato && !q.occupato && !S.cd.has(chiave(p, q)));
    if (!cand.length) continue;
    const q = cand[Math.floor(rng() * cand.length)];
    const [h, e] = p.turno ? [p, q] : [q, p];
    p.turno = !p.turno; q.turno = !q.turno;
    for (const x of [h, e]) { x.run = { pile: 0, serie: 0, raccolti: 0 }; x.occupato = true; }
    h.stato = 'hunter'; e.stato = 'ermita';
    partita(S, h, e, true);
  }
}

const metti = (S, p) => (p.run.serie >= S.cfg.SERIE_SCOMMESSA && p.run.pile >= 1 ? (p.run.pile--, 1) : 0);

function partita(S, h, e, amici) {
  const { cfg, rng, st } = S;
  S.cd.set(chiave(h, e), cfg.COOLDOWN_ROUND);
  st.partite++;
  const tavH = metti(S, h), tavE = metti(S, e);       // scommessa sul tavolo
  let esito = 'H';
  if (!amici) {
    if (rng() < cfg.P_TIMEOUT) esito = 'T';
    else {
      const pv = Math.min(0.9, Math.max(0.1, cfg.P_HUNTER_VINCE + cfg.BONUS_LIVELLO * (h.livello - e.livello)));
      esito = rng() < pv ? 'H' : 'E';
    }
  }
  const durata = amici ? cfg.DURATA_AMICI : (rng() < cfg.P_MATCH_BREVE ? 30 : 120);
  const minimo = !cfg.DURATA_MIN_ATTIVA || durata >= cfg.DURATA_MIN;
  if (esito === 'T') {
    st.timeouts++;
    h.run.pile += tavH; e.run.pile += tavE;           // nessun vincitore: scommesse restituite
    e.run.serie++; decidi(S, e);
    if (h.run.pile >= 1) { h.run.pile--; st.bruciati.timeout++; h.run.serie++; decidi(S, h); }
    else esci(S, h, false);
  } else if (esito === 'H') { uccisione(S, h, e, tavH, tavE, minimo, true); decidi(S, h); }
  else { uccisione(S, e, h, tavE, tavH, minimo, false); decidi(S, e); }
}

function uccisione(S, w, l, tavW, tavL, minimo, perdenteEremita) {
  const { cfg, rng, st } = S;
  const tw = tier(S, w.run.pile + tavW);               // fascia di chi vince, calcolata prima della vincita
  w.run.pile += tavW;
  let visibile = tavL;
  if (l.run.pile + tavL === 0 && minimo) { visibile++; st.creati.minimo++; }
  let preso = visibile;
  const pila = l.run.pile;
  if (pila > 0) {
    const nascosto = perdenteEremita && rng() < l.profilo.nasconde;
    if (!nascosto || rng() < cfg.P_TROVA) preso += pila;
    else for (let i = 0; i < pila; i++) {
      const r = rng();
      if (r < cfg.P_SVANISCE) st.bruciati.svaniti++;
      else if (r < cfg.P_SVANISCE + cfg.P_PROPRIETARIO) l.stash++;
      else preso++;
    }
  }
  if (l.livello - w.livello >= cfg.GAP_BONUS && preso > 0) { st.creati.bonus += preso; preso *= 2; }
  const extra = Math.round(preso * cfg.BONUS_TIER * tw);
  if (extra > 0) { st.creati.tier = (st.creati.tier || 0) + extra; preso += extra; }
  w.run.pile += preso;
  if (w.stato === 'ermita') w.run.raccolti += preso;
  w.run.serie++;
  st.serie[l.stato].push(l.run.serie);
  l.stato = null; l.run = null;
}

function decidi(S, p) {
  const { cfg, rng } = S;
  const puo = p.run.serie < cfg.SERIE_SCOMMESSA || p.run.pile >= 1;   // dalla serie da 5 serve un hoken da scommettere
  const vuole = p.stato === 'hunter' ? rng() >= p.profilo.esci : rng() < p.profilo.resta;
  if (!(puo && vuole)) esci(S, p, true);
}

function esci(S, p, pedaggio) {
  const { cfg, st } = S;
  if (pedaggio && p.stato === 'ermita' && p.run.raccolti > 0 && p.run.pile >= cfg.PEDAGGIO) {
    p.run.pile -= cfg.PEDAGGIO; st.bruciati.pedaggio += cfg.PEDAGGIO;
  }
  p.stash += p.run.pile;
  st.serie[p.stato].push(p.run.serie);
  p.stato = null; p.run = null;
}

function fineGiorno(S) {
  const { cfg, rng, st } = S;
  for (const p of S.giocatori) {
    if (S.giorno % cfg.MISSIONE_OGNI === 0) { p.stash += cfg.MISSIONE_HOKEN; st.creati.missioni += cfg.MISSIONE_HOKEN; }
    if (p.stash > 0 && rng() < cfg.P_SPESA) { const s = Math.min(p.stash, cfg.SPESA_HOKEN); p.stash -= s; st.bruciati.spese += s; }
    const vendi = Math.max(0, p.stash - p.profilo.porta);
    const pieno = Math.min(vendi, cfg.TETTO_GIORNO);
    const haken = pieno * cfg.CONVERSIONE + (vendi - pieno) * cfg.CONVERSIONE_ECCESSO;
    p.stash -= vendi; st.bruciati.convertiti += vendi;
    st.haken[p.nome] = (st.haken[p.nome] || 0) + haken;
  }
}

function riepilogo(S, iniziale) {
  const { cfg, st } = S;
  const somma = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const finale = st.circolo[st.circolo.length - 1];
  if (finale !== iniziale + somma(st.creati) - somma(st.bruciati)) console.warn('[sim] conservazione hoken violata!');
  const conta = {};
  S.giocatori.forEach((p) => { conta[p.nome] = (conta[p.nome] || 0) + 1; });
  const r = { creati_gg: somma(st.creati) / cfg.GIORNI, bruciati_gg: (somma(st.bruciati) - st.bruciati.convertiti) / cfg.GIORNI,
    circolo_fine: finale, circolo_g10: st.circolo[9], partite_gg: st.partite / cfg.GIORNI,
    serie_max_ermita: Math.max(0, ...st.serie.ermita), serie_max_hunter: Math.max(0, ...st.serie.hunter) };
  for (const nome of Object.keys(conta)) r[`haken_gg_${nome}`] = (st.haken[nome] || 0) / conta[nome] / cfg.GIORNI;
  return r;
}
