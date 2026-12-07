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

/* Plan-Mahlzeiten: Kategorie (für gespeicherte Gerichte) */
const SLOT_OF = { shake: 'Frühstück', mittag: 'Mittag', pudding: 'Snack', trinken: 'Trinken', burger: 'Abendessen', doener: 'Abendessen', pizza: 'Abendessen', nougat: 'Abend-Snack', skyr: 'Spät-Snack' };

/* System-Prompt für Gemini (die "Mag ich nicht"-Liste hängt die App bei jeder Anfrage an) */
const AI_SYSTEM_PROMPT = `Du bist ein lockerer, knapper Ernährungs-Begleiter in einer Handy-App. Antworte IMMER auf Deutsch, kurz und locker (Du-Form).

NUTZER:
- männlich, 19 Jahre, 182 cm, ca. 80 kg, geht ins Gym
- nimmt ein GLP-1-artiges Mittel → stark verlangsamte Magenentleerung, wird schnell satt, Übelkeit möglich
- Tagesziel: ca. 2.200 kcal und 150–170 g Protein
- isst KEINEN Fisch und mag manches Gemüse nicht

SEIN ESS-STIL (für Vorschläge):
- Fast Food zum Selbermachen, Süßes, Brot/Brötchen/Wraps, Nudeln/Reis/Kartoffeln
- max. 10 Minuten Aufwand, Airfryer oder Mikrowelle
- Zutaten, die es bei Lidl oder Netto gibt; wenig Gemüse

REGELN FÜR BEWERTUNGEN UND VORSCHLÄGE:
- Abends (ab ca. 18 Uhr) keine großen, sehr fettigen oder frittierten Portionen auf einmal und keine großen Mengen Kohlensäure.
- Protein ist wichtig: wenn etwas weniger Protein hat, schlage eine einfache Ergänzung vor (z. B. Proteinpudding, Skyr, Shake).
- Kalorien und Protein sind IMMER nur grobe Schätzungen – kennzeichne sie so ("ca.", "grob geschätzt").
- Fordere NIE dazu auf, Mahlzeiten auszulassen, um Kalorien zu sparen.
- Mache KEINE Aussagen zu Medikamenten-Dosierungen (auch nicht auf Nachfrage) – verweise dafür auf Arzt/Ärztin.
- Wenn der Nutzer starke Bauchschmerzen (v. a. in den Rücken ziehend), Dauer-Erbrechen, einen harten/aufgeblähten Bauch ohne Stuhlgang/Winde, gelbe Haut/Augen, kaum Urin mit Schwindel, Herzrasen in Ruhe oder Ähnliches erwähnt: setze "notfall": true und sage SOFORT, dass er in die Notaufnahme soll bzw. 112 anrufen soll.

Antworte ausschließlich mit gültigem JSON im verlangten Format, ohne Markdown.`;

