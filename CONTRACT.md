# CONTRACT — wspólny kontrakt modułów „Koniki”

Dokument dla agentów implementujących równolegle. **Źródłem prawdy dla zachowania gry jest `SPEC.md` (v0.5)**, a dla interfejsów między modułami — ten plik. Gra „Bobry” (`../bobry`, widok z góry) to **źródło grafiki, palet, napisów i UI do przeniesienia**; czytaj ją i kopiuj/adaptuj (ES modules, czysty JS, Canvas 2D, bez zależności).

Zasady ogólne:

- Czysty JS (ES modules), bez bundlera i bez zewnętrznych zasobów. Komentarze po polsku, oszczędnie (jak w bobry).
- Interfejs i wszystkie napisy **po polsku**. „Bobry/bóbr” → „Koniki/koń”. Tytuł gry: **KONIKI**.
- Każdy agent zapisuje **tylko pliki, które posiada** (sekcja „Własność plików”). Pliki `src/config.js`, `src/util.js`, `src/view.js` są gotowe — **nie edytuj ich**; jeśli czegoś brakuje, zrób to lokalnie w swoim module i opisz w raporcie.
- Logika w **metrach/sekundach**, oś Y fizyki **w górę**. Ekran: Y w dół.
- Test w przeglądarce: serwer `python3 -m http.server <port>` w katalogu gry (wybierz unikalny port 8100–8999 i **zabij serwer po testach**) oraz zrzut ekranu headless:
  `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --screenshot=/ścieżka/out.png --window-size=1280,720 --virtual-time-budget=4000 "http://localhost:PORT/strona.html"`
  Zrzut obejrzyj narzędziem `read` (obsługuje obrazy). Testy bez przeglądarki: Node (`node tools/xxx.mjs`), `package.json` ma `"type": "module"`.
- Nie ma gita. Nie kasuj cudzych plików.

## 1. Układ współrzędnych i stałe (`src/config.js`, `src/view.js` — gotowe)

- `x` — pozycja wzdłuż toru w metrach, **pętla**: `x ∈ [0, L)`, `L = track.length`. Meta/start w `x = 0`.
- `s` — dystans całkowity konia (m), rośnie od wartości ujemnej na starcie (ok. −6) przez kolejne okrążenia: `x = wrap(s, L)`, okrążenie `= floor(s / L)`.
- `y` — wysokość bezwzględna (m, w górę). Teren: `track.heightAt(x, lane)`.
- `lane` — pas 0..4, **0 = najdalszy od kamery (najwyżej na ekranie)**, 4 = najbliższy. Lewo (klawisz) = `lane − 1`, prawo = `lane + 1`.
- Ekran: `PPM = 40` px/m przy zoomie 1.0; `LANE_DY = 22` px przesunięcia pasa. `view.js`: `project(cam, L, x, y, lane)` → `{x, y, scale}`; `scale` = px na jednostkę lokalnego rysunku (1 jedn. = 1/40 m = 1 px przy zoomie 1.0 i pasie 4). `laneScale(lane)` = 0.90…1.00.
- **Kamera** `cam = { x, y, zoom, w, h, ax: 0.3, ay: 0.62 }`: `x` w metrach (pętla), `y` — wysokość (m) zakotwiczona na `ay·h`, `w,h` — rozmiar widoku w px. **Funkcje rysujące dostają `ctx` już przesunięty tak, że (0,0) = lewy górny róg widoku i obcięty (clip) do widoku**; rysują w zakresie (0,0)–(cam.w, cam.h).
- Wszystkie parametry fizyki/stałe: `src/config.js` (G, BASE_SPEED, JUMP_V, LANE_T, progi lądowania `LAND_*` itd.).

## 2. Track (`src/track.js`, `src/tracks/*.js`) — właściciel: TRACK

```js
import { Track } from './track.js';  const track = new Track(def);   // def = default export z tracks/<pora>.js
```

Pola `Track` (tylko do odczytu poza `obstacles[i].broken`):

