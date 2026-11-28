const KEY = 'koniki.lang';
export const LANGS = ['pl', 'en'];
export const LANG_NAMES = { pl: 'Polski', en: 'English' };

export function ord(n) {
  const m100 = n % 100;
  if (m100 >= 11 && m100 <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th'}`;
}

const pl = {
  title: 'KONIKI',
  subtitle: 'wyścig przez cztery pory roku',
  docTitle: 'Koniki — wyścig przez cztery pory roku',
  tapStart: 'Dotknij ekranu, aby zacząć',
  clickStart: 'Kliknij lub naciśnij dowolny klawisz',

  'menu.players': 'Liczba graczy',
  'menu.playersVal': '{n}  (+ {b} boty)',
  'menu.level': 'Trudność botów',
  'menu.mode': 'Tryb',
  'menu.track': 'Tor',
  'menu.laps': 'Okrążenia',
  'menu.lang': 'Język / Language',
  'menu.keys': 'Sprawdź klawiaturę',
  'menu.go': 'DALEJ  ▶  wybór koni',
  'menu.help': '↑↓ wybór   ←→ zmiana   Enter / Spacja zatwierdź   M dźwięk',
  'menu.ribbons': 'Zebrane wstążki: {n} pkt',
  'level.easy': 'Łatwy',
  'level.normal': 'Normalny',
  'level.hard': 'Trudny',
  'mode.single': 'Pojedynczy wyścig',
  'mode.cup': 'Cztery Pory Roku',
  'track.all': 'wszystkie 4 po kolei',
  'season.spring': 'Wiosna',
  'season.summer': 'Lato',
  'season.autumn': 'Jesień',
  'season.winter': 'Zima',
  'trackName.spring': 'Łąka Kwiatów',
  'trackName.summer': 'Złote Pola',
  'trackName.autumn': 'Rudy Las',
  'trackName.winter': 'Śnieżna Dolina',
  'coat.0': 'Brązowy w łaty',
  'coat.1': 'Czarny',
  'coat.2': 'Brązowy',
  'coat.3': 'Szary w łaty',
  'coat.4': 'Biały',
  'ribbon.gold': 'Złota',
  'ribbon.silver': 'Srebrna',
  'ribbon.bronze': 'Brązowa',
  'ribbon.green': 'Za najszybsze okrążenie',

  player: 'Gracz {n}',
  bot: 'bot',
  'keytest.title': 'Test klawiatury',
  'keytest.info': 'Wciśnij jednocześnie klawisze wszystkich graczy. Jeśli któryś nie zaświeci się, klawiatura go nie obsługuje.',
  'keytest.jump': 'SKOK',
  'keytest.left': 'LEWO',
  'keytest.right': 'PRAWO',
  'keytest.back': 'Esc — powrót',
  'select.title': 'Wybierz swojego konia',
  'select.done': 'Wybrane! Skok = zmień wybór',
  'select.todo': 'Lewo/Prawo = przewijaj, Skok = zatwierdź',
  'select.bots': 'Boty dostaną pozostałe konie.   Esc — wróć',
  'pause.title': 'PAUZA',
  'pause.resume': 'Wznów  (Esc / Enter)',
  'pause.restart': 'Zacznij od nowa  (R)',
  'pause.quit': 'Wyjdź do menu  (Q)',
  'pause.soundOn': 'Dźwięk: włączony  (M)',
  'pause.soundOff': 'Dźwięk: wyłączony  (M)',
  'pause.controls': 'Sterowanie',
  'hint.keys': '{l} pas dalej    {r} pas bliżej    {j} skok',
  'hint.keysPause': '{l} pas dalej   {r} pas bliżej   {j} skok',
  'results.title': 'Wyniki wyścigu',
  'results.cupTitle': '{icon} {name} — wyniki ({i}/4)',
  'results.rank': '{n}.',
  'results.dnf': 'nie ukończył',
  'results.bestLap': 'najl. okr. {t}',
  'results.fastest': 'Najszybsze okrążenie: {t}  ({who})',
  'results.nextTrack': 'Enter — następny tor',
  'results.summary': 'Enter — podsumowanie',
  'results.again': 'Enter — jeszcze raz     Esc — menu',
  'cup.title': 'Cztery Pory Roku — podsumowanie',
  'cup.pts': '{n} pkt',
  'cup.winner': '🏆 ZWYCIĘZCA',
  'cup.legend': 'Złota 3 pkt · srebrna 2 · brązowa 1 · zielona (najszybsze okrążenie) 1',
  'cup.menu': 'Enter — menu',

  'race.start': 'START!',
  'race.finish': 'META',
  'race.finished': 'META! {n}. miejsce',
  'race.lap': 'Okrążenie {n}/{m}',
  'race.lapShort': 'okr. {n}/{m}',
  'race.best': 'najl. {t}',
  jump: 'SKOK',
  'msg.superJump': 'Super skok!',
  'msg.clean': 'Czyste lądowanie!',
  'msg.oops': 'Ups!',
  'msg.cleared': 'Przeskoczone!',
  'msg.boost': 'Przyspieszenie!',
  'msg.respawn': 'Wracasz na tor',
  'msg.lastLap': 'Ostatnie okrążenie!',
  error: 'Błąd gry (Esc = menu, F5 = odśwież):',
};

const en = {
  title: 'HORSIES',
  subtitle: 'a race through four seasons',
  docTitle: 'Horsies — a race through four seasons',
  tapStart: 'Tap the screen to start',
  clickStart: 'Click or press any key',

  'menu.players': 'Players',
  'menu.playersVal': '{n}  (+ {b} bots)',
  'menu.level': 'Bot difficulty',
  'menu.mode': 'Mode',
  'menu.track': 'Track',
  'menu.laps': 'Laps',
  'menu.lang': 'Język / Language',
  'menu.keys': 'Test keyboard',
  'menu.go': 'NEXT  ▶  pick horses',
  'menu.help': '↑↓ select   ←→ change   Enter / Space confirm   M sound',
  'menu.ribbons': 'Ribbons collected: {n} pts',
  'level.easy': 'Easy',
  'level.normal': 'Normal',
  'level.hard': 'Hard',
  'mode.single': 'Single race',
  'mode.cup': 'Four Seasons',
  'track.all': 'all 4 in a row',
  'season.spring': 'Spring',
  'season.summer': 'Summer',
  'season.autumn': 'Autumn',
  'season.winter': 'Winter',
  'trackName.spring': 'Flower Meadow',
  'trackName.summer': 'Golden Fields',
  'trackName.autumn': 'Russet Forest',
  'trackName.winter': 'Snowy Valley',
  'coat.0': 'Spotted brown',
  'coat.1': 'Black',
  'coat.2': 'Brown',
  'coat.3': 'Spotted grey',
  'coat.4': 'White',
  'ribbon.gold': 'Gold',
  'ribbon.silver': 'Silver',
  'ribbon.bronze': 'Bronze',
  'ribbon.green': 'Fastest lap',

  player: 'Player {n}',
  bot: 'bot',
  'keytest.title': 'Keyboard test',
  'keytest.info': 'Press the keys of all players at once. If one does not light up, your keyboard cannot handle it.',
  'keytest.jump': 'JUMP',
  'keytest.left': 'LEFT',
  'keytest.right': 'RIGHT',
  'keytest.back': 'Esc — back',
  'select.title': 'Choose your horse',
  'select.done': 'Chosen! Jump = change',
  'select.todo': 'Left/Right = browse, Jump = confirm',
  'select.bots': 'Bots get the remaining horses.   Esc — back',
  'pause.title': 'PAUSED',
  'pause.resume': 'Resume  (Esc / Enter)',
  'pause.restart': 'Restart  (R)',
  'pause.quit': 'Quit to menu  (Q)',
  'pause.soundOn': 'Sound: on  (M)',
  'pause.soundOff': 'Sound: off  (M)',
  'pause.controls': 'Controls',
  'hint.keys': '{l} lane up    {r} lane down    {j} jump',
  'hint.keysPause': '{l} lane up   {r} lane down   {j} jump',
  'results.title': 'Race results',
  'results.cupTitle': '{icon} {name} — results ({i}/4)',
  'results.rank': (p) => ord(p.n),
  'results.dnf': 'did not finish',
  'results.bestLap': 'best lap {t}',
  'results.fastest': 'Fastest lap: {t}  ({who})',
  'results.nextTrack': 'Enter — next track',
  'results.summary': 'Enter — summary',
  'results.again': 'Enter — race again     Esc — menu',
  'cup.title': 'Four Seasons — summary',
  'cup.pts': '{n} pts',
  'cup.winner': '🏆 WINNER',
  'cup.legend': 'Gold 3 pts · silver 2 · bronze 1 · green (fastest lap) 1',
  'cup.menu': 'Enter — menu',

  'race.start': 'GO!',
  'race.finish': 'FINISH',
  'race.finished': (p) => `FINISH! ${ord(p.n)} place`,
  'race.lap': 'Lap {n}/{m}',
  'race.lapShort': 'lap {n}/{m}',
  'race.best': 'best {t}',
  jump: 'JUMP',
  'msg.superJump': 'Super jump!',
  'msg.clean': 'Clean landing!',
  'msg.oops': 'Oops!',
  'msg.cleared': 'Cleared it!',
  'msg.boost': 'Boost!',
  'msg.respawn': 'Back on track',
  'msg.lastLap': 'Final lap!',
  error: 'Game error (Esc = menu, F5 = reload):',
};

const DICTS = { pl, en };

function detect() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (LANGS.includes(q)) return q;
  } catch (e) { /* brak */ }
  try {
    const s = localStorage.getItem(KEY);
    if (LANGS.includes(s)) return s;
  } catch (e) { /* brak */ }
  try {
    const n = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    if (/^pl\b/i.test(n)) return 'pl';
  } catch (e) { /* brak */ }
  return 'en';
}

let lang = detect();

export function getLang() {
  return lang;
}

export function applyLang() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.title = t('docTitle');
  const j = document.getElementById('t-jump');
  if (j) j.textContent = t('jump');
}

export function setLang(l) {
  if (!LANGS.includes(l)) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch (e) { /* tryb prywatny */ }
  applyLang();
}

export function t(key, p) {
  let v = DICTS[lang][key];
  if (v === undefined) v = DICTS.pl[key];
  if (v === undefined) return key;
  if (typeof v === 'function') return v(p || {});
  return p ? v.replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m)) : v;
}