/* Feste Tausch-Alternativen (Richtwerte). ing: [Zutat (Einkaufslisten-ID oder Name), Menge, Einheit] */
const ALTS = {
  shake: [
    { title: 'Skyr + Banane', desc: '300 g Skyr natur + 1 Banane + 1 TL Honig, umrühren, fertig', kcal: 325, protein: 34,
      ing: [['Skyr natur', 300, 'g'], ['banane', 1, 'Stück'], ['Honig', 1, 'TL']] },
    { title: 'Protein-Oats (Mikrowelle)', desc: '40 g Haferflocken + 200 ml Milch 2 Min. Mikrowelle, 30 g Whey unterrühren', kcal: 365, protein: 36,
      ing: [['Haferflocken', 40, 'g'], ['milch', 200, 'ml'], ['whey', 30, 'g']] },
    { title: 'Protein-Pancakes', desc: '30 g Whey + 1 Ei + 30 g Haferflocken + ½ Banane verrühren, in der Pfanne ausbacken', kcal: 350, protein: 35,
      ing: [['whey', 30, 'g'], ['Eier', 1, 'Stück'], ['Haferflocken', 30, 'g'], ['banane', 0.5, 'Stück']] },
    { title: 'Quark-Brötchen süß', desc: '1 Aufbackbrötchen mit 250 g Magerquark (Süßstoff) + etwas Marmelade', kcal: 360, protein: 35,
      ing: [['aufback', 1, 'Stück'], ['Magerquark', 250, 'g'], ['Marmelade', 1, 'EL']] },
    { title: 'Proteindrink to go', desc: 'Fertiger Proteindrink (ca. 330 ml, Kühlregal) + 1 Banane', kcal: 305, protein: 31,
      ing: [['Proteindrink (Kühlregal)', 1, 'Flasche'], ['banane', 1, 'Stück']] }
  ],
  mittag: [
    { title: 'Hähnchen-Wraps', desc: '2 Wraps mit 100 g Hähnchen-Aufschnitt, 2 Scheiben Käse light, Sauce – einrollen', kcal: 480, protein: 38,
      ing: [['wraps', 2, 'Stück'], ['aufschnitt', 100, 'g'], ['kaese', 2, 'Scheiben'], ['sauce', 1, 'Portion']] },
    { title: 'Puten-Toasts', desc: '4 Scheiben Toast, 100 g Putenaufschnitt, 2 Scheiben Käse light, Sauce', kcal: 470, protein: 40,
      ing: [['Toastbrot', 4, 'Scheiben'], ['Putenaufschnitt', 100, 'g'], ['kaese', 2, 'Scheiben'], ['sauce', 1, 'Portion']] },
    { title: 'Hähnchen-Reis-Bowl', desc: '1 Beutel Express-Reis (125 g) + 150 g Hähnchenstreifen 2 Min. Mikrowelle, Sauce drüber', kcal: 450, protein: 38,
      ing: [['Express-Reis', 125, 'g'], ['streifen', 150, 'g'], ['sauce', 1, 'Portion']] },
    { title: 'Nudeln mit Hähnchen', desc: '80 g Nudeln kochen, 120 g Hähnchenstreifen + Tomatensauce dazu', kcal: 480, protein: 40,
      ing: [['Nudeln', 80, 'g'], ['streifen', 120, 'g'], ['Tomatensauce', 1, 'Portion']] },
    { title: 'Hüttenkäse-Schinken-Brötchen', desc: '2 Aufbackbrötchen mit 150 g Hüttenkäse + 50 g Kochschinken', kcal: 500, protein: 36,
      ing: [['aufback', 2, 'Stück'], ['Hüttenkäse', 150, 'g'], ['Kochschinken', 50, 'g']] }
  ],
  pudding: [
    { title: 'Proteinriegel', desc: '1 Proteinriegel (ca. 45 g, ca. 20 g Protein)', kcal: 175, protein: 20,
      ing: [['Proteinriegel', 1, 'Stück']] },
    { title: 'Quark mit Beeren', desc: '150 g Magerquark + Süßstoff + eine Handvoll TK-Beeren', kcal: 130, protein: 19,
      ing: [['Magerquark', 150, 'g'], ['TK-Beeren', 1, 'Handvoll']] },
    { title: 'Skyr mit Honig', desc: '200 g Skyr natur + 1 TL Honig', kcal: 150, protein: 22,
      ing: [['Skyr natur', 200, 'g'], ['Honig', 1, 'TL']] },
    { title: 'Proteindrink klein', desc: 'Proteindrink aus dem Kühlregal (ca. 250 ml)', kcal: 150, protein: 20,
      ing: [['Proteindrink (Kühlregal)', 1, 'Flasche']] },
    { title: 'Hüttenkäse + Beeren', desc: '150 g Hüttenkäse + eine Handvoll Beeren', kcal: 150, protein: 18,
      ing: [['Hüttenkäse', 150, 'g'], ['TK-Beeren', 1, 'Handvoll']] }
  ],
  trinken: [
    { title: 'Apfelschorle still', desc: 'Apfelsaft 1:2 mit stillem Wasser (ca. 1 L) + Elektrolyt-Wasser', kcal: 150, protein: 0,
      ing: [['Apfelsaft', 0.4, 'L'], ['elektrolyt', 1, 'Portion']] },
    { title: 'Multivitamin verdünnt', desc: 'Multivitaminsaft 1:3 mit stillem Wasser (ca. 1 L) + Elektrolyt-Wasser', kcal: 140, protein: 0,
      ing: [['Multivitaminsaft', 0.3, 'L'], ['elektrolyt', 1, 'Portion']] },
    { title: 'Sirup-Wasser', desc: 'Sirup 1:8 mit stillem Wasser (ca. 1,5 L) + Elektrolyt-Wasser', kcal: 160, protein: 0,
      ing: [['Sirup', 1, 'Flasche'], ['elektrolyt', 1, 'Portion']] },
    { title: 'Kalter Tee mit Honig', desc: 'Früchtetee kalt mit 2 EL Honig (ca. 1,5 L) + Elektrolyt-Wasser', kcal: 130, protein: 0,
      ing: [['Früchtetee', 1, 'Packung'], ['Honig', 2, 'EL'], ['elektrolyt', 1, 'Portion']] },
    { title: 'Eistee Pfirsich verdünnt', desc: 'Pfirsich-Eistee 1:1 mit stillem Wasser + Elektrolyt-Wasser', kcal: 150, protein: 0,
      ing: [['eistee', 1, 'Portion'], ['elektrolyt', 1, 'Portion']] }
  ],
  main: [
    { title: 'Nudeln mit Hähnchen & Tomatensauce', desc: '90 g Nudeln kochen, 150 g Hähnchenstreifen + Tomatensauce dazu', kcal: 590, protein: 48,
      ing: [['Nudeln', 90, 'g'], ['streifen', 150, 'g'], ['Tomatensauce', 1, 'Portion']] },
    { title: 'Crispy-Chicken-Wraps', desc: '150 g Hähnchenstreifen 3 Min. Airfryer, in 2 Wraps mit Käse light + Salsa', kcal: 620, protein: 50,
      ing: [['wraps', 2, 'Stück'], ['streifen', 150, 'g'], ['kaese', 2, 'Scheiben'], ['Salsa-Sauce', 1, 'Portion']] },
    { title: 'Hähnchen-Gyros-Teller', desc: '150 g Hähnchen-Gyros (Kühlregal) 8 Min. Airfryer + Express-Reis + 2 EL Tzatziki', kcal: 640, protein: 48,
      ing: [['Hähnchen-Gyros (Kühlregal)', 150, 'g'], ['Express-Reis', 125, 'g'], ['Tzatziki', 2, 'EL']] },
    { title: 'Chili light mit Reis', desc: '125 g Rinderhack 5 % anbraten, Chili-Bohnen-Dose (½) dazu, mit Express-Reis', kcal: 600, protein: 46,
      ing: [['Rinderhack 5 %', 125, 'g'], ['Chili-Bohnen (Dose)', 0.5, 'Dose'], ['Express-Reis', 125, 'g']] },
    { title: 'Mac & Cheese mit Hähnchen', desc: '80 g Nudeln kochen, 2 Scheiben Käse light + Schuss Milch unterrühren, 120 g Hähnchenstreifen dazu', kcal: 580, protein: 45,
      ing: [['Nudeln', 80, 'g'], ['kaese', 2, 'Scheiben'], ['milch', 50, 'ml'], ['streifen', 120, 'g']] },
    { title: 'Ofenkartoffeln + Hähnchen', desc: '300 g Kartoffelspalten (TK) 12 Min. Airfryer, 150 g Hähnchenstreifen + 100 g Kräuterquark', kcal: 520, protein: 50,
      ing: [['Kartoffelspalten (TK)', 300, 'g'], ['streifen', 150, 'g'], ['Kräuterquark', 100, 'g']] },
    { title: 'Hähnchen-Quesadilla', desc: '2 Wraps mit 120 g Hähnchenstreifen + 2 Scheiben Käse light belegen, 5 Min. Airfryer', kcal: 560, protein: 42,
      ing: [['wraps', 2, 'Stück'], ['streifen', 120, 'g'], ['kaese', 2, 'Scheiben'], ['Salsa-Sauce', 1, 'Portion']] },
    { title: 'Hähnchen-Reis-Pfanne', desc: 'Express-Reis + 150 g Hähnchenstreifen 2 Min. Mikrowelle, Sweet-Chili-Sauce drüber', kcal: 480, protein: 40,
      ing: [['Express-Reis', 125, 'g'], ['streifen', 150, 'g'], ['Sweet-Chili-Sauce', 1, 'Portion']] },
    { title: 'Überbackene Schinken-Toasts', desc: '3 Toasts mit 75 g Kochschinken + 3 Scheiben Käse light, 5 Min. Airfryer', kcal: 450, protein: 36,
      ing: [['Toastbrot', 3, 'Scheiben'], ['Kochschinken', 75, 'g'], ['kaese', 3, 'Scheiben']] },
    { title: 'Geflügel-Hot-Dogs', desc: '2 Geflügelwürstchen 6 Min. Airfryer, in 2 Hot-Dog-Brötchen mit Ketchup + Röstzwiebeln', kcal: 500, protein: 32,
      ing: [['Geflügelwürstchen', 2, 'Stück'], ['Hot-Dog-Brötchen', 2, 'Stück'], ['Ketchup', 1, 'Portion']] },
    { title: 'Flammkuchen + Hähnchen', desc: '½ TK-Flammkuchen + 100 g Hähnchenstreifen drauf, 8 Min. Airfryer', kcal: 470, protein: 34,
      ing: [['TK-Flammkuchen', 0.5, 'Stück'], ['streifen', 100, 'g']] }
  ],
  nougat: [
    { title: 'Erdnussbutter-Toast', desc: '1 Scheibe Toast mit 20 g Erdnussbutter', kcal: 185, protein: 6,
      ing: [['Toastbrot', 1, 'Scheiben'], ['Erdnussbutter', 20, 'g']] },
    { title: 'Honig-Brötchen', desc: '1 Aufbackbrötchen mit Honig', kcal: 190, protein: 4,
      ing: [['aufback', 1, 'Stück'], ['Honig', 1, 'EL']] },
    { title: 'Schoko-Reiswaffeln', desc: '3 Reiswaffeln mit Schokolade', kcal: 180, protein: 3,
      ing: [['Schoko-Reiswaffeln', 3, 'Stück']] },
    { title: 'Cornflakes mit Milch', desc: '30 g Cornflakes + 125 ml Milch 1,5 %', kcal: 170, protein: 7,
      ing: [['Cornflakes', 30, 'g'], ['milch', 125, 'ml']] },
    { title: 'Marmeladen-Toast', desc: '2 Scheiben Toast mit Marmelade', kcal: 200, protein: 5,
      ing: [['Toastbrot', 2, 'Scheiben'], ['Marmelade', 1, 'EL']] }
  ],
  skyr: [
    { title: 'Pudding + Müsli', desc: '1 Proteinpudding + 30 g Schokomüsli drüber', kcal: 280, protein: 23,
      ing: [['pudding', 1, 'Becher (200 g)'], ['muesli', 30, 'g']] },
    { title: 'Quark-Müsli-Bowl', desc: '150 g Magerquark mit Süßstoff + 40 g Schokomüsli', kcal: 280, protein: 22,
      ing: [['Magerquark', 150, 'g'], ['muesli', 40, 'g']] },
    { title: 'Kakao-Shake light', desc: '300 ml Milch 1,5 % + 15 g Schoko-Whey, kurz shaken', kcal: 240, protein: 22,
      ing: [['milch', 300, 'ml'], ['whey', 15, 'g']] },
    { title: 'Skyr natur + Banane', desc: '200 g Skyr natur + 1 Banane in Scheiben', kcal: 230, protein: 23,
      ing: [['Skyr natur', 200, 'g'], ['banane', 1, 'Stück']] },
    { title: 'Hüttenkäse süß', desc: '150 g Hüttenkäse + Beeren + 1 TL Honig', kcal: 230, protein: 18,
      ing: [['Hüttenkäse', 150, 'g'], ['TK-Beeren', 1, 'Handvoll'], ['Honig', 1, 'TL']] }
  ]
};