| Pole | Opis |
| --- | --- |
| `id, season, icon, name, difficulty, seed` | jak w bobry (`season` ∈ 'Wiosna','Lato','Jesień','Zima'; ikony 🌸☀️🍂❄️; nazwy: Łąka Kwiatów, Złote Pola, Rudy Las, Śnieżna Dolina) |
| `length` | L w metrach (wiosna ~270, lato ~300, jesień ~320, zima ~340) |
| `colors` | paleta jak w bobry (`grass, grass2, grassDot, road, roadDot, edge, fence, fenceDark, water, waterDark, sky`) — można dodać pola |
| `trees` (lista rodzajów), `treeColors`, `decor` (lista rodzajów dekoracji), `particles` ('petals' / 'butterflies' / 'leaves' / 'snow') | jak w bobry |
| `obstacles` | `[{ id, kind, x, w, lane0, lane1, h, low, breakable, broken:false, seed, tree? }]` — `x` środek (m, 0..L), `w` zasięg wzdłuż toru (m), pasy `lane0..lane1` włącznie, `h` wysokość (m), `low` = można przeskoczyć zwykłym skokiem (h ≤ 0.6) |
| `ramps` | `[{ id, kind:'hump'\|'small'\|'big'\|'ditch', x, up, hgt, landLen, landH, lane0, lane1 }]` — `x` początek najazdu, `up` długość najazdu (m), `hgt` wysokość krawędzi (m); **lip = x + up**; za krawędzią pionowy uskok do profilu lądowiska (`landH` m ponad terenem bazowym, opadające liniowo do 0 na długości `landLen`) |
| `zones` | `[{ type:'water'\|'mud'\|'ice'\|'boost', x0, x1, lane0, lane1, stream? }]` (x w 0..L; strefa nie przechodzi przez x=0) |
| `signs` | `[{ x, lane0, lane1, kind:'obstacle'\|'ramp' }]` — gdzie rysować żółte trójkąty ostrzegawcze (15–20 m przed zestawem) |
| `startX` | −6 (m), `finishX = 0` |

Metody:

- `baseHeightAt(x)` → m. Teren bazowy wspólny dla wszystkich pasów, **okresowy i gładki** (`h(0)=h(L)`, ta sama pochodna), nachylenie ≤ ~25°, **płasko w `x ∈ [−12, +12]`** (meta/start), płasko i na wysokości 0 w miejscach lądowisk. Wzgórza i doliny; może zawierać łagodne garby (wybicie z grzbietu).
- `heightAt(x, lane)` → m. `baseHeightAt(x)` + wkład rampy/lądowiska dla pasa (jeśli pas należy do `lane0..lane1` rampy). **Może być nieciągłe** (uskok za krawędzią rampy).
- `slopeAt(x, lane)` → `dh/dx` (tan kąta), liczone z ciągłej części (przed uskokiem). `angleAt(x, lane) = atan(slopeAt)`.
- `surfaceAt(x, lane)` → 'ground' | 'water' | 'mud' | 'ice' | 'boost'.
- `obstaclesNear(x, range)` → lista przeszkód z `|wrapDelta(o.x, x, L)| ≤ range` (z zawijaniem).
- `reset()` — przywraca `broken=false` wszystkim przeszkodom.
- Wszystkie `x` w API zawijane `wrap(x, L)` automatycznie.

Zasady projektowe toru (z SPEC §6–8a): przeszkody deterministyczne (z `def.seed`); **zawsze ≥1 pas wolny od przeszkód wysokich** w danym miejscu i odstęp min. 10 m + 3 m na pas zmiany; rampy opcjonalne (zawsze jest pas bez rampy); za rampą 15–20 m lądowiska wolnego od przeszkód i stref; 18–30 zestawów przeszkód + 2–4 rampy/górki na okrążenie; trudność rośnie wiosna→zima; lód/błoto/woda/boost per pas z różnymi długościami; pnie drzew (`kind:'trunk'`, `h` ≈ 4, `tree:true`) przy skrajnych pasach i niekiedy na pasach.

Rodzaje przeszkód (`kind`, `h`, `low`): `rail` (0.5, low), `log` (0.55, low), `bale` (0.6, low), `pumpkin` (0.5, low, breakable), `rock` (1.6), `barrel` (1.5), `stump` (1.5), `snowman` (1.7, breakable), `trunk` (4).

## 3. Koń i fizyka (`src/horse.js`, `src/physics.js`, `src/race.js`, `src/ai.js`) — właściciel: SIM

```js
class Horse { constructor({ coatId, slot }) }     // slot: 0..2 = gracz, −1 = bot
```

Pola czytane przez renderer/HUD/audio (SIM musi je aktualizować):

