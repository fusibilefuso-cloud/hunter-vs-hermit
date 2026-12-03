// AIHermitCostanti.js — parametri tattici dell'AIHermit
export const TATTICA = {
  DISTANZA_FUGA:        20,   // se il Hunter è < 20u → fuggi
  VELOCITA_FUGA:        5.5,  // velocità di fuga
  VELOCITA_VAGA:        3.2,  // velocità normale
  DISTANZA_TRAPPOLA_HUNTER: 8,  // piazza la trappola a questa distanza dal Hunter (verso di lui)
  INTERVALLO_TRAPPOLA:  10,   // secondi tra una trappola e l'altra
  DISTANZA_MIN_TRAPPOLE: 4,   // non piazzare trappole troppo vicine tra loro
  RAGGIO_FUGA:          35,   // waypoint di fuga max 35u da Hunter (nella direzione opposta)
};
