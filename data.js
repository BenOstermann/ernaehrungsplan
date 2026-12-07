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

/* ===== "Mag ich nicht": Oberbegriffe, die auch Unterarten treffen ===== */
const DISLIKE_SYN = {
  'hähnchen': ['chicken', 'huhn', 'hühn', 'geflügel'],
  'käse': ['cheese', 'mozzarella', 'parmesan', 'gouda', 'feta', 'emmentaler', 'cheddar'],
  'banane': ['banana'],
  'fisch': ['lachs', 'thunfisch', 'tunfisch', 'garnele', 'shrimp', 'scampi', 'forelle', 'hering', 'makrele', 'kabeljau', 'seelachs', 'sardine', 'surimi'],
  'schwein': ['schinken', 'speck', 'bacon', 'salami'],
  'rind': ['beef'],
  'milch': ['milk'],
  'ei': ['eier']
};

/* ===== Ersatz-Tabelle (offline) =====
   key -> { ref: Bezugsmenge mit Nährwerten, opts: Ersatz für genau diese Menge }
   words: [Suchmuster, Ersatztext] für Titel, Beschreibung und Kochschritte */
const CHICKEN_WORDS = (compound, solo) => [['Hähnchen(?=[-a-zäöü])', compound], ['Chicken(?=[-a-z])', compound], ['Hähnchen', solo], ['Chicken', solo]];
const SUBS = {
  banane: { ref: { n: 1, unit: 'Stück', kcal: 105, protein: 1 }, opts: [
    { name: 'Apfel', ing: [['Apfel', 1, 'Stück']], kcal: 80, protein: 0, words: [['Bananen?', 'Apfel']] },
    { name: '2 Reiswaffeln mit Honig', ing: [['Reiswaffeln', 2, 'Stück'], ['Honig', 1, 'TL']], kcal: 80, protein: 1, words: [['(?:1|eine) Banane(?: in Scheiben)?', '2 Reiswaffeln mit Honig'], ['½ Banane', '1 Reiswaffel'], ['Bananen?', 'Reiswaffeln']] },
    { name: 'Haferflocken', ing: [['Haferflocken', 25, 'g']], kcal: 95, protein: 3, words: [['(?:1|eine) Banane(?: in Scheiben)?', '25 g Haferflocken'], ['Bananen?', 'Haferflocken']] },
    { name: '2 Kiwis', ing: [['Kiwi', 2, 'Stück']], kcal: 85, protein: 2, words: [['(?:1|eine) Banane(?: in Scheiben)?', '2 Kiwis'], ['Bananen?', 'Kiwi']] }
  ] },
  kaese: { ref: { n: 1, unit: 'Scheiben', kcal: 50, protein: 6 }, opts: [
    { name: 'Frischkäse light', ing: [['Frischkäse light', 20, 'g']], kcal: 35, protein: 2, words: [['Käse light', 'Frischkäse light']] },
    { name: 'Mozzarella light', ing: [['Mozzarella light', 25, 'g']], kcal: 40, protein: 5, words: [['Scheiben? Käse light', 'Mozzarella light'], ['Käse light', 'Mozzarella light'], ['Käse', 'Mozzarella']] },
    { name: 'Kräuterquark', ing: [['Kräuterquark', 30, 'g']], kcal: 35, protein: 3, words: [['(\\d+) Scheiben? Käse light', (m, n) => `${n * 30} g Kräuterquark`], ['Käse light', 'Kräuterquark'], ['Mac & Cheese', 'Quark-Nudeln'], ['Käse', 'Quark']] },
    { name: 'Putenaufschnitt', ing: [['Putenaufschnitt', 25, 'g']], kcal: 27, protein: 5, words: [['(\\d+) Scheiben? Käse light', (m, n) => `${n * 25} g Putenaufschnitt`], ['Käse light', 'Putenaufschnitt'], ['Käse', 'Pute']] }
  ] },
  aufschnitt: { ref: { n: 100, unit: 'g', kcal: 105, protein: 21 }, opts: [
    { name: 'Putenaufschnitt', ing: [['Putenaufschnitt', 100, 'g']], kcal: 105, protein: 21, words: [['Hähnchenbrust-Aufschnitt', 'Putenaufschnitt'], ['Hähnchen-Aufschnitt', 'Putenaufschnitt'], ...CHICKEN_WORDS('Puten', 'Pute')] },
    { name: 'Kochschinken', ing: [['Kochschinken', 100, 'g']], kcal: 110, protein: 19, words: [['Hähnchenbrust-Aufschnitt', 'Kochschinken'], ['Hähnchen-Aufschnitt', 'Kochschinken'], ...CHICKEN_WORDS('Schinken', 'Schinken')] },
    { name: 'Hüttenkäse', ing: [['Hüttenkäse', 150, 'g']], kcal: 150, protein: 18, words: [['\\d+ g Hähnchenbrust-Aufschnitt', '150 g Hüttenkäse'], ['Hähnchenbrust-Aufschnitt', 'Hüttenkäse'], ...CHICKEN_WORDS('Hüttenkäse', 'Hüttenkäse')] }
  ] },
  streifen: { ref: { n: 150, unit: 'g', kcal: 165, protein: 33 }, opts: [
    { name: 'Putenstreifen', ing: [['Putenstreifen gegart', 150, 'g']], kcal: 160, protein: 33, words: [['Hähnchenbrust-Streifen', 'Putenstreifen'], ...CHICKEN_WORDS('Puten', 'Pute')] },
    { name: 'Rinderhack 5 %', ing: [['Rinderhack 5 %', 150, 'g']], kcal: 180, protein: 31, words: [['Hähnchenstreifen', 'Rinderhack'], ['Hähnchenbrust-Streifen', 'Rinderhack'], ...CHICKEN_WORDS('Hack', 'Hack')] },
    { name: 'Kochschinken-Würfel', ing: [['Kochschinken', 150, 'g']], kcal: 165, protein: 28, words: [['Hähnchenstreifen', 'Schinkenwürfel'], ...CHICKEN_WORDS('Schinken', 'Schinken')] }
  ] },
  'Hähnchenbrustfilet': { ref: { n: 150, unit: 'g', kcal: 165, protein: 35 }, opts: [
    { name: 'Putenbrustfilet', ing: [['Putenbrustfilet', 150, 'g']], kcal: 160, protein: 35, words: CHICKEN_WORDS('Puten', 'Pute') },
    { name: 'Rinderhack 5 %', ing: [['Rinderhack 5 %', 150, 'g']], kcal: 180, protein: 31, words: [['in Würfel schneiden und ', ''], ['würfeln, ', ''], ['würfeln und ', ''], ...CHICKEN_WORDS('Hack', 'Hack')] }
  ] },
  'Hähnchen-Gyros (Kühlregal)': { ref: { n: 150, unit: 'g', kcal: 210, protein: 30 }, opts: [
    { name: 'Puten-Gyros', ing: [['Puten-Gyros (Kühlregal)', 150, 'g']], kcal: 200, protein: 30, words: CHICKEN_WORDS('Puten', 'Pute') },
    { name: 'Schweine-Gyros', ing: [['Schweine-Gyros (Kühlregal)', 150, 'g']], kcal: 240, protein: 29, words: CHICKEN_WORDS('Schweine', 'Schwein') }
  ] },
  whey: { ref: { n: 30, unit: 'g', kcal: 120, protein: 24 }, opts: [
    { name: 'Proteinpulver Vanille', ing: [['Proteinpulver Vanille', 30, 'g']], kcal: 120, protein: 24, words: [['Schoko-Whey', 'Vanille-Whey'], ['Schoko-Shake', 'Vanille-Shake'], ['Kakao-Shake', 'Vanille-Shake']] },
    { name: 'Skyr natur', ing: [['Skyr natur', 200, 'g']], kcal: 125, protein: 22, words: [['\\d+ g (Schoko-)?Whey', '200 g Skyr'], ['Schoko-Shake', 'Skyr-Shake'], ['Whey', 'Skyr']] }
  ] },
  milch: { ref: { n: 300, unit: 'ml', kcal: 140, protein: 10 }, opts: [
    { name: 'Sojadrink', ing: [['Sojadrink', 300, 'ml']], kcal: 120, protein: 10, words: [['Milch 1,5 %', 'Sojadrink'], ['Milch', 'Sojadrink']] },
    { name: 'Laktosefreie Milch', ing: [['Laktosefreie Milch 1,5 %', 300, 'ml']], kcal: 140, protein: 10, words: [['Milch 1,5 %', 'laktosefreie Milch']] },
    { name: 'Haferdrink', ing: [['Haferdrink', 300, 'ml']], kcal: 130, protein: 2, words: [['Milch 1,5 %', 'Haferdrink'], ['Milch', 'Haferdrink']] }
  ] },
  aufback: { ref: { n: 1, unit: 'Stück', kcal: 140, protein: 5 }, opts: [
    { name: 'Toastbrot', ing: [['Toastbrot', 2, 'Scheiben']], kcal: 130, protein: 4, words: [['(\\d+) Aufbackbrötchen', (m, n) => `${n * 2} Scheiben Toast`], ['Aufbackbrötchen', 'Toast'], ['Brötchen', 'Toast']] },
    { name: 'Tortilla-Wrap', ing: [['wraps', 1, 'Stück']], kcal: 160, protein: 5, words: [['(\\d+) Aufbackbrötchen', (m, n) => `${n} ${n > 1 ? 'Wraps' : 'Wrap'}`], ['Aufbackbrötchen', 'Wrap'], ['Brötchen', 'Wrap']] }
  ] },
  burgerbr: { ref: { n: 1, unit: 'Stück', kcal: 160, protein: 6 }, opts: [
    { name: 'Aufbackbrötchen', ing: [['aufback', 1, 'Stück']], kcal: 140, protein: 5, words: [['Burger-Brötchen', 'Aufbackbrötchen']] },
    { name: 'Toastbrot', ing: [['Toastbrot', 2, 'Scheiben']], kcal: 130, protein: 4, words: [['Burger-Brötchen', '2 Scheiben Toast']] }
  ] },
  wraps: { ref: { n: 1, unit: 'Stück', kcal: 160, protein: 5 }, opts: [
    { name: 'Pita-Brot', ing: [['Pita-Brot', 1, 'Stück']], kcal: 165, protein: 6, words: [['Wraps', 'Pitas'], ['Wrap', 'Pita']] },
    { name: 'Aufbackbrötchen', ing: [['aufback', 1, 'Stück']], kcal: 140, protein: 5, words: [['Wraps', 'Brötchen'], ['Wrap', 'Brötchen']] }
  ] },
  pommes: { ref: { n: 100, unit: 'g', kcal: 150, protein: 2 }, opts: [
    { name: 'Kartoffelspalten', ing: [['Kartoffelspalten (TK)', 120, 'g']], kcal: 145, protein: 2, words: [['TK-Pommes', 'Kartoffelspalten'], ['Pommes', 'Kartoffelspalten']] },
    { name: 'Express-Reis', ing: [['Express-Reis', 100, 'g']], kcal: 160, protein: 3, words: [['\\d+ g TK-Pommes 12 Min. Airfryer, letzte 3 Min. ', 'Express-Reis 2 Min. Mikrowelle, '], ['TK-Pommes', 'Express-Reis'], ['Pommes', 'Reis']] }
  ] },
  pizza: { ref: { n: 0.5, unit: 'Pizza', kcal: 400, protein: 15 }, opts: [
    { name: 'Flammkuchen', ing: [['TK-Flammkuchen', 0.5, 'Stück']], kcal: 370, protein: 12, words: [['Halbe TK-Pizza', 'Halber TK-Flammkuchen'], ['Halbe Pizza', 'Halber Flammkuchen'], ['TK-Pizza', 'TK-Flammkuchen'], ['Pizza', 'Flammkuchen']] },
    { name: 'Ofen-Wraps', ing: [['wraps', 2, 'Stück'], ['Tomatensauce', 1, 'Portion']], kcal: 370, protein: 11, words: [['Halbe TK-Pizza', '2 Wraps mit Tomatensauce'], ['Halbe Pizza', 'Ofen-Wraps'], ['Pizza', 'Wrap']] }
  ] },
  burgersauce: { ref: { n: 1, unit: 'Portion', kcal: 60, protein: 0 }, opts: [
    { name: 'Ketchup', ing: [['Ketchup', 1, 'Portion']], kcal: 25, protein: 0, words: [['Burgersauce', 'Ketchup']] },
    { name: 'Sweet-Chili-Sauce', ing: [['Sweet-Chili-Sauce', 1, 'Portion']], kcal: 40, protein: 0, words: [['Burgersauce', 'Sweet-Chili-Sauce']] }
  ] },
  knoblauch: { ref: { n: 1, unit: 'Portion', kcal: 70, protein: 0 }, opts: [
    { name: 'Kräuterquark', ing: [['Kräuterquark', 40, 'g']], kcal: 50, protein: 4, words: [['Knoblauchsauce', 'Kräuterquark']] },
    { name: 'Salsa-Sauce', ing: [['Salsa-Sauce', 1, 'Portion']], kcal: 20, protein: 0, words: [['Knoblauchsauce', 'Salsa']] }
  ] },
  sauce: { ref: { n: 1, unit: 'Portion', kcal: 40, protein: 0 }, opts: [
    { name: 'Ketchup', ing: [['Ketchup', 1, 'Portion']], kcal: 25, protein: 0, words: [['Sauce', 'Ketchup']] },
    { name: 'Senf', ing: [['Senf', 1, 'Portion']], kcal: 10, protein: 1, words: [['Sauce', 'Senf']] }
  ] },
  pudding: { ref: { n: 1, unit: 'Becher (200 g)', kcal: 150, protein: 20 }, opts: [
    { name: 'Skyr natur mit Honig', ing: [['Skyr natur', 200, 'g'], ['Honig', 1, 'TL']], kcal: 145, protein: 22, words: [['200 g Proteinpudding', '200 g Skyr mit 1 TL Honig'], ['1 Proteinpudding', '200 g Skyr'], ['Proteinpudding', 'Skyr mit Honig'], ['Pudding', 'Skyr']] },
    { name: 'Proteinriegel', ing: [['Proteinriegel', 1, 'Stück']], kcal: 175, protein: 20, words: [['200 g Proteinpudding', '1 Proteinriegel'], ['Proteinpudding', 'Proteinriegel'], ['Pudding', 'Riegel']] },
    { name: 'Magerquark mit Beeren', ing: [['Magerquark', 150, 'g'], ['TK-Beeren', 1, 'Handvoll']], kcal: 130, protein: 19, words: [['200 g Proteinpudding', '150 g Magerquark mit Beeren'], ['Proteinpudding', 'Quark mit Beeren'], ['Pudding', 'Quark']] }
  ] },
  skyr: { ref: { n: 200, unit: 'g', kcal: 160, protein: 20 }, opts: [
    { name: 'Magerquark mit Süßstoff', ing: [['Magerquark', 200, 'g'], ['Süßstoff', 1, 'Spritzer']], kcal: 140, protein: 24, words: [['Skyr Vanille', 'Magerquark mit Süßstoff'], ['Skyr', 'Quark']] },
    { name: 'Proteinpudding', ing: [['pudding', 1, 'Becher (200 g)']], kcal: 150, protein: 20, words: [['200 g Skyr Vanille', '1 Proteinpudding'], ['Skyr', 'Pudding']] }
  ] },
  'Skyr natur': { ref: { n: 200, unit: 'g', kcal: 125, protein: 22 }, opts: [
    { name: 'Magerquark', ing: [['Magerquark', 200, 'g']], kcal: 135, protein: 24, words: [['Skyr natur', 'Magerquark'], ['Skyr', 'Quark']] }
  ] },
  muesli: { ref: { n: 20, unit: 'g', kcal: 85, protein: 2 }, opts: [
    { name: 'Cornflakes', ing: [['Cornflakes', 20, 'g']], kcal: 75, protein: 2, words: [['Schokomüsli', 'Cornflakes'], ['Müsli', 'Cornflakes']] },
    { name: 'Haferflocken', ing: [['Haferflocken', 20, 'g']], kcal: 75, protein: 3, words: [['Schokomüsli', 'Haferflocken'], ['Müsli', 'Haferflocken']] }
  ] },
  nougat: { ref: { n: 1, unit: 'Portion', kcal: 60, protein: 1 }, opts: [
    { name: 'Honig', ing: [['Honig', 1, 'EL']], kcal: 60, protein: 0, words: [['Nuss-Nougat-Creme', 'Honig'], ['Nuss-Nougat', 'Honig']] },
    { name: 'Marmelade', ing: [['Marmelade', 1, 'EL']], kcal: 40, protein: 0, words: [['Nuss-Nougat-Creme', 'Marmelade'], ['Nuss-Nougat', 'Marmeladen']] },
    { name: 'Erdnussbutter', ing: [['Erdnussbutter', 10, 'g']], kcal: 60, protein: 3, words: [['Nuss-Nougat-Creme', 'Erdnussbutter'], ['Nuss-Nougat', 'Erdnussbutter']] }
  ] },
  eistee: { ref: { n: 1, unit: 'Portion', kcal: 130, protein: 0 }, opts: [
    { name: 'Apfelschorle still', ing: [['Apfelsaft', 0.4, 'L']], kcal: 150, protein: 0, words: [['Verdünnter Eistee', 'Apfelschorle still'], ['Eistee verdünnt', 'Apfelschorle still'], ['Eistee', 'Apfelschorle']] },
    { name: 'Sirup-Wasser', ing: [['Sirup', 1, 'Flasche']], kcal: 140, protein: 0, words: [['Verdünnter Eistee', 'Sirup-Wasser'], ['Eistee verdünnt', 'Sirup-Wasser'], ['Eistee', 'Sirup-Wasser']] }
  ] },
  elektrolyt: { ref: { n: 1, unit: 'Portion', kcal: 0, protein: 0 }, opts: [
    { name: 'Wasser mit Prise Salz und Zitrone', ing: [['Zitronensaft', 1, 'Portion']], kcal: 5, protein: 0, words: [['Elektrolyt-Wasser', 'Wasser mit Prise Salz + Zitrone'], ['Elektrolyten', 'Prise Salz und Zitrone']] }
  ] },
  'Reis': { ref: { n: 100, unit: 'g', kcal: 350, protein: 7 }, opts: [
    { name: 'Nudeln', ing: [['Nudeln', 100, 'g']], kcal: 355, protein: 12, words: [['Reis', 'Nudeln']] },
    { name: 'Kartoffeln', ing: [['Kartoffeln', 450, 'g']], kcal: 345, protein: 9, words: [['Reis', 'Kartoffeln']] }
  ] },
  'Express-Reis': { ref: { n: 125, unit: 'g', kcal: 200, protein: 4 }, opts: [
    { name: 'Nudeln', ing: [['Nudeln', 55, 'g']], kcal: 195, protein: 7, words: [['Express-Reis', 'Nudeln'], ['Reis', 'Nudeln']] }
  ] },
  'Nudeln': { ref: { n: 90, unit: 'g', kcal: 320, protein: 11 }, opts: [
    { name: 'Reis', ing: [['Reis', 90, 'g']], kcal: 315, protein: 6, words: [['Nudeln', 'Reis']] },
    { name: 'Kartoffeln', ing: [['Kartoffeln', 400, 'g']], kcal: 305, protein: 8, words: [['Nudeln', 'Kartoffeln']] }
  ] },
  'Kartoffeln': { ref: { n: 300, unit: 'g', kcal: 230, protein: 6 }, opts: [
    { name: 'Reis', ing: [['Reis', 65, 'g']], kcal: 230, protein: 5, words: [['Ofenkartoffeln', 'Reis'], ['Kartoffel', 'Reis']] }
  ] },
  'Rinderhack 5 %': { ref: { n: 125, unit: 'g', kcal: 150, protein: 26 }, opts: [
    { name: 'Putenhack', ing: [['Putenhack', 125, 'g']], kcal: 140, protein: 27, words: [['Rinderhack', 'Putenhack']] }
  ] },
  'Parmesan (gerieben)': { ref: { n: 10, unit: 'g', kcal: 40, protein: 4 }, opts: [
    { name: 'ohne Parmesan, dafür mehr Hack', ing: [['Rinderhack 5 %', 20, 'g']], kcal: 25, protein: 4, words: [[', je 10 g Parmesan drüber', ''], [', Parmesan', '']] }
  ] },
  'Kidneybohnen': { ref: { n: 60, unit: 'g', kcal: 60, protein: 4 }, opts: [
    { name: 'Mais', ing: [['Mais (Dose)', 60, 'g']], kcal: 50, protein: 2, words: [['Kidneybohnen', 'Mais'], ['Bohnen', 'Mais']] }
  ] },
  'Kräuterquark': { ref: { n: 100, unit: 'g', kcal: 120, protein: 10 }, opts: [
    { name: 'Tzatziki', ing: [['Tzatziki', 4, 'EL']], kcal: 95, protein: 3, words: [['Kräuterquark', 'Tzatziki']] }
  ] },
  'Tzatziki': { ref: { n: 3, unit: 'EL', kcal: 70, protein: 2 }, opts: [
    { name: 'Kräuterquark', ing: [['Kräuterquark', 50, 'g']], kcal: 60, protein: 5, words: [['Tzatziki', 'Kräuterquark']] }
  ] },
  'Magerquark': { ref: { n: 150, unit: 'g', kcal: 100, protein: 18 }, opts: [
    { name: 'Skyr natur', ing: [['Skyr natur', 150, 'g']], kcal: 95, protein: 17, words: [['Magerquark', 'Skyr natur'], ['Quark', 'Skyr']] }
  ] },
  'Hüttenkäse': { ref: { n: 150, unit: 'g', kcal: 150, protein: 18 }, opts: [
    { name: 'Magerquark', ing: [['Magerquark', 150, 'g']], kcal: 100, protein: 18, words: [['Hüttenkäse', 'Magerquark']] }
  ] },
  'Kochschinken': { ref: { n: 50, unit: 'g', kcal: 55, protein: 9 }, opts: [
    { name: 'Putenaufschnitt', ing: [['Putenaufschnitt', 50, 'g']], kcal: 52, protein: 10, words: [['Kochschinken', 'Putenaufschnitt'], ['Schinken', 'Puten']] }
  ] },
  'Putenaufschnitt': { ref: { n: 100, unit: 'g', kcal: 105, protein: 21 }, opts: [
    { name: 'Kochschinken', ing: [['Kochschinken', 100, 'g']], kcal: 110, protein: 19, words: [['Putenaufschnitt', 'Kochschinken'], ['Puten', 'Schinken']] }
  ] },
  'Honig': { ref: { n: 1, unit: 'TL', kcal: 20, protein: 0 }, opts: [
    { name: 'Süßstoff', ing: [['Süßstoff', 1, 'Spritzer']], kcal: 0, protein: 0, words: [['Honig', 'Süßstoff']] },
    { name: 'Marmelade', ing: [['Marmelade', 1, 'TL']], kcal: 15, protein: 0, words: [['Honig', 'Marmelade']] }
  ] },
  'Toastbrot': { ref: { n: 1, unit: 'Scheiben', kcal: 65, protein: 2 }, opts: [
    { name: 'Aufbackbrötchen', ing: [['aufback', 0.5, 'Stück']], kcal: 70, protein: 3, words: [['Toasts?', 'Brötchen'], ['Toast', 'Brötchen']] }
  ] },
  'TK-Beeren': { ref: { n: 1, unit: 'Handvoll', kcal: 40, protein: 1 }, opts: [
    { name: 'Apfel', ing: [['Apfel', 0.5, 'Stück']], kcal: 40, protein: 0, words: [['(?:eine )?Handvoll (TK-)?Beeren', 'ein halber Apfel'], ['Beeren', 'Apfel']] }
  ] }
};