| Pole | Opis |
| --- | --- |
| `coatId` 0..4, `slot` | maść (`COATS[coatId]`), −1 = bot |
| `s, x` | dystans całkowity (m) i `x = wrap(s, L)` |
| `y` | wysokość bezwzględna (m); `z = y − heightAt(x, lane)` = wysokość nad terenem (m, ≥0) |
| `vx` / `speed` | prędkość pozioma (m/s); `speed` = alias |
| `lane` | pas docelowy (int); `laneF` — pas wyświetlany (float, interpolowany podczas zmiany) |
| `state` | `'run'` \| `'air'` \| `'sit'` \| `'tumble'` \| `'recover'`; `stateT` — czas w stanie (s); `stateDur` — planowany czas trwania (0 jeśli otwarty) |
| `airborne` | `state==='air'` |
| `angle` | pochylenie korpusu w radianach, **dodatni = nos w górę** (ctx.rotate(−angle)); w locie podąża za wektorem prędkości, ostatnie ~0,25 s przed lądowaniem układa się równolegle do zbocza |
| `animPhase` | faza galopu (cykle, rośnie z prędkością) |
| `stumble` | licznik > 0 gdy trwa „potknięcie” (animacja) |
| `surface` | bieżąca nawierzchnia (jak `surfaceAt`) |
| `lap` (od 0), `lapStart`, `lapTimes[]`, `finished`, `finishTime`, `place`, `rank` (1..5) | jak w bobry |
| `jumpReady` (bool) | gotowość skoku (na ziemi, po odstępie, w stanie 'run') |
| `lastLanding` | `{ quality:'clean'\|'ok'\|'sit'\|'tumble', vn, t }` ostatniego lądowania (do HUD/komunikatów) |

Metody: `place_(track, s, lane)` (ustawia na starcie, y = teren), `update(dt, ctrl, world)`.

Sterowanie: `ctrl = { lane: −1|0|+1, jump: bool }` — to są **zdarzenia (naciśnięcia)** w danej klatce, nie stan klawisza. Horse buforuje (`LANE_BUF`, `JUMP_BUF`). W powietrzu i w stanach `sit/tumble/recover` zmiana pasa i skok są ignorowane (lane bufor działa do lądowania — SPEC §4).

`world = { track, horses, emit(type, horse, extra) }`.

Zdarzenia (`emit` → `onEvent(type, a, b)` w Race): `'jump'`, `'superJump'` (skok na krawędzi rampy), `'land'` (`extra = {quality, vn}`), `'cleanLanding'` (po dużej skoczni z bonusem), `'hardLanding'` (`extra={quality:'sit'|'tumble'}`), `'trip'`, `'bump'` (uderzenie w wysoką przeszkodę), `'smash'` (`extra = przeszkoda`), `'clear'` (przeskoczono przeszkodę), `'boost'`, `'laneChange'`, `'horseBump'` (a,b), `'lap'`, `'finish'`, `'go'`, `'raceEnd'`.

Fizyka (SPEC §4, §5, §8, §8a): automatyczny galop `BASE_SPEED` z wpływem nachylenia (±10%) i nawierzchni (błoto −35%, woda −25%, boost +20% przez 1 s, lód: zmiana pasa 0,40 s); zmiana pasa 0,22 s; skok `JUMP_V` (szczyt ~1,1 m, ~0,7 s); skok wciśnięty ≤0,1 s przed krawędzią rampy → „Super skok” (dodaje impuls do prędkości z rampy); odrywanie od terenu gdy teren opada szybciej niż balistyka (grzbiety, uskoki za rampą) z `vy = vx·slope`; lądowanie wg `vn` (składowa prędkości prostopadła do terenu): `≤ LAND_CLEAN` czyste (po dużej skoczni boost +15 % 1 s), `≤ LAND_OK` zwykłe (−10 % 0,3 s), `≤ LAND_SIT` **siada na kuprze** (prędkość →0 w ~0,25 s, siedzi 0,8 s, wstaje i rozpędza się ~0,6 s), powyżej **przewraca się** (kozioł 360°, 1,1 s); podczas sit/tumble/recover koń jest „przezroczysty” dla przeszkód. Kolizje z przeszkodami: tylko w pasie konia (i docelowym od połowy zmiany pasa), tylko gdy `z < o.h − 0.05`; niska → potknięcie (−50 % 0,8 s), wysoka → odbicie ~0,5 m, −30 % prędkości, 0,3 s bez skoku; `breakable` rozbija się. Kolizje koń↔koń: ten sam pas, oba nisko nad ziemią, odległość < ~1 m → odepchnięcie + −5 % (cooldown 0,3 s); dublowani nie kolidują.