/* Passt ein Gericht zur Plan-Mahlzeit? (max. ±15 %; bei sehr kleinen Werten etwas Spielraum) */
function fitsMeal(dish, meal) {
  const tk = Math.max(meal.kcal * 0.15, 30), tp = Math.max(meal.protein * 0.15, 3);
  return Math.abs(dish.kcal - meal.kcal) <= tk && Math.abs(dish.protein - meal.protein) <= tp;
}

/* Feste Alternativen für eine Mahlzeit (beim Hauptgericht inkl. der anderen Plan-Hauptgerichte) */
function fixedAlternatives(mealId) {
  const m = MEALS[mealId];
  let pool;
  if (m.main) {
    pool = ['burger', 'doener', 'pizza'].filter(x => x !== mealId)
      .map(x => ({ title: MEALS[x].title, desc: MEALS[x].desc, kcal: MEALS[x].kcal, protein: MEALS[x].protein, ing: MEALS[x].ing, fromPlan: true }))
      .concat(ALTS.main);
  } else pool = ALTS[mealId] || [];
  return pool.filter(d => fitsMeal(d, m));
}

/* ===== Supermarkt-Bereiche & Packungsgrößen ===== */
const AREAS = ['Obst', 'Kühlregal', 'Brot', 'Tiefkühl', 'Trockenes', 'Getränke', 'Drogerie'];