Object.assign(ING, {
  'Apfel': { area: 'Obst', pack: { size: 1, unit: 'Stück', name: 'Stück' } },
  'Kiwi': { area: 'Obst', pack: { size: 1, unit: 'Stück', name: 'Stück' } },
  'Reiswaffeln': { area: 'Trockenes', pack: { size: 16, unit: 'Stück', name: 'Packung' } },
  'Frischkäse light': { area: 'Kühlregal', pack: { size: 200, unit: 'g', name: 'Packung' } },
  'Mozzarella light': { area: 'Kühlregal', pack: { size: 125, unit: 'g', name: 'Packung' } },
  'Putenstreifen gegart': { area: 'Kühlregal', pack: { size: 150, unit: 'g', name: 'Packung' } },
  'Putenbrustfilet': { area: 'Kühlregal', pack: { size: 400, unit: 'g', name: 'Packung' } },
  'Puten-Gyros (Kühlregal)': { area: 'Kühlregal', pack: { size: 400, unit: 'g', name: 'Packung' } },
  'Schweine-Gyros (Kühlregal)': { area: 'Kühlregal', pack: { size: 400, unit: 'g', name: 'Packung' } },
  'Putenhack': { area: 'Kühlregal', pack: { size: 400, unit: 'g', name: 'Packung' } },
  'Proteinpulver Vanille': { area: 'Drogerie', pack: { size: 750, unit: 'g', name: 'Dose' } },
  'Sojadrink': { area: 'Getränke', pack: { size: 1000, unit: 'ml', name: 'Packung', label: '1 L' } },
  'Laktosefreie Milch 1,5 %': { area: 'Kühlregal', pack: { size: 1000, unit: 'ml', name: 'Packung', label: '1 L' } },
  'Haferdrink': { area: 'Getränke', pack: { size: 1000, unit: 'ml', name: 'Packung', label: '1 L' } },
  'Pita-Brot': { area: 'Brot', pack: { size: 4, unit: 'Stück', name: 'Packung' } },
  'Senf': { area: 'Trockenes', pack: { size: 20, unit: 'Portion', name: 'Tube' } },
  'Süßstoff': { area: 'Trockenes' },
  'Zitronensaft': { area: 'Trockenes', pack: { size: 20, unit: 'Portion', name: 'Flasche' } },
  'Mais (Dose)': { area: 'Trockenes', pack: { size: 285, unit: 'g', name: 'Dose' } }
});