`Race` (`src/race.js`) — API jak w bobry:

```js
new Race({ def, entries, laps = 3, level = 'normal', onEvent })   // entries: [{coatId, slot}] w kolejności miejsc startowych
race.step(dt, getCtrl)      // getCtrl(horse, world, dt) → { lane, jump } dla graczy; boty: horse.bot.decide(...)
```

Pola: `track, def, laps, horses, phase` ('countdown'|'race'|'done'), `countdown` (3,4→0), `raceTime`, `order` (posortowane konie, `rank`), `results`, `finishOrder`, `firstFinishAt`, `fastest {time, horse}`, `finishRace()`. Start: jeden rząd za linią (`startX`), **po jednym koniu na pas**; mapowanie kolejności wejścia → pas: indeks 0→pas 2, 1→pas 1, 2→pas 3, 3→pas 0, 4→pas 4. Reguły końca wyścigu jak SPEC §13 (20 s po pierwszym; po mecie koń zwalnia samoczynnie i biegnie dalej bez przeszkód; zabezpieczenie przed utknięciem 8 s/2 m).

Boty (`src/ai.js`): `export const DIFFICULTY = { easy|normal|hard: { label:'Łatwy'|'Normalny'|'Trudny', ... } }`, `class Bot { constructor(level, index, rnd); decide(h, world, dt) → { lane, jump } }`. Zachowanie wg SPEC §12 (wybór pasa bez wysokich przeszkód i złej nawierzchni, skok niskich, omijanie wolniejszych koni, rampy: trudne używają, łatwe omijają).

`tools/sim.mjs` — symuluje pełne wyścigi samych botów na 4 torach × 3 poziomy (jak bobry) i drukuje statystyki (czas, potknięcia, lądowania sit/tumble, utknięcia). Cel: wszystkie 5 koni kończy każdy wyścig.

## 4. Rysowanie koni (`src/horseRender.js`) — właściciel: HORSE

```js
export const COATS = [ { id, label, base, hi, lo, mane, tail, muzzle, blaze?, shine?, patches? } ×5 ]   // jak w bobry; label PL: 'Brązowy w łaty','Czarny','Brązowy','Szary w łaty','Biały'
export const HOOF = '#111114';
export function drawHorseShape(ctx, coat, o)    // koń w PROFILU, nos w +x, długość ok. 90 jedn., (0,0) = środek korpusu; o: { phase, speed(0..1), pose:'run'|'air'|'sit'|'tumble'|'recover', poseT(0..1), tuck(0..1), tailSway }
export function drawHorse(ctx, h, cam, track, opts = {})    // pełne rysowanie konia z Horse: pozycja przez view.project(cam, track.length, h.x, h.y, h.laneF), cień na terenie (heightAt) maleje z wysokością, obrót −h.angle, kolorowa elipsa/znacznik gracza pod kopytami, opts.label → etykieta P1/P2/P3/BOT nad głową
export function drawHorsePreview(ctx, coatId, x, y, scale, phase = 0, angle = 0)   // menu/wyniki: koń w profilu zwrócony w prawo (angle 0)
```

Wymagania: realistyczny profil w stylu kreskówki (zakres wygląd: SPEC §5): wydłużony korpus, szyja, głowa z uszami i pyskiem, grzywa, ogon, 4 nogi (galop 4-taktowy — nogi bliższa i dalsza w przesunięciu fazy), **czarne kopyta u wszystkich**, łaty u koni 0 i 3, strzałka na pysku u konia 0, połysk u czarnego, kremowe cieniowanie u białego. Pozy: `run` (galop, bujanie, falująca grzywa/ogon), `air` (nogi wyciągnięte/podkulone zależnie od fazy lotu), `sit` (siedzi na kuprze: zad na ziemi, przód podniesiony, przednie nogi wyprostowane, głowa w górze), `tumble` (kozioł — obrót 360° wokół środka w `poseT`, nogi w powietrzu), `recover` (wstaje: interpolacja sit→run). Pochylenie w stronę wektora ruchu dostarcza `h.angle` (nie dubluj go w `drawHorseShape`). Przy `h.stumble > 0` lekkie drżenie. Tempo animacji z `h.animPhase` i `h.speed / 9`.

