# HANDOFF — „Koniki” / „Horsies” (stan na 2026-11-28)

## Status

- **Opublikowane**: <https://grgzx.github.io/horsies/> (GitHub Pages z gałęzi `master`, repo `grgzx/horsies`, ostatni commit `814e52e`). Aktualizacja = `git push` na `master`; przy zmianie plików podbij `CACHE` w `sw.js` (teraz `koniki-v4`).
- **Gra kompletna i działająca**: 4 tory, rampy, 1–3 graczy + boty, wstążki, tryb Cztery Pory Roku, PL/EN. `npm run check` przechodzi (geometria torów + symulacja botów).
- **Niezweryfikowane przez człowieka**: trudność po zmniejszeniu liczby przeszkód, twarde lądowania, FPS, dźwięk, dotyk, wersja opublikowana w przeglądarce (sprawdzono tylko kody HTTP 200 plików).

Dla kolejnej sesji: najpierw przeczytaj ten plik, potem `SPEC.md` (§19 = backlog), `CONTRACT.md` (interfejsy modułów) i `README.md`.

## Co to jest

Gra przeglądarkowa (Canvas 2D, czysty JS, moduły ES, bez zależności i bez bundlera): wyścig koników w widoku z boku, 5 pasów, 4 tory-pętle (pory roku), rampy i skoki, 1–3 graczy + boty, split-screen poziomy, wstążki. Interfejs po polsku i angielsku (nazwa EN: Horsies). Grafika i napisy przeniesione z gry `../bobry` (widok z góry).

## Uruchomienie i testy

