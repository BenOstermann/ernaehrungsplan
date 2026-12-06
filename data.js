/* Fester Ernährungsplan – alle Daten der App */
'use strict';

const GOALS = { kcal: 2200, proteinMin: 150, proteinMax: 170 };

/* Zutaten (Schlüssel = Eintrag der Einkaufsliste) */
const SHOP = [
  { id: 'whey',      name: 'Proteinpulver Schoko', qty: '1 Dose', note: 'dm/Rossmann' },
  { id: 'milch',     name: 'Milch 1,5 %', qty: '3 L' },
  { id: 'banane',    name: 'Bananen', qty: '7 Stück' },
  { id: 'aufback',   name: 'Aufbackbrötchen', qty: '2 Packungen' },
  { id: 'aufschnitt',name: 'Hähnchenbrust-Aufschnitt', qty: '700 g' },
  { id: 'kaese',     name: 'Käse light Scheiben', qty: '2 Packungen' },
  { id: 'streifen',  name: 'Hähnchenbrust-Streifen gegart', qty: 'ca. 900 g' },
  { id: 'burgerbr',  name: 'Burger-Brötchen', qty: '1 Packung' },
  { id: 'wraps',     name: 'Tortilla-Wraps', qty: '1 Packung' },
  { id: 'pommes',    name: 'TK-Pommes', qty: '1 Beutel' },
  { id: 'pizza',     name: 'TK-Pizza', qty: '2 Stück' },
  { id: 'burgersauce', name: 'Burgersauce', qty: '1 Flasche' },
  { id: 'knoblauch', name: 'Knoblauchsauce', qty: '1 Flasche' },
  { id: 'pudding',   name: 'Proteinpudding', qty: '10 Becher' },
  { id: 'skyr',      name: 'Skyr Vanille', qty: 'ca. 1,4 kg' },
  { id: 'muesli',    name: 'Schokomüsli', qty: '1 Packung' },
  { id: 'nougat',    name: 'Nuss-Nougat-Creme', qty: '1 Glas' },
  { id: 'eistee',    name: 'Eistee', qty: 'nach Bedarf' },
  { id: 'elektrolyt',name: 'Elektrolytpulver ohne Brause', qty: '1 Packung' },
  { id: 'sauce',     name: 'Sauce fürs Mittagsbrötchen', qty: 'falls leer', extra: true }
];

/* Mahlzeiten: ing = [Zutat-ID, Menge (Zahl), Einheit] */
const MEALS = {
  shake: {
    time: '10:00', title: 'Schoko-Shake + Banane',
    desc: '30 g Schoko-Whey + 300 ml Milch 1,5 % + 1 Banane',
    kcal: 355, protein: 35,
    ing: [['whey', 30, 'g'], ['milch', 300, 'ml'], ['banane', 1, 'Stück']]
  },
  mittag: {
    time: '13:30', title: 'Hähnchen-Brötchen',
    desc: '2 Aufbackbrötchen, 100 g Hähnchenbrust-Aufschnitt, 2 Scheiben Käse light, Sauce',
    kcal: 470, protein: 40,
    ing: [['aufback', 2, 'Stück'], ['aufschnitt', 100, 'g'], ['kaese', 2, 'Scheiben'], ['sauce', 1, 'Portion']]
  },
  pudding: {
    time: '16:30', timeNote: 'oder nach Gym', title: 'Proteinpudding',
    desc: '200 g Proteinpudding',
    kcal: 150, protein: 20,
    ing: [['pudding', 1, 'Becher (200 g)']]
  },
  trinken: {
    time: 'Tag', timeNote: 'über den Tag', title: 'Eistee verdünnt + Elektrolyt-Wasser',
    desc: 'Verdünnter Eistee + Wasser mit Elektrolyten, 2,5–3 L',
    kcal: 150, protein: 0,
    ing: [['eistee', 1, 'Portion'], ['elektrolyt', 1, 'Portion']]
  },
  burger: {
    time: '18:30', title: 'Chicken-Burger + Pommes',
    desc: '100 g TK-Pommes 12 Min. Airfryer, letzte 3 Min. 150 g gegarte Hähnchenstreifen dazu. In Burger-Brötchen mit Käse light + Burgersauce.',
    kcal: 585, protein: 47, main: true,
    ing: [['pommes', 100, 'g'], ['streifen', 150, 'g'], ['burgerbr', 1, 'Stück'], ['kaese', 1, 'Scheibe'], ['burgersauce', 1, 'Portion']]
  },
  doener: {
    time: '18:30', title: 'Döner-Wraps',
    desc: '150 g Hähnchenstreifen 3 Min. Airfryer, auf 2 Wraps mit Käse light + Knoblauchsauce.',
    kcal: 660, protein: 51, main: true,
    ing: [['streifen', 150, 'g'], ['wraps', 2, 'Stück'], ['kaese', 2, 'Scheiben'], ['knoblauch', 1, 'Portion']]
  },
  pizza: {
    time: '18:30', title: 'Halbe Pizza + Hähnchen',
    desc: 'Halbe TK-Pizza + 100 g Hähnchenstreifen drauf, Airfryer oder Ofen.',
    kcal: 490, protein: 37, main: true,
    ing: [['pizza', 0.5, 'Pizza'], ['streifen', 100, 'g']]
  },
  nougat: {
    time: '20:00', title: 'Nuss-Nougat-Brötchen',
    desc: '1 Aufbackbrötchen mit Nuss-Nougat-Creme',
    kcal: 200, protein: 4,
    ing: [['aufback', 1, 'Stück'], ['nougat', 1, 'Portion']]
  },
  skyr: {
    time: '21:30', title: 'Skyr + Schokomüsli',
    desc: '200 g Skyr Vanille + 20 g Schokomüsli – danach Küche zu',
    kcal: 270, protein: 20,
    ing: [['skyr', 200, 'g'], ['muesli', 20, 'g']]
  }
};