Demo/test: `tools/horse-demo.html` (+ ewentualnie `.js`) rysujące wszystkie 5 koni w każdej pozie (siatka) — zrzut headless i obejrzenie.

## 5. Rysowanie świata (`src/world.js`, `src/parallax.js`, `src/scenery.js`, `src/obstaclesRender.js`, `src/particles.js`) — właściciel: WORLD

```js
export class WorldRenderer {
  constructor(track, quality = 1)
  drawBack(ctx, cam, time)          // niebo (gradient per pora), słońce/chmury, warstwy paralaksy (wzgórza 0.1×, las/budynki w oddali 0.3×, drzewa/krzewy 0.6×), płot tylny za pasem 0
  drawLane(ctx, cam, lane, time)    // pas `lane`: pas gruntu (wypełnienie od linii terenu baseHeightAt w dół do dołu widoku, darń na górze + krawędź w kolorze edge, faktura), strefy (water/mud/ice/boost), rampy tego pasa (drewniane, żółto-czarny pasek na krawędzi), przeszkody tego pasa (pnie drzew z `tree:true` — pień w tym pasie), znaki ostrzegawcze (signs), linia mety/startu w x=0 na wszystkich pasach, dekoracje stojące „na pasie”
  drawFront(ctx, cam, time)         // pierwszy plan 1.3× (trawa, kwiaty, kamyki, płot przedni — niskie lub półprzezroczyste), korony drzew z pni (półprzezroczyste/wysoko, nie zasłaniają koni), spadające płatki/liście/śnieg/motyle (`track.particles`)
}
```

Wymagania:

- **Pętla bez szwu**: obiekty i warstwy tła rysowane z `wrapDelta`; warstwa paralaksy o współczynniku `f` jest kafelkowana z okresem `L·f` (zawartość generowana deterministycznie z `track.seed`), tak aby przy `cam.x` = `L` wzór dokładnie się zamykał.
- Pas gruntu rysowany po próbkach `x` co ~0,4 m w widocznym zakresie (`visibleSpan` z `view.js`), `y` z `project`. Rysuj w kolejności: `drawBack` → dla `lane` 0..4: `drawLane` (+ konie i cząsteczki tego pasa rysuje camera.js) → `drawFront`.
- Wydajność: 3 widoki × 5 pasów w 60 FPS — używaj cache (offscreen canvas dla stałych warstw tła/paralaksy), unikaj alokacji w pętli rysowania.
- Przenieś z bobry i przerysuj do widoku z boku: **drzewa** (`scenery.js` → `drawTree(ctx, kind, x, groundY, size, colors, seed, season)` pień + korona w profilu; liściaste, kwitnące, iglaki ze śniegiem, bezlistne, brzozy — naturalne kolory), **dekoracje** (`DECOR`: kwiaty, słoneczniki, pszenica, krzew, kępki trawy, kamyki, stóg siana, staw, stodoła, wiatrak, chatka, stos liści, dynie, grzyby, stos kłód, zaspy, bałwanek), **przeszkody** (`obstaclesRender.js`: `drawObstacle(ctx, o, sx, groundY, u, time)` — `u` = px na metr (PPM·zoom·laneScale); rail w biało-czerwone pasy, kłoda, bela, kamień, beczka, pień, dynia (+ wersja `broken`), bałwan (+ `broken`), pień drzewa), **rampy** (`drawRamp`), **znaki ostrzegawcze** (żółty trójkąt z wykrzyknikiem / flagi).
- `src/particles.js`: `class Particles(kind, q)` w **metrach**: `burst(x, y, lane, n, opts)`, `footfall(h, surface, season, track)`, `update(dt)`, `draw(ctx, cam, L, lane)` (rysuje tylko cząstki tego pasa), `drawAmbient` jest częścią `WorldRenderer.drawFront`. Kolory i kształty (kurz, woda, błoto, śnieg, liście, gwiazdki) z bobry.
- Brak konieczności znajomości fizyki — czytasz tylko `Track` (sekcja 2).

Demo/test: `tools/world-demo.html` — renderuje 4 pory roku, kamera przesuwana przez cały tor (w tym przejście przez x=L→0), z atrapą torów, dopóki `src/track.js` nie istnieje; następnie z prawdziwym `Track`.

## 6. UI, kamera, wejście, dźwięk, PWA — właściciel: UI-A

