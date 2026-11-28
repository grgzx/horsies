// Stałe wspólne dla całej gry. Jednostki logiki: metry, sekundy, radiany. Oś Y fizyki: w górę.
export const PPM = 40;              // pikseli na metr przy zoomie 1.0
export const LANES = 5;             // pasy 0..4: 0 = najdalszy od kamery (wyżej na ekranie), 4 = najbliższy
export const LANE_DY = 30;          // przesunięcie pasa na ekranie w px (zoom 1.0)
export const G = 18;                // grawitacja m/s²
export const BASE_SPEED = 9;        // prędkość bazowa m/s
export const JUMP_V = 6.3;          // prędkość pionowa skoku m/s (szczyt 1.1 m, 0.7 s w powietrzu na płaskim)
export const JUMP_CD = 0.18;        // odstęp po lądowaniu przed kolejnym skokiem, s
export const JUMP_BUF = 0.15;        // bufor skoku wciśniętego tuż przed lądowaniem, s
export const LANE_T = 0.22;         // czas zmiany pasa, s
export const LANE_T_ICE = 0.40;
export const LANE_BUF = 0.3;        // bufor zmiany pasa wciśniętej w locie / podczas zmiany, s
export const HORSE_LEN = 2.25;      // długość konia w metrach (≈ 90 jednostek lokalnych rysunku)
export const MAX_LAPS = 5;
// próg „prędkości uderzenia” vn (m/s) przy lądowaniu
export const LAND_CLEAN = 7;        // ≤ czyste
export const LAND_OK = 11;          // ≤ zwykłe, powyżej siada na kuprze
export const LAND_SIT = 15;         // ≤ siada, powyżej przewraca się
