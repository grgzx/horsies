# SPEC — „Koniki” (wyścig koników, widok z boku, 5 pasów)

Wersja: 0.6 (zaimplementowana, opublikowana: <https://grgzx.github.io/horsies/>; stan i plan dalszych prac: `HANDOFF.md`)

Zmiany względem 0.5 (po pierwszych testach gry):

- **Przeszkody rzadziej**: odstęp środków kolejnych zestawów min. 13 / 12 / 11 / 10,5 m (wiosna → zima), 12–30 zestawów na tor (skok trwa ok. 6,3 m, więc dwa skoki z rzędu muszą być wykonalne także dla człowieka).
- **Skok**: odstęp po lądowaniu 0,18 s, bufor skoku 0,15 s.
- **Rampa duża** leci ok. 12 m (nie 15 m): dłuższy lot wymagałby zbocza stromszego niż ~26° i psuł lądowanie bez skoku.
- **Garby** są łagodne (`sigma` 7): skok z grzbietu daje czyste lądowanie; bez skoku koń nie odrywa się od terenu.
- **Uruchamianie**: serwer lokalny (`npm start` = `python3 tools/serve.py 8000`, serwer bez cache). Moduły ES nie działają z `file://`.
- **Języki PL/EN**: `src/i18n.js` (słowniki, `t(klucz, parametry)`). Język z `?lang=`, potem z zapisu (`koniki.lang`), potem z języka przeglądarki (polski → PL, reszta → EN); przełącznik „Język / Language” w menu. Angielska nazwa gry: **Horsies**.
- **Podpowiedź sterowania**: w pierwszym okrążeniu na dole widoku każdego gracza oraz w menu pauzy.
- Odstęp pasów na ekranie 30 px (`LANE_DY`), start schodkowy (środkowy koń najdalej do przodu).

Zmiany względem 0.4 (decyzje po pytaniach):

- **Brak przechyłu w powietrzu**: koń sam się układa i ląduje (to w końcu koń). W powietrzu lewo/prawo nie robią nic (zmiana pasa jest zapamiętana do lądowania).
- **Twarde lądowanie** = koń na chwilę **siada na kuprze** albo **przewraca się** (kozioł), traci prędkość i wstaje.
- **Grafika i napisy z gry „Bobry”** (`../bobry`): palety, drzewa, dekoracje, przeszkody, wstążki, cząsteczki, ikona, interfejs i teksty polskie są przenoszone i dostosowane do widoku z boku (sekcja 9a).
- Okrążenia 270–340 m potwierdzone.

Zmiany względem 0.3 (starsze kopie specyfikacji usunięto):

- **5 pasów** zamiast 3 (jeden pas na konia na starcie).
- Tory są znowu **pętlami z okrążeniami** (w widoku z boku: świat zapętla się, kamera przewija się bez końca, linia mety w tym samym miejscu każdego okrążenia).
- **Rampy, skocznie i wybicia z górek** w stylu *Drive Mad* (nowa sekcja 8a): lot zależy od nachylenia terenu i momentu skoku, koń ląduje sam, a jakość lądowania zależy od toru lotu i zbocza.
- Wróciło „najszybsze okrążenie” (zielona wstążka), zamiast „najszybszego odcinka”.
- Układ 3 graczy dopasowany do 5 pasów (widoki 220 px + panel 60 px).

## 1. Koncepcja

Kolorowa, bajkowa gra wyścigowa 2D w widoku z boku, inspirowana *Drive Mad*: pięć koni galopuje po pętli w krajobrazie jednej z czterech pór roku, po pofałdowanym terenie pełnym przeszkód i skoczni. Teren ma **pięć pasów** biegnących w głąb ekranu. Przeszkody trzeba **omijać zmianą pasa** albo **przeskakiwać**. Rampy i górki pozwalają **wybić się** do długiego lotu, nad przeszkodami i strefami błota lub wody. Wygrywa ten, kto pierwszy ukończy wszystkie okrążenia. Za dobre miejsca zdobywa się **wstążki**.

- Gatunek: arcade racing / side-scroller, lokalny multiplayer (wszyscy gracze na jednej klawiaturze).
- Platforma: przeglądarka desktopowa (Chrome/Firefox/Safari/Edge).
- Język interfejsu: polski.
- Klimat: ciepłe, nasycone kolory, miękkie kształty, grube kontury, jak w kreskówce dla dzieci.

## 2. Technologia

**Wybór: przeglądarka, HTML5 Canvas, czysty JavaScript.**

| Opcja | Co to jest | Za | Przeciw |
| ------- | ----------- | ---- | --------- |
| **Przeglądarka + JS (wybrane)** | Gra to zwykłe pliki. Uruchamiasz je przez prosty serwer (`python3 -m http.server 8000`, potem <http://localhost:8000>), bo moduły ES nie działają z `file://` | Zero instalacji, działa na każdym komputerze, łatwo wysłać znajomym, rysowanie koni i drzew kodem jest proste | Mniej „gotowych narzędzi” niż w silniku gier |
| Godot | Darmowy silnik z edytorem | Dobry do większych gier | Trzeba zainstalować edytor; ręczne rysowanie grafiki kodem mniej wygodne |
| Unity | Duży komercyjny silnik (C#) | Bardzo rozbudowany | Ciężki, przesadny dla tej gry |
| pygame | Biblioteka do gier w Pythonie | Prosta | Instalacja Pythona, trudniejsze udostępnianie |

- Grafika **rysowana proceduralnie w kodzie** (bez zewnętrznych plików graficznych): konie, drzewa, teren, rampy, przeszkody, tło.
- Dźwięk: Web Audio API (generowane efekty), `M` włącza/wyłącza.
- Docelowo 60 FPS, stały krok fizyki (60 Hz), rendering niezależny od częstotliwości odświeżania.
- Fizyka własna, prosta (balistyka + podążanie za terenem), bez zewnętrznych silników fizyki.
- Zapis postępu (zdobyte wstążki) w `localStorage` przeglądarki.

Struktura plików:

```text
index.html
src/
  main.js          pętla gry, maszyna stanów (menu → wybór konia → wyścig → wyniki)
  input.js         klawiatura (3 zestawy klawiszy) → „lewo / prawo / skok”
  horse.js         stan konia (pozycja, pas, prędkość, lot, kąt korpusu)
  physics.js       ruch po terenie, lot balistyczny, wybicia, lądowania
  horseRender.js   rysowanie koni w profilu (animacja galopu)
  ai.js            sterowanie botami
  track.js         definicja toru-pętli: profil terenu, strefy nawierzchni, meta
  tracks/          spring.js, summer.js, autumn.js, winter.js
  obstacles.js     typy przeszkód i ich rozmieszczenie na pasach
  ramps.js         rampy i skocznie
  scenery.js       drzewa i dekoracje (pierwszy plan i tło)
  parallax.js      warstwy tła (niebo, chmury, wzgórza, las w oddali)
  camera.js        kamery poziome, split-screen
  hud.js           interfejs w grze
  ribbons.js       wstążki i klasyfikacja
  audio.js         dźwięk
SPEC.md
```

## 3. Tryby gry i uczestnicy

Zawsze biegnie **5 koni**. Liczba graczy: 1, 2 lub 3. Resztę stawki uzupełniają boty.

| Tryb | Gracze | Boty |
| ------ | -------- | ------ |
| 1 gracz | P1 | 4 |
| 2 graczy | P1 + P2 | 3 |
| 3 graczy | P1 + P2 + P3 | 2 |

- Poziom trudności botów: **Łatwy / Normalny / Trudny** (wybór w menu).
- Tryby wyścigu:
  - **Pojedynczy wyścig** — wybrany tor.
  - **Cztery Pory Roku** — wszystkie 4 tory po kolei, wstążki za miejsca (sekcja 14), podsumowanie na końcu.

## 4. Sterowanie

Konie biegną **same do przodu** (automatyczny galop, z lewej do prawej). Gracz zmienia pas i skacze. W locie koń sam się układa i ląduje.

| Akcja | P1 | P2 | P3 |
| ------- | ---- | ---- | ---- |
| Lewo: pas „w głąb” (wyżej na ekranie); w powietrzu zapamiętane do lądowania | `A` | `J` | `←` |
| Prawo: pas „do kamery” (niżej na ekranie); w powietrzu zapamiętane do lądowania | `D` | `L` | `→` |
| Skok | `W` | `I` | `↑` |

Pozostałe klawisze:

- `Enter` / `Spacja` — potwierdzenie w menu,
- `Esc` — pauza / powrót,
- `M` — dźwięk wł./wył.,
- `R` — restart wyścigu (z pauzy).

W menu główne opcje obsługują klawisze strzałek/WASD + Enter. Na ekranie wyboru konia każdy gracz używa **własnych** klawiszy (patrz sekcja 5).

### Pasy

- Jest **5 pasów**, numerowanych od 1 (najdalszy od kamery, najwyżej na ekranie) do 5 (najbliższy kamery, najniżej). Odstęp pasów na ekranie ok. 22 px przy zoomie 1,0; konie na dalszych pasach są rysowane odrobinę mniejsze i jaśniejsze (skala od 0,90 na pasie 1 do 1,00 na pasie 5). Konie na sąsiednich pasach częściowo się zasłaniają (rysowanie od najdalszego do najbliższego), co jest zamierzone.
- Jedno naciśnięcie = przejście o **jeden** pas. Zmiana trwa ok. **0,22 s**; w tym czasie koń płynnie przesuwa się na ekranie i nie zwalnia.
- W trakcie zmiany pasa kolizje z przeszkodami liczone są dla pasa docelowego od połowy przejścia, a wcześniej dla pasa źródłowego.
- Kolejka wejścia: do **2** naciśnięć zapamiętanych na 0,3 s, więc szybkie dwa naciśnięcia = przejście o dwa pasy po kolei.
- Na skrajnym pasie dalsze naciśnięcie w tę samą stronę nic nie robi (lekki „bump” animacji, brak kary).
- Zmiana pasa możliwa tylko **na ziemi** (także zaraz po lądowaniu, po 0,05 s).

### Skok

- Na płaskim: ok. **0,7 s** w powietrzu, tor paraboliczny (szczyt ok. 1,1 m nad terenem, ok. 6 m dystansu przy prędkości bazowej). Skok jest „przyjemny”: przycisk wciśnięty chwilę przed lądowaniem (bufor 0,1 s) uruchamia skok od razu po przyziemieniu.
- Po lądowaniu odstęp 0,18 s, zanim można skoczyć ponownie (bufor skoku wciśniętego tuż przed lądowaniem 0,15 s).
- Skok pozwala przelecieć nad przeszkodami niskimi (sekcja 8); nad wysokimi nie (zwykły skok jest za niski) — te trzeba ominąć zmianą pasa albo przelecieć dopiero po wybiciu z dużej rampy (sekcja 8a).
- **W powietrzu lewo/prawo nic nie robią** (nie ma przechyłu ani zmiany pasa): jedno naciśnięcie jest zapamiętane i wykonane po lądowaniu (bufor 0,3 s).

### Uwagi

- Trzy zestawy klawiszy naraz mogą wpaść w ograniczenie sprzętowe klawiatur (tzw. ghosting). Zestawy `A/D/W`, `J/L/I` i strzałki są rozmieszczone daleko od siebie. W README opiszemy ewentualne problemy i test klawiszy w menu („Sprawdź klawiaturę”).
- Warstwa wejścia zwraca tylko „lewo / prawo / skok”, więc źródłem może być klawiatura albo dotyk (sekcja 16a).

## 5. Konie i wybór konia

Mamy **5 koni**. Widok z boku, koń ma wyglądać **realistycznie i proporcjonalnie** (w bajkowej stylizacji): wydłużony korpus, szyja, głowa z uszami i pyskiem, grzywa, ogon, cztery nogi, widoczny w profilu, zwrócony w prawo. Jeźdźca nie ma.

### Umaszczenie

| # | Koń | Opis |
| --- | ----- | ------ |
| 1 | Brązowy z białymi łatami | Brązowe ciało, **białe łaty** (nieregularne plamy na grzbiecie i bokach), biała strzałka na pysku |
| 2 | Czarny | Całkowicie czarny, z błyszczącym połyskiem |
| 3 | Brązowy | Jednolity ciepły brąz, ciemniejsza grzywa i ogon |
| 4 | Szary z białymi łatami | Szary, **białe łaty**, jaśniejsza grzywa |
| 5 | Biały | Całkowicie biały (lekko kremowe cieniowanie, żeby nie zlewał się ze śniegiem), jasna grzywa i ogon |

- **Kopyta zawsze czarne** (u wszystkich pięciu koni).
- Grzywa i ogon dobrane do maści (np. czarne u brązowego, jasnoszare u szarego).
- Konie nie mają imion — rozróżniane są po umaszczeniu.
- Wszystkie konie mają **identyczne parametry** (prędkość, zmiana pasa, skok) — kolor nie daje przewagi.
- Konie na różnych pasach mogą się zasłaniać, dlatego każdy ma nad grzbietem mały kolorowy znacznik (patrz niżej).

### Wybór konia

- Przed wyścigiem każdy gracz wybiera konia na ekranie wyboru: wszyscy jednocześnie, każdy swoimi klawiszami.
  - lewo / prawo = przewijanie koni,
  - skok = zatwierdzenie (ponowne naciśnięcie skoku = zmiana decyzji; przewinięcie = cofnięcie wyboru).
- Dwóch graczy **nie może wybrać tego samego konia** (zajęty koń jest wyszarzony z kolorowym znacznikiem gracza).
- Gdy wszyscy gracze zatwierdzą, **boty dostają pozostałe konie** (losowo przydzielone do pól startowych).
- Wybór konia obowiązuje przez cały Cykl Czterech Pór Roku.

### Znaczniki i animacja

- Kolorowy znacznik nad głową konia i kolorowy cień pod kopytami: czerwony **P1**, niebieski **P2**, zielony **P3**, szary **BOT**.
- Cykl galopu: nogi poruszają się w kolejności galopu (4-taktowy), lekkie bujanie korpusu i głowy, falująca grzywa i ogon. Tempo animacji zależy od prędkości.
- Koń **dopasowuje się do nachylenia terenu** (pochylenie korpusu w górę na podjazdach, w dół na zjazdach).
- Skok i lot: nogi wyciągnięte do przodu i do tyłu, cień zostaje na ziemi pod koniem i maleje wraz z wysokością. W locie koń sam obraca się zgodnie z torem lotu, a tuż przed lądowaniem układa się równolegle do zbocza. Twarde lądowanie: animacja „siada na kuprze” albo „przewraca się”.
- Zmiana pasa: lekkie pochylenie sylwetki, koń płynnie zmienia skalę i położenie.
- Kurz, śnieg, liście lub płatki spod kopyt zależnie od pory roku.
- Cień pod koniem.

### Parametry (wartości startowe do strojenia)

- Prędkość bazowa: ok. **9 m/s** (1 m ≈ 40 px przy zoomie 1,0). Grawitacja ok. **18 m/s²**.
- Wpływ terenu na prędkość na ziemi: podjazd do −10%, zjazd do +10%. W powietrzu prędkość pozioma jest zachowana.
- Spowolnienie na złej nawierzchni (sekcja 6) i po uderzeniu w przeszkodę.
- Kolizje koń↔koń: tylko w obrębie tego samego pasa (i pasa docelowego podczas zmiany) i tylko dla koni na ziemi lub nisko nad nią. Koń z tyłu zbliżony do konia z przodu na mniej niż ok. 1 m zostaje lekko odepchnięty i zwalnia o ok. 5%. Konie na różnych pasach przenikają się swobodnie (mijają się „obok siebie”). Lądowanie na koniu, który jest pod spodem, nie jest karane (koń „zsuwa się” do przodu o 1 m). Konie dublowane (o okrążenie wyprzedzone) nie wchodzą w kolizję z kolegą, który je dubluje.

## 6. Tory i pory roku

Cztery tory, każdy z unikalnym układem terenu, paletą, nawierzchnią i dekoracjami. Tor to **zamknięta pętla** pokazana z boku: teren, przeszkody i tło powtarzają się co okrążenie, a kamera przewija się bez końca w prawo. Domyślnie **3 okrążenia** (opcje 2 / 3 / 5).

| Pora | Nazwa toru | Klimat i paleta | Nawierzchnia | Unikalne elementy | Długość okrążenia |
| ------ | ----------- | ----------------- | -------------- | ------------------- | ------------------- |
| 🌸 Wiosna | „Łąka Kwiatów” | Jasna zieleń, róż, żółć, błękitne niebo | Ubita ziemia | Kwiaty, kałuże, strumyk z mostkiem, kwitnące wiśnie | ok. 270 m |
| ☀️ Lato | „Złote Pola” | Żółte zboże, intensywna zieleń, ciepłe światło | Piaszczysta droga | Bele słomy, stogi siana, jezioro, wiatrak, słoneczniki | ok. 300 m |
| 🍂 Jesień | „Rudy Las” | Pomarańcz, czerwień, brąz | Błotnista ścieżka | Stosy liści, dynie, błoto (spowalnia), grzyby | ok. 320 m |
| ❄️ Zima | „Śnieżna Dolina” | Biel, błękit, lodowy fiolet | Ubity śnieg | Lód (ślisko), zaspy, bałwany, zamarznięty staw | ok. 340 m |

Okrążenie trwa ok. 30–38 s, więc wyścig na 3 okrążenia to ok. 90–115 s.

### Budowa toru

- Tor definiowany jest przez:
  - **profil terenu** `h(x)` na odcinku `0…L` (L = długość okrążenia) — spline po punktach kontrolnych, **okresowy**: `h(0) = h(L)` i zgodne nachylenie na łączeniu, żeby pętla nie miała szwu. Maks. nachylenie wzgórz ok. 25°, wzgórza i doliny na przemian,
  - **5 pasów** — każdy z własnym przesunięciem na ekranie i skalą rysowania,
  - **strefy nawierzchni** per pas (np. kałuża tylko na pasach 3–5),
  - **przeszkody i rampy** per pas i pozycja `x` (sekcje 8 i 8a),
  - **linię mety** w stałym miejscu `x = 0` na płaskim odcinku.
- Pozycja konia to **dystans całkowity** `s` (liczy się od startu); pozycja na torze to `s mod L`, numer okrążenia to `floor(s / L)`. Kolejność wyścigu wynika z `s`.
- **Start**: konie stoją w jednym rzędzie za linią mety, **po jednym na każdym pasie**, na płaskim odcinku (ok. 6 m przed linią). Pas startowy: miejsce 1 poprzedniego wyścigu → pas 3 (środek), 2 → pas 2, 3 → pas 4, 4 → pas 1, 5 → pas 5. W pierwszym wyścigu przydział pasów wg losowania (gracze przed botami nie są faworyzowani).
- **Meta / okrążenia**: brama z flagami i napisem „META”, przy każdym przejściu okrążenie +1. Po ukończeniu ostatniego okrążenia koń zwalnia samoczynnie i biegnie dalej w strefie wybiegu (nadal jako element toru, bez przeszkód).
- **Zapętlenie**: koń, który wyprzedza konia o całe okrążenie (dublowanie), jest rysowany normalnie. Pozycja na ekranie kamery wynika z `s mod L`.
- Nie ma cofania ani zawracania; konie nie mogą biec do tyłu.
- Odcinki specjalne nawierzchni:
  - **błoto** (jesień): −35% prędkości,
  - **lód** (zima): mniejsza przyczepność — zmiana pasa trwa dłużej (ok. 0,40 s), a po lądowaniu koń chwilę „ślizga się” (przez 0,3 s zmiana pasa niemożliwa),
  - **woda płytka** (wiosna/lato): −25% prędkości + pluski,
  - **strefa przyspieszenia** (np. marchewki / siano): krótki boost +20% przez 1 s.
- Strefy nawierzchni mają różne długości na różnych pasach, żeby wybór pasa miał znaczenie (np. błoto na czterech pasach, jeden pas czysty lub przelot nad błotem dużą rampą).

## 7. Drzewa i dekoracje

- Drzewa mają **naturalne kolory**: brązowy pień, zielone korony (różne odcienie), bez neonów.
- Per pora roku:
  - wiosna: zielone liście + drzewa kwitnące (różowo-białe),
  - lato: bujne ciemnozielone,
  - jesień: żółte, pomarańczowe i czerwone korony + opadające liście,
  - zima: ośnieżone iglaki (zielone + białe czapy) i bezlistne drzewa ze śniegiem na gałęziach.
- Typy: liściaste (pień + okrągła korona z kilku kółek), iglaste (warstwowy stożek), brzozy (biała kora w czarne kreski).
- **Widok z boku** — drzewa rysowane w profilu, z cieniem na ziemi; korony mają jasne refleksy i ciemniejszy spód.
- **Warstwy tła (paralaksa)**, od najdalszej:
  1. niebo (gradient, słońce/księżyc zależnie od pory), chmury z cieniami,
  2. odległe wzgórza lub góry (przesuwają się najwolniej, ok. 0,1×),
  3. lasy, wiatraki, stodoły, domki w oddali (ok. 0,3×),
  4. bliższe drzewa i krzewy w tle toru (ok. 0,6×),
  5. **tor z pięcioma pasami** (1,0×),
  6. pierwszy plan: trawa, kwiaty, płot, kamienie przed pasem 5 (ok. 1,3×), niskie lub półprzezroczyste, żeby nie zasłaniały koni.
- **Zapętlenie tła**: każda warstwa jest kafelkowana (powtarza się cyklicznie), więc nie ma szwu przy przejściu przez linię mety. Warstwa toru (1,0×) i pierwszy plan używają współrzędnej `x mod L`.
- **Drzewa na torze**: pnie przy torze i drzewa stojące bezpośrednio na pasach są **przeszkodami wysokimi**. Korony takich drzew nie zasłaniają koni (korona rysowana powyżej wysokości konia i lotu z rampy lub półprzezroczysta).
- Dodatkowa dekoracja: krzewy, kwiaty, trawa, skały, płoty, budynki w tle, ptaki, motyle, spadające liście/płatki/śnieg zależnie od pory roku.

## 8. Przeszkody

Każda przeszkoda ma wysokość w metrach: **niską** (≤ 0,6 m, można przeskoczyć zwykłym skokiem) lub **wysoką** (≥ 1,4 m, trzeba ominąć albo przelecieć po wybiciu z rampy). Przeszkoda zajmuje **jeden pas** lub kilka sąsiednich — wtedy to „rząd”, np. płotek na całej szerokości toru.

| Przeszkoda | Typ | Zajmuje | Efekt przy zderzeniu |
| ----------- | ----- | --------- | ---------------------- |
| Belka/żerdź (płotek) | niska | 1–5 pasów | potknięcie: −50% prędkości na ok. 0,8 s, krótka animacja |
| Kłoda / pień leżący | niska | 1–3 pasy | j.w. |
| Bela słomy | niska | 1–2 pasy | j.w. (lato) |
| Kałuża / strumyk | strefa | 1–5 pasów | spowolnienie. Skok pozwala je ominąć |
| Kamień | wysoka | 1 pas | odbicie (wyraźne cofnięcie) + −30% prędkości |
| Pień drzewa / drzewo przy torze | wysoka (lita) | 1 pas | odbicie, spowolnienie |
| Beczka | wysoka | 1 pas | odbicie |
| Bałwan (zima) | wysoka | 1 pas | rozbija się (efekt), spowolnienie |
| Dynia (jesień) | niska | 1 pas | rozbija się, krótkie spowolnienie |

Zasady:

- Kolizja jest liczona **w pasie, w którym biegnie koń** (patrz zmiana pasa, sekcja 4).
- Przeskok następuje, gdy **wysokość konia nad terenem w chwili przecinania przeszkody jest większa niż jej wysokość** (z zapasem 0,05 m na przyjemność gry). Zwykły skok ma szczyt 1,1 m, więc przelatuje nad niskimi (≤ 0,6 m), a nad wysokimi (≥ 1,4 m) już nie. Lot z dużej rampy (szczyt > 2 m) może przelecieć nad wysokimi.
- Zderzenie z przeszkodą wysoką: koń zostaje odbity do tyłu (ok. 0,5 m), spowolniony, przez 0,3 s nie może skoczyć.
- Przeszkody są rozmieszczone **deterministycznie** per tor (ten sam układ w każdym wyścigu i w każdym okrążeniu): zestawy „rzędów” i pojedynczych przeszkód wymagających decyzji (skok czy zmiana pasa). Tło i dekoracje mogą się różnić między okrążeniami (np. ptaki), przeszkody nie.
- **Zawsze co najmniej jeden pas jest wolny od przeszkód wysokich** w danym miejscu, a odstęp między dwoma zestawami przeszkód wysokich to **min. 10 m + 3 m na każdy pas zmiany**, żeby dało się zdążyć.
- Każdy tor: **12–30 zestawów przeszkód** na okrążenie (odstęp środków zestawów min. 13 / 12 / 11 / 10,5 m na torach wiosna / lato / jesień / zima, typowo 1 na 13–20 m) plus 2–4 rampy/górki (sekcja 8a). Trudność rośnie: wiosna najłatwiejsza, zima najtrudniejsza. Układ zawiera krótkie „serie” (np. skok–zmiana pasa–skok–rampa).
- Wizualne ostrzeżenie: żółty/pomarańczowy trójkąt lub flagi ok. 15–20 m przed zestawami przeszkód i rampami; mała ikona (strzałka pasa) nad wolnym pasem przy trudniejszych seriach (opcja w ustawieniach „Pomoc”).

## 8a. Rampy, wybicia i lądowanie

Fizyka ruchu konia jest dwustanowa:

- **Na ziemi:** koń podąża za profilem terenu (lub rampy). Prędkość pozioma zależy od nachylenia (sekcja 5).
- **W powietrzu:** ruch balistyczny. Prędkość pozioma jest stała, prędkość pionowa zmienia się zgodnie z grawitacją.

### Wybicie (start do lotu)

Koń odrywa się od ziemi, gdy:

1. **wciśnie skok** (zwykły skok, sekcja 4), albo
2. **teren opada szybciej, niż pozwala grawitacja** — np. na grzbiecie wzgórza lub na końcu rampy. Koń „wystrzeliwuje” stycznie do terenu, jak w *Drive Mad*, z prędkością pionową `vy = vx · tan(kąt terenu w chwili odbicia)`.

**Wybicie z rampą + skok:** skok wciśnięty w ostatnich ~0,1 s przed krawędzią rampy dodaje impuls skoku do prędkości z rampy (najlepsze wybicie, komunikat „Super skok!”). Skok wciśnięty wcześniej lub później daje zwykły lot (tylko z samej rampy lub zwykły skok).

### Rodzaje ramp i wybić

Przybliżone wartości przy prędkości 9 m/s i g = 18 m/s² (do strojenia na prototypie):

| Element | Kształt | Zajmuje | Lot bez skoku | Lot ze skokiem na krawędzi |
| --------- | --------- | --------- | --------------- | ---------------------------- |
| Górka-garb | naturalne wzniesienie profilu, kąt do 20° | wszystkie pasy | niski podskok (~0,4 s) | dłuższy skok (do +20% dystansu) |
| Mała rampa (drewniana) | wysokość 0,8 m, kąt 20° | 1–3 pasy | ~0,45 s, szczyt ok. 0,4 m nad krawędzią | ~1,1 s, ok. 10 m, szczyt ok. 2,6 m — **nad niskimi i nad wysokimi do 1,4 m** |
| Duża skocznia | wysokość ok. 3 m, krawędź nad opadającym zboczem (≤ 26°) | 1–2 pasy | ~0,6 s, ok. 5 m | ~1,3 s, ok. 12 m, szczyt ok. 2,6 m nad krawędzią — **nad dowolną przeszkodą i nad strefami błota/wody** |
| Rampa nad rowem | krawędź rampy + rów z wodą (zwykle 6–8 m) + lądowisko | 1–3 pasy | wpada do rowu (−25%, pluski) | przelot nad rowem |

- Rampy i skocznie mają kolorowe oznaczenie (żółto-czarne paski na krawędzi) i trójkąt ostrzegawczy w dystansie 15–20 m.
- Rampy są **opcjonalne** — zawsze da się je ominąć zmianą pasa na pas bez rampy (przynajmniej jeden pas wolny).
- **Lądowisko:** za każdą rampą 15–20 m lotu jest strefa wolna od przeszkód i stref nawierzchni (zaprojektowana ręcznie dla kąta wybicia), żeby nie lądować na głazie.

### Lot i automatyczne układanie konia

- Gracz **nie steruje koniem w powietrzu**. Kąt korpusu podąża za wektorem prędkości (koń leci „po łuku”), a w ostatnich ok. 0,25 s przed przyziemieniem płynnie wyrównuje się do nachylenia zbocza pod spodem (odruch konia).
- O jakości lądowania decydują więc: **moment skoku** (skok na krawędzi rampy = najdłuższy lot), **wybrany pas** (rodzaj i położenie rampy) oraz **zbocze lądowiska**. Dlatego lądowiska za rampami są ukształtowane jako opadające zbocze.

### Lądowanie

Jakość lądowania zależy od **prędkości uderzenia w zbocze** `vn` (składowa prędkości prostopadła do terenu w chwili przyziemienia, m/s):

| `vn` | Lądowanie | Efekt |
| ------ | ----------- | ------- |
| ≤ 6 | **czyste** | brak kary; po dużej skoczni **boost +15% przez 1 s**, wzbicie kurzu/śniegu, komunikat „Czyste lądowanie!” |
| 6–10 | zwykłe | −10% prędkości przez 0,3 s |
| 10–14 | **twarde: koń siada na kuprze** | prędkość spada do 0 w ok. 0,25 s, koń siedzi 0,8 s (kurz, „Ups!”), potem wstaje i rozpędza się przez ok. 0,6 s do pełnej prędkości |
| > 14 | **twarde: koń przewraca się** | j.w., ale animacja koziołka (obrót o 360°), 1,1 s do wstania |

- Podczas siadania i przewracania koń nie może skakać ani zmieniać pasa; nie koliduje z przeszkodami (jest „przezroczysty”), ale pozostaje na swoim pasie. Komunikat „Ups!”.
- Zwykły skok z płaskiego terenu zawsze kończy się lądowaniem czystym lub zwykłym. Twarde pojawia się po dużych skoczniach przy złym momencie skoku (za wcześnie / za późno → lądowanie poza opadającym zboczem) oraz przy zeskoku z wysokiej rampy na płaski teren.
- Lądowanie w strefie nawierzchni (błoto, woda) stosuje jej spowolnienie od momentu przyziemienia.

### Kamera w locie

- Podczas wysokich lotów kamera lekko oddala się (do −10% zoomu) i opóźnia śledzenie w pionie, tak żeby koń był zawsze widoczny (sekcja 10).

## 9. Styl wizualny („kolorowe bajki”)

- Nasycona, ale harmonijna paleta; każda pora ma własną.
- Grube, ciemniejsze kontury obiektów (cartoon outline), miękkie cieniowanie (2–3 tony), bez realistycznych tekstur.
- Zaokrąglone kształty, przyjazne proporcje.
- Teren z wyraźną krawędzią (warstwa darni na górze, pod nią ziemia/skała), delikatna faktura (kropki/kreski). Pasy rozróżniane subtelnie kolorem i cieniem (pas 1 najciemniejszy, pas 5 najjaśniejszy), cienkie linie podziału.
- Rampy: drewniane (deski, grube kontury) z żółto-czarnym paskiem na krawędzi.
- Interfejs: zaokrąglone przyciski, wesoła czcionka (systemowy fallback, bez zewnętrznych zasobów), animowane napisy „3-2-1-START!”.

## 9a. Wykorzystanie grafiki i napisów z gry „Bobry”

Źródło: `/Users/greg/Dropbox/dev/games/bobry` (ta sama mechanika, widok z góry). Przenosimy:

- **Palety i parametry czterech pór roku** (`tracks/*.js`: kolory, drzewa, dekoracje, cząsteczki, nazwy torów, ikony 🌸☀️🍂❄️),
- **Drzewa** (`scenery.js`: liściaste, kwitnące, iglaki z śniegiem, bezlistne, brzozy) i **dekoracje** (kwiaty, słoneczniki, krzewy, kamyki, stóg siana, staw, stodoła, wiatrak, chatka, stos liści, dynie, grzyby, stos kłód, zaspy, bałwan) — przerysowane do **widoku z boku**,
- **Przeszkody** (`obstacles.js`: żerdź w biało-czerwone pasy, kłoda, bela, kamień, beczka, pień, dynia, bałwan) — przerysowane do widoku z boku,
- **Maści koni** (`horseRender.js`: pięć umaszczeń, łaty, grzywy, ogony, znacznik P1/P2/P3/BOT) — koń narysowany od nowa w profilu,
- **Wstążki** (`ribbons.js`), **cząsteczki** (`particles.js`), **ikona** (`icon.svg` — z koniem zamiast bobra), **dźwięki** (`audio.js`),
- **Interfejs i napisy po polsku** (`screens.js`, `hud.js`, `main.js`): tytuł, menu („Liczba graczy”, „Trudność botów”, „Tryb”, „Tor”, „Okrążenia”, „Sprawdź klawiaturę”), test klawiatury, wybór konia, pauza, wyniki, podsumowanie Czterech Pór Roku, komunikaty. W tekstach „bóbr/bobry” zamieniamy na „koń/konie”, a tytuł to **KONIKI**.

## 10. Kamera i ekran

- Rozdzielczość logiczna 1280×720, skalowana do okna z zachowaniem proporcji.
- **Kamera przewija się w poziomie**, śledząc konia gracza; koń jest mniej więcej w **30% szerokości widoku** od lewej (widać więcej tego, co przed nim). Kamera podąża w pionie za profilem terenu (wygładzona, żeby nie „skakać”) i w locie lekko oddala się (sekcja 8a).
- Świat jest zapętlony, więc kamera zawija pozycję `x` modulo `L`: tuż przed metą widać początek następnego okrążenia.
- Zoom kamery zależy od układu ekranu (poniżej), dzięki czemu 5 pasów zawsze się mieści.
- Układ ekranu zależnie od liczby graczy — **widoki poziome ułożone jeden nad drugim**:

| Gracze | Układ |
| -------- | ------- |
| 1 | Jeden widok 1280×720 (zoom 1,0). Mini-mapa: cienki pasek okrążenia u dołu |
| 2 | Dwa widoki 1280×340 jeden nad drugim (P1 góra, P2 dół), zoom ok. 0,75; w środku pasek 40 px z mini-mapą (pasek okrążenia + kropki koni) |
| 3 | Trzy widoki 1280×220 jeden pod drugim (P1, P2, P3), zoom ok. 0,5; na dole panel 60 px: mini-mapa (pasek okrążenia z kropkami) po lewej i **tabela pozycji wszystkich 5 koni** po prawej (jeden rząd) |

- Każdy widok ma ramkę w kolorze gracza.
- **Ryzyko:** przy 3 graczach 5 pasów, konie i loty z rampy muszą się zmieścić w 220 px wysokości. Układ i zoom do dopracowania na prototypie; wariant awaryjny: mniejszy odstęp pasów w trybie 3P albo widoki 3P obok siebie w trzech kolumnach.
- Mini-mapa to **pasek jednego okrążenia** (profil terenu w skali, linia mety, kolorowe kropki wszystkich 5 koni wg `s mod L`), bo pętla w widoku z boku nie ma sensownego rzutu z góry.

## 11. HUD

Dla każdego gracza (w jego części ekranu):

- pozycja (np. 2/5), okrążenie (np. 2/3),
- czas okrążenia i najlepszy czas,
- wskaźnik gotowości skoku,
- wskaźnik pasa (5 małych kropek obok konia, aktualny pas podświetlony),
- kolor gracza (ramka widoku).

Globalnie: mini-mapa z paskiem okrążenia i kolorowymi kropkami wszystkich 5 koni, odliczanie przed startem, komunikaty („Ostatnie okrążenie!”, „Super skok!”, „Czyste lądowanie!”, „Przeskoczyłeś!”), pauza.

## 12. Boty (AI)

- Biegną na wybranym pasie, który co jakiś czas przeliczają (preferują pasy bez przeszkód wysokich i bez złej nawierzchni na najbliższych 25–30 m).
- Wykrywają przeszkody w zasięgu przed sobą w swoim pasie: niskie → skok w odpowiednim momencie (lub zmiana pasa, jeśli sąsiedni pas jest czysty); wysokie → zmiana pasa z odpowiednim wyprzedzeniem.
- Zmieniają pas także po to, by ominąć wolniejszego konia przed sobą.
- **Rampy:** boty **Trudne** używają ramp (skok dokładnie na krawędzi, dobre lądowanie) tam, gdzie to się opłaca (przelot nad błotem/wodą/rzędem przeszkód); **Normalne** używają łatwych ramp i czasem lądują twardo; **Łatwe** zazwyczaj omijają rampy, przechodząc na pas bez rampy.
- Poziomy trudności różnią się czasem reakcji, szansą pomyłki (np. spóźniony skok lub spóźniona zmiana pasa, 0–15%; przy rampach większa), tym, czy omijają inne konie, i delikatnym „rubber bandingiem” (zmiana prędkości nie większa niż ±5%, bez oszukiwania).
- Każdy bot ma charakter (np. ostrożny, agresywny, chaotyczny, równy) — małe różnice w zachowaniu.
- Boty obsługują nawierzchnie (np. omijają błoto, jeśli jest alternatywny pas).

## 13. Przebieg gry

1. **Ekran tytułowy** → liczba graczy (1 / 2 / 3).
2. **Ustawienia:** trudność botów, liczba okrążeń (2 / 3 / 5), pojedynczy wyścig / Cztery Pory Roku, wybór toru (w pojedynczym wyścigu), pomoc (strzałki wolnych pasów).
3. **Wybór koni** (sekcja 5). Boty dostają resztę.
4. **Odliczanie** 3-2-1-START, konie na polach startowych (po jednym na pasie).
5. **Wyścig**, pauza w dowolnym momencie.
6. **Wyniki wyścigu**: podium z 5 koni, czasy, najlepsze okrążenie, **przyznanie wstążek**.
7. W trybie Cztery Pory Roku: następny tor, a na końcu podsumowanie ze zdobytymi wstążkami.

Reguły wyścigu:

- Wyścig kończy się, gdy wszyscy ukończą lub 20 s po przekroczeniu mety przez pierwszego. Pozostali dostają miejsca wg dystansu `s`.
- Nie da się wypaść poza trasę (pasy zamknięte płotem u góry i dołu). Nie ma „zawracania” ani cofania się.
- Awaryjnie: koń, który przez 8 s nie posunął się do przodu o więcej niż 2 m (utknięcie), jest automatycznie ustawiany kilka metrów dalej na tym samym pasie, bez kary czasowej. (Zabezpieczenie na wypadek błędu, nie powinno występować w normalnej grze.)

## 14. Wstążki (nagrody)

Zamiast pucharu za wyścigi zdobywa się **wstążki** — kolorowe rozety jak na zawodach jeździeckich, rysowane w stylu bajkowym.

| Miejsce | Wstążka |
| --------- | --------- |
| 1. | Złota (największa rozeta, z długimi taśmami) |
| 2. | Srebrna |
| 3. | Brązowa |
| 4.–5. | Brak wstążki (komunikat zachęcający „Spróbuj jeszcze raz!”) |

- Wstążki przyznawane są po każdym wyścigu na ekranie wyników (animacja przypięcia do konia).
- Dodatkowa **wstążka specjalna** (zielona) za najszybsze okrążenie wyścigu.
- Wstążki zdobywają tylko **gracze** (boty nie mają zbiorów, ale pojawiają się na podium).
- W trybie Cztery Pory Roku końcowa tablica pokazuje zdobyte wstążki każdego gracza. Wygrywa gracz z największą liczbą punktów: złota = 3, srebrna = 2, brązowa = 1, specjalna = 1. Remis rozstrzyga większa liczba złotych wstążek.
- Wstążki zdobyte w grze są zapisywane (`localStorage`) i widoczne na ekranie wyboru konia („kolekcja” wstążek przy każdym koniu, osobno na każdy z 5 koni).

## 15. Dźwięk

- Muzyka: prosta, wesoła pętla generowana proceduralnie (inna tonacja/tempo dla każdej pory roku) — opcjonalna w v1.
- Efekty: tętent (zależny od nawierzchni), skok, lot (świst), lądowanie (czyste / twarde), zmiana pasa (krótki „szur”), potknięcie, pluski, rozbicie dyni/bałwana, odliczanie, meta, fanfara przy przyznaniu wstążki.

## 16. Zakres wersji

**MVP (wersja 1.0):**

- Menu, tryby 1P/2P/3P, split-screen poziomy (1, 2 i 3 widoki), 5 koni z opisanymi maściami i czarnymi kopytami, wybór konia,
- 4 tory-pętle z profilem terenu, 5 pasami, nawierzchniami, przeszkodami i rampami, drzewa i dekoracje w warstwach (paralaksa),
- Fizyka wybić, lotu i automatycznego lądowania (sekcja 8a),
- Boty z 3 poziomami trudności,
- Okrążenia, pozycje, wyniki, wstążki, tryb Cztery Pory Roku,
- Podstawowe efekty dźwiękowe i cząsteczki.

**Poza zakresem (na później):** gra online, gamepady, edytor torów, jeźdźcy, power-upy poza strefami przyspieszenia, sterowanie dotykowe, 4. gracz, pętle (loop-the-loop) i wywrotki jak w *Drive Mad*.

## 16a. Przygotowanie pod mobile (Android / iPhone)

Droga: najpierw przeglądarka na komputerze → **PWA** (dodanie do ekranu głównego) → w razie potrzeby **Capacitor** (otoczka do App Store / Google Play). Kod gry się nie zmienia.

Już w wersji 1.0 (przeglądarka):

- Warstwa wejścia zwraca tylko „lewo / prawo / skok”, więc źródłem może być klawiatura albo dotyk.
- Płótno skaluje się do dowolnego ekranu (poziomo, z paskami po bokach w pionie), z obsługą ekranów Retina. Gra działa w orientacji poziomej (widok z boku pasuje do telefonu leżącego).
- Menu działa też na kliknięcie/dotyk (duże pola, bez najechania myszką).
- Dźwięk startuje po pierwszym dotknięciu/kliknięciu (wymóg iOS).
- `manifest.json`, `sw.js` (działanie offline) i ikona — gra jest instalowalna jako PWA.
- Zapis wstążek w `localStorage`.

Wersja 1.1 (po MVP, częściowo zrobione od razu):

- Przyciski dotykowe na ekranie dla P1: lewa strona — „pas wyżej / pas niżej”, prawa strona — „skok”. Na telefonie domyślnie 1 gracz.
- Opcja jakości grafiki (mniej cząsteczek, uproszczona paralaksa) dla słabszych telefonów.
- Na tablecie możliwy tryb 2 graczy (każdy swoją połową ekranu, po jednym widoku jeden pod drugim).

## 17. Kryteria akceptacji

- [ ] Gra uruchamia się przez prosty serwer lokalny (`npm start` albo `python3 -m http.server`) bez instalacji zależności.
- [ ] Widok z boku, konie biegną z lewej do prawej, kamera przewija się poziomo, tło w warstwach (paralaksa), pętla bez widocznego szwu przy mecie.
- [ ] 1 gracz + 4 boty, 2 graczy + 3 boty i 3 graczy + 2 boty działają, ze sterowaniem dokładnie wg sekcji 4 (P1: A/D/W, P2: J/L/I, P3: strzałki).
- [ ] **5 pasów**: zmiana pasa działa płynnie w ok. 0,22 s, nie da się jej wykonać w powietrzu; na starcie każdy koń na własnym pasie.
- [ ] W powietrzu gracz nie steruje koniem; koń ląduje sam, a po lądowaniu działa czyste / zwykłe / twarde (siada na kuprze lub przewraca się).
- [ ] Rampy, skocznie i górki dają wybicia; skok na krawędzi rampy daje dłuższy lot; po dużej skoczni z czystym lądowaniem jest boost.
- [ ] Przeskok nad przeszkodą zależy od wysokości lotu: zwykły skok przelatuje nad niskimi, nie nad wysokimi; duża rampa pozwala przelecieć nad wysokimi.
- [ ] Gracze wybierają konie na początku; nie da się wybrać tego samego konia dwa razy; boty dostają resztę.
- [ ] Pięć koni ma wymagane maści (brązowy z łatami, czarny, brązowy, szary z łatami, biały); wszystkie mają czarne kopyta; łaty u koni 1 i 4; konie dobrze wyglądają w profilu i dopasowują się do nachylenia terenu.
- [ ] Cztery tory-pętle = cztery pory roku, każdy wizualnie i mechanicznie odrębny, z okrążeniami, profilem terenu (wzgórza/doliny), rampami i metą.
- [ ] Przeszkody niskie można przeskoczyć, wysokie trzeba ominąć; skutki zderzeń działają; w żadnym miejscu nie są zablokowane wszystkie 5 pasów przeszkodami wysokimi; przed rampami są oznaczenia, a za nimi wolne lądowisko.
- [ ] Drzewa mają naturalne kolory i dobrze wyglądają w profilu.
- [ ] Boty ukończają wszystkie tory na każdym poziomie trudności bez utknięcia.
- [ ] Wstążki przyznawane za miejsca 1–3 i najszybsze okrążenie, podsumowanie w trybie Cztery Pory Roku.
- [ ] Stałe 60 FPS w układzie 3 graczy (3 widoki jeden pod drugim + panel) na typowym laptopie; w tym układzie czytelne konie i 5 pasów.
- [ ] Interfejs i komunikaty po polsku.

## 18. Założenia i otwarte pytania

Założenia przyjęte w tym SPEC-u:

1. Koń **galopuje automatycznie** (gracze nie sterują gazem ani hamulcem).
2. Technologia: **przeglądarka, HTML5 Canvas, czysty JS** (wyjaśnienie w sekcji 2).
3. Wstążki: złota/srebrna/brązowa za miejsca 1–3 + zielona za najszybsze okrążenie. Punktacja do końcowego zwycięzcy: 3/2/1/1.
4. Brak jeźdźców — same konie.
5. **Widok z boku z 5 pasami**: lewo = pas dalej od kamery, prawo = pas bliżej kamery (potwierdzone), skok = przeskakiwanie niskich przeszkód i wybicie z rampy.
6. Tory są **pętlami** z okrążeniami (potwierdzone).
7. Są **rampy i wybicia** (potwierdzone). **Koń ląduje sam** (brak przechyłu w powietrzu, potwierdzone); twarde lądowanie = siada na kuprze lub przewraca się (potwierdzone).
8. Przy 3 graczach dolny panel pokazuje mini-mapę (pasek okrążenia) i tabelę pozycji.

Brak otwartych pytań na tym etapie.

## 19. Możliwe ulepszenia (backlog)

Wykryte w testach lub zgłoszone, jeszcze niezrobione. Priorytet: **W** wysoki, **S** średni, **N** niski.

**Rozgrywka i balans**

- **W** Dostrojenie trudności po graniu przez człowieka (łatwy poziom botów popełnia więcej błędów niż człowiek na łatwym torze; wiosna powinna być przyjazna dla dzieci).
- **W** Ustawienie „Pomoc”: strzałka nad wolnym pasem przy seriach (SPEC §8) i opcjonalnie mniej przeszkód na torach (poziom „Spokojny”).
- **S** Bufor zmiany pasa: jeśli gracze zgłaszają dwa pasy naraz, skrócić do 1 naciśnięcia / 0,2 s.
- **S** Rampa duża dłuższa (15 m) po dodaniu dłuższego lądowiska lub osobnego „zeskoku” do toru.
- **S** Ręczny test twardego lądowania (siada na kuprze / przewraca się) i dopracowanie animacji.
- **N** Kolizje koń↔koń bogatsze niż proste odepchnięcie.

**Grafika i interfejs**

- **S** Powiększenie koni w układzie 3 graczy (zoom 0,5 jest mały).
- **S** Podpowiedź sterowania także w menu przed startem.
- **S** Siatka koni (`tools/horse-demo.html`) po ostatnich zmianach nie była oglądana.
- **N** Więcej ptaków/zwierząt w tle, odbicia w wodzie, deszcz jesienią.
- **N** Menu ustawień „Pomoc” i „Jakość”.
- **S** Przegląd wszystkich ekranów po angielsku i polsku (przepełnienia ramek), podpowiedź menu nachodzi na konie.
- **N** Kolejne języki: dodać słownik w `src/i18n.js` i wpis w `LANGS`/`LANG_NAMES`.

**Dźwięk i urządzenia**

- **S** Dźwięk (audio.js) nie był słuchany w testach; muzyka w tle.
- **S** Sterowanie dotykiem na telefonie/tablecie i PWA (`sw.js`: podbić `CACHE`, dodać nowe pliki).
- **N** Gamepady (Gamepad API) dla P1–P3.

**Technika i testy**

- **W** Pomiar FPS dla 3 widoków × 5 pasów w prawdziwej przeglądarce.
- **S** Stały skrypt do zrzutów ekranu (headless Chrome daje losowo puste zrzuty; `--virtual-time-budget` psuje zrzuty gry; wzorzec: `--timeout=3000` i `?autostart=1&players=N&track=T&demo=1&nosw=1&skip=S`, powtarzać do skutku).
- **S** Test w Node mechaniki sit/tumble na prawdziwym torze (sim botów jej nie dotyka).
- **N** Zapisy ustawień i wstążek: wersjonowanie kluczy `koniki.*.v1` przy zmianach formatu.