- `npm start` (= `python3 tools/serve.py 8000`, serwer **bez cache**). Na porcie 8000 mogą wracać stare „Bobry” z service workera przeglądarki; użyj innego portu (`python3 tools/serve.py 8765`) albo `?nosw=1`. Zwykły `http.server` pozwala przeglądarce trzymać stare moduły ES (objaw: czarny ekran po zmianach).
- `npm run check` = `tools/check-tracks.mjs` (geometria torów, rampy, odstępy) + `tools/sim.mjs` (pełne wyścigi botów 4 tory × 3 poziomy). Stan: wszystko OK, 5 koni na mecie, brak utknięć, sit/tumble = 0 u botów.
- Testowy start wyścigu: `index.html?autostart=1&players=1|2|3&track=0..3&laps=N&demo=1&level=easy|normal|hard&mode=cup&ff=N&skip=SEKUNDY&nosw=1` (`demo=1`: sloty graczy prowadzi bot; `skip`: przewija wyścig).
- Zrzuty ekranu headless: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --screenshot=PLIK.png --window-size=1280,720 --timeout=3000 "http://127.0.0.1:PORT/index.html?autostart=1&players=3&track=3&demo=1&nosw=1&skip=14"`. **Nie używaj `--virtual-time-budget`** (wyścig kończy się przed zrzutem). Zrzuty wychodzą losowo puste (4250 B) — powtarzaj w pętli do rozmiaru > 20000 B. Ekrany UI: `tools/ui-demo.html?screen=title|keys|select|pause|results|cupEnd|tap|hud1|hud2|hud3`; konie: `tools/horse-demo.html`; świat: `tools/world-demo.html?season=0..3`.

## Architektura (src/)

| Plik | Rola |
| --- | --- |
| `config.js`, `util.js`, `view.js` | stałe (PPM 40, LANES 5, LANE_DY 30, G 18, BASE_SPEED 9, JUMP_V 6.3, JUMP_CD 0.18, JUMP_BUF 0.15, LAND_*), narzędzia, rzutowanie świat→ekran |
| `track.js`, `tracks/*.js` | `Track`: teren (`baseHeightAt`, `heightAt`, `slopeAt`), przeszkody (deterministyczne z seeda), rampy (`small`,`big`,`ditch`,`hump`), strefy, znaki; 4 definicje torów |
| `horse.js`, `physics.js`, `race.js`, `ai.js` | koń, fizyka dwustanowa (ziemia/lot), lądowanie wg `vn`, wyścig i okrążenia, boty (`Bot.decide`, `jumpPlan`) |
| `horseRender.js`, `world.js`, `parallax.js`, `scenery.js`, `obstaclesRender.js`, `particles.js` | rysowanie koni w profilu i świata (warstwy paralaksy kafelkowane, pętla bez szwu) |
| `main.js`, `camera.js`, `input.js`, `audio.js` | `Game`, pętla stałokrokowa 60 Hz, widoki split-screen, klawiatura/dotyk, dźwięk |
| `screens.js`, `hud.js`, `ribbons.js` | menu, wybór konia, pauza (ze sterowaniem), wyniki, HUD, wstążki (`koniki.ribbons.v1`) |

Zasady: logika w metrach/sekundach, oś Y fizyki w górę; `x = wrap(s, L)`; pas 0 = najdalszy od kamery, lewo = pas−1.

## Decyzje (nie zmieniać bez pytania)

- Sterowanie: P1 `A/D/W`, P2 `J/L/I`, P3 `←/→/↑`; lewo = pas dalej od kamery, prawo = bliżej. **W powietrzu brak przechyłu i brak zmiany pasa** (koń ląduje sam). Twarde lądowanie = siada na kuprze (vn 11–15) lub przewraca się (vn > 15).
- 5 koni: brązowy w łaty, czarny, brązowy, szary w łaty, biały; czarne kopyta. Okrążenia 2/3/5 (domyślnie 3).
- Nie twórz kolejnych kopii `SPEC_v*.md` — zmiany tylko w `SPEC.md` (stare kopie v0.2–v0.4 zostały usunięte).
- Każdy nowy plik JS dopisz do listy w `sw.js` i podbij `CACHE`.

## Ostatnie zmiany (ta sesja)

- **Języki PL/EN** (`src/i18n.js`): wszystkie napisy przez `t(klucz, parametry)`; kolejność wyboru: `?lang=`, zapis `koniki.lang`, język przeglądarki (pl → PL, reszta → EN); wiersz „Język / Language” w menu. Nowe teksty dopisuj do **obu** słowników (brak klucza w EN spada na PL). Przykładowe tłumaczenia z liczebnikami porządkowymi (`ord`) są w `results.rank` i `race.finished`.
- **Publikacja** na GitHub Pages i dwujęzyczny `README.md`; formatowanie `.md` sprawdzone `markdownlint-cli2` (0 uwag; wyłączone MD013, MD024, MD033, MD036, MD041).
- Dodano `?screen=menu` (od razu menu, do testów) oraz `.gitignore`.
- Naprawione gubienie klawiszy: `input.endFrame()` jest teraz po każdym kroku fizyki (`main.js`), nie po klatce rysowania.
- Podpowiedź sterowania w 1. okrążeniu na dole widoku każdego gracza (`camera.js: drawControlsHint`) i panel „Sterowanie” w pauzie (`screens.js`).
- Przeszkody rzadziej (`track.js: PAIR_GAP` 13/12/11/10,5 m, `min` zestawów 12–15 w torach); `JUMP_CD` 0,25→0,18, `JUMP_BUF` 0,1→0,15. Powód: gracz na łatwym nie dawał rady skoczyć dwa razy z rzędu przy blisko ułożonych przeszkodach.
- Boty: `jumpPlan` (planowanie łańcucha skoków), potknięcia łatwy/normalny/trudny ≈ 41 / 34 / 9 (z ~115).
- Rampy: `big` ≈ 12 m lotu (nie 15), garby łagodne i dające czyste lądowanie; strefa bez przeszkód 7–17 m za uskokiem.
- Start schodkowy, `LANE_DY` 30, kamera `ay` zależna od wysokości widoku, poprawki póz koni (galop, sit) i cienia na zboczach.
- `index.html` pokazuje błąd ładowania na czerwono; `main.js` łapie błędy rysowania (`showError`).

## Znane problemy / niesprawdzone

- **Tłumaczenia**: obejrzane tylko ekran tytułowy, menu (EN) i wyścig 2P na zimie (EN). Nie oglądano po angielsku: wyboru konia, pauzy, wyników, podsumowania pucharu, testu klawiatury; ani żadnego ekranu po polsku po zmianach. Sprawdź, czy dłuższe angielskie napisy mieszczą się w ramkach (np. „Bots get the remaining horses”, „Fastest lap”, podpowiedź sterowania w 3P).
- Menu ma teraz 8 wierszy (wysokość 46 px); podpowiedź „↑↓ select…” nakłada się na konie u dołu — kosmetyka do poprawy.
- Wiersz „Język / Language” ma tę samą etykietę w obu językach (celowo).
- Gracz nie ocenił jeszcze trudności po ostatnim zmniejszeniu liczby przeszkód — **zapytaj, czy jest dobrze** (jeśli nadal za trudno: zwiększ `PAIR_GAP`, zmniejsz `pTall` w `tracks/*.js`).
- Nie mierzono FPS (3 widoki × 5 pasów), nie testowano dźwięku, dotyku/PWA, trybu Cztery Pory Roku na żywo, zapisu wstążek po kilku wyścigach.
- Twarde lądowanie (sit/tumble) sprawdzone tylko ręcznie na poziomie fizyki; boty nigdy go nie wywołują.
- Układ 3 graczy: małe konie (zoom 0,5). Zima w 3P obejrzana raz.
- Pozostałe pozycje: `SPEC.md` §19.

## Sugerowana kolejność dalszych prac

0. Obejrzyj wszystkie ekrany w obu językach (`tools/ui-demo.html?screen=...` nie używa jeszcze `i18n` — sprawdź, czy działa; w grze: `?lang=en|pl`), popraw ewentualne przepełnienia.
1. Poproś gracza o granie na wszystkich poziomach/torach; dostrój trudność (`PAIR_GAP`, `pTall`, `DIFFICULTY` w `ai.js`).
2. Pomiar FPS i optymalizacja (cache warstw w `parallax.js`, mniej cząsteczek przy 3P).
3. Test mobilny i PWA, dźwięk.
4. Pozycje W i S z `SPEC.md` §19.
