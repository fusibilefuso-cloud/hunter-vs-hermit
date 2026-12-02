// Parametri della simulazione economica. I valori [T] vengono da docs/LOOP.md
export const BASE = {
  SEME: 7, GIORNI: 30, GIOCATORI: 200, ROUND_GIORNO: 24, STASH_INIZIO: 3,
  P_GIOCA: 0.12,                 // probabilità per round che un giocatore in pre-lobby giochi
  P_HUNTER_VINCE: 0.5,           // a parità di livello
  BONUS_LIVELLO: 0.08,           // spostamento della probabilità per livello di scarto
  P_TIMEOUT: 0.10, P_MATCH_BREVE: 0.10,
  DURATA_MIN: 60, DURATA_MIN_ATTIVA: true, DURATA_AMICI: 61,
  SERIE_SCOMMESSA: 5, PEDAGGIO: 1,
  P_TROVA: 0.5, P_SVANISCE: 0.90, P_PROPRIETARIO: 0.05,
  GAP_BONUS: 2, GAP_MATCH: 1, P_SFIDA: 0.15,
  CONVERSIONE: 15, CONVERSIONE_ECCESSO: 5, TETTO_GIORNO: 20,
  COOLDOWN_ROUND: 24, P_GIOCA_AMICI: 0.5, ANELLO: 2,
  MISSIONE_HOKEN: 1, MISSIONE_OGNI: 2, P_SPESA: 0.15, SPESA_HOKEN: 2,
  // Vantaggio per chi porta hoken: fasce di taglia (tier 0 = nessun hoken, 1 = 1-2, 2 = 3+)
  // BONUS_TIER = quota extra di vincita per tier (0 = disattivo); GAP_TIER = scarto di fascia ammesso nel matchmaking
  BONUS_TIER: 0.25, GAP_TIER: 0, SOGLIE_TIER: [1, 3],
};

// porta = hoken portati; ermita = prob. di scegliere il ruolo Eremita;
// esci = prob. che l'Hunter esca dopo una vittoria; resta = prob. che l'Eremita resti;
// nasconde = prob. che l'Eremita nasconda i suoi hoken alla morte
export const PROFILI = {
  normale:    { porta: 2, ermita: 0.5, esci: 0.4,  resta: 0.6,  nasconde: 0.3 },
  prudente:   { porta: 0, ermita: 0.5, esci: 0.8,  resta: 0.3,  nasconde: 0.5 },
  avido:      { porta: 5, ermita: 0.5, esci: 0.15, resta: 0.85, nasconde: 0.2 },
  freeroller: { porta: 0, ermita: 0,   esci: 0.5,  resta: 0,    nasconde: 0, livello0: true },
  collusore:  { porta: 0, ermita: 0.5, esci: 1,    resta: 0,    nasconde: 0, livello0: true, collusore: true },
};