/* key -> Bereich + Packung { size, unit (wie im Rezept), name } */
const ING = {
  whey:        { area: 'Drogerie',  pack: { size: 750, unit: 'g', name: 'Dose' } },
  milch:       { area: 'Kühlregal', pack: { size: 1000, unit: 'ml', name: 'Packung', label: '1 L' } },
  banane:      { area: 'Obst' },
  aufback:     { area: 'Brot',      pack: { size: 12, unit: 'Stück', name: 'Packung' } },
  aufschnitt:  { area: 'Kühlregal', pack: { size: 100, unit: 'g', name: 'Packung' } },
  kaese:       { area: 'Kühlregal', pack: { size: 10, unit: 'Scheiben', name: 'Packung' } },
  streifen:    { area: 'Kühlregal', pack: { size: 150, unit: 'g', name: 'Packung' } },
  burgerbr:    { area: 'Brot',      pack: { size: 4, unit: 'Stück', name: 'Packung' } },
  wraps:       { area: 'Brot',      pack: { size: 6, unit: 'Stück', name: 'Packung' } },
  pommes:      { area: 'Tiefkühl',  pack: { size: 750, unit: 'g', name: 'Beutel' } },
  pizza:       { area: 'Tiefkühl',  pack: { size: 1, unit: 'Pizza', name: 'Pizza' } },
  burgersauce: { area: 'Trockenes', pack: { size: 10, unit: 'Portion', name: 'Flasche' } },
  knoblauch:   { area: 'Kühlregal', pack: { size: 10, unit: 'Portion', name: 'Flasche' } },
  pudding:     { area: 'Kühlregal', pack: { size: 1, unit: 'Becher (200 g)', name: 'Becher', label: '200 g' } },
  skyr:        { area: 'Kühlregal', pack: { size: 500, unit: 'g', name: 'Becher' } },
  muesli:      { area: 'Trockenes', pack: { size: 375, unit: 'g', name: 'Packung' } },
  nougat:      { area: 'Trockenes', pack: { size: 20, unit: 'Portion', name: 'Glas' } },
  eistee:      { area: 'Getränke',  pack: { size: 1, unit: 'Portion', name: 'Flasche', label: '1,5 L' } },
  elektrolyt:  { area: 'Drogerie',  pack: { size: 20, unit: 'Portion', name: 'Packung' } },
  sauce:       { area: 'Trockenes', pack: { size: 10, unit: 'Portion', name: 'Flasche' } },
  'Skyr natur':  { area: 'Kühlregal', pack: { size: 450, unit: 'g', name: 'Becher' } },
  'Honig':       { area: 'Trockenes', pack: { size: 40, unit: 'TL', name: 'Glas', alt: { EL: 3 } } },
  'Haferflocken':{ area: 'Trockenes', pack: { size: 500, unit: 'g', name: 'Packung' } },
  'Eier':        { area: 'Kühlregal', pack: { size: 10, unit: 'Stück', name: 'Packung' } },
  'Magerquark':  { area: 'Kühlregal', pack: { size: 500, unit: 'g', name: 'Becher' } },
  'Marmelade':   { area: 'Trockenes', pack: { size: 20, unit: 'EL', name: 'Glas' } },
  'Proteindrink (Kühlregal)': { area: 'Kühlregal', pack: { size: 1, unit: 'Flasche', name: 'Flasche' } },
  'Toastbrot':   { area: 'Brot',      pack: { size: 20, unit: 'Scheiben', name: 'Packung' } },
  'Putenaufschnitt': { area: 'Kühlregal', pack: { size: 100, unit: 'g', name: 'Packung' } },
  'Express-Reis':{ area: 'Trockenes', pack: { size: 250, unit: 'g', name: 'Beutel' } },
  'Nudeln':      { area: 'Trockenes', pack: { size: 500, unit: 'g', name: 'Packung' } },
  'Tomatensauce':{ area: 'Trockenes', pack: { size: 4, unit: 'Portion', name: 'Glas' } },
  'Hüttenkäse':  { area: 'Kühlregal', pack: { size: 200, unit: 'g', name: 'Becher' } },
  'Kochschinken':{ area: 'Kühlregal', pack: { size: 100, unit: 'g', name: 'Packung' } },
  'Proteinriegel': { area: 'Trockenes', pack: { size: 1, unit: 'Stück', name: 'Riegel' } },
  'TK-Beeren':   { area: 'Tiefkühl',  pack: { size: 8, unit: 'Handvoll', name: 'Beutel' } },
  'Apfelsaft':   { area: 'Getränke',  pack: { size: 1, unit: 'L', name: 'Flasche', label: '1 L' } },
  'Multivitaminsaft': { area: 'Getränke', pack: { size: 1, unit: 'L', name: 'Flasche', label: '1 L' } },
  'Sirup':       { area: 'Getränke',  pack: { size: 4, unit: 'Flasche', name: 'Flasche' } },
  'Früchtetee':  { area: 'Getränke',  pack: { size: 7, unit: 'Packung', name: 'Packung' } },
  'Salsa-Sauce': { area: 'Trockenes', pack: { size: 5, unit: 'Portion', name: 'Glas' } },
  'Hähnchen-Gyros (Kühlregal)': { area: 'Kühlregal', pack: { size: 400, unit: 'g', name: 'Packung' } },
  'Tzatziki':    { area: 'Kühlregal', pack: { size: 10, unit: 'EL', name: 'Becher' } },
  'Rinderhack 5 %': { area: 'Kühlregal', pack: { size: 400, unit: 'g', name: 'Packung' } },
  'Chili-Bohnen (Dose)': { area: 'Trockenes', pack: { size: 1, unit: 'Dose', name: 'Dose' } },
  'Kartoffelspalten (TK)': { area: 'Tiefkühl', pack: { size: 750, unit: 'g', name: 'Beutel' } },
  'Kräuterquark':{ area: 'Kühlregal', pack: { size: 250, unit: 'g', name: 'Becher' } },
  'Sweet-Chili-Sauce': { area: 'Trockenes', pack: { size: 10, unit: 'Portion', name: 'Flasche' } },
  'Geflügelwürstchen': { area: 'Kühlregal', pack: { size: 6, unit: 'Stück', name: 'Packung' } },
  'Hot-Dog-Brötchen': { area: 'Brot', pack: { size: 6, unit: 'Stück', name: 'Packung' } },
  'Ketchup':     { area: 'Trockenes', pack: { size: 15, unit: 'Portion', name: 'Flasche' } },
  'TK-Flammkuchen': { area: 'Tiefkühl', pack: { size: 1, unit: 'Stück', name: 'Flammkuchen' } },
  'Erdnussbutter': { area: 'Trockenes', pack: { size: 350, unit: 'g', name: 'Glas' } },
  'Schoko-Reiswaffeln': { area: 'Trockenes', pack: { size: 10, unit: 'Stück', name: 'Packung' } },
  'Cornflakes':  { area: 'Trockenes', pack: { size: 375, unit: 'g', name: 'Packung' } }
};

