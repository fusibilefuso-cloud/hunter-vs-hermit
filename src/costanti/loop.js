// loop.js — Loop di gioco: hoken / haken (vedi docs/LOOP.md; valori [T] da tarare)
// (parte di SETTINGS, composta in src/settings.js)

export const LOOP = {
  CHIAVE_STORAGE: 'hh-loop',
  STASH_HARD_RESET: 2,        // hoken dopo «HARD RESET» (pre-lobby)
  STASH_INIZIALE: 3,          // hoken di un nuovo salvataggio
  PORTA_MAX: 5,               // massimo di hoken portabili in partita
  SOGLIE_FASCIA: [1, 3],      // fasce di taglia: 0 | 1-2 | 3+
  BONUS_FASCIA: 0.25,         // vincita extra per fascia di chi vince
  DURATA_MIN_DROP: 60,        // s: sotto questa durata la morte non lascia il drop minimo
  TEMPO_LOOT: 120,            // s per cercare/raccogliere dopo l'uccisione
  PEDAGGIO: 1,                // hoken bruciato all'uscita dell'Eremita (se ha raccolto hoken)
  PENALE_TIMEOUT: 1,          // hoken bruciati dall'Hunter a timer scaduto
  CONVERSIONE: 15,            // haken per hoken (a tasso pieno)
  CONVERSIONE_ECCESSO: 5,     // haken per hoken oltre il tetto giornaliero
  TETTO_GIORNO: 20,           // hoken convertibili al giorno a tasso pieno
  NON_TROVATI: { SVANISCE: 0.90, PROPRIETARIO: 0.05 }, // il resto va all'avversario
  RAGGIO_RACCOLTA: 2.4,
  // Solo per provare la slice: l'IA porta e rilascia hoken (nel design finale non lo fa)
  IA_RILASCIA: true,
  IA_TAGLIA: 2,
};