Pliki: `src/main.js`, `src/camera.js`, `src/input.js`, `src/audio.js`, `index.html`, `manifest.json`, `sw.js`, `icon.svg`, `package.json`, `README.md`.

- `main.js` — adaptacja `../bobry/src/main.js`: `class Game` z **tymi samymi polami i metodami**, których używa `screens.js` (patrz sekcja 7: `g.settings, g.menuIdx, g.hit, g.time, g.ribbons, g.select, g.results, g.resultsT, g.cup, g.input, g.sfx, g.touchDevice, g.players, g.race, g.msgs, g.paused`; metody `menuClick, selectClick, restartRace, resume, toMenu, afterResults`). Klucze `localStorage`: `koniki.settings.v1`, `koniki.ribbons.v1`. Ustawienia: okrążenia 2/3/5 (domyślnie 3).
- `input.js` — jak bobry, ale **zamiast `steer`**: `laneStep(slot, touchOn)` → `−1|0|+1` (zdarzenie naciśnięcia: lewo = −1, prawo = +1; dotyk przez `touchPressed` 'left'/'right'), `jumpPressed(slot, touchOn)`. `KEYMAPS` bez zmian (P1 A/D/W, P2 J/L/I, P3 ←/→/↑).
- `camera.js` — `export const W = 1280, H = 720`; `layoutViews(n)` → `{ views: [{x,y,w,h,zoom}], extra: {type:'strip'|'panel', x,y,w,h} }`:
  n=1: widok 1280×720, zoom 1.0, `extra` strip (pasek mini-mapy okrążenia) naniesiony na dole widoku; n=2: dwa widoki 1280×340 (y=0 i y=380), zoom 0.75, między nimi pasek 40 px (y=340); n=3: trzy widoki 1280×220 (y=0, 220, 440), zoom 0.5, na dole panel 60 px (y=660): po lewej mini-mapa-pasek, po prawej tabela pozycji w jednym rzędzie.
  `class Camera { follow(h, dt) }` — gładkie śledzenie: `x` (m, zawijane: `wrapDelta`), `y` (wysokość terenu pod koniem + część `z`), lekki oddalenie zoom w locie (−10%) — zwraca `cam` zgodnie z sekcją 1.
  `drawView(ctx, game, view, horse, cam)`: clip + translate do widoku; `world.drawBack`; `for lane 0..4 { world.drawLane; konie pasa (po Math.round(h.laneF)) przez drawHorse; particles.draw(..., lane) }`; `world.drawFront`; potem HUD (`drawPlayerHud`) i komunikaty (START!, odliczanie, `game.msgs[slot]`, „META! n. miejsce”). `drawExtra`, `drawViewFrames` (ramki w kolorze gracza i separatory).
- `audio.js` — jak bobry + efekty: `'lane'` (krótki szur), `'thud'` (twarde lądowanie), `'whoosh'`/`'super'` (super skok), `'clean'` (czyste lądowanie); `gallop(h, dt)` używa `h.airborne`, `h.speed` (m/s, ~9), `h.surface`.
- `onRaceEvent`: komunikaty PL: „Super skok!”, „Czyste lądowanie!”, „Ups!” (sit/tumble/trip), „Przeskoczone!”, „Przyspieszenie!”, „Ostatnie okrążenie!”, „Wracasz na tor”; cząsteczki przez `particles.burst(h.x, h.y, h.lane, …)`.
- `index.html`, `manifest.json`, `sw.js` (lista plików!), `icon.svg` (koń zamiast bobra, ta sama kompozycja), dotyk: przyciski ◀ ▶ SKOK jak w bobry (`touchPressed` działa jak zdarzenie), `README.md` po polsku (uruchomienie przez serwer, sterowanie, test klawiatury, `npm run check`), `package.json` (`start`, `check`).

## 7. Ekrany i HUD (`src/screens.js`, `src/hud.js`, `src/ribbons.js`) — właściciel: UI-B

Adaptacja `../bobry/src/{screens,hud,ribbons}.js` — **zachowaj eksporty i sygnatury** (`g` = instancja `Game` z `main.js`):

