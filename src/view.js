// Rzutowanie świata (metry) na ekran widoku (piksele). Współdzielone przez world.js, camera.js, hud.js.
// cam: { x, y, zoom, w, h, ax = 0.30, ay = 0.62 }
//   x    — pozycja kamery wzdłuż toru [m], pętla 0..L (punkt zakotwiczony na ax * w od lewej)
//   y    — wysokość terenu [m] zakotwiczona na ay * h od góry (wygładzana kamerą)
//   w, h — rozmiar widoku w px (układ lokalny: ctx jest przesunięty tak, że (0,0) = lewy górny róg widoku)
import { PPM, LANE_DY } from './config.js';
import { wrapDelta } from './util.js';

export function laneScale(lane) {
  return 0.9 + 0.025 * lane; // pas 0 = 0.90, pas 4 = 1.00
}

export function screenX(cam, L, x) {
  return cam.w * (cam.ax ?? 0.3) + wrapDelta(x, cam.x, L) * PPM * cam.zoom;
}

export function screenY(cam, y, lane) {
  return cam.h * (cam.ay ?? 0.62) - (y - cam.y) * PPM * cam.zoom + lane * LANE_DY * cam.zoom;
}

// Zwraca { x, y, scale } — scale = px na jednostkę lokalnego rysunku konia (1 jedn. = 1/40 m) i mnożnik wymiarów w m*PPM
export function project(cam, L, x, y, lane) {
  return { x: screenX(cam, L, x), y: screenY(cam, y, lane), scale: laneScale(lane) * cam.zoom };
}

// Zakres metrów toru widoczny w widoku: [cam.x - a, cam.x + b] (bez zawijania)
export function visibleSpan(cam) {
  const ax = cam.ax ?? 0.3;
  const m = cam.w / (PPM * cam.zoom);
  return { back: ax * m, ahead: (1 - ax) * m };
}