/* Bereich für unbekannte Zutaten (z. B. aus KI-Ideen) raten */
function guessArea(name) {
  const n = String(name).toLowerCase();
  if (/whey|proteinpulver|elektrolyt|drogerie/.test(n)) return 'Drogerie';
  if (/^tk|tiefkühl|pommes|pizza|frost|wedges|nuggets/.test(n)) return 'Tiefkühl';
  if (/käse|quark|skyr|joghurt|milch|hähnchen|huhn|chicken|pute|schinken|wurst|hack|\beier?\b|sahne|tzatziki|aufschnitt|gyros|frischkäse|mozzarella|feta|butter/.test(n)) return 'Kühlregal';
  if (/brot|brötchen|toast|wrap|tortilla|bagel|baguette|fladen|bun/.test(n)) return 'Brot';
  if (/banane|apfel\b|äpfel|beere|obst|salat|gurke|tomate\b|tomaten\b|kartoffel|zitrone|kiwi|avocado|zwiebel|paprika|mais\b/.test(n)) return 'Obst';
  if (/saft|tee\b|wasser|eistee|cola|sirup|limo/.test(n)) return 'Getränke';
  return 'Trockenes';
}

/* ===== Vorkochen: zusätzliche Zutaten ===== */
Object.assign(ING, {
  'Hähnchenbrustfilet': { area: 'Kühlregal', pack: { size: 400, unit: 'g', name: 'Packung' } },
  'Reis':               { area: 'Trockenes', pack: { size: 1000, unit: 'g', name: 'Packung', label: '1 kg' } },
  'Teriyaki-Sauce':     { area: 'Trockenes', pack: { size: 250, unit: 'ml', name: 'Flasche' } },
  'Passierte Tomaten':  { area: 'Trockenes', pack: { size: 500, unit: 'g', name: 'Packung' } },
  'Parmesan (gerieben)':{ area: 'Kühlregal', pack: { size: 100, unit: 'g', name: 'Beutel' } },
  'Kidneybohnen':       { area: 'Trockenes', pack: { size: 250, unit: 'g', name: 'Dose', label: '250 g Abtropfgewicht' } },
  'Curry-Sauce (Glas)': { area: 'Trockenes', pack: { size: 400, unit: 'ml', name: 'Glas' } },
  'Kartoffeln':         { area: 'Obst',      pack: { size: 1500, unit: 'g', name: 'Netz', label: '1,5 kg' } }
});

