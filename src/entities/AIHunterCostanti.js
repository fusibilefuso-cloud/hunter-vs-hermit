// AIHunterCostanti.js — parametri di caccia dell'AIHunter (usati da AIHunter e dai suoi moduli)
export const CACCIA = {
  VELOCITA_INSEGUIMENTO: 7.5,       // più veloce del base (6.0)
  VELOCITA_CERCA:        5.5,       // velocità mentre cerca
  TEMPO_MEMORIA:         12,        // secondi prima di dimenticare l'ultima pos
  RAGGIO_VISIONE:        36,        // campo visivo più lungo (base 28)
  COS_FOV_AMPIO:        -0.15,      // FOV quasi 180° (base 0.08)
  DISTANZA_UDITO:        18,        // "sente" i passi se il bersaglio è vicino
};