/* Wochentage: Index 0 = Montag */
const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const DAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MAIN_BY_DAY = ['burger', 'doener', 'pizza', 'burger', 'doener', 'pizza', 'pizza'];

function planForDay(dayIdx) {
  return ['shake', 'mittag', 'pudding', 'trinken', MAIN_BY_DAY[dayIdx], 'nougat', 'skyr'];
}

const RULES = [
  { title: 'Hauptgericht zuerst', text: 'Hauptgericht vor dem Kiffen essen, den Rest mit Abstand. Letzte Portion 2,5–3 Std. vor dem Schlafen.' },
  { title: 'Nachschlag', text: 'Erst Wasser trinken, 15 Min. warten – dann höchstens 1 Pudding.' },
  { title: 'Trinken', text: 'Eistee verdünnt, täglich Elektrolyte, keine Kohlensäure.' },
  { title: 'Kein Hunger / Übelkeit', text: 'Shake + Pudding zuerst, den Rest weglassen. Nichts reinzwingen.' },
  { title: 'Verstopfung', text: 'Mehr trinken, spazieren gehen, 2 Kiwis oder Haferflocken.' }
];

const WARNINGS = [
  'Starke Bauchschmerzen, die in den Rücken ziehen',
  'Erbrechen, bei dem nichts drin bleibt',
  'Harter, aufgeblähter Bauch ohne Stuhlgang und Winde',
  'Gelbe Haut oder gelbe Augen',
  'Kaum Urin und Schwindel',
  'Herzrasen in Ruhe'
];

/* System-Prompt für Gemini */
const AI_SYSTEM_PROMPT = `Du bist ein lockerer, knapper Ernährungs-Begleiter in einer Handy-App. Antworte IMMER auf Deutsch, kurz und locker (Du-Form).

NUTZER:
- männlich, 19 Jahre, 182 cm, ca. 80 kg, geht ins Gym
- nimmt ein GLP-1-artiges Mittel → stark verlangsamte Magenentleerung, wird schnell satt, Übelkeit möglich
- Tagesziel: ca. 2.200 kcal und 150–170 g Protein
- isst KEINEN Fisch und mag manches Gemüse nicht (schlage keinen Fisch vor)

REGELN FÜR DIE BEWERTUNG:
- Abends (ab ca. 18 Uhr) keine großen, sehr fettigen oder frittierten Portionen auf einmal und keine großen Mengen Kohlensäure.
- Protein ist wichtig: wenn eine Alternative weniger Protein hat, schlage eine einfache Ergänzung vor (z. B. Proteinpudding, Skyr, Shake).
- Kalorien und Protein sind IMMER nur grobe Schätzungen – kennzeichne sie so ("ca.", "grob geschätzt").
- Mache KEINE Aussagen zu Medikamenten-Dosierungen (auch nicht auf Nachfrage) – verweise dafür auf Arzt/Ärztin.
- Wenn der Nutzer starke Bauchschmerzen (v. a. in den Rücken ziehend), Dauer-Erbrechen, einen harten/aufgeblähten Bauch ohne Stuhlgang/Winde, gelbe Haut/Augen, kaum Urin mit Schwindel, Herzrasen in Ruhe oder Ähnliches erwähnt: setze "notfall": true und sage SOFORT, dass er in die Notaufnahme soll bzw. 112 anrufen soll.

Antworte ausschließlich mit gültigem JSON im verlangten Format, ohne Markdown.`;