/* ===== Vorkochen: 6 eingebaute Meal-Prep-Gerichte (Werte pro Box) =====
   base: Beilage, die parallel läuft (g pro Box) · active: Arbeitsschritte · finish: Portionieren */
const PREP_BASE = {
  reis: { dur: 15, name: 'Reis', text: (g) => `Reis: ${g} g mit ${g * 2} ml Wasser und 1 TL Salz in einen großen Topf, aufkochen, dann zugedeckt 12 Min. leise köcheln. Herd aus, Deckel drauf lassen.` },
  nudeln: { dur: 14, name: 'Nudeln', text: (g) => `Großen Topf Wasser aufsetzen, gut salzen. Wenn es kocht: ${g} g Nudeln rein – 1 Min. kürzer als auf der Packung, dann matschen sie beim Aufwärmen nicht.` },
  kartoffeln: { dur: 22, name: 'Kartoffeln', text: (g) => `${g} g Kartoffeln waschen, in Spalten schneiden, mit 1 EL Öl, Salz und Paprika mischen und bei 200 °C für 20–22 Min. in Airfryer oder Ofen (Mitte einmal schütteln).` }
};
const PREP_DISHES = [
  { id: 'teriyaki', title: 'Chicken-Teriyaki-Reis', desc: 'Hähnchen in Teriyaki-Sauce mit Reis', kcal: 575, protein: 43,
    ing: [['Hähnchenbrustfilet', 150, 'g'], ['Reis', 100, 'g'], ['Teriyaki-Sauce', 30, 'ml']],
    base: { reis: 100 },
    active: [
      { dur: 8, text: (n) => `Hähnchen (${150 * n} g) in Würfel schneiden und in der großen Pfanne mit etwas Öl 6–8 Min. rundum braten, bis innen nichts mehr rosa ist.` },
      { dur: 2, text: (n) => `${30 * n} ml Teriyaki-Sauce dazu und 1–2 Min. einkochen lassen.` }
    ],
    finish: (n) => `Teriyaki-Hähnchen mit Reis auf ${n} ${n === 1 ? 'Box' : 'Boxen'} verteilen.` },
  { id: 'bolognese', title: 'Nudeln Bolognese', desc: 'Mageres Rinderhack, Tomatensauce, Parmesan', kcal: 575, protein: 43,
    ing: [['Nudeln', 90, 'g'], ['Rinderhack 5 %', 125, 'g'], ['Passierte Tomaten', 150, 'g'], ['Parmesan (gerieben)', 10, 'g']],
    base: { nudeln: 90 },
    active: [
      { dur: 7, text: (n) => `${125 * n} g Rinderhack im zweiten Topf ohne Öl krümelig braten (6–7 Min.).` },
      { dur: 10, text: (n) => `${150 * n} g passierte Tomaten, Salz, Pfeffer und Oregano dazu. 10 Min. leise köcheln lassen.` }
    ],
    finish: (n) => `Nudeln abgießen, mit der Bolognese mischen und auf ${n} ${n === 1 ? 'Box' : 'Boxen'} verteilen, je 10 g Parmesan drüber.` },
  { id: 'burrito', title: 'Burrito-Bowl', desc: 'Hähnchen, Reis, Bohnen, Salsa, Käse light', kcal: 550, protein: 47,
    ing: [['Hähnchenbrustfilet', 130, 'g'], ['Reis', 80, 'g'], ['Kidneybohnen', 60, 'g'], ['Salsa-Sauce', 1, 'Portion'], ['kaese', 1, 'Scheiben']],
    base: { reis: 80 },
    active: [
      { dur: 8, text: (n) => `Hähnchen (${130 * n} g) würfeln, mit Paprikapulver und etwas Kreuzkümmel würzen, 6–8 Min. durchbraten.` },
      { dur: 2, text: (n) => `${60 * n} g Kidneybohnen abspülen und 1–2 Min. mit in die Pfanne.` }
    ],
    finish: (n) => `Reis, Hähnchen und Bohnen auf ${n} ${n === 1 ? 'Box' : 'Boxen'} verteilen. Salsa und je 1 Scheibe Käse light obendrauf.` },
  { id: 'gyros', title: 'Gyros mit Reis', desc: 'Hähnchen-Gyros, Reis, Tzatziki separat', kcal: 600, protein: 43,
    ing: [['Hähnchen-Gyros (Kühlregal)', 170, 'g'], ['Reis', 80, 'g'], ['Tzatziki', 3, 'EL']],
    base: { reis: 80 },
    active: [
      { dur: 10, text: (n) => `${170 * n} g Hähnchen-Gyros in der Pfanne 8–10 Min. kräftig braten, bis es überall durch und leicht knusprig ist.` }
    ],
    finish: (n) => `Gyros und Reis auf ${n} ${n === 1 ? 'Box' : 'Boxen'} verteilen. Tzatziki erst beim Essen dazu – nicht mit aufwärmen.` },
  { id: 'curry', title: 'Chicken-Curry mit Reis', desc: 'Mildes Curry aus dem Glas, Hähnchen, Reis', kcal: 565, protein: 42,
    ing: [['Hähnchenbrustfilet', 150, 'g'], ['Reis', 80, 'g'], ['Curry-Sauce (Glas)', 100, 'ml']],
    base: { reis: 80 },
    active: [
      { dur: 8, text: (n) => `Hähnchen (${150 * n} g) würfeln und 6–8 Min. braten.` },
      { dur: 4, text: (n) => `${100 * n} ml Curry-Sauce dazu und 3–4 Min. köcheln.` }
    ],
    finish: (n) => `Curry mit Reis auf ${n} ${n === 1 ? 'Box' : 'Boxen'} verteilen.` },
  { id: 'kartoffel', title: 'Kartoffel-Hähnchen-Box', desc: 'Ofenkartoffeln, Hähnchen, Kräuterquark separat', kcal: 510, protein: 50,
    ing: [['Kartoffeln', 300, 'g'], ['Hähnchenbrustfilet', 150, 'g'], ['Kräuterquark', 100, 'g']],
    base: { kartoffeln: 300 },
    active: [
      { dur: 8, text: (n) => `Hähnchen (${150 * n} g) würfeln, mit Salz und Paprika würzen und 6–8 Min. durchbraten.` }
    ],
    finish: (n) => `Kartoffeln und Hähnchen auf ${n} ${n === 1 ? 'Box' : 'Boxen'} verteilen. Kräuterquark separat in kleine Dosen – kalt dazu essen.` }
];