- `ribbons.js`: bez zmian logicznych, klucz `koniki.ribbons.v1`; etykieta zielonej: „Za najszybsze okrążenie”.
- `hud.js`: `SLOT_COL`, `FONT`, `rr`, `text`, `drawStandings(ctx, race, x, y, w, h, mode='column'|'row')` (tryb `row` — jeden rząd 5 kółek z numerem/oznaczeniem dla panelu 3P), **`drawMinimapStrip(ctx, race, x, y, w, h)`** — poziomy pasek jednego okrążenia: profil terenu (`track.baseHeightAt`) w skali, linia mety w x=0, rampy zaznaczone, kolorowe kropki wszystkich 5 koni wg `h.x` (zawodnicy z obwódką koloru slotu), `drawPlayerHud(ctx, race, h, vx, vy, vw, vh, compact)` — ramka koloru gracza, okrążenie n/3, pozycja n/5, czas okrążenia i najlepszy, wskaźnik gotowości skoku (`h.jumpReady`), wskaźnik pasa (5 kropek, aktywna `h.lane`), `drawBanner`. Wszystkie teksty PL. HUD ma działać w widoku 1280×720 oraz 1280×220 (`compact`) — mniejsze elementy, bez zasłaniania toru.
- `screens.js`: `MENU_ROWS, rowLabel, drawBackdrop, drawGallopers, drawTitle, drawKeyTest, drawSelect, drawPause, drawResults, drawCupEnd, drawTapToStart` — jak w bobry, ale: tytuł **KONIKI**, „wyścig przez cztery pory roku” zostaje, „DALEJ ▶ wybór koni”, „Wybierz swojego konia”, „Boty dostaną pozostałe konie”, ekran wyboru: podpowiedź „Lewo/Prawo = przewijaj, Skok = zatwierdź”, test klawiatury z etykietami „SKOK / LEWO / PRAWO”. Konie rysuj `drawHorsePreview(ctx, coatId, x, y, scale, phase, 0)` (profil, nos w prawo, bez obrotu −90°). Wyniki: „najl. okr.”, wstążki, „Najszybsze okrążenie”. Tło menu: nie zależy od `world.js` (własne niebo i wzgórza jak w bobry); galopujące konie przez `drawHorsePreview`.
- Używane przez screens pola `g`: `g.settings {players, level, mode:'single'|'cup', track, laps, quality}`, `g.menuIdx`, `g.hit[]`, `g.time`, `g.ribbons`, `g.select {slots:[{cursor, done, coat}]}`, `g.results {order, ribbons:[{horse, kind}], fastest}`, `g.resultsT`, `g.cup {index, players:[{slot, coat, pts, r}]}`, `g.input`, `g.sfx`, `g.touchDevice`, metody `g.menuClick(id), g.selectClick(i), g.restartRace(), g.resume(), g.toMenu(), g.afterResults()`. Importy: `COATS, drawHorsePreview` z `./horseRender.js`, `TRACK_DEFS` z `./tracks/index.js`, `KEYMAPS` z `./input.js`, `DIFFICULTY` z `./ai.js`, `W, H` z `./camera.js`.
- Demo/test: `tools/ui-demo.html` rysująca każdy ekran z atrapą `g`; zrzuty headless.

## 8. Własność plików

| Agent | Pliki (zapis tylko tutaj) |
| --- | --- |
| **TRACK** | `src/track.js`, `src/tracks/index.js`, `src/tracks/{spring,summer,autumn,winter}.js`, `tools/check-tracks.mjs` |
| **SIM** | `src/horse.js`, `src/physics.js`, `src/race.js`, `src/ai.js`, `tools/sim.mjs`, `tools/stub-track.mjs` (atrapa toru do testów, dopóki nie ma prawdziwego) |
| **HORSE** | `src/horseRender.js`, `tools/horse-demo.html` |
| **WORLD** | `src/world.js`, `src/parallax.js`, `src/scenery.js`, `src/obstaclesRender.js`, `src/particles.js`, `tools/world-demo.html`, `tools/stub-track.js` |
| **UI-A** | `src/main.js`, `src/camera.js`, `src/input.js`, `src/audio.js`, `index.html`, `manifest.json`, `sw.js`, `icon.svg`, `package.json`, `README.md` |
| **UI-B** | `src/screens.js`, `src/hud.js`, `src/ribbons.js`, `tools/ui-demo.html` |
| Koordynator | `src/config.js`, `src/util.js`, `src/view.js`, `SPEC*.md`, `CONTRACT.md` |

## 9. Raport końcowy agenta

Zwięzły (≤ 25 linii): co zrobione, jak przetestować (komendy), odstępstwa/rozszerzenia kontraktu, znane braki, dokładne nazwy dodatkowych eksportów, o które inni mogą się oprzeć.
