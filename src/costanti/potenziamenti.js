// potenziamenti.js — Potenziamenti acquistabili con hoken (vedi systems/potenziamenti/Catalogo.js)
// (parte di SETTINGS, composta in src/settings.js)

export const POTENZIAMENTI = {
  AFFILATURA: { TEMPO_BASE: 3, QUOTA_BASE: 40, TEMPO: 1 }, // F tenuto con pietra: base +40% in 3s, potenziata 100% in 1s
  TRADIZIONALE: { SLOT: 5 },                                // trappole attive insieme
  PASSO_SILENZIOSO: { FATTORE_FUGA_IA: 0.35 },              // l'AIHermit ti nota solo a questa frazione della distanza
  MACELLAIO: { DURATA: 3, QUOTA: 0.25, GOCCIA_OGNI: 0.25, GOCCIA_VITA: 20, MAX_GOCCE: 90 }, // 25% vita max in 3s; gocce a terra 20s
  VISTA_FALCO: { DURATA: 4, RICARICA: 12, RIPRESA_MIN: 0.3, FOV: 28, FOG_MOLT: 0.25, MOLT_VEL: 0.4, TRANSIZIONE: 6 }, // tasto destro con l'arco
  MIMETISTA: { TEMPO: 2, MOLT_VEL: 0.3, COOLDOWN: 2, BAGLIORE_BASE: 5, BAGLIORE_HOKEN: 2, UDITO_MOV: 0.25, HOKEN_PROVA: 3 },
  CREAZIONISTA: {
    INGREDIENTI_MONDO: { resina: 8, fungo: 8, osso: 6, bacche: 6 }, // sparsi nella mappa (li vede solo l'Eremita)
    RAGGIO_RACCOLTA: 2.2, MAX_PER_TIPO: 5,
    POZZA: { RAGGIO: 1.9, DURATA: 15, MOLT: 0.4, SLOW: 1 },          // velocità ×0.4, rinnovata finché è dentro
    SPORE: { RAGGIO_INNESCO: 1.4, RAGGIO_NUBE: 2.6, DURATA_NUBE: 4, ACCECA: 1 },
    CAMPANELLO: { RAGGIO: 4, DURATA: 6, PING: 0.8 },
    ESCA: { RAGGIO: 1.3, DANNO: 35, RICHIAMO: 10 },                  // richiamo per l'IA alla posa
  },
  GIOVANNA: { RAGGIO: 2.8, DURATA: 5, USTIONE: 1.2, RAGGIO_TRAPPOLE: 3.2, MAX_ZONE: 6 },     // zona di fuoco + trappole che esplodono
};
