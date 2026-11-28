# Horsies (Koniki) 🐴

**[▶ Play](https://grgzx.github.io/horsies/)**

[English](#english) · [Polski](#polski)

---

## English

A side-view horse race through four seasons. Four looping tracks (spring, summer, autumn, winter), five lanes, obstacles, ramps and jumps, five horses, 1–3 human players plus bots, split-screen. Pure JavaScript (ES modules) and Canvas 2D: no dependencies, no build step, all graphics are drawn in code.

The language follows your browser (Polish or English) and can be switched in the main menu (**Język / Language**). You can force it with `?lang=pl` or `?lang=en`.

### Controls

| | Left (lane further away) | Right (lane closer) | Jump |
| --- | --- | --- | --- |
| P1 | A | D | W |
| P2 | J | L | I |
| P3 | ← | → | ↑ |

The horse runs by itself. One key press changes one lane (5 lanes in total); a press in mid-air is remembered until landing. Jumping right at the edge of a ramp gives a "Super jump". Landings are clean, normal, hard (the horse sits down) or a tumble.

`Enter`/`Space` confirm, `Esc` or `P` pause (`R` restart, `Q` menu in the pause menu), `M` sound. The menu has a keyboard test, because some keyboards cannot register several keys at once (ghosting).

### Phone / PWA

Touch devices get ▲ ▼ (change lane) and JUMP buttons (1 player). The game can be added to the home screen as a PWA; `sw.js` makes it work offline.

### Run locally

ES modules do not work from `file://`, so you need a simple server:

```text
npm start                        # = python3 tools/serve.py 8000 (no-cache server)
# or: python3 -m http.server 8000
```

Then open <http://localhost:8000>.

### Tests

```text
npm run check
```

Checks the track geometry (`tools/check-tracks.mjs`) and simulates full bot-only races on every track and difficulty (`tools/sim.mjs`).

Quick race start without clicking through the menu (for testing): `index.html?autostart=1&players=1&track=2&laps=1`, optionally `&demo=1` (bots drive the player slots), `&level=easy|normal|hard`, `&mode=cup`, `&ff=4` (faster simulation), `&lang=en`.

### Docs

`SPEC.md` is the specification and backlog, `CONTRACT.md` describes module interfaces, `HANDOFF.md` is the current state for the next working session.

---

## Polski

**[▶ Zagraj](https://grgzx.github.io/horsies/)**

Wyścig koników w widoku z boku: 4 tory-pętle na 4 pory roku, 5 pasów, przeszkody, rampy i skoki, 5 koni, 1–3 graczy + boty, podzielony ekran. Czysty JavaScript (moduły ES) i Canvas 2D, bez zależności i bez budowania; cała grafika jest rysowana kodem.

Język wybiera się według języka przeglądarki (polski lub angielski) i można go przełączyć w menu głównym (**Język / Language**). Można go wymusić przez `?lang=pl` lub `?lang=en`.

### Sterowanie

| | Lewo (pas dalej od kamery) | Prawo (pas bliżej kamery) | Skok |
| --- | --- | --- | --- |
| P1 | A | D | W |
| P2 | J | L | I |
| P3 | ← | → | ↑ |

Koń biegnie sam. Jedno naciśnięcie = zmiana o jeden z 5 pasów; w powietrzu naciśnięcie jest zapamiętane do lądowania. Skok na samej krawędzi rampy daje „Super skok”. Lądowanie: czyste / zwykłe / koń siada na kuprze / przewraca się.

`Enter`/`Spacja` — potwierdzenie, `Esc` lub `P` — pauza (w pauzie `R` restart, `Q` menu), `M` — dźwięk. W menu jest „Sprawdź klawiaturę” (niektóre klawiatury nie łapią wszystkich klawiszy naraz — ghosting).

### Telefon / PWA

Na urządzeniach dotykowych pojawiają się przyciski ▲ ▼ (zmiana pasa) i SKOK (1 gracz). Grę można dodać do ekranu głównego jako PWA; `sw.js` zapewnia pracę offline.

### Uruchomienie lokalne

Moduły ES nie działają z `file://`, więc potrzebny jest prosty serwer:

```text
npm start                        # = python3 tools/serve.py 8000 (serwer bez cache)
# albo: python3 -m http.server 8000
```

Potem otwórz <http://localhost:8000>.

### Testy

```text
npm run check
```

Sprawdza geometrię torów (`tools/check-tracks.mjs`) i symuluje pełne wyścigi samych botów na każdym torze i poziomie trudności (`tools/sim.mjs`).

Szybki start wyścigu bez klikania (do testów): `index.html?autostart=1&players=1&track=2&laps=1`, opcjonalnie `&demo=1` (sloty graczy prowadzi bot), `&level=easy|normal|hard`, `&mode=cup`, `&ff=4` (przyspieszenie symulacji), `&lang=pl`.

### Dokumentacja

`SPEC.md` to specyfikacja i backlog, `CONTRACT.md` opisuje interfejsy modułów, `HANDOFF.md` to aktualny stan dla kolejnej sesji.
