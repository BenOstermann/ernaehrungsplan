/* Ernährungsplan-Begleiter – App-Logik (Design 2.0) */
'use strict';

const APP_VERSION = '2.1.0';

/* ================= Speicher ================= */
const STORE_KEY = 'ep-state-v1';
const defaultState = () => ({
  days: {},          // 'YYYY-MM-DD' -> { eaten:{id:{kcal,protein}}, swap:{id:dish}, dayIdx, bad }
  override: null,    // { date, dayIdx }
  have: {},          // dayIdx -> { date, items:{} }   ("Was brauch ich heute")
  shopDays: [0, 1, 2, 3, 4, 5, 6],
  shopHave: {},      // Zutat -> true  (bleibt beim Tageswechsel erhalten)
  settings: { apiKey: '', model: 'auto', workingModel: '' },
  dislikes: ['Fisch'],
  favorites: [],
  weekSwaps: {},     // dayIdx -> { mealId: dish }
  bank: { archived: [], cheats: [] },
  prep: null,        // { active, plan:[{di,date,dish,box,storage}], dishes:[...], done:{}, cookDate }
  subs: {},          // Zutat -> { term, opt (Index) | 'ai', ai, keep }   ("Mag ich nicht"-Ersatz)
  dishSubs: {}       // mealId -> { term, alt, dish, keep }               (ganzes Gericht ersetzt)
});
let state = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') {
      const d = defaultState();
      const st = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, bank: { ...d.bank, ...(s.bank || {}) } };
      Object.values(st.days).forEach(r => Object.keys(r.swap || {}).forEach(k => { const w = r.swap[k]; if (w && !w.title) w.title = w.label || 'Ersatz'; }));
      if (!Array.isArray(st.shopDays) || !st.shopDays.length) st.shopDays = d.shopDays;
      if (!st.shopHave || typeof st.shopHave !== 'object') st.shopHave = {};
      if (!st.subs || typeof st.subs !== 'object') st.subs = {};
      if (!st.dishSubs || typeof st.dishSubs !== 'object') st.dishSubs = {};
      return st;
    }
  } catch (e) { /* ignorieren */ }
  return defaultState();
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('Speichern nicht möglich'); }
}

/* ================= Helfer ================= */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const BURGER_GOAL = 800;
const BANK_MAX_PER_DAY = 300;

function todayISO(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function addDays(iso, k) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + k); return todayISO(d); }
function realDayIdx(d = new Date()) { return (d.getDay() + 6) % 7; }
function shortDate(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }); }
function dayMonth(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }); }
function currentDayIdx() {
  const o = state.override;
  if (o && o.date === todayISO()) return o.dayIdx;
  return realDayIdx();
}
function dayRecord(date = todayISO()) {
  if (!state.days[date]) state.days[date] = { eaten: {}, swap: {}, dayIdx: currentDayIdx() };
  const r = state.days[date];
  r.eaten = r.eaten || {}; r.swap = r.swap || {};
  return r;
}
function mealTimeLabel(m) { return m.time === 'Tag' ? 'über den Tag' : m.time + ' Uhr'; }
const PLURAL = { Portion: 'Portionen', Scheibe: 'Scheiben', Flasche: 'Flaschen', Packung: 'Packungen', Dose: 'Dosen', Pizza: 'Pizzen', Glas: 'Gläser', Netz: 'Netze', Box: 'Boxen', Beutel: 'Beutel', Becher: 'Becher' };
const plural = (w, n) => (n > 1 && PLURAL[w]) ? PLURAL[w] : w;
function fmtQty(n, unit) {
  const num = Number.isInteger(n) ? String(n) : (n === 0.5 ? '½' : String(Math.round(n * 10) / 10).replace('.', ','));
  return `${num} ${plural(unit, n)}`.trim();
}
function pct(a, b) { if (!b) return a ? '+' : '±0 %'; const p = Math.round((a - b) / b * 100); return (p > 0 ? '+' : p < 0 ? '−' : '±') + Math.abs(p) + ' %'; }

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function haptic(ms = 10) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* */ } }

/* ================= Gerichte, Tausch, Vorkochen ================= */
function cleanDish(d, src) {
  const o = {
    title: String(d.title || 'Gericht').slice(0, 80),
    desc: d.desc || '',
    kcal: Math.round(Number(d.kcal) || 0),
    protein: Math.round(Number(d.protein) || 0),
    ing: Array.isArray(d.ing) ? d.ing : null,
    steps: d.steps || '',
    src: d.src || src || 'fix'
  };
  if (d.prepId) o.prepId = d.prepId;
  if (d.dur) o.dur = d.dur;
  if (d.slot) o.slot = d.slot;
  return o;
}
function planDish(mealId) { const m = MEALS[mealId]; return cleanDish({ title: m.title, desc: m.desc, kcal: m.kcal, protein: m.protein, ing: m.ing, src: 'plan' }); }

function prepActive() { return !!(state.prep && state.prep.active); }
function prepEntryFor(di) { return prepActive() ? state.prep.plan.find(p => p.di === di) : null; }

/* Welches Gericht gilt? heute-Tausch > Vorkochen (Hauptgericht) > dauerhafter Tausch > Plan */
function effectiveDish(mealId, dayIdx, rec) {
  const clean = (x) => { const a = adaptDish(x); return dislikeHit(a) ? null : a; };
  let a;
  if (rec && rec.swap && rec.swap[mealId] && (a = clean(rec.swap[mealId]))) return { ...a, scope: 'today' };
  if (MEALS[mealId].main) {
    const p = prepEntryFor(dayIdx);
    if (p && (a = clean(state.prep.dishes[p.dish]))) return { ...a, scope: 'prep', box: p.box };
  }
  const w = state.weekSwaps[dayIdx];
  if (w && w[mealId] && (a = clean(w[mealId]))) return { ...a, scope: 'week' };
  return planEffective(mealId);
}
/* Plan-Gericht nach "Mag ich nicht": null = unverändert */
function planEffective(mealId) {
  const raw = planDish(mealId);
  const a = adaptDish(raw);
  const hit = dislikeHit(a);
  const ds = state.dishSubs[mealId];
  if (!hit && ds && ds.keep && ds.dish) return { ...adaptDish(ds.dish), scope: 'dsub', term: ds.term };
  if (!hit) return a === raw ? null : { ...a, scope: 'sub' };
  if (ds && ds.dish) { const b = adaptDish(ds.dish); if (!dislikeHit(b)) return { ...b, scope: 'dsub', term: ds.term }; }
  return { ...a, scope: 'hit', hit };
}
function mealValues(id, rec, date, dayIdx) {
  const e = rec.eaten[id];
  if (date !== todayISO() && e && typeof e === 'object') return { kcal: e.kcal, protein: e.protein };
  const d = effectiveDish(id, dayIdx, rec);
  if (d) return { kcal: d.kcal, protein: d.protein };
  return { kcal: MEALS[id].kcal, protein: MEALS[id].protein };
}
function dayTotals(date = todayISO()) {
  const isToday = date === todayISO();
  const rec = isToday ? dayRecord() : (state.days[date] || { eaten: {}, swap: {} });
  rec.eaten = rec.eaten || {}; rec.swap = rec.swap || {};
  const di = isToday ? currentDayIdx() : (rec.dayIdx ?? 0);
  const ids = planForDay(di);
  let kcal = 0, protein = 0, pk = 0, pp = 0, n = 0;
  ids.forEach(id => {
    const v = mealValues(id, rec, date, di);
    pk += v.kcal; pp += v.protein;
    if (rec.eaten[id]) {
      kcal += v.kcal; protein += v.protein; n++;
      if (isToday) rec.eaten[id] = { kcal: v.kcal, protein: v.protein };
    }
  });
  return { kcal, protein, planKcal: pk, planProt: pp, eatenCount: n, count: ids.length };
}

function applyDish(mealId, dish, scope) {
  const rec = dayRecord();
  const di = currentDayIdx();
  const d = cleanDish(dish._raw || dish);
  if (scope === 'week') {
    if (!state.weekSwaps[di]) state.weekSwaps[di] = {};
    state.weekSwaps[di][mealId] = d;
    delete rec.swap[mealId];
  } else rec.swap[mealId] = d;
  save();
  toast(scope === 'week' ? `${d.title} – jeden ${DAYS[di]}` : `${d.title} – für heute`);
}
function restoreOriginal(mealId) {
  const rec = dayRecord();
  const di = currentDayIdx();
  delete rec.swap[mealId];
  if (state.weekSwaps[di]) { delete state.weekSwaps[di][mealId]; if (!Object.keys(state.weekSwaps[di]).length) delete state.weekSwaps[di]; }
  save();
  toast('Original wiederhergestellt');
}

const favKey = (t) => String(t || '').trim().toLowerCase();
function favIndex(title) { const k = favKey(title); return state.favorites.findIndex(f => favKey(f.title) === k || favKey(adaptDish(f).title) === k); }
function isFav(title) { return favIndex(title) >= 0; }
function toggleFav(dish, slot) {
  if (!dish) return;
  const i = favIndex(dish.title);
  if (i >= 0) { state.favorites.splice(i, 1); toast('Aus „Meine Gerichte“ entfernt'); }
  else { state.favorites.unshift({ ...cleanDish(dish), src: 'fav', slot: slot || dish.slot || '' }); toast('In „Meine Gerichte“ gespeichert'); }
  save(); haptic();
}

/* "Mag ich nicht" */
function stem(t) { t = String(t).trim().toLowerCase(); return t.length > 4 ? t.replace(/(en|n|e|s)$/, '') : t; }
const escRx = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const termCache = {};
/* Ein Begriff trifft auch Mehrzahl, Wortteile (Paprika → Paprikasauce) und Unterarten (Käse → Mozzarella) */
function termTests(term) {
  const key = String(term).trim().toLowerCase();
  if (termCache[key]) return termCache[key];
  const s = stem(key);
  const words = [...new Set([s, ...(DISLIKE_SYN[key] || DISLIKE_SYN[s] || [])])].filter(Boolean);
  return (termCache[key] = words.map(w => w.length <= 3
    ? new RegExp(`(^|[^a-zäöüß])${escRx(w)}(er|ern|s|n)?([^a-zäöüß]|$)`)
    : new RegExp(escRx(w))));
}
function textHit(text) {
  const t = String(text || '').toLowerCase();
  return state.dislikes.find(term => term.trim() && termTests(term).some(rx => rx.test(t))) || null;
}
function dishText(d) {
  const ing = (d.ing || []).map(i => Array.isArray(i) ? ingName(i[0]) : '').join(' ');
  return `${d.title} ${d.desc || ''} ${ing} ${d.steps || ''}`;
}
function dislikeHit(d) { return d ? textHit(dishText(d)) : null; }

/* ================= "Mag ich nicht": automatischer Ersatz ================= */
const subKeyCache = {};
function subTableKey(key) {
  if (SUBS[key]) return key;
  if (key in subKeyCache) return subKeyCache[key];
  const w = (x) => stem(String(x).toLowerCase().split(/[\s(,]/)[0]);
  const nm = w(ingName(key));
  return (subKeyCache[key] = Object.keys(SUBS).find(k => w(ingName(k)) === nm) || null);
}
function subRef(k) { return SUBS[k] ? SUBS[k].ref : null; }
function subOption(k, s = state.subs[k]) {
  if (!s) return null;
  if (s.opt === 'ai') return s.ai || null;
  return SUBS[k] && SUBS[k].opts[s.opt] || null;
}
function optionText(o) {
  return [o.name, ...(o.ing || []).map(i => ingName(i[0])), ...(o.words || []).map(w => typeof w[1] === 'string' ? w[1] : '')].join(' ');
}
const optionClean = (o) => !textHit(optionText(o));
function roundAmt(x, unit) {
  if (/^(g|ml)$/.test(unit)) return Math.max(5, Math.round(x / 5) * 5);
  if (unit === 'L') return Math.round(x * 10) / 10;
  return Math.max(0.5, Math.round(x * 2) / 2);
}
function applyWords(t, words) {
  if (!t) return t;
  words.forEach(([pat, r, fl]) => {
    t = t.replace(new RegExp(pat, fl || 'g'), typeof r === 'function' ? (...a) => r(a[0], Number(a[1])) : r);
  });
  return t;
}
/* Gericht mit allen aktiven Ersetzungen (Zutaten, Mengen, Text, kcal, Protein) */
function adaptDish(d) {
  if (!d || !Array.isArray(d.ing) || !Object.keys(state.subs).length) return d;
  let kcal = d.kcal, protein = d.protein, changed = false;
  const ing = [], words = [], generic = [], subbed = [];
  d.ing.forEach(it => {
    const [k, n, u] = it;
    const tk = subTableKey(k);
    const s = tk && state.subs[tk];
    const o = s && subOption(tk, s);
    const ref = tk && subRef(tk);
    if (!o || !ref) { ing.push(it); return; }
    changed = true; subbed.push(tk);
    if (n == null) {
      o.ing.forEach(([k2, n2, u2]) => ing.push([k2, null, fmtQty(n2, u2)]));
    } else {
      const f = n / ref.n;
      o.ing.forEach(([k2, n2, u2]) => ing.push([k2, roundAmt(n2 * f, u2), u2]));
      kcal += (o.kcal - ref.kcal) * f; protein += (o.protein - ref.protein) * f;
    }
    (o.words || []).forEach(w => words.push(w));
    if (s.term && s.opt === 'ai') generic.push([`[a-zäöüß]*${escRx(stem(s.term))}[a-zäöüß]*`, o.word || o.name, 'gi']);
  });
  if (!changed) return d;
  words.push(...generic);
  const merged = [];
  ing.forEach(([k, n, u]) => {
    const m = n != null && merged.find(x => x[0] === k && x[2] === u && x[1] != null);
    if (m) m[1] = Math.round((m[1] + n) * 10) / 10; else merged.push([k, n, u]);
  });
  return { ...d, title: applyWords(d.title, words), desc: applyWords(d.desc, words), steps: applyWords(d.steps, words),
    ing: merged, kcal: Math.round(kcal), protein: Math.round(protein), subbed, subWords: words, _raw: d._raw || d };
}
const planUses = (k) => Object.keys(MEALS).filter(id => MEALS[id].ing.some(i => subTableKey(i[0]) === k));
function validOpts(k) { return SUBS[k] ? SUBS[k].opts.map((o, i) => i).filter(i => optionClean(SUBS[k].opts[i])) : []; }
function optFitsPlan(k, i) {
  const prev = state.subs[k];
  state.subs[k] = { ...(prev || {}), opt: i };
  const ok = planUses(k).every(id => fitsMeal(adaptDish(planDish(id)), MEALS[id]));
  if (prev) state.subs[k] = prev; else delete state.subs[k];
  return ok;
}
function altsFor(mealId) {
  return fixedAlternatives(mealId).filter(d => !d.fromPlan || true).map(d => adaptDish(cleanDish(d)))
    .filter(d => !dislikeHit(d) && fitsMeal(d, MEALS[mealId]));
}
/* Alles neu prüfen. Gibt neu ersetzte Zutaten/Gerichte zurück. */
function recomputeSubs() {
  const fresh = [];
  Object.keys(SUBS).forEach(k => {
    const term = textHit(`${ingName(k)} ${k}`);
    const cur = state.subs[k];
    if (!term) { if (cur && !cur.keep) delete state.subs[k]; return; }
    if (cur && subOption(k, cur) && optionClean(subOption(k, cur))) { cur.term = term; delete cur.keep; return; }
    const valid = validOpts(k);
    const pick = valid.find(i => optFitsPlan(k, i)) ?? valid[0];
    if (pick != null) { state.subs[k] = { term, opt: pick }; fresh.push({ type: 'ing', key: k, term }); }
    else { delete state.subs[k]; }
  });
  Object.keys(MEALS).forEach(id => {
    const a = adaptDish(planDish(id));
    const hit = dislikeHit(a);
    const cur = state.dishSubs[id];
    if (!hit) { if (cur && !cur.keep) delete state.dishSubs[id]; return; }
    if (cur && cur.dish && !dislikeHit(adaptDish(cur.dish))) { cur.term = hit; delete cur.keep; return; }
    const alts = altsFor(id);
    state.dishSubs[id] = alts.length ? { term: hit, alt: 0, dish: alts[0]._raw || alts[0] } : { term: hit, alt: -1, dish: null, needAI: true };
    fresh.push({ type: 'dish', mealId: id, term: hit });
  });
  save();
  return fresh;
}
/* Wo kommt eine Zutat / ein Gericht vor? */
function mealPlaces(id) {
  if (!MEALS[id].main) return `${SLOT_OF[id]} (täglich)`;
  const days = MAIN_BY_DAY.map((m, i) => m === id ? DAYS_SHORT[i] : null).filter(Boolean);
  return `${SLOT_OF[id]} (${days.join(', ')})`;
}
function placesOfKey(k) {
  const out = [];
  const plan = planUses(k).filter(id => !(state.dishSubs[id] && state.dishSubs[id].dish));
  const mains = plan.filter(id => MEALS[id].main);
  plan.filter(id => !MEALS[id].main).forEach(id => out.push(mealPlaces(id)));
  if (mains.length) {
    const days = MAIN_BY_DAY.map((m, i) => mains.includes(m) ? DAYS_SHORT[i] : null).filter(Boolean);
    out.push(`Abendessen (${days.length === 7 ? 'täglich' : days.join(', ')})`);
  }
  const has = (d) => d && (d.ing || []).some(i => subTableKey(i[0]) === k);
  const nFav = state.favorites.filter(has).length;
  if (nFav) out.push(`${nFav} gespeicherte${nFav === 1 ? 's Gericht' : ' Gerichte'}`);
  const nSwap = Object.values(state.weekSwaps).reduce((a, o) => a + Object.values(o || {}).filter(has).length, 0) + Object.values(dayRecord().swap).filter(has).length;
  if (nSwap) out.push(`${nSwap} getauschte${nSwap === 1 ? 's Gericht' : ' Gerichte'}`);
  if (prepActive() && state.prep.dishes.some(has)) out.push('Vorkochen');
  if (PREP_DISHES.some(has) && !(prepActive() && state.prep.dishes.some(has))) out.push('Vorkoch-Gerichte');
  const nAlt = Object.values(ALTS).reduce((a, l) => a + l.filter(has).length, 0);
  if (nAlt) out.push(`${nAlt} Tausch-Vorschl${nAlt === 1 ? 'ag' : 'äge'}`);
  return out;
}
function subRows(filterTerm, all) {
  const rows = [];
  Object.entries(state.subs).forEach(([k, s]) => { if ((!filterTerm || s.term === filterTerm) && (all || placesOfKey(k).length)) rows.push({ type: 'ing', key: k }); });
  Object.entries(state.dishSubs).forEach(([id, s]) => { if (!filterTerm || s.term === filterTerm) rows.push({ type: 'dish', mealId: id }); });
  return rows;
}


/* ================= Zutaten ================= */
function ingName(key) { const s = SHOP.find(x => x.id === key); return s ? s.name : String(key).replace(/^Gericht: /, ''); }
function ingInfo(key) { return ING[key] || { area: guessArea(ingName(key)) }; }
const normUnit = (u) => (u === 'Scheibe' ? 'Scheiben' : (u || ''));
function dishIngredients(mealId, dish) {
  if (!dish) return MEALS[mealId].ing;
  if (dish.ing && dish.ing.length) return dish.ing;
  return [['Gericht: ' + dish.title, null, dish.desc ? dish.desc.slice(0, 60) : 'deine Alternative']];
}
/* [key, n, unit, label] zusammenfassen (inkl. Umrechnung laut Packung) */
function aggregate(entries) {
  const map = new Map();
  entries.forEach(([key, n, unit, label]) => {
    let u = normUnit(unit);
    const pk = ING[key] && ING[key].pack;
    if (n != null && pk && pk.alt && pk.alt[u]) { n = n * pk.alt[u]; u = pk.unit; }
    const k = n == null ? key + '|txt' : key + '|' + u;
    if (!map.has(k)) map.set(k, { key, k, n: 0, unit: u, texts: [], labels: [], name: ingName(key), area: ingInfo(key).area });
    const e = map.get(k);
    if (n == null) e.texts.push(unit); else e.n += n;
    if (label && !e.labels.includes(label)) e.labels.push(label);
  });
  return [...map.values()].map(e => {
    let unit = e.unit;
    if (unit === 'Scheiben' && e.n === 1) unit = 'Scheibe';
    return { ...e, qtyText: e.texts.length ? [...new Set(e.texts.filter(Boolean))].join(' + ') || '–' : fmtQty(Math.round(e.n * 10) / 10, unit) };
  });
}
function dayEntries(di, label) {
  const rec = di === currentDayIdx() ? dayRecord() : null;
  const out = [];
  planForDay(di).forEach(mid => {
    const d = effectiveDish(mid, di, rec);
    const lb = label || (MEALS[mid].time === 'Tag' ? 'Trinken' : MEALS[mid].time);
    dishIngredients(mid, d).forEach(([k, n, u]) => out.push([k, n, u, lb]));
  });
  return out;
}
function ingredientsForDay(di) { return aggregate(dayEntries(di)); }

/* Packungsgröße */
function packText(e) {
  const pk = ING[e.key] && ING[e.key].pack;
  if (!pk || e.texts.length || normUnit(pk.unit) !== e.unit) return { main: e.qtyText, sub: '' };
  const count = Math.max(1, Math.ceil(e.n / pk.size - 1e-9));
  const name = plural(pk.name, count);
  const main = pk.size === 1 ? `${count} ${name}${pk.label ? ' à ' + pk.label : ''}` : `${count} ${name} à ${pk.label || fmtQty(pk.size, pk.unit)}`;
  const big = { g: ['kg', 1000], ml: ['L', 1000] }[e.unit];
  const need = big && e.n >= 1000 ? fmtQty(Math.round(e.n / big[1] * 100) / 100, big[0]).replace(/(\d+),(\d)0 /, '$1,$2 ') : fmtQty(Math.round(e.n * 10) / 10, e.unit);
  const sub = pk.size === 1 && pk.unit === e.unit ? '' : `Bedarf ${need}`;
  return { main, sub };
}
function shoppingFor(daysSel) {
  const entries = [];
  daysSel.slice().sort((a, b) => a - b).forEach(di => dayEntries(di, DAYS_SHORT[di]).forEach(x => entries.push(x)));
  return aggregate(entries).map(e => ({ ...e, ...packText(e), hk: e.k }));
}

/* ================= Vorkochen ================= */
function prepDish(d) {
  const b = d.prepId ? PREP_DISHES.find(x => x.id === d.prepId) : null;
  return b ? cleanDish({ ...b, prepId: b.id, src: 'prep' }) : cleanDish(d);
}
function prepTarget(days) {
  const mains = (days && days.length ? days : [0, 1, 2, 3, 4, 5, 6]).map(di => MEALS[MAIN_BY_DAY[di]]);
  return { kcal: Math.round(mains.reduce((a, m) => a + m.kcal, 0) / mains.length), protein: Math.round(mains.reduce((a, m) => a + m.protein, 0) / mains.length) };
}
function prepSchedule(days, today = todayISO()) {
  const t = realDayIdx(new Date(today + 'T12:00:00'));
  return days.map(di => { const off = (di - t + 7) % 7; return { di, date: addDays(today, off), off }; })
    .sort((a, b) => a.off - b.off);
}
function buildPrepPlan(days, dishes) {
  return prepSchedule(days).map((s, i) => ({ di: s.di, date: s.date, dish: i % dishes.length, box: i + 1, storage: s.off <= 2 ? 'fridge' : 'freezer' }));
}
function prepShown(i) { return adaptDish(state.prep.dishes[i]); }
function startPrep(days, dishes) {
  const ds = dishes.map(prepDish);
  state.prep = { active: true, dishes: ds, plan: buildPrepPlan(days, ds), done: {}, cookDate: todayISO() };
  save();
}
function endPrep() { state.prep = null; save(); stopWake(); timers.length = 0; toast('Vorkochen beendet – Plan wie vorher'); }

function buildSession() {
  const p = state.prep;
  const counts = p.dishes.map((_, i) => p.plan.filter(x => x.dish === i).length);
  const bases = {};
  const actives = [], finishes = [];
  const BASE_ING = { reis: 'Reis', nudeln: 'Nudeln', kartoffeln: 'Kartoffeln' };
  p.dishes.forEach((raw, i) => {
    const n = counts[i]; if (!n) return;
    const d = adaptDish(raw);
    const w = d.subWords || [];
    const b = d.prepId ? PREP_DISHES.find(x => x.id === d.prepId) : null;
    const boxes = `${n} ${n === 1 ? 'Box' : 'Boxen'}`;
    if (b) {
      Object.entries(b.base || {}).forEach(([k, g]) => {
        const ingK = BASE_ING[k], sub = state.subs[ingK], o = sub && subOption(ingK, sub);
        if (o) {
          const to = Object.keys(BASE_ING).find(x => BASE_ING[x] === o.ing[0][0]);
          if (to) { bases[to] = (bases[to] || 0) + roundAmt(o.ing[0][1] * g / SUBS[ingK].ref.n, 'g') * n; return; }
        }
        bases[k] = (bases[k] || 0) + g * n;
      });
      b.active.forEach(a => actives.push({ dish: d.title, dur: a.dur, text: applyWords(a.text(n), w) }));
      finishes.push({ dish: d.title, text: applyWords(b.finish(n), w) });
    } else {
      const ing = (d.ing || []).map(x => x[1] == null ? `${ingName(x[0])}${x[2] ? ' ' + x[2] + ' pro Box' : ''}` : `${ingName(x[0])} ${fmtQty(Math.round(x[1] * n * 10) / 10, x[2])}`).join(', ');
      actives.push({ dish: d.title, dur: d.dur || 15, text: `Für ${boxes}${ing ? ': ' + ing + '.' : '.'} ${d.steps || d.desc || ''}`.trim() });
      finishes.push({ dish: d.title, text: `${d.title} gleichmäßig auf ${boxes} verteilen.` });
    }
  });
  const nBoxes = p.plan.length;
  const steps = [];
  steps.push({ dur: 0, title: 'Bereitstellen', text: `${nBoxes} ${nBoxes === 1 ? 'Box' : 'Boxen'} mit Deckel, Töpfe, große Pfanne, Schneidebrett. Fleisch erst jetzt aus dem Kühlschrank holen. Hände waschen.` });
  const baseList = Object.entries(bases).sort((a, b) => PREP_BASE[b[0]].dur - PREP_BASE[a[0]].dur);
  baseList.forEach(([k, g]) => steps.push({ dur: PREP_BASE[k].dur, title: `${PREP_BASE[k].name} starten`, text: PREP_BASE[k].text(Math.round(g)) + ' Läuft nebenbei, während du weitermachst.', parallel: true }));
  actives.forEach(a => steps.push({ dur: a.dur, title: a.dish, text: a.text }));
  finishes.forEach(f => steps.push({ dur: 0, title: 'Portionieren', text: f.text }));
  const fridge = p.plan.filter(x => x.storage === 'fridge').map(x => x.box);
  const freezer = p.plan.filter(x => x.storage === 'freezer').map(x => x.box);
  steps.push({ dur: 45, title: 'Abkühlen lassen', text: 'Boxen offen 30–60 Min. auskühlen lassen, höchstens 2 Std. bei Zimmertemperatur. Dann Deckel drauf und mit Tag und Gericht beschriften.' });
  steps.push({ dur: 0, title: 'Einräumen', text: [fridge.length ? `Kühlschrank: Box ${fridge.join(', ')}.` : '', freezer.length ? `Gefrierfach: Box ${freezer.join(', ')} – alles nach den ersten 3 Tagen wird eingefroren.` : ''].filter(Boolean).join(' ') });
  const maxBase = baseList.length ? Math.max(...baseList.map(([k]) => PREP_BASE[k].dur)) + 2 * baseList.length : 0;
  const sumActive = actives.reduce((a, x) => a + x.dur, 0) + 2;
  const total = 5 + Math.max(maxBase, sumActive) + finishes.length * 3;
  return { steps, total, nBoxes };
}

/* ================= Burger-Konto ================= */
function dayCredit(date) {
  const rec = state.days[date];
  if (!rec || date >= todayISO() || rec.bad) return 0;
  const t = dayTotals(date);
  if (t.kcal <= 0 || t.eatenCount === 0) return 0;
  if (t.kcal < GOALS.kcal && t.protein >= GOALS.proteinMin) return Math.min(Math.round(GOALS.kcal - t.kcal), BANK_MAX_PER_DAY);
  return 0;
}
function bankEvents() {
  const ev = [];
  (state.bank.archived || []).forEach(a => ev.push({ date: a.date, amount: a.amount, type: 'plus' }));
  Object.keys(state.days).forEach(d => { const c = dayCredit(d); if (c > 0) ev.push({ date: d, amount: c, type: 'plus' }); });
  (state.bank.cheats || []).forEach((c, i) => ev.push({ date: c.date, amount: -c.kcal, type: 'cheat', title: c.title, idx: i, ts: c.ts || 0 }));
  ev.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : ((a.type === 'plus' ? -1 : 1) - (b.type === 'plus' ? -1 : 1)) || a.ts - b.ts);
  return ev;
}
function bankBalance() { let bal = 0; bankEvents().forEach(e => { bal = Math.max(0, bal + e.amount); }); return bal; }

/* ================= Navigation ================= */
const TITLES = {
  heute: 'Heute', zutaten: 'Zutaten', einkauf: 'Einkauf', check: 'KI-Check',
  mehr: 'Mehr', regeln: 'Regeln', notfall: 'Notfall', einstellungen: 'Einstellungen', verlauf: 'Verlauf',
  konto: 'Burger-Konto', gerichte: 'Meine Gerichte', neu: 'Mal was Neues', magnicht: 'Mag ich nicht',
  prep: 'Vorkochen', session: 'Kochsession'
};
const TAB_OF = { regeln: 'mehr', einstellungen: 'mehr', verlauf: 'mehr', notfall: 'mehr', konto: 'heute', gerichte: 'mehr', neu: 'mehr', magnicht: 'mehr', prep: 'heute', session: 'heute' };
const BACK_OF = { regeln: 'mehr', einstellungen: 'mehr', verlauf: 'mehr', notfall: 'mehr', konto: 'heute', gerichte: 'mehr', neu: 'mehr', magnicht: 'mehr', prep: 'heute', session: 'heute' };
const TABS = [['heute', 'today', 'Heute'], ['zutaten', 'listCheck', 'Zutaten'], ['einkauf', 'cart', 'Einkauf'], ['check', 'scan', 'KI-Check'], ['mehr', 'more', 'Mehr']];
let route = 'heute';

function eyebrow() {
  if (route === 'heute') return new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  if (route === 'zutaten') return 'Was brauch ich heute';
  if (route === 'einkauf') return 'Für mehrere Tage';
  if (route === 'check') return 'Darf ich das essen';
  return '';
}
function go(r) {
  if (!TITLES[r]) r = 'heute';
  closeSheet(true);
  if (route === 'session' && r !== 'session') stopWake();
  if (location.hash !== '#' + r) history.replaceState(null, '', '#' + r);
  route = r;
  render(true);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => {
  const r = location.hash.slice(1);
  if (r !== route) { route = TITLES[r] ? r : 'heute'; render(true); window.scrollTo(0, 0); }
});

let popId = null;
function render(animate) {
  $('#pageTitle').textContent = TITLES[route];
  const back = BACK_OF[route];
  $('#pageEyebrow').innerHTML = back ? `<button class="back-link" data-nav="${back}">${ic('chevronLeft', 'xs')}${TITLES[back]}</button>` : esc(eyebrow());
  const tab = TAB_OF[route] || route;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.nav === tab));
  const main = $('#main');
  main.innerHTML = VIEWS[route]();
  if (animate) { main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); }
  if (AFTER[route]) AFTER[route]();
  if (popId) { const el = document.querySelector(`[data-pop="${CSS.escape(popId)}"]`); if (el) el.classList.add('pop'); popId = null; }
  animateRings();
}
function rerenderKeepScroll() { const y = window.scrollY; render(false); window.scrollTo(0, y); }

/* ================= Bausteine ================= */
function daySwitcher(sel, attr = 'data-day', multi) {
  const real = realDayIdx();
  return `<div class="days" role="group">${DAYS_SHORT.map((d, i) => {
    const on = multi ? sel.includes(i) : i === sel;
    return `<button class="day ${on ? (multi ? 'sel' : 'active') : ''} ${i === real ? 'today' : ''}" ${attr}="${i}" aria-pressed="${on}" aria-label="${DAYS[i]}">${d}</button>`;
  }).join('')}</div>`;
}
function starBtn(attr, on) { return `<button class="icon-btn ${on ? 'on' : ''}" ${attr} aria-label="${on ? 'Aus Meine Gerichte entfernen' : 'In Meine Gerichte speichern'}">${ic('star', 'sm')}</button>`; }
function note(kind, icon, html, extra = '') { return `<div class="note ${kind || ''}">${ic(icon)}<div class="grow">${html}${extra}</div></div>`; }
function empty(icon, title, text, extra = '') { return `<div class="empty"><div class="ring-ic">${ic(icon, 'lg')}</div><h3>${title}</h3><p>${text}</p>${extra}</div>`; }
function skeletonCards(n = 3) {
  return `<div class="thinking"><span class="dots"><i></i><i></i><i></i></span>KI denkt nach</div>` +
    Array.from({ length: n }, () => `<div class="sk-card"><div class="sk sk-title"></div><div class="sk sk-line" style="width:90%"></div><div class="sk sk-line" style="width:70%"></div><div class="sk sk-line" style="width:40%;margin-top:18px"></div></div>`).join('');
}
function skeletonRows(n = 3) { return `<div class="group">${Array.from({ length: n }, () => `<div class="row"><span class="sk" style="width:24px;height:24px;border-radius:50%"></span><span class="grow"><div class="sk" style="height:16px;width:60%"></div><div class="sk" style="height:12px;width:85%;margin-top:8px"></div></span></div>`).join('')}</div>`; }
function keyNotice() { return note('warn', 'key', '<b>Gemini-API-Key fehlt.</b> Für KI-Funktionen einmalig unter Einstellungen eintragen – kostenlos.', `<button class="btn sm" data-nav="einstellungen" style="margin-top:12px">Key eintragen</button>`); }
function errNote(e) { return note(e.kind === 'err' ? 'err' : 'warn', e.icon, e.html); }

/* ================= Ringe ================= */
let ringPrev = { k: 0, p: 0 };
function ringsHtml(t) {
  const fk = Math.min(1, t.kcal / GOALS.kcal), fp = Math.min(1, t.protein / GOALS.proteinMin);
  const R1 = 63, R2 = 45, C1 = 2 * Math.PI * R1, C2 = 2 * Math.PI * R2;
  return `<div class="rings">
    <svg viewBox="0 0 148 148" aria-hidden="true">
      <circle class="ring-track" cx="74" cy="74" r="${R1}" stroke-width="14"/>
      <circle class="ring-val ring-k" cx="74" cy="74" r="${R1}" stroke-width="14" stroke-dasharray="${C1}" stroke-dashoffset="${C1 * (1 - ringPrev.k)}" data-ring="${C1 * (1 - fk)}" data-ringf="k:${fk}" style="${fk === 0 ? 'opacity:0' : ''}"/>
      <circle class="ring-track" cx="74" cy="74" r="${R2}" stroke-width="14"/>
      <circle class="ring-val ring-p" cx="74" cy="74" r="${R2}" stroke-width="14" stroke-dasharray="${C2}" stroke-dashoffset="${C2 * (1 - ringPrev.p)}" data-ring="${C2 * (1 - fp)}" data-ringf="p:${fp}" style="${fp === 0 ? 'opacity:0' : ''}"/>
    </svg>
    <div class="ring-legend">
      <div class="legend-item"><div class="legend-k"><i style="background:var(--accent)"></i>Kalorien</div><div class="legend-v">${fmt(t.kcal)}<small> / ${fmt(GOALS.kcal)}</small></div></div>
      <div class="legend-item"><div class="legend-k"><i style="background:var(--text)"></i>Protein</div><div class="legend-v">${fmt(t.protein)}<small> / ${GOALS.proteinMin}–${GOALS.proteinMax} g</small></div></div>
    </div>
  </div>`;
}
function animateRings() {
  const els = document.querySelectorAll('[data-ring]');
  if (!els.length) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    els.forEach(el => {
      el.style.strokeDashoffset = el.dataset.ring;
      const [k, f] = el.dataset.ringf.split(':');
      ringPrev[k] = Number(f);
    });
  }));
}

/* ================= HEUTE ================= */
function bankRow() {
  const bal = bankBalance();
  const ready = bal >= BURGER_GOAL;
  return `<button class="bank-row ${ready ? 'ready' : ''}" data-nav="konto">
    <span class="burger">🍔</span>
    <span class="grow"><span class="t">${ready ? 'Burger verdient' : 'Burger-Konto'}</span>
      <span class="mini-bar"><span style="width:${Math.min(100, bal / BURGER_GOAL * 100)}%"></span></span></span>
    <span class="v">${fmt(bal)}<span class="faint" style="font-size:14px;font-weight:500"> kcal</span></span>
    ${ic('chevronRight', 'sm faint')}
  </button>`;
}
function prepNotices() {
  if (!prepActive()) return '';
  const t = todayISO(), tm = addDays(t, 1);
  const out = [];
  const tomorrowBox = state.prep.plan.find(p => p.date === tm && p.storage === 'freezer');
  if (tomorrowBox) out.push(note('', 'moon', `<b>Heute Abend:</b> Box ${tomorrowBox.box} (${esc(prepShown(tomorrowBox.dish).title)}) für morgen aus dem Gefrierfach in den Kühlschrank stellen.`));
  const todayBox = state.prep.plan.find(p => p.date === t);
  if (todayBox) out.push(note('', 'utensils', `<b>Heute 18:30: Box ${todayBox.box}.</b> Komplett heiß machen – überall dampfend, auch in der Mitte. Nur einmal aufwärmen.`));
  return out.join('');
}
function nextMealId(ids, rec) { return ids.find(id => id !== 'trinken' && !rec.eaten[id]) || null; }

function viewHeute() {
  const di = currentDayIdx();
  const rec = dayRecord();
  const t = dayTotals();
  const ids = planForDay(di);
  const isOverride = di !== realDayIdx();
  const nextId = nextMealId(ids, rec);

  const mealRow = (id) => {
    const m = MEALS[id];
    const d = effectiveDish(id, di, rec);
    const v = mealValues(id, rec, todayISO(), di);
    const done = !!rec.eaten[id];
    const est = d && (d.src === 'ai' || d.src === 'check') ? 'ca. ' : '';
    const shown = d || planDish(id);
    const swapTxt = !d ? '' : d.scope === 'prep' ? `Vorgekocht · Box ${d.box}`
      : d.scope === 'sub' ? `Angepasst – ohne ${subTermsOf(d).join(', ')}`
      : d.scope === 'dsub' ? `statt ${m.title} – ohne ${d.term}`
      : d.scope === 'hit' ? `Enthält ${d.hit} – kein Ersatz gefunden`
      : `statt ${m.title} · ${d.scope === 'week' ? 'jeden ' + DAYS[di] : 'nur heute'}`;
    return { m, d, v, done, est, shown, swapTxt };
  };

  const drink = mealRow('trinken');
  const tl = ids.filter(id => id !== 'trinken').map(id => {
    const r = mealRow(id);
    const isNext = id === nextId;
    return `<div class="tl-item ${r.done ? 'done' : ''} ${isNext ? 'next' : ''}">
      <div class="tl-time">${esc(r.m.time)}</div>
      <div class="tl-rail"><span class="tl-dot"></span></div>
      <div class="tl-card">
        <div class="tl-body">
          ${isNext ? '<div class="tl-next">Als Nächstes</div>' : ''}
          <div class="tl-title">${esc(r.shown.title)}</div>
          <div class="tl-desc">${esc(r.m.timeNote && !r.d ? r.m.timeNote + ' · ' : '')}${esc(r.shown.desc)}</div>
          <div class="tl-meta"><b>${r.est}${fmt(r.v.kcal)}</b> kcal<span class="sep">·</span><b>${r.est}${fmt(r.v.protein)}</b> g Protein</div>
          ${r.swapTxt ? `<div class="tl-swap ${r.d.scope === 'hit' ? 'warn' : ''}" ${['sub', 'dsub', 'hit'].includes(r.d.scope) ? 'data-nav="magnicht"' : ''}>${ic(r.d.scope === 'prep' ? 'bowl' : ['sub', 'dsub', 'hit'].includes(r.d.scope) ? 'ban' : 'swap', 'xs')}${esc(r.swapTxt)}</div>` : ''}
          <div class="tl-actions">
            <button class="icon-btn" data-swap="${id}">${ic('swap', 'sm')}Tauschen</button>
            ${starBtn(`data-favmeal="${id}"`, isFav(r.shown.title))}
          </div>
        </div>
        <button class="check ${r.done ? 'on' : ''}" data-eat="${id}" data-pop="eat-${id}" aria-label="${esc(r.shown.title)} gegessen" aria-pressed="${r.done}">${ic('check')}</button>
      </div>
    </div>`;
  }).join('');

  return `
    ${daySwitcher(di)}
    ${isOverride ? `<div class="note" style="margin:-8px 0 24px">${ic('calendar')}<div class="grow">Du siehst den Plan von <b>${DAYS[di]}</b>. <button class="link-btn" data-day="${realDayIdx()}">Zurück zu heute</button></div></div>` : ''}
    ${ringsHtml(t)}
    <div class="day-meta">${t.eatenCount} von ${ids.length} erledigt · Plan ${fmt(t.planKcal)} kcal · ${fmt(t.planProt)} g Protein</div>
    ${bankRow()}
    ${prepNotices()}
    <div class="label">Tagesplan</div>
    <div class="allday">
      ${ic('droplet')}
      <div class="grow"><div style="font-weight:600">${esc(drink.shown.title)}</div><div class="xsmall muted">Über den Tag · 2,5–3 L · ${fmt(drink.v.kcal)} kcal</div></div>
      <button class="icon-btn" data-swap="trinken" aria-label="Getränk tauschen">${ic('swap', 'sm')}</button>
      <button class="check ${drink.done ? 'on' : ''}" data-eat="trinken" data-pop="eat-trinken" aria-label="Getrunken" style="margin-top:0">${ic('check')}</button>
    </div>
    <div class="timeline">${tl}</div>

    <div class="label">Optionen</div>
    <div class="group">
      <button class="row link" data-prepswitch>
        <span class="lead-ic">${ic('bowl')}</span>
        <span class="grow"><div class="title">Vorkochen</div><div class="sub">${prepActive() ? `Aktiv · ${state.prep.plan.map(p => DAYS_SHORT[p.di]).join(', ')}` : 'Boxen für mehrere Tage auf einmal'}</div></span>
        <span class="switch ${prepActive() ? 'on' : ''}"></span>
      </button>
      ${prepActive() ? `<button class="row link" data-nav="session"><span class="lead-ic">${ic('clock')}</span><span class="grow"><div class="title">Kochsession öffnen</div></span>${ic('chevronRight', 'sm faint')}</button>` : ''}
      <button class="row link" data-badtoday>
        <span class="lead-ic">${ic('moon')}</span>
        <span class="grow"><div class="title">Schlechter Tag</div><div class="sub">Übelkeit oder kein Appetit – zählt nicht fürs Konto</div></span>
        <span class="switch ${rec.bad ? 'on' : ''}"></span>
      </button>
      <button class="row link" data-nav="neu"><span class="lead-ic">${ic('sparkle')}</span><span class="grow"><div class="title">Mal was Neues</div></span>${ic('chevronRight', 'sm faint')}</button>
    </div>
    ${rec.bad ? '<p class="foot-note">Iss, was geht: Shake und Pudding zuerst, nichts reinzwingen (Regel 4).</p>' : ''}
  `;
}

/* ================= SHEETS ================= */
let sheetCtx = null;
function openSheet(ctx) {
  closeSheet(true);
  sheetCtx = ctx;
  const wrap = document.createElement('div');
  wrap.id = 'sheet';
  wrap.innerHTML = `<div class="sheet-bg" data-close></div><div class="sheet" role="dialog" aria-modal="true"></div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('noscroll');
  renderSheet();
  requestAnimationFrame(() => wrap.classList.add('open'));
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    if (sheetCtx && sheetCtx.onClick) sheetCtx.onClick(e);
  });
}
function renderSheet() {
  const s = $('#sheet .sheet');
  if (!s || !sheetCtx) return;
  const top = s.scrollTop;
  s.innerHTML = `<div class="sheet-grip"></div>` + sheetCtx.render();
  s.scrollTop = top;
}
function closeSheet(instant) {
  const w = $('#sheet');
  document.body.classList.remove('noscroll');
  sheetCtx = null;
  if (!w) return;
  if (instant) { w.remove(); return; }
  w.classList.remove('open');
  setTimeout(() => w.remove(), 240);
}
function sheetHead(title, sub) {
  return `<div class="sheet-head"><div><div class="sheet-title">${title}</div><div class="sheet-sub">${sub}</div></div><button class="icon-btn close" data-close aria-label="Schließen">${ic('x', 'xs')}</button></div>`;
}

function optRow(d, i, target, sel, attr = 'data-opt') {
  const fit = fitsMeal(d, target);
  const est = d.src === 'ai' ? 'ca. ' : '';
  const hit = dislikeHit(d);
  const tag = d.fromPlan ? '<span class="mini-tag">Plan</span>' : d.src === 'ai' ? '<span class="mini-tag">KI</span>' : '';
  const ingTxt = d.ing && d.ing.length ? d.ing.map(x => x[1] == null ? `${ingName(x[0])}${x[2] ? ' (' + x[2] + ')' : ''}` : `${ingName(x[0])} ${fmtQty(x[1], x[2])}`).join(', ') : '';
  return `<div class="row opt ${sel ? 'sel' : ''}" ${attr}="${i}" role="button" tabindex="0">
    <span class="radio" style="margin-top:2px">${ic('check')}</span>
    <span class="grow">
      <div class="title">${esc(d.title)}${tag}</div>
      <div class="sub">${esc(d.desc)}</div>
      ${sel && (d.steps || ingTxt) ? `<div class="details">${ingTxt ? esc(ingTxt) : ''}${d.steps ? '<br>' + esc(d.steps) : ''}</div>` : ''}
      <div class="meta"><span><b>${est}${fmt(d.kcal)}</b> kcal</span><span><b>${est}${fmt(d.protein)}</b> g P</span><span>${pct(d.kcal, target.kcal)} · ${pct(d.protein, target.protein)}</span></div>
      ${!fit ? '<div class="warnline">Weicht mehr als 15 % ab</div>' : ''}
      ${hit ? `<div class="warnline">Enthält „${esc(hit)}“</div>` : ''}
    </span>
    <span class="side">${starBtn(`data-ostar="${i}"`, isFav(d.title))}</span>
  </div>`;
}

/* --- Tauschen --- */
const aiCache = {};
function openSwap(mealId) {
  const ctx = { mealId, sel: null, opts: [] };
  ctx.render = () => {
    const m = MEALS[mealId];
    const di = currentDayIdx();
    const eff = effectiveDish(mealId, di, dayRecord());
    const cur = eff && ['today', 'week', 'prep'].includes(eff.scope) ? eff : null;
    const favA = state.favorites.map(adaptDish);
    const favs = favA.filter(f => fitsMeal(f, m) && !dislikeHit(f));
    const favsOther = favA.filter(f => !fitsMeal(f, m) || dislikeHit(f));
    const fixed = fixedAlternatives(mealId).map(d => adaptDish(cleanDish(d))).filter(d => !dislikeHit(d) && !isFav(d.title)).slice(0, 5);
    const ai = aiCache[mealId] || {};
    const aiList = ai.list || [];
    ctx.opts = [...favs, ...fixed, ...aiList, ...favsOther];
    let i = 0;
    const block = (list) => `<div class="group">${list.map(d => { const idx = i++; return optRow(d, idx, m, ctx.sel === idx); }).join('')}</div>`;
    const selDish = ctx.sel != null ? ctx.opts[ctx.sel] : null;
    const curTxt = cur ? (cur.scope === 'prep' ? `vorgekocht, Box ${cur.box}` : cur.scope === 'week' ? 'jeden ' + DAYS[di] : 'nur heute') : '';
    const favHtml = favs.length ? block(favs) : `<p class="small faint" style="margin:0 4px">${state.favorites.length ? 'Keins passt in der Größe (±15 %) – siehe unten.' : 'Noch nichts gespeichert. Mit dem Stern merkst du dir Gerichte.'}</p>`;
    const fixedHtml = fixed.length ? `<div class="label">Passt (±15 %)</div>${block(fixed)}` : '';
    const aiHtml = aiList.length ? block(aiList) : '';
    const otherHtml = favsOther.length ? `<div class="label">Weitere gespeicherte <span class="aside">andere Größe</span></div>${block(favsOther)}` : '';
    return `
      ${sheetHead('Tauschen', `${esc(mealTimeLabel(m))} · ${esc(m.title)} · ${m.kcal} kcal · ${m.protein} g P`)}
      ${cur ? `<div class="note" style="margin:8px 0">${ic('swap')}<div class="grow">Gerade: <b>${esc(cur.title)}</b> (${curTxt})${cur.scope !== 'prep' ? `<button class="btn sm" data-restore style="margin-top:12px">${ic('undo', 'xs')}Original wiederherstellen</button>` : ''}</div></div>` : ''}
      <div class="label">Meine Gerichte</div>
      ${favHtml}
      ${fixedHtml}
      <div class="label">KI-Ideen</div>
      ${aiHtml}
      ${ai.busy ? skeletonRows(3) : ''}
      ${ai.error ? errNote(ai.error) : ''}
      ${ai.busy ? '' : `<button class="btn" data-aimore style="margin-top:8px">${ic('sparkle', 'sm')}${aiList.length ? '3 weitere Ideen' : '3 neue Ideen per KI'}</button>`}
      ${otherHtml}
      ${selDish ? `<div class="sheet-foot"><div class="hint">${esc(selDish.title)} übernehmen</div>
        <div class="btn-row"><button class="btn primary" data-apply-scope="today">Nur heute</button><button class="btn" data-apply-scope="week">Jeden ${DAYS[di]}</button></div></div>` : ''}`;
  };
  ctx.onClick = async (e) => {
    const st = e.target.closest('[data-ostar]');
    if (st) {
      e.stopPropagation();
      const keep = ctx.sel != null ? ctx.opts[ctx.sel] : null;
      toggleFav(ctx.opts[+st.dataset.ostar], SLOT_OF[mealId]);
      renderSheet();
      if (keep) { const n = ctx.opts.findIndex(o => favKey(o.title) === favKey(keep.title)); ctx.sel = n >= 0 ? n : null; renderSheet(); }
      return;
    }
    const o = e.target.closest('[data-opt]');
    if (o) { const n = +o.dataset.opt; ctx.sel = n === ctx.sel ? null : n; haptic(); renderSheet(); return; }
    const a = e.target.closest('[data-apply-scope]');
    if (a && ctx.sel != null) { applyDish(mealId, ctx.opts[ctx.sel], a.dataset.applyScope); closeSheet(); rerenderKeepScroll(); return; }
    if (e.target.closest('[data-restore]')) { restoreOriginal(mealId); closeSheet(); rerenderKeepScroll(); return; }
    if (e.target.closest('[data-aimore]')) {
      const c = aiCache[mealId] = aiCache[mealId] || { list: [] };
      if (c.busy) return;
      c.busy = true; c.error = null; renderSheet();
      try {
        const list = await generateIdeas(mealId, ctx.opts.map(d => d.title));
        c.list = [...(c.list || []), ...list];
        if (!list.length) c.error = { kind: 'warn', icon: 'info', html: 'Gerade keine passenden Ideen (oder alle enthielten etwas von „Mag ich nicht“). Probier es nochmal.' };
      } catch (err) { c.error = friendlyError(err); }
      c.busy = false;
      if (sheetCtx === ctx) renderSheet();
    }
  };
  openSheet(ctx);
}

/* --- Gericht in den Plan übernehmen --- */
function openApply(dish, preMeal) {
  const di = currentDayIdx();
  const ids = planForDay(di);
  const ctx = { meal: preMeal && ids.includes(preMeal) ? preMeal : null };
  if (!ctx.meal) {
    let best = null, bd = Infinity;
    ids.forEach(id => { const d = Math.abs(MEALS[id].kcal - dish.kcal) / MEALS[id].kcal + Math.abs(MEALS[id].protein - dish.protein) / Math.max(MEALS[id].protein, 5); if (d < bd) { bd = d; best = id; } });
    ctx.meal = best;
  }
  ctx.render = () => `
    ${sheetHead('In den Plan', `${esc(dish.title)} · ${fmt(dish.kcal)} kcal · ${fmt(dish.protein)} g P`)}
    <div class="label">Statt welcher Mahlzeit?</div>
    <div class="group">${ids.map(id => {
      const m = MEALS[id]; const sel = ctx.meal === id;
      return `<div class="row opt ${sel ? 'sel' : ''}" data-pickmeal="${id}" role="button" tabindex="0"><span class="radio">${ic('check')}</span><span class="grow"><div class="title">${esc(m.title)}</div>
        <div class="meta"><span><b>${esc(m.time === 'Tag' ? 'Tag' : m.time)}</b></span><span>${m.kcal} kcal · ${m.protein} g P</span>${fitsMeal(dish, m) ? '<span>passt ±15 %</span>' : ''}</div></span></div>`;
    }).join('')}</div>
    <div class="sheet-foot"><div class="btn-row"><button class="btn primary" data-apply-scope="today">Nur heute</button><button class="btn" data-apply-scope="week">Jeden ${DAYS[di]}</button></div></div>`;
  ctx.onClick = (e) => {
    const p = e.target.closest('[data-pickmeal]');
    if (p) { ctx.meal = p.dataset.pickmeal; renderSheet(); return; }
    const a = e.target.closest('[data-apply-scope]');
    if (a && ctx.meal) { applyDish(ctx.meal, dish, a.dataset.applyScope); closeSheet(); go('heute'); }
  };
  openSheet(ctx);
}

/* ================= KI ================= */
const num = (x) => { const n = Number(String(x ?? '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? n : 0; };
function rangeOf(t) {
  return {
    lo: Math.round(t.kcal - Math.max(t.kcal * 0.15, 30)), hi: Math.round(t.kcal + Math.max(t.kcal * 0.15, 30)),
    plo: Math.max(0, Math.round(t.protein - Math.max(t.protein * 0.15, 3))), phi: Math.round(t.protein + Math.max(t.protein * 0.15, 3))
  };
}
async function generateIdeas(mealId, avoidTitles) {
  const m = MEALS[mealId];
  const r = rangeOf(m);
  const avoid = [...new Set([...(avoidTitles || []), m.title])].slice(0, 30);
  const prompt = `${aiContext()}

Schlage genau 3 neue, unterschiedliche Gerichte vor, die die Plan-Mahlzeit "${m.title}" (${mealTimeLabel(m)}, ${m.kcal} kcal, ${m.protein} g Protein) ersetzen können.
Bedingungen:
- ca. ${m.kcal} kcal (erlaubt ${r.lo}–${r.hi}) und ca. ${m.protein} g Protein (erlaubt ${r.plo}–${r.phi})
- passend zur Tageszeit (${mealTimeLabel(m)})${m.main || /^(1[89]|2)/.test(m.time) ? ' – abends nichts sehr Fettiges/Frittiertes in großer Menge' : ''}
- in seinem Stil, max. 10 Minuten, Airfryer/Mikrowelle, Zutaten von Lidl/Netto
- KEINE Gerichte, die er schon kennt: ${avoid.join('; ')}

Antworte NUR mit JSON:
{"gerichte":[{"titel":"max. 5 Wörter","kurz":"1 kurzer Satz","zutaten":[{"name":"Zutat","menge":"z. B. 150 g"}],"anleitung":"max. 5 kurze Sätze","kcal":Zahl,"protein":Zahl}]}`;
  const data = await callGemini(prompt, null);
  const arr = Array.isArray(data.gerichte) ? data.gerichte : Array.isArray(data) ? data : [];
  return arr.slice(0, 3).map(g => cleanDish({
    title: g.titel || g.title, desc: g.kurz || '',
    kcal: Math.round(num(g.kcal)), protein: Math.round(num(g.protein)),
    ing: (Array.isArray(g.zutaten) ? g.zutaten : []).map(z => typeof z === 'string' ? [z, null, ''] : [String(z.name || ''), null, String(z.menge || '')]).filter(z => z[0]),
    steps: String(g.anleitung || '').split(/(?<=[.!?])\s+/).slice(0, 5).join(' '),
    src: 'ai'
  })).filter(d => d.kcal > 0 && !dislikeHit(d));
}
async function generatePrepIdeas(target, avoidTitles) {
  const r = rangeOf(target);
  const prompt = `${aiContext()}

Schlage genau 3 Meal-Prep-Gerichte zum Vorkochen vor (Abendessen, wird in Boxen 1–6 Tage aufbewahrt: Kühlschrank oder eingefroren, dann aufgewärmt).
Bedingungen:
- pro Box ca. ${target.kcal} kcal (erlaubt ${r.lo}–${r.hi}) und ca. ${target.protein} g Protein (erlaubt ${r.plo}–${r.phi})
- Fast-Food-Style, mit Nudeln, Reis oder Kartoffeln; hält sich gut in Boxen und lässt sich in der Mikrowelle aufwärmen
- abends nichts sehr Fettiges/Frittiertes; Zutaten von Lidl/Netto; einfach
- nicht: ${[...new Set(avoidTitles || [])].slice(0, 20).join('; ')}
Mengen der Zutaten PRO BOX als Zahl.

Antworte NUR mit JSON:
{"gerichte":[{"titel":"max. 5 Wörter","kurz":"1 kurzer Satz","zutaten":[{"name":"Zutat","menge":Zahl,"einheit":"g|ml|Stück|EL|TL"}],"anleitung":"max. 5 kurze Sätze für mehrere Portionen","dauer_min":Zahl,"kcal":Zahl,"protein":Zahl}]}`;
  const data = await callGemini(prompt, null);
  const arr = Array.isArray(data.gerichte) ? data.gerichte : [];
  return arr.slice(0, 3).map(g => cleanDish({
    title: g.titel || g.title, desc: g.kurz || '',
    kcal: Math.round(num(g.kcal)), protein: Math.round(num(g.protein)),
    ing: (Array.isArray(g.zutaten) ? g.zutaten : []).map(z => { const n = num(z.menge); return [matchIng(String(z.name || '')), n > 0 ? n : null, n > 0 ? String(z.einheit || 'g') : String(z.menge || '')]; }).filter(z => z[0]),
    steps: String(g.anleitung || '').split(/(?<=[.!?])\s+/).slice(0, 5).join(' '),
    dur: Math.min(60, Math.max(5, Math.round(num(g.dauer_min)) || 15)),
    src: 'ai'
  })).filter(d => d.kcal > 0 && !dislikeHit(d));
}

/* KI-Zutat auf bekannte Zutat (mit Packungsgröße) abbilden */
function matchIng(name) {
  const w = (t) => String(t).toLowerCase().split(/[\s(,]/)[0];
  const k = Object.keys(ING).find(key => w(key) === w(name)) || (SHOP.find(x => w(x.name) === w(name)) || {}).id;
  return k || name;
}
const MODEL_CHAIN = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-lite-latest'];
class AIError extends Error { constructor(kind, status, detail) { super(kind); this.kind = kind; this.status = status; this.detail = detail; } }
function systemPrompt() {
  const list = state.dislikes.filter(Boolean);
  return AI_SYSTEM_PROMPT + (list.length ? `\n\nMAG ICH NICHT – diese Lebensmittel NIEMALS vorschlagen, auch nicht als Zutat, Sauce oder Beilage: ${list.join(', ')}.` : '');
}
function aiContext() {
  const time = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const t = dayTotals();
  return `Aktuelle Uhrzeit: ${time} Uhr (${DAYS[realDayIdx()]}).
Heute bisher gegessen: ca. ${t.kcal} kcal und ${t.protein} g Protein (Plan für heute gesamt: ${t.planKcal} kcal, ${t.planProt} g Protein).`;
}
async function callGemini(prompt, photoDataUrl, keyOverride) {
  const key = (keyOverride || state.settings.apiKey || '').trim();
  if (!key) throw new AIError('nokey');
  if (!navigator.onLine) throw new AIError('offline');
  const parts = [{ text: prompt }];
  if (photoDataUrl) parts.push({ inline_data: { mime_type: 'image/jpeg', data: photoDataUrl.split(',')[1] } });
  const body = JSON.stringify({
    system_instruction: { parts: [{ text: systemPrompt() }] },
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.6 }
  });
  const chosen = state.settings.model;
  let models;
  if (chosen && chosen !== 'auto') models = [chosen];
  else { const w = state.settings.workingModel; models = w ? [w, ...MODEL_CHAIN.filter(x => x !== w)] : [...MODEL_CHAIN]; }
  let lastErr;
  for (const model of models) {
    let res;
    try {
      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), 60000);
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: ctrl.signal
      });
      clearTimeout(to);
    } catch (e) { throw new AIError(e.name === 'AbortError' ? 'timeout' : 'network'); }
    let json = null;
    try { json = await res.json(); } catch (e) { /* leer */ }
    if (res.ok) {
      const cand = json && json.candidates && json.candidates[0];
      const text = cand && cand.content && cand.content.parts && cand.content.parts.map(p => p.text || '').join('');
      if (!text) {
        if ((json && json.promptFeedback && json.promptFeedback.blockReason) || (cand && cand.finishReason === 'SAFETY')) throw new AIError('blocked');
        throw new AIError('empty');
      }
      if (state.settings.workingModel !== model) { state.settings.workingModel = model; save(); }
      return parseJSON(text);
    }
    const msg = (json && json.error && (json.error.message || json.error.status)) || '';
    const status = res.status;
    if (status === 404 || (status === 400 && /not found|not supported|is not available|unsupported/i.test(msg))) { lastErr = new AIError('model', status, msg); continue; }
    if (status === 429) throw new AIError('quota', status, msg);
    if (status === 400 && /api key|API_KEY/i.test(msg)) throw new AIError('badkey', status, msg);
    if (status === 401 || status === 403) throw new AIError('badkey', status, msg);
    if (status === 400 && /location|region|country/i.test(msg)) throw new AIError('region', status, msg);
    if (status >= 500) throw new AIError('busy', status, msg);
    throw new AIError('other', status, msg);
  }
  throw lastErr || new AIError('model');
}
function parseJSON(text) {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t); } catch (e) { /* weiter */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { /* weiter */ } }
  throw new AIError('parse');
}
function friendlyError(e) {
  const map = {
    nokey: ['warn', 'key', '<b>Noch kein API-Key.</b> Unter Mehr → Einstellungen einmalig eintragen – kostenlos. Gespeicherte und feste Gerichte gehen auch ohne.'],
    offline: ['warn', 'wifiOff', '<b>Offline.</b> Die KI braucht Internet – gespeicherte und feste Gerichte funktionieren trotzdem.'],
    network: ['warn', 'wifiOff', '<b>Keine Verbindung zur KI.</b> Check kurz dein Internet und probier es nochmal.'],
    timeout: ['warn', 'clock', '<b>Hat zu lange gedauert.</b> Probier es gleich nochmal.'],
    quota: ['warn', 'clock', '<b>Das kostenlose KI-Limit ist gerade aufgebraucht.</b> In ein paar Minuten (oder morgen) geht es wieder. Bis dahin: Plan oder feste Alternativen.'],
    badkey: ['err', 'key', '<b>Der API-Key stimmt nicht.</b> Unter Mehr → Einstellungen neu einfügen.'],
    region: ['warn', 'info', '<b>Gemini ist gerade nicht erreichbar.</b> Probier es später nochmal.'],
    busy: ['warn', 'info', '<b>Gemini ist überlastet.</b> In ein paar Minuten nochmal versuchen.'],
    blocked: ['warn', 'info', '<b>Keine Antwort.</b> Formulier es etwas anders oder nimm ein anderes Foto.'],
    empty: ['warn', 'info', '<b>Leere Antwort.</b> Probier es bitte nochmal.'],
    parse: ['warn', 'info', '<b>Unklare Antwort.</b> Probier es bitte nochmal.'],
    model: ['warn', 'info', '<b>Modell nicht verfügbar.</b> Unter Einstellungen „Automatisch“ wählen oder später probieren.']
  };
  const v = map[e && e.kind] || ['warn', 'info', '<b>Hat nicht geklappt.</b> Probier es bitte nochmal.'];
  return { kind: v[0], icon: v[1], html: v[2] };
}

/* ================= ZUTATEN (heute) ================= */
function haveMap(di) {
  const h = state.have[di];
  if (!h || h.date !== todayISO()) state.have[di] = { date: todayISO(), items: {} };
  return state.have[di].items;
}
function ckRow(i, on, attr, main, sub) {
  return `<button class="row ck-row ${on ? 'on' : ''}" ${attr}="${esc(i.k)}" data-pop="${esc(attr + i.k)}">
    <span class="box">${ic('check')}</span>
    <span class="grow"><div class="title">${esc(i.name)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</span>
    <span class="qty ${/ à /.test(main) ? 'pack' : ''}">${/ à /.test(main) ? main.split(' à ').map((x, j) => j ? `<small>à ${esc(x)}</small>` : esc(x)).join('') : esc(main)}</span>
  </button>`;
}
function viewZutaten() {
  const di = currentDayIdx();
  const list = ingredientsForDay(di);
  const have = haveMap(di);
  const missing = list.filter(i => !have[i.k]);
  const got = list.filter(i => have[i.k]);
  return `
    ${daySwitcher(di)}
    <div class="summary"><span class="big">${missing.length}</span><span class="of">${missing.length === 1 ? 'Zutat fehlt' : 'Zutaten fehlen'} für ${DAYS[di]}</span></div>
    <div class="progress-line"><span style="width:${list.length ? got.length / list.length * 100 : 0}%"></span></div>
    ${missing.length ? `<div class="label">Fehlt noch</div><div class="group">${missing.map(i => ckRow(i, false, 'data-have', i.qtyText, 'für ' + i.labels.join(', '))).join('')}</div>`
      : empty('check', 'Alles da', `Du hast alles für ${DAYS[di]}. Getauschte Gerichte sind schon eingerechnet.`)}
    ${got.length ? `<div class="label">Hab ich da</div><div class="group">${got.map(i => ckRow(i, true, 'data-have', i.qtyText, 'für ' + i.labels.join(', '))).join('')}</div>` : ''}
    <p class="foot-note">Häkchen gelten für heute. Für mehrere Tage: Tab „Einkauf“.</p>
  `;
}

/* ================= EINKAUF (mehrere Tage) ================= */
function viewEinkauf() {
  const sel = state.shopDays.slice().sort((a, b) => a - b);
  const items = sel.length ? shoppingFor(sel) : [];
  const open = items.filter(i => !state.shopHave[i.hk]);
  const done = items.filter(i => state.shopHave[i.hk]);
  const t = currentDayIdx();
  const next3 = [t, (t + 1) % 7, (t + 2) % 7];
  const isSame = (a) => a.length === sel.length && a.every(x => sel.includes(x));
  const byArea = AREAS.map(a => [a, open.filter(i => i.area === a)]).filter(([, l]) => l.length);
  const rest = open.filter(i => !AREAS.includes(i.area));
  if (rest.length) byArea.push(['Sonstiges', rest]);
  return `
    <div class="quick">
      <button class="chip-btn ${isSame([t]) ? 'on' : ''}" data-shopquick="today">Heute</button>
      <button class="chip-btn ${isSame(next3) ? 'on' : ''}" data-shopquick="next3">Nächste 3 Tage</button>
      <button class="chip-btn ${sel.length === 7 ? 'on' : ''}" data-shopquick="week">Ganze Woche</button>
    </div>
    ${daySwitcher(sel, 'data-shopday', true)}
    ${!sel.length ? empty('calendar', 'Keine Tage gewählt', 'Tippe oben auf die Tage, für die du einkaufen willst.') : `
    <div class="summary"><span class="big">${open.length}</span><span class="of">von ${items.length} noch holen</span></div>
    <div class="progress-line"><span style="width:${items.length ? done.length / items.length * 100 : 0}%"></span></div>
    ${byArea.map(([a, l]) => `<div class="label">${a}<span class="aside">${l.length}</span></div><div class="group">${l.map(i => ckRow(i, false, 'data-shop', i.main, i.sub)).join('')}</div>`).join('')}
    ${!open.length && items.length ? empty('cart', 'Alles im Wagen', 'Für die gewählten Tage hast du alles.') : ''}
    ${done.length ? `<div class="label">Hab ich da<span class="aside">${done.length}</span></div><div class="group">${done.map(i => ckRow(i, true, 'data-shop', i.main, i.sub)).join('')}</div>` : ''}
    <div class="gap-24"></div>
    <button class="btn danger" id="shopReset">${ic('undo', 'sm')}Häkchen zurücksetzen</button>
    <p class="foot-note">Packungsgrößen sind typische Größen bei Lidl und Netto. Getauschte und vorgekochte Gerichte sind eingerechnet. Häkchen bleiben, auch wenn du die Tage änderst.</p>`}
  `;
}

/* ================= KI-CHECK ================= */
const ck = { mode: 'swap', meal: null, text: '', photo: null, busy: false, result: null, error: null, emergency: false };
function nextOpenMeal() { const rec = dayRecord(); const ids = planForDay(currentDayIdx()); return ids.find(id => !rec.eaten[id] && id !== 'trinken') || ids[0]; }

function viewCheck() {
  const ids = planForDay(currentDayIdx());
  if (!ck.meal || !ids.includes(ck.meal)) ck.meal = nextOpenMeal();
  const isSwap = ck.mode === 'swap';
  return `
    <div class="segment">
      <button data-mode="swap" class="${isSwap ? 'active' : ''}">Darf ich das essen?</button>
      <button data-mode="portion" class="${!isSwap ? 'active' : ''}">Portions-Check</button>
    </div>
    ${!state.settings.apiKey ? keyNotice() : ''}
    <label class="lbl" for="ckMeal">${isSwap ? 'Statt welcher Mahlzeit?' : 'Welche Mahlzeit?'}</label>
    <select id="ckMeal" class="field">
      ${ids.map(id => `<option value="${id}" ${id === ck.meal ? 'selected' : ''}>${esc(MEALS[id].time === 'Tag' ? 'Tag' : MEALS[id].time)} · ${esc(MEALS[id].title)}</option>`).join('')}
    </select>
    <label class="lbl" for="ckText">${isSwap ? 'Was willst du stattdessen essen?' : 'Notiz (optional)'}</label>
    <textarea id="ckText" class="field" rows="3" placeholder="${isSwap ? 'z. B. 2 Stück Pizza vom Italiener' : 'z. B. extra Sauce drauf'}">${esc(ck.text)}</textarea>
    ${ck.photo ? `<div class="photo"><img src="${ck.photo}" alt="Foto"><button id="photoDel" aria-label="Foto entfernen">${ic('x', 'xs')}</button></div>` : ''}
    <div class="btn-row" style="margin-top:8px">
      <button class="btn" id="camBtn">${ic('camera', 'sm')}Kamera</button>
      <button class="btn" id="libBtn">${ic('image', 'sm')}Mediathek</button>
    </div>
    <input type="file" id="camInput" class="hidden-input" accept="image/*" capture="environment">
    <input type="file" id="libInput" class="hidden-input" accept="image/*">
    <div class="gap-16"></div>
    <button class="btn primary" id="ckGo" ${ck.busy ? 'disabled' : ''}>${isSwap ? 'Prüfen' : 'Portion checken'}</button>
    <div id="ckOut">${ck.busy ? skeletonCards(1) : renderCheckOut()}</div>
  `;
}
function emergencyBox() {
  return `<div class="emergency"><h3>${ic('alert')}Möglicher Notfall</h3><p>Geh bitte sofort in die Notaufnahme oder ruf den Notruf an – nicht abwarten.</p>
    <a class="call-btn" href="tel:112">${ic('phone')}112 anrufen</a></div>`;
}
function renderCheckOut() {
  let h = '';
  if (ck.emergency) h += emergencyBox();
  if (ck.error) h += errNote(ck.error);
  const r = ck.result;
  if (!r) return h;
  const plan = MEALS[r.meal];
  if (r.type === 'swap') {
    const c = { gruen: ['v-green', 'Passt'], gelb: ['v-yellow', 'Passt mit Anpassung'], rot: ['v-red', 'Lieber nicht'] }[r.ampel] || ['v-yellow', 'Passt mit Anpassung'];
    h += `<div class="result">
      <div class="verdict ${c[0]}"><i></i>${c[1]}</div>
      <h3>${esc(r.titel || c[1])}</h3>
      <p>${esc(r.antwort)}</p>
      ${r.anpassung ? `<div class="extra"><span class="k">Anpassung</span>${esc(r.anpassung)}</div>` : ''}
      ${r.alternative ? `<div class="extra"><span class="k">Besser</span>${esc(r.alternative)}</div>` : ''}
      ${r.kcal > 0 ? `
        <div class="kv"><span>Dein Essen</span><b>ca. ${fmt(r.kcal)} kcal · ${fmt(r.protein)} g P</b></div>
        ${r.ampel === 'gelb' && r.kcalAngepasst ? `<div class="kv"><span>Angepasst</span><b>ca. ${fmt(r.kcalAngepasst)} kcal · ${fmt(r.proteinAngepasst)} g P</b></div>` : ''}
        <div class="kv"><span>Plan: ${esc(plan.title)}</span><b>${plan.kcal} kcal · ${plan.protein} g P</b></div>
        <div class="est">Grobe KI-Schätzung.</div>` : ''}
    </div>
    ${ck.emergency ? '' : `<div class="btn-stack" style="margin-top:16px">${r.ampel !== 'rot' ? `<button class="btn primary" data-capply="eat">Übernehmen und abhaken</button><button class="btn" data-capply="plan">Nur als Ersatz eintragen</button>` : `<button class="btn" data-capply="plan">Trotzdem als Ersatz eintragen</button>`}</div>`}`;
  } else {
    const c = { 'zu viel': ['v-yellow', 'Zu viel'], 'okay': ['v-green', 'Passt so'], 'zu wenig': ['v-yellow', 'Zu wenig'] }[r.urteil] || ['v-green', 'Passt so'];
    h += `<div class="result">
      <div class="verdict ${c[0]}"><i></i>Portion</div>
      <h3>${c[1]}</h3>
      <p>${esc(r.antwort)}</p>
      <div class="kv"><span>Teller</span><b>ca. ${fmt(r.kcal)} kcal · ${fmt(r.protein)} g P</b></div>
      <div class="kv"><span>Plan: ${esc(plan.title)}</span><b>${plan.kcal} kcal · ${plan.protein} g P</b></div>
      <div class="est">Grobe KI-Schätzung anhand des Fotos.</div>
    </div>
    ${ck.emergency ? '' : '<button class="btn primary" data-capply="portion" style="margin-top:16px">Werte übernehmen und abhaken</button>'}`;
  }
  return h;
}
function resizeImage(file, max = 1024) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
    img.src = url;
  });
}
const EMERGENCY_RX = /(starke?n?|heftige?n?|extreme?n?|krasse?n?)\s+(bauch|magen)\s*schmerz|bauchschmerz\w*.{0,30}(rücken|stark|heftig|extrem|krass)|(rücken).{0,30}bauchschmerz|dauer[\s-]*erbrech|(ständig|dauernd|immer wieder|nonstop|ununterbrochen)\s+(kotz|erbrech|übergeb)|nichts\s+(bleibt\s+)?drin|harte?n?\s+bauch|bauch\s+(ist\s+)?(ganz\s+)?hart|aufgebläht.{0,40}(kein|ohne)|gelbe\s+(haut|augen)|kaum\s+urin|herzrasen|ohnmacht|bewusstlos|blut\s+(erbroch|im\s+stuhl|gekotzt)/i;

async function runCheck() {
  if (ck.busy) return;
  ck.error = null; ck.result = null;
  ck.emergency = EMERGENCY_RX.test(ck.text);
  const isSwap = ck.mode === 'swap';
  if (isSwap && !ck.text.trim() && !ck.photo) { ck.error = { kind: 'warn', icon: 'edit', html: 'Schreib kurz, was du essen willst, oder mach ein Foto.' }; return renderCheckOnly(); }
  if (!isSwap && !ck.photo) { ck.error = { kind: 'warn', icon: 'camera', html: 'Mach zuerst ein Foto von deinem Teller.' }; return renderCheckOnly(); }
  if (!state.settings.apiKey) { ck.error = friendlyError({ kind: 'nokey' }); return renderCheckOnly(); }
  const m = MEALS[ck.meal];
  const context = `${aiContext()}
Plan-Mahlzeit: "${m.title}" um ${mealTimeLabel(m)} – ${m.desc} – ${m.kcal} kcal, ${m.protein} g Protein.`;
  const prompt = isSwap ? `${context}

Der Nutzer will diese Plan-Mahlzeit ersetzen durch: ${ck.text.trim() ? '"' + ck.text.trim() + '"' : '(siehe Foto)'}${ck.photo ? ' – Foto des Essens ist angehängt.' : ''}

Schätze grob kcal und Protein der Alternative, vergleiche mit der Plan-Mahlzeit und bewerte mit Ampel:
- "gruen" = passt
- "gelb" = passt mit Anpassung (z. B. nur die Hälfte, Proteinpudding dazu)
- "rot" = lieber nicht (kurzer Grund + Alternative, die nichts von "Mag ich nicht" enthält)

Antworte NUR mit JSON:
{"ampel":"gruen|gelb|rot","titel":"max. 6 Wörter","kcal":Zahl,"protein":Zahl,"antwort":"1–3 kurze lockere Sätze mit Grund, Werte als Schätzung","anpassung":"bei gelb: konkrete Anpassung, sonst leer","kcal_angepasst":Zahl oder null,"protein_angepasst":Zahl oder null,"alternative":"bei rot: bessere Alternative, sonst leer","notfall":true|false}` : `${context}

Auf dem Foto ist der Teller des Nutzers.${ck.text.trim() ? ' Notiz vom Nutzer: "' + ck.text.trim() + '".' : ''}
Schätze grob kcal und Protein der Menge auf dem Foto und sag, ob die Menge zur Plan-Mahlzeit passt.

Antworte NUR mit JSON:
{"urteil":"zu viel|okay|zu wenig","kcal":Zahl,"protein":Zahl,"antwort":"1–3 kurze lockere Sätze, z. B. was weglassen oder ergänzen, Werte als Schätzung","notfall":true|false}`;

  ck.busy = true; renderCheckOnly(true);
  try {
    const data = await callGemini(prompt, ck.photo);
    if (data.notfall === true) ck.emergency = true;
    const n0 = (x) => { const n = Math.round(num(x)); return n > 0 ? n : 0; };
    if (isSwap) {
      let ampel = String(data.ampel || '').toLowerCase().replace('ü', 'ue');
      if (!['gruen', 'gelb', 'rot'].includes(ampel)) ampel = ampel.includes('rot') ? 'rot' : ampel.includes('gr') ? 'gruen' : 'gelb';
      ck.result = { type: 'swap', meal: ck.meal, ampel, titel: data.titel, antwort: data.antwort || '', anpassung: data.anpassung || '', alternative: data.alternative || '',
        kcal: n0(data.kcal), protein: n0(data.protein), kcalAngepasst: n0(data.kcal_angepasst), proteinAngepasst: n0(data.protein_angepasst), label: (ck.text.trim() || 'Ersatz (Foto)').slice(0, 60) };
    } else {
      let u = String(data.urteil || 'okay').toLowerCase();
      u = u.includes('viel') ? 'zu viel' : u.includes('wenig') ? 'zu wenig' : 'okay';
      ck.result = { type: 'portion', meal: ck.meal, urteil: u, antwort: data.antwort || '', kcal: n0(data.kcal), protein: n0(data.protein) };
    }
  } catch (e) { ck.error = friendlyError(e); }
  finally { ck.busy = false; renderCheckOnly(true); }
}
function renderCheckOnly(full) {
  if (route !== 'check') return;
  if (full) rerenderKeepScroll(); else $('#ckOut').innerHTML = renderCheckOut();
  const out = $('#ckOut');
  if (out && out.firstElementChild && (ck.busy || ck.result || ck.error || ck.emergency)) out.firstElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function applyCheck(kind) {
  const r = ck.result; if (!r) return;
  const rec = dayRecord();
  if (r.type === 'swap') {
    const useAdj = r.ampel === 'gelb' && r.kcalAngepasst;
    rec.swap[r.meal] = cleanDish({ title: r.label, desc: 'KI-Check: ' + ({ gruen: 'passt', gelb: 'passt mit Anpassung', rot: 'lieber nicht' }[r.ampel]) + (r.anpassung ? ' – ' + r.anpassung : ''),
      kcal: useAdj ? r.kcalAngepasst : r.kcal, protein: useAdj ? (r.proteinAngepasst || r.protein) : r.protein, src: 'check' });
    if (kind === 'eat') rec.eaten[r.meal] = true;
  } else {
    rec.swap[r.meal] = cleanDish({ title: MEALS[r.meal].title, desc: 'Werte aus dem Portions-Check', kcal: r.kcal, protein: r.protein, ing: MEALS[r.meal].ing, src: 'check' });
    rec.eaten[r.meal] = true;
  }
  save();
  ck.result = null; ck.text = ''; ck.photo = null; ck.emergency = false;
  toast('Eingetragen');
  go('heute');
}

/* ================= MAL WAS NEUES / MEINE GERICHTE ================= */
const ideas = { meal: null, list: [], busy: false, error: null };
function dishCard(d0, i, kind, target) {
  const d = adaptDish(d0);
  const hit = dislikeHit(d);
  const est = d.src === 'ai' ? 'ca. ' : '';
  const fit = target ? fitsMeal(d, target) : null;
  return `<article class="dish">
    <div class="dish-head"><div>${d.slot ? `<div class="kicker">${esc(d.slot)}</div>` : ''}<h3>${esc(d.title)}</h3></div>${starBtn(`data-${kind}star="${i}"`, isFav(d.title))}</div>
    ${d.desc ? `<p class="desc">${esc(d.desc)}</p>` : ''}
    ${d !== d0 && !hit ? `<div class="tl-swap" style="margin:0 0 12px">${ic('ban', 'xs')}Angepasst – ohne ${esc(subTermsOf(d).join(', '))}</div>` : ''}
    ${hit ? `<div class="tl-swap warn" style="margin:0 0 12px">${ic('ban', 'xs')}Enthält ${esc(hit)}</div>` : ''}
    <div class="stats">
      <div class="stat"><div class="v">${est}${fmt(d.kcal)}</div><div class="k">kcal</div></div>
      <div class="stat"><div class="v">${est}${fmt(d.protein)}</div><div class="k">g Protein</div></div>
      ${fit !== null ? `<div class="stat" style="align-self:flex-end"><span class="fit-tag ${fit ? 'ok' : ''}">${ic(fit ? 'check' : 'info', 'xs')}${fit ? 'passt (±15 %)' : 'weicht etwas ab'}</span></div>` : ''}
    </div>
    ${d.ing && d.ing.length ? `<div class="sub-h">Zutaten</div><ul class="ing-list">${d.ing.map(x => `<li><span>${esc(ingName(x[0]))}</span><span>${esc(x[1] == null ? (x[2] || '') : fmtQty(x[1], x[2]))}</span></li>`).join('')}</ul>` : ''}
    ${d.steps ? `<div class="sub-h">So geht's</div><p class="steps">${esc(d.steps)}</p>` : ''}
    ${d.src === 'ai' ? '<div class="est">Werte sind grobe KI-Schätzungen.</div>' : ''}
    ${kind === 'idea' ? `<div class="btn-row"><button class="btn primary" data-ideaapply="${i}|today">Heute</button><button class="btn" data-ideaapply="${i}|week">Jeden ${DAYS_SHORT[currentDayIdx()]}</button></div>`
      : `<div class="btn-row"><button class="btn primary" data-favapply="${i}">In den Plan</button><button class="btn" data-favdel="${i}">${ic('trash', 'sm')}Entfernen</button></div>`}
  </article>`;
}
function viewNeu() {
  const ids = planForDay(currentDayIdx());
  if (!ideas.meal || !ids.includes(ideas.meal)) ideas.meal = ids.find(id => MEALS[id].main);
  const m = MEALS[ideas.meal];
  return `
    <p class="lead">Drei neue Gerichte in deinem Stil – schnell, Airfryer oder Mikrowelle, Zutaten von Lidl und Netto.</p>
    ${!state.settings.apiKey ? keyNotice() : ''}
    <label class="lbl" for="neuMeal">Für welche Mahlzeit</label>
    <select id="neuMeal" class="field">${ids.map(id => `<option value="${id}" ${id === ideas.meal ? 'selected' : ''}>${esc(MEALS[id].time === 'Tag' ? 'Tag' : MEALS[id].time)} · ${esc(MEALS[id].title)}</option>`).join('')}</select>
    <p class="foot-note" style="text-align:left;margin:8px 4px 0">Ziel ca. ${m.kcal} kcal und ${m.protein} g Protein (±15 %)${state.dislikes.length ? ` · ohne ${esc(state.dislikes.join(', '))}` : ''}</p>
    <div class="gap-16"></div>
    <button class="btn primary" id="neuGo" ${ideas.busy ? 'disabled' : ''}>${ic('sparkle', 'sm')}3 Ideen holen</button>
    ${ideas.error ? errNote(ideas.error) : ''}
    <div id="ideaList" style="margin-top:24px">${ideas.busy ? skeletonCards(3) : ideas.list.map((d, i) => dishCard(d, i, 'idea', m)).join('')}</div>
    ${!ideas.busy && !ideas.list.length && !ideas.error ? empty('sparkle', 'Bereit für was Neues', 'Wähle eine Mahlzeit und hol dir Ideen. Was dir gefällt, speicherst du mit dem Stern.') : ''}
  `;
}
function viewGerichte() {
  const f = state.favorites;
  return f.length ? f.map((d, i) => dishCard(d, i, 'fav')).join('') + `<div class="gap-8"></div><button class="btn" data-nav="neu">${ic('sparkle', 'sm')}Mal was Neues</button>`
    : empty('star', 'Noch keine Gerichte', 'Tippe bei einem Gericht auf den Stern – im Tagesplan, beim Tauschen oder bei neuen Ideen. Gespeicherte Gerichte stehen beim Tauschen oben und gehen auch offline.', `<div class="gap-24"></div><button class="btn" data-nav="neu" style="max-width:280px;margin:0 auto">${ic('sparkle', 'sm')}Ideen holen</button>`);
}

/* ================= MAG ICH NICHT ================= */
const DISLIKE_IDEAS = ['Paprika', 'Zwiebeln', 'Pilze', 'Brokkoli', 'Tomaten', 'Gurke', 'Spinat', 'Erbsen', 'Mais', 'Bohnen', 'Oliven', 'Kokos'];
function viewMagNicht() {
  const list = state.dislikes;
  const sugg = DISLIKE_IDEAS.filter(x => !list.some(l => stem(l) === stem(x)));
  return `
    <p class="lead">Was hier steht, schlägt die KI nie vor. Feste Alternativen und Vorkoch-Gerichte damit werden ausgeblendet.</p>
    <div class="add-row">
      <input id="dlInput" class="field" type="text" placeholder="Lebensmittel eintragen" autocomplete="off" enterkeyhint="done" aria-label="Lebensmittel">
      <button class="btn primary" id="dlAdd" aria-label="Hinzufügen">${ic('plus')}</button>
    </div>
    <div class="label">Mag ich nicht<span class="aside">${list.length}</span></div>
    ${list.length ? `<div class="tags">${list.map((d, i) => `<span class="tag">${esc(d)}<button data-dldel="${i}" aria-label="${esc(d)} löschen">${ic('x', 'xs')}</button></span>`).join('')}</div>` : '<p class="small faint" style="margin:0 4px">Noch nichts eingetragen.</p>'}
    ${sugg.length ? `<div class="label">Vorschläge</div><div class="tags">${sugg.map(s => `<button class="tag add" data-dlquick="${esc(s)}">${ic('plus', 'xs')}${esc(s)}</button>`).join('')}</div>` : ''}
    ${subRows().length ? `<div class="label">Automatisch ersetzt<span class="aside">${subRows().length}</span></div>
      <div class="group">${subRows().map(r => `<div class="row">${subRowInner(r)}</div>`).join('')}</div>
      <div class="gap-16"></div><button class="btn" data-subsheet>${ic('swap', 'sm')}Ersatz ändern</button>` : ''}
  `;
}
function addDislike(v) {
  v = String(v || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!v) return;
  if (state.dislikes.some(d => stem(d) === stem(v))) { toast('Steht schon drauf'); return; }
  state.dislikes.push(v); save();
  Object.keys(aiCache).forEach(k => delete aiCache[k]);
  recomputeSubs();
  const rows = subRows(v);
  if (rows.length) openSubSheet(v);
  else toast(`„${v}“ eingetragen – kommt in deinem Plan nicht vor`);
}
function removeDislike(i) {
  const term = state.dislikes[i];
  if (term == null) return;
  const affected = subRows(term, true);
  let restore = true;
  if (affected.length) restore = confirm(`„${term}“ entfernt. Original wiederherstellen?\n\nOK = wieder ${term} wie im Plan\nAbbrechen = Ersatz behalten`);
  state.dislikes.splice(i, 1);
  if (!restore) {
    Object.values(state.subs).forEach(x => { if (x.term === term) x.keep = true; });
    Object.values(state.dishSubs).forEach(x => { if (x.term === term) x.keep = true; });
  }
  Object.keys(aiCache).forEach(k => delete aiCache[k]);
  recomputeSubs();
  toast(restore && affected.length ? 'Original wiederhergestellt' : `„${term}“ gelöscht`);
}

/* ---- Übersicht: was wurde ersetzt? ---- */
function subTermsOf(d) { return [...new Set((d.subbed || []).map(k => state.subs[k] && state.subs[k].term).filter(Boolean))]; }
function subRowInner(r, busy) {
  if (r.type === 'ing') {
    const s = state.subs[r.key]; const o = subOption(r.key, s);
    if (!s || !o) return '';
    const places = placesOfKey(r.key);
    return `<span class="lead-ic">${ic('swap')}</span><span class="grow"><div class="title">${esc(ingName(r.key))} <span class="muted" style="font-weight:400">ersetzt durch</span> ${esc(o.name)}${s.opt === 'ai' ? '<span class="mini-tag">KI</span>' : ''}${s.keep ? '<span class="mini-tag">behalten</span>' : ''}</div>
      <div class="sub">${places.length ? 'in: ' + esc(places.join(' · ')) : 'kommt gerade nirgends vor'}</div></span>`;
  }
  const s = state.dishSubs[r.mealId]; if (!s) return '';
  const m = MEALS[r.mealId];
  const to = s.dish ? adaptDish(s.dish).title : null;
  return `<span class="lead-ic">${ic('utensils')}</span><span class="grow"><div class="title">${esc(m.title)} <span class="muted" style="font-weight:400">ersetzt durch</span> ${busy ? 'KI sucht …' : to ? esc(to) : 'kein Ersatz'}${s.alt === 'ai' ? '<span class="mini-tag">KI</span>' : ''}</div>
    <div class="sub">${to || busy ? 'in: ' + esc(mealPlaces(r.mealId)) : 'Offline nichts Passendes – mit API-Key sucht die KI einen Ersatz.'}</div></span>`;
}
function openSubSheet(term) {
  const ctx = { busy: {}, err: null };
  const rowsNow = () => subRows(term);
  const autoAI = () => rowsNow().forEach(r => { if (r.type === 'dish' && !state.dishSubs[r.mealId].dish && state.settings.apiKey && navigator.onLine) nextDishSub(r.mealId, ctx); });
  ctx.render = () => {
    const rows = rowsNow();
    return `${sheetHead(term ? `Ohne ${esc(term)}` : 'Automatisch ersetzt', rows.length ? 'Ersetzt mit ähnlichen kcal und Protein (±15 %)' : 'Nichts zu ersetzen')}
      <div class="group" style="margin-top:8px">${rows.map(r => {
        const id = r.type === 'ing' ? 'i:' + r.key : 'd:' + r.mealId;
        return `<div class="row" style="align-items:flex-start;flex-wrap:wrap">${subRowInner(r, ctx.busy[id])}
          <div style="flex-basis:100%;padding-left:44px;margin-top:-4px">${ctx.busy[id] ? '<span class="thinking" style="margin:0"><span class="dots"><i></i><i></i><i></i></span>KI sucht</span>'
            : `<button class="chip-btn" data-subnext="${esc(id)}">${ic('swap')}Anderen Ersatz zeigen</button>${(r.type === 'ing' ? state.subs[r.key] : state.dishSubs[r.mealId]).keep ? ` <button class="chip-btn" data-subundo="${esc(id)}">${ic('undo')}Original</button>` : ''}`}</div></div>`;
      }).join('')}</div>
      ${ctx.err ? errNote(ctx.err) : ''}
      <p class="foot-note" style="text-align:left">Plan, Einkaufslisten, kcal und Protein und das Vorkochen sind schon angepasst.</p>
      <div class="sheet-foot"><button class="btn primary" data-close>Übernehmen</button></div>`;
  };
  ctx.onClick = async (e) => {
    const u = e.target.closest('[data-subundo]');
    if (u) { const id = u.dataset.subundo; if (id.startsWith('i:')) delete state.subs[id.slice(2)]; else delete state.dishSubs[id.slice(2)]; save(); toast('Original wiederhergestellt'); refreshAll(); return; }
    const b = e.target.closest('[data-subnext]'); if (!b) return;
    const id = b.dataset.subnext;
    ctx.err = null;
    if (id.startsWith('i:')) await nextIngSub(id.slice(2), ctx); else await nextDishSub(id.slice(2), ctx);
  };
  openSheet(ctx);
  autoAI();
}
const refreshAll = () => { if (sheetCtx) renderSheet(); rerenderKeepScroll(); };
async function nextIngSub(k, ctx) {
  const s = state.subs[k]; if (!s) return;
  const order = [...validOpts(k), 'ai'];
  const next = order[(order.indexOf(s.opt) + 1) % order.length];
  if (next !== 'ai') { s.opt = next; save(); haptic(); refreshAll(); return; }
  const id = 'i:' + k;
  ctx.busy[id] = true; refreshAll();
  try {
    const tried = [...validOpts(k).map(i => SUBS[k].opts[i].name), s.ai && s.ai.name].filter(Boolean);
    const o = await aiIngredientSub(k, tried);
    if (o) { s.ai = o; s.opt = 'ai'; save(); }
    else ctx.err = { kind: 'warn', icon: 'info', html: 'Die KI hatte gerade keinen passenden Ersatz. Probier es nochmal.' };
  } catch (err) { ctx.err = friendlyError(err); if (validOpts(k).length) s.opt = validOpts(k)[0]; }
  delete ctx.busy[id]; refreshAll();
}
async function nextDishSub(mealId, ctx) {
  const s = state.dishSubs[mealId]; if (!s) return;
  const alts = altsFor(mealId);
  const cur = typeof s.alt === 'number' ? s.alt : -1;
  if (s.alt !== 'ai' && cur + 1 < alts.length) { s.alt = cur + 1; s.dish = alts[s.alt]._raw || alts[s.alt]; save(); haptic(); refreshAll(); return; }
  const id = 'd:' + mealId;
  if (ctx.busy[id]) return;
  ctx.busy[id] = true; refreshAll();
  try {
    const list = await generateIdeas(mealId, [...alts.map(a => a.title), s.dish && s.dish.title].filter(Boolean));
    if (list.length) { s.dish = list[0]; s.alt = 'ai'; save(); }
    else ctx.err = { kind: 'warn', icon: 'info', html: 'Die KI hatte gerade keinen passenden Ersatz. Probier es nochmal.' };
  } catch (err) {
    ctx.err = friendlyError(err);
    if (alts.length) { s.alt = 0; s.dish = alts[0]._raw || alts[0]; save(); }
  }
  delete ctx.busy[id]; refreshAll();
}
async function aiIngredientSub(k, tried) {
  const ref = SUBS[k].ref;
  const dishes = planUses(k).map(id => MEALS[id].title).slice(0, 5).join('; ');
  const r = rangeOf({ kcal: ref.kcal, protein: ref.protein });
  const prompt = `${aiContext()}

Ersetze die Zutat "${ingName(k)}" (${fmtQty(ref.n, ref.unit)}, ca. ${ref.kcal} kcal, ${ref.protein} g Protein). Sie steckt in: ${dishes || 'seinen Gerichten'}.
Bedingungen:
- genau 1 Ersatz für genau diese Menge, ähnliche Werte: ${Math.max(0, r.lo)}–${r.hi} kcal, ${r.plo}–${r.phi} g Protein
- in seinem Stil, einfach, bei Lidl/Netto erhältlich
- nicht: ${tried.join(', ') || '-'}

Antworte NUR mit JSON:
{"name":"Ersatz (max. 3 Wörter)","menge":Zahl,"einheit":"g|ml|Stück|Scheiben|EL|TL|Portion","kcal":Zahl,"protein":Zahl,"wort":"Wort, das im Gerichtnamen statt ${ingName(k)} stehen soll"}`;
  const g = await callGemini(prompt, null);
  const name = String(g.name || '').slice(0, 40).trim();
  const menge = num(g.menge);
  if (!name || !menge) return null;
  const o = { name, ing: [[matchIng(name), menge, String(g.einheit || 'g')]], kcal: Math.round(num(g.kcal)), protein: Math.round(num(g.protein)), word: String(g.wort || name).slice(0, 30), words: [], ai: true };
  return optionClean(o) ? o : null;
}

/* ================= BURGER-KONTO ================= */
const CHEAT_IDEAS = [
  { title: 'Burger vom Laden', desc: 'Cheeseburger und kleine Pommes', kcal: 800 },
  { title: 'Döner', desc: 'Hähnchen-Döner mit Soße', kcal: 700 },
  { title: 'Pizza vom Italiener', desc: 'Halbe große Pizza, Rest morgen', kcal: 750 }
];
const cheatForm = { title: '', kcal: '' };
function viewKonto() {
  const bal = bankBalance();
  const ready = bal >= BURGER_GOAL;
  const ev = bankEvents().slice().reverse().slice(0, 30);
  return `
    <div class="bank-hero">
      <div class="burger">🍔</div>
      <div class="v">${fmt(bal)}<small> kcal</small></div>
      <div class="goal">${ready ? 'Ziel erreicht' : `Noch ${fmt(BURGER_GOAL - bal)} kcal bis zum Burger`}</div>
      <div class="mini-bar"><span style="width:${Math.min(100, bal / BURGER_GOAL * 100)}%"></span></div>
    </div>
    ${ready ? `<div class="reward"><h3>Du hast dir einen richtigen Burger verdient 🍔</h3><p class="small muted" style="margin:0">Such dir was aus und trag es ein, wenn du es gegessen hast.</p>
      <div class="group">${CHEAT_IDEAS.map((c, i) => `<button class="row link" data-cheatpick="${i}"><span class="grow"><div class="title">${esc(c.title)}</div><div class="sub">${esc(c.desc)} · ca. ${fmt(c.kcal)} kcal</div></span>${ic('plus', 'sm faint')}</button>`).join('')}</div></div>` : ''}
    <div class="label">Gut zu wissen</div>
    <div class="group plain">
      <div class="row">${ic('clock', 'sm faint')}<span class="grow small">Lieber tagsüber oder am frühen Abend – nicht direkt vor dem Schlafen.</span></div>
      <div class="row">${ic('utensils', 'sm faint')}<span class="grow small">In Ruhe essen, nicht alles auf einmal runterschlingen. Satt? Rest einpacken.</span></div>
      <div class="row">${ic('info', 'sm faint')}<span class="grow small">Das Cheat-Meal zählt aufs Konto, nicht in deinen Tagesfortschritt.</span></div>
    </div>
    <div class="label">Cheat-Meal eintragen</div>
    <div class="quick">${CHEAT_IDEAS.map((c, i) => `<button class="chip-btn ${cheatForm.title === c.title ? 'on' : ''}" data-cheatpick="${i}">${esc(c.title)}</button>`).join('')}</div>
    <input id="cheatTitle" class="field" type="text" placeholder="Was gab's?" value="${esc(cheatForm.title)}" aria-label="Was gab es">
    <div class="gap-8"></div>
    <div class="add-row"><input id="cheatKcal" class="field" type="number" inputmode="numeric" placeholder="ca. kcal" value="${esc(cheatForm.kcal)}" aria-label="Kalorien"><button class="btn primary" id="cheatAdd" style="width:auto;padding:0 20px">Eintragen</button></div>
    <div class="label">So füllt sich das Konto</div>
    <div class="surface small muted" style="line-height:1.5">
      An Tagen unter ${fmt(GOALS.kcal)} kcal <b style="color:var(--text)">und</b> mit mindestens ${GOALS.proteinMin} g Protein wandert die Differenz aufs Konto – höchstens ${BANK_MAX_PER_DAY} kcal pro Tag, abgerechnet nach Tagesende.<br><br>
      <b style="color:var(--text)">Iss trotzdem immer deinen Plan.</b> Mahlzeiten auslassen bringt nichts – das Konto ist nur ein Bonus. „Schlechte Tage“ zählen nicht.
    </div>
    ${ev.length ? `<div class="label">Verlauf</div><div class="group plain">${ev.map(e => `<div class="row"><span class="grow"><div class="title">${e.type === 'cheat' ? esc(e.title || 'Cheat-Meal') : 'Gutschrift'}</div><div class="sub">${esc(shortDate(e.date))}</div></span>
      <span class="${e.type === 'cheat' ? 'neg' : 'pos'}" style="font-weight:600;font-variant-numeric:tabular-nums">${e.amount > 0 ? '+' : '−'}${fmt(Math.abs(e.amount))}</span>
      ${e.type === 'cheat' ? `<button class="icon-btn" data-cheatdel="${e.idx}" aria-label="Löschen">${ic('trash', 'xs')}</button>` : ''}</div>`).join('')}</div>` : ''}
  `;
}

/* ================= VORKOCHEN ================= */
const prepDraft = { days: null, sel: [], aiList: [], busy: false, error: null, _all: [] };
function storageRow(x, dishTitle) {
  return `<div class="row"><span class="lead-ic box-num">${x.box}</span><span class="grow"><div class="title">${DAYS[x.di]}, ${esc(dayMonth(x.date))}</div><div class="sub">${esc(dishTitle)}</div></span><span class="store-tag ${x.storage}">${ic(x.storage === 'fridge' ? 'droplet' : 'lock', 'xs')}${x.storage === 'fridge' ? 'Kühlschrank' : 'Gefrierfach'}</span></div>`;
}
function viewPrep() {
  if (prepActive()) {
    const p = state.prep;
    return `
      <p class="lead">Vorkochen läuft. An diesen Tagen ist das Hauptgericht um 18:30 ersetzt – alles andere bleibt wie im Plan.</p>
      <div class="group">${p.plan.map(x => storageRow(x, prepShown(x.dish).title)).join('')}</div>
      <div class="gap-24"></div>
      <div class="btn-stack"><button class="btn primary" data-nav="session">${ic('clock', 'sm')}Kochsession öffnen</button><button class="btn danger" data-prepend>Vorkochen beenden</button></div>
      <p class="foot-note">Beim Beenden gelten wieder dein Plan und deine vorherigen Tausche.</p>`;
  }
  if (!prepDraft.days) { const t = realDayIdx(); prepDraft.days = [t, (t + 1) % 7, (t + 2) % 7, (t + 3) % 7]; }
  const days = prepDraft.days;
  const target = prepTarget(days);
  const favs = state.favorites.map(adaptDish).filter(f => fitsMeal(f, target) && !dislikeHit(f));
  const builtIn = PREP_DISHES.map(b => adaptDish(cleanDish({ ...b, prepId: b.id, src: 'prep' }))).filter(d => !dislikeHit(d) && !isFav(d.title));
  const ai = prepDraft.aiList.filter(d => !isFav(d.title));
  const all = [...favs, ...builtIn, ...ai];
  prepDraft._all = all;
  prepDraft.sel = prepDraft.sel.filter(k => all.some(d => favKey(d.title) === k));
  if (!prepDraft.sel.length && !prepDraft.touched) prepDraft.sel = all.slice(0, Math.min(2, all.length)).map(d => favKey(d.title));
  let i = 0;
  const block = (list) => `<div class="group">${list.map(d => { const idx = i++; return optRow(d, idx, target, prepDraft.sel.includes(favKey(d.title)), 'data-prepopt'); }).join('')}</div>`;
  const chosen = all.filter(d => prepDraft.sel.includes(favKey(d.title)));
  const preview = chosen.length && days.length ? buildPrepPlan(days, chosen) : [];
  return `
    <p class="lead">Einmal kochen, mehrere Tage essen. Die Boxen ersetzen an den gewählten Tagen das Hauptgericht um 18:30.</p>
    <div class="label">Für welche Tage</div>
    ${daySwitcher(days, 'data-prepday', true)}
    <div class="label">Gerichte<span class="aside">Ziel ca. ${target.kcal} kcal · ${target.protein} g P</span></div>
    ${favs.length ? `<div class="sub-label">${ic('star', 'xs')}Meine Gerichte</div>${block(favs)}<div class="sub-label">Meal-Prep-Klassiker</div>` : ''}
    ${block(builtIn)}
    ${ai.length ? `<div class="sub-label">${ic('sparkle', 'xs')}KI-Vorschläge</div>${block(ai)}` : ''}
    ${prepDraft.busy ? skeletonRows(3) : ''}
    ${prepDraft.error ? errNote(prepDraft.error) : ''}
    ${prepDraft.busy ? '' : `<button class="btn" data-prepai style="margin-top:8px">${ic('sparkle', 'sm')}${ai.length ? 'Weitere KI-Vorschläge' : 'KI-Vorschläge (optional)'}</button>`}
    ${preview.length ? `<div class="label">So wird verteilt</div><div class="group">${preview.map(x => storageRow(x, chosen[x.dish].title)).join('')}</div>
      <p class="foot-note" style="text-align:left">Die ersten 3 Tage kommen in den Kühlschrank, alles danach ins Gefrierfach.</p>` : ''}
    <div class="gap-24"></div>
    <button class="btn primary" data-prepstart ${preview.length ? '' : 'disabled'}>Vorkochen starten</button>
    <p class="foot-note">${!days.length ? 'Wähle mindestens einen Tag.' : !chosen.length ? 'Wähle mindestens ein Gericht.' : `${preview.length} ${preview.length === 1 ? 'Box' : 'Boxen'} · Zutaten landen automatisch in der Einkaufsliste.`}</p>
  `;
}

/* ---- Kochsession: Timer & Wake Lock ---- */
let wakeLock = null, wakeWanted = false;
async function startWake() {
  wakeWanted = true;
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; if (route === 'session') rerenderKeepScroll(); });
    }
  } catch (e) { wakeLock = null; }
}
function stopWake() { wakeWanted = false; if (wakeLock) { const w = wakeLock; wakeLock = null; w.release().catch(() => {}); } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wakeWanted && !wakeLock && route === 'session') startWake().then(() => rerenderKeepScroll()); });

const timers = []; // { id, label, end, done }
let timerLoop = null, audioCtx = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach(t => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.3, audioCtx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.25);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.3);
    });
  } catch (e) { /* kein Ton */ }
}
function toggleTimer(idx, label, min) {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.resume) audioCtx.resume(); } catch (e) { /* */ }
  const ex = timers.find(t => t.id === idx);
  if (ex) timers.splice(timers.indexOf(ex), 1);
  else timers.push({ id: idx, label, end: Date.now() + min * 60000, done: false });
  if (timers.length && !timerLoop) timerLoop = setInterval(tickTimers, 1000);
  tickTimers(); rerenderKeepScroll();
}
function mmss(ms) { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function tickTimers() {
  const now = Date.now();
  timers.forEach(t => {
    if (!t.done && now >= t.end) { t.done = true; beep(); haptic([200, 100, 200]); toast(`Timer fertig: ${t.label}`); if (route === 'session') rerenderKeepScroll(); }
  });
  document.querySelectorAll('[data-tleft]').forEach(el => { const t = timers.find(x => x.id === +el.dataset.tleft); if (t) el.textContent = t.done ? 'Fertig' : mmss(t.end - now); });
  if (!timers.length && timerLoop) { clearInterval(timerLoop); timerLoop = null; }
}

function viewSession() {
  if (!prepActive()) return empty('bowl', 'Kein Vorkochen aktiv', 'Starte das Vorkochen, dann bekommst du hier eine Anleitung für alles zusammen.', `<div class="gap-24"></div><button class="btn primary" data-nav="prep" style="max-width:280px;margin:0 auto">Vorkochen einrichten</button>`);
  const p = state.prep;
  const s = buildSession();
  const doneCount = s.steps.filter((_, i) => p.done[i]).length;
  const wakeSupported = 'wakeLock' in navigator;
  return `
    <div class="session-stats">
      <div><div class="v">${s.total}<small> Min.</small></div><div class="k">Kochzeit, ca.</div></div>
      <div><div class="v">${s.nBoxes}</div><div class="k">${s.nBoxes === 1 ? 'Box' : 'Boxen'}</div></div>
      <div><div class="v">${doneCount}<small>/${s.steps.length}</small></div><div class="k">Schritte</div></div>
    </div>
    <div class="progress-line"><span style="width:${doneCount / s.steps.length * 100}%"></span></div>
    <p class="foot-note" style="text-align:left;margin:8px 4px 16px">Plus ca. 45 Min. Abkühlen. Was lange dauert, startet zuerst und läuft nebenbei.</p>
    <div class="group">
      <button class="row link" data-wake><span class="lead-ic">${ic('today')}</span><span class="grow"><div class="title">Bildschirm bleibt an</div><div class="sub">${wakeSupported ? (wakeLock ? 'An – solange diese Seite offen ist' : 'Aus') : 'Hier nicht verfügbar – ggf. Auto-Sperre kurz ausschalten'}</div></span><span class="switch ${wakeLock ? 'on' : ''}"></span></button>
    </div>
    ${timers.length ? `<div class="label">Timer</div><div class="group">${timers.map(t => `<div class="row"><span class="lead-ic">${ic('clock')}</span><span class="grow"><div class="title">${esc(t.label)}</div></span><span class="timer-left ${t.done ? 'accent' : ''}" data-tleft="${t.id}">${t.done ? 'Fertig' : mmss(t.end - Date.now())}</span><button class="icon-btn" data-timer="${t.id}" aria-label="Timer stoppen">${ic('x', 'xs')}</button></div>`).join('')}</div>` : ''}
    <div class="label">Ablauf</div>
    <div class="group">${s.steps.map((st, i) => {
      const on = !!p.done[i];
      const running = timers.find(t => t.id === i);
      return `<div class="row step ${on ? 'on' : ''}">
        <button class="check ${on ? 'on' : ''}" data-step="${i}" data-pop="step${i}" aria-label="Schritt ${i + 1} erledigt" aria-pressed="${on}">${ic('check')}</button>
        <span class="grow">
          <div class="title"><span class="step-n">${i + 1}</span>${esc(st.title)}${st.parallel ? '<span class="mini-tag">nebenbei</span>' : ''}</div>
          <div class="step-text">${esc(st.text)}</div>
          ${st.dur ? `<button class="chip-btn ${running ? 'on' : ''}" data-timer="${i}" data-tlabel="${esc(st.title)}" data-tmin="${st.dur}" style="margin-top:12px">${ic('clock')}${running ? (running.done ? 'Fertig – stoppen' : `<span data-tleft="${i}">${mmss(running.end - Date.now())}</span>`) : `Timer ${st.dur} Min.`}</button>` : ''}
        </span>
      </div>`;
    }).join('')}</div>
    <div class="label">Boxen</div>
    <div class="group">${p.plan.map(x => storageRow(x, prepShown(x.dish).title)).join('')}</div>
    <div class="label">Sicher lagern</div>
    <div class="group plain">
      <div class="row">${ic('droplet', 'sm faint')}<span class="grow small">Kühlschrank nur für die ersten 3 Tage, alles danach einfrieren.</span></div>
      <div class="row">${ic('moon', 'sm faint')}<span class="grow small">Gefrorene Box am Vorabend in den Kühlschrank stellen – die App erinnert dich auf „Heute“.</span></div>
      <div class="row">${ic('utensils', 'sm faint')}<span class="grow small">Komplett heiß machen – überall dampfend, auch in der Mitte. Nur einmal aufwärmen.</span></div>
    </div>
    <div class="gap-24"></div>
    <button class="btn danger" data-prepend>Vorkochen beenden</button>
  `;
}

/* ================= MEHR & CO ================= */
function viewMehr() {
  const row = (nav, icon, title, trail = '') => `<button class="row link" data-nav="${nav}"><span class="lead-ic">${ic(icon)}</span><span class="grow"><div class="title">${title}</div></span>${trail !== '' ? `<span class="badge-count">${trail}</span>` : ''}${ic('chevronRight', 'sm faint')}</button>`;
  return `
    <div class="group">
      ${row('gerichte', 'star', 'Meine Gerichte', state.favorites.length || '')}
      ${row('neu', 'sparkle', 'Mal was Neues')}
      ${row('prep', 'bowl', 'Vorkochen', prepActive() ? 'aktiv' : '')}
      ${row('magnicht', 'ban', 'Mag ich nicht', state.dislikes.length || '')}
      ${row('konto', 'wallet', 'Burger-Konto', fmt(bankBalance()) + ' kcal')}
    </div>
    <div class="gap-24"></div>
    <div class="group">
      ${row('regeln', 'book', 'Meine 5 Regeln')}
      ${row('verlauf', 'chart', 'Verlauf')}
      ${row('notfall', 'alert', 'Notfall')}
      ${row('einstellungen', 'sliders', 'Einstellungen', state.settings.apiKey ? '' : 'Key fehlt')}
    </div>
    <p class="foot-note">Alle Daten bleiben auf diesem iPhone. Die App ersetzt keine ärztliche Beratung.</p>
  `;
}
function viewRegeln() {
  return `<div class="group">${RULES.map((r, i) => `<div class="rule"><span class="n">${String(i + 1).padStart(2, '0')}</span><div><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p></div></div>`).join('')}</div>`;
}
function viewNotfall() {
  return `
    <a class="call-btn" href="tel:112">${ic('phone')}112 anrufen</a>
    <div class="label">Sofort 112 oder Notaufnahme bei</div>
    <div class="group">${WARNINGS.map(w => `<div class="warn-row">${ic('alert', 'sm')}<span>${esc(w)}</span></div>`).join('')}</div>
    <div class="label">Am Telefon sagen</div>
    <div class="surface small muted" style="line-height:1.5">Wo bist du? Was ist passiert? Dass du ein GLP-1-Mittel nimmst. Dann warten, bis nachgefragt wird.</div>
    <div class="gap-16"></div>
    <a class="btn" href="tel:116117">${ic('phone', 'sm')}Bereitschaftsdienst 116 117</a>
    <p class="foot-note">Nicht sicher, ob es ein Notfall ist? Der ärztliche Bereitschaftsdienst hilft.</p>
  `;
}
function viewVerlauf() {
  const dates = Object.keys(state.days).sort().reverse().slice(0, 30);
  if (!dates.length) return empty('chart', 'Noch kein Verlauf', 'Hake auf „Heute“ deine Mahlzeiten ab – hier siehst du dann jeden Tag.');
  return `<div class="group plain">${dates.map(d => {
    const rec = state.days[d];
    const t = dayTotals(d);
    const c = dayCredit(d);
    const label = d === todayISO() ? 'Heute' : shortDate(d);
    const pOk = t.protein >= GOALS.proteinMin;
    return `<div class="row" style="align-items:flex-start"><span class="grow"><div class="title">${esc(label)}</div>
      <div class="sub">${t.eatenCount}/${t.count} Mahlzeiten${c ? ` · Konto +${c}` : ''}</div>
      <button class="chip-btn ${rec.bad ? 'on' : ''}" data-badday="${d}" style="margin-top:8px">${ic('moon')}Schlechter Tag</button></span>
      <span style="text-align:right;font-variant-numeric:tabular-nums"><div style="font-weight:600">${fmt(t.kcal)} kcal</div><div class="sub" style="color:${pOk ? 'var(--text)' : 'var(--text-2)'}">${fmt(t.protein)} g P${pOk ? ' ' + ic('check', 'xs') : ''}</div></span></div>`;
  }).join('')}</div><p class="foot-note">Häkchen = Proteinziel erreicht</p>`;
}
function viewEinstellungen() {
  const s = state.settings;
  const swaps = Object.entries(state.weekSwaps).flatMap(([di, o]) => Object.entries(o || {}).map(([mid, d]) => ({ di: +di, mid, d })));
  return `
    <label class="lbl" for="apiKey">Gemini-API-Key</label>
    <input id="apiKey" class="field" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="AIza…" value="${esc(s.apiKey)}">
    <div class="btn-row" style="margin-top:8px"><button class="btn" id="keyShow">Anzeigen</button><button class="btn" id="keyPaste">Einfügen</button></div>
    <div class="gap-8"></div>
    <button class="btn primary" id="keySave">Speichern und testen</button>
    <div id="keyOut"></div>
    <p class="foot-note" style="text-align:left">Nur auf diesem Gerät gespeichert und nur an Google geschickt. Kostenlos: aistudio.google.com → „Get API key“.</p>
    ${s.apiKey ? '<button class="btn quiet" id="keyDel">Key löschen</button>' : ''}

    <label class="lbl" for="model" style="margin-top:32px">KI-Modell</label>
    <select id="model" class="field">
      <option value="auto" ${s.model === 'auto' ? 'selected' : ''}>Automatisch (empfohlen)</option>
      ${MODEL_CHAIN.map(m => `<option value="${m}" ${s.model === m ? 'selected' : ''}>${m}</option>`).join('')}
    </select>

    <div class="label">Plan</div>
    <div class="group">
      <button class="row link" data-prepswitch><span class="lead-ic">${ic('bowl')}</span><span class="grow"><div class="title">Vorkochen</div><div class="sub">${prepActive() ? `Aktiv · ${state.prep.plan.map(p => DAYS_SHORT[p.di]).join(', ')}` : 'Aus'}</div></span><span class="switch ${prepActive() ? 'on' : ''}"></span></button>
      ${swaps.map(x => `<div class="row"><span class="lead-ic">${ic('swap')}</span><span class="grow"><div class="title">${DAYS[x.di]} · ${esc(MEALS[x.mid].time)}</div><div class="sub">${esc(x.d.title)} statt ${esc(MEALS[x.mid].title)}</div></span><button class="btn sm" data-unweek="${x.di}|${x.mid}">Original</button></div>`).join('')}
    </div>
    ${!swaps.length ? '<p class="foot-note" style="text-align:left">Keine dauerhaften Tausche. Beim Tauschen „Jeden …“ wählen.</p>' : ''}

    <div class="label">Daten</div>
    <div class="btn-stack"><button class="btn" id="resetToday">Heutige Häkchen zurücksetzen</button><button class="btn danger" id="resetAll">Alle Daten löschen</button></div>
    <p class="foot-note">Version ${APP_VERSION}</p>
  `;
}

const VIEWS = {
  heute: viewHeute, zutaten: viewZutaten, einkauf: viewEinkauf, check: viewCheck, mehr: viewMehr,
  regeln: viewRegeln, notfall: viewNotfall, verlauf: viewVerlauf, einstellungen: viewEinstellungen,
  konto: viewKonto, gerichte: viewGerichte, neu: viewNeu, magnicht: viewMagNicht, prep: viewPrep, session: viewSession
};

/* ================= Formular-Events nach dem Rendern ================= */
const AFTER = {
  check() {
    $('#ckMeal').addEventListener('change', e => { ck.meal = e.target.value; ck.result = null; });
    $('#ckText').addEventListener('input', e => { ck.text = e.target.value; });
    const onFile = async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try { ck.photo = await resizeImage(f); ck.result = null; ck.error = null; rerenderKeepScroll(); }
      catch (err) { toast('Foto konnte nicht geladen werden'); }
    };
    $('#camInput').addEventListener('change', onFile);
    $('#libInput').addEventListener('change', onFile);
    $('#camBtn').addEventListener('click', () => $('#camInput').click());
    $('#libBtn').addEventListener('click', () => $('#libInput').click());
    const del = $('#photoDel'); if (del) del.addEventListener('click', () => { ck.photo = null; rerenderKeepScroll(); });
    $('#ckGo').addEventListener('click', () => { ck.text = $('#ckText').value; runCheck(); });
  },
  neu() {
    $('#neuMeal').addEventListener('change', e => { ideas.meal = e.target.value; ideas.list = []; ideas.error = null; render(false); });
    $('#neuGo').addEventListener('click', async () => {
      if (ideas.busy) return;
      ideas.busy = true; ideas.error = null; rerenderKeepScroll();
      const l0 = $('#ideaList'); if (l0) l0.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try {
        const avoid = [...fixedAlternatives(ideas.meal).map(d => d.title), ...state.favorites.map(f => f.title), ...ideas.list.map(d => d.title)];
        const list = await generateIdeas(ideas.meal, avoid);
        ideas.list = list;
        if (!list.length) ideas.error = { kind: 'warn', icon: 'info', html: 'Gerade keine passenden Ideen. Probier es nochmal.' };
      } catch (err) { ideas.error = friendlyError(err); }
      ideas.busy = false;
      if (route === 'neu') rerenderKeepScroll();
    });
  },
  magnicht() {
    const inp = $('#dlInput');
    const add = () => { addDislike(inp.value); rerenderKeepScroll(); setTimeout(() => $('#dlInput') && $('#dlInput').focus(), 50); };
    $('#dlAdd').addEventListener('click', add);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  },
  konto() {
    $('#cheatTitle').addEventListener('input', e => { cheatForm.title = e.target.value; });
    $('#cheatKcal').addEventListener('input', e => { cheatForm.kcal = e.target.value; });
    $('#cheatAdd').addEventListener('click', () => {
      const k = Math.round(Number(cheatForm.kcal));
      if (!k || k < 50 || k > 5000) { toast('Bitte ungefähre kcal eintragen'); return; }
      if (!confirm(`„${cheatForm.title || 'Cheat-Meal'}“ mit ca. ${k} kcal vom Burger-Konto abbuchen?`)) return;
      state.bank.cheats.push({ date: todayISO(), title: (cheatForm.title || 'Cheat-Meal').slice(0, 60), kcal: k, ts: Date.now() });
      cheatForm.title = ''; cheatForm.kcal = '';
      save(); rerenderKeepScroll(); toast('Eingetragen – genieß es 🍔');
    });
  },
  einstellungen() {
    const inp = $('#apiKey');
    $('#keyShow').addEventListener('click', (e) => { inp.type = inp.type === 'password' ? 'text' : 'password'; e.target.textContent = inp.type === 'password' ? 'Anzeigen' : 'Verbergen'; });
    $('#keyPaste').addEventListener('click', async () => {
      try { const t = await navigator.clipboard.readText(); if (t) { inp.value = t.trim(); toast('Eingefügt'); } }
      catch (e) { inp.focus(); toast('Lang auf das Feld tippen → Einsetzen'); }
    });
    $('#keySave').addEventListener('click', async (e) => {
      const key = inp.value.trim();
      const out = $('#keyOut');
      state.settings.apiKey = key; save();
      if (!key) { out.innerHTML = ''; toast('Key entfernt'); return; }
      const btn = e.currentTarget;
      btn.disabled = true; btn.innerHTML = '<span class="dots"><i></i><i></i><i></i></span> Teste';
      try {
        await callGemini('Antworte nur mit diesem JSON: {"ok":true}', null, key);
        out.innerHTML = note('', 'check', '<b>Gespeichert.</b> Der Key funktioniert.');
      } catch (err) {
        const f = friendlyError(err);
        out.innerHTML = note(f.kind === 'err' ? 'err' : 'warn', f.icon, (err.kind === 'badkey' ? '' : 'Gespeichert, Test gerade nicht möglich. ') + f.html);
      }
      btn.disabled = false; btn.textContent = 'Speichern und testen';
    });
    const del = $('#keyDel');
    if (del) del.addEventListener('click', () => { if (confirm('API-Key wirklich löschen?')) { state.settings.apiKey = ''; save(); rerenderKeepScroll(); toast('Key gelöscht'); } });
    $('#model').addEventListener('change', e => { state.settings.model = e.target.value; save(); toast('Gespeichert'); });
    $('#resetToday').addEventListener('click', () => { if (confirm('Alle Häkchen und Tausche von heute zurücksetzen?')) { delete state.days[todayISO()]; save(); toast('Heute zurückgesetzt'); } });
    $('#resetAll').addEventListener('click', () => { if (confirm('Wirklich ALLE Daten löschen (Häkchen, Verlauf, Listen, Gerichte, Konto, Vorkochen, API-Key)?')) { state = defaultState(); save(); render(false); toast('Alles gelöscht'); } });
  },
  einkauf() {
    const b = $('#shopReset');
    if (b) b.addEventListener('click', () => { if (confirm('Alle Häkchen der Einkaufsliste entfernen?')) { state.shopHave = {}; save(); rerenderKeepScroll(); toast('Liste zurückgesetzt'); } });
  }
};

/* ================= Klicks ================= */
const CLICK_SEL = '[data-nav],[data-day],[data-eat],[data-have],[data-shop],[data-shopday],[data-shopquick],[data-mode],[data-capply],[data-swap],[data-favmeal],[data-ideastar],[data-ideaapply],[data-favstar],[data-favapply],[data-favdel],[data-dldel],[data-subsheet],[data-dlquick],[data-badtoday],[data-badday],[data-cheatpick],[data-cheatdel],[data-unweek],[data-prepswitch],[data-prepday],[data-ostar],[data-prepopt],[data-prepai],[data-prepstart],[data-prepend],[data-step],[data-timer],[data-wake]';
document.addEventListener('click', (e) => {
  if (e.target.closest('#sheet')) return;
  const t = e.target.closest(CLICK_SEL);
  if (!t) return;
  const d = t.dataset;
  if (d.nav) { if (d.nav === route) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; } go(d.nav); return; }
  if (d.day !== undefined) { const i = +d.day; state.override = i === realDayIdx() ? null : { date: todayISO(), dayIdx: i }; dayRecord().dayIdx = i; save(); rerenderKeepScroll(); haptic(); return; }
  if (d.eat) {
    const rec = dayRecord(); rec.dayIdx = currentDayIdx();
    if (rec.eaten[d.eat]) delete rec.eaten[d.eat]; else { rec.eaten[d.eat] = true; popId = 'eat-' + d.eat; }
    dayTotals(); save(); rerenderKeepScroll(); haptic(); return;
  }
  if (d.swap) { openSwap(d.swap); return; }
  if (d.favmeal) { const id = d.favmeal; toggleFav(effectiveDish(id, currentDayIdx(), dayRecord()) || planDish(id), SLOT_OF[id]); rerenderKeepScroll(); return; }
  if (d.have) { const h = haveMap(currentDayIdx()); if (h[d.have]) delete h[d.have]; else { h[d.have] = true; popId = 'data-have' + d.have; } save(); rerenderKeepScroll(); haptic(); return; }
  if (d.shop) { if (state.shopHave[d.shop]) delete state.shopHave[d.shop]; else { state.shopHave[d.shop] = true; popId = 'data-shop' + d.shop; } save(); rerenderKeepScroll(); haptic(); return; }
  if (d.shopday !== undefined) { const i = +d.shopday; const s = state.shopDays; const k = s.indexOf(i); if (k >= 0) s.splice(k, 1); else s.push(i); save(); rerenderKeepScroll(); haptic(); return; }
  if (d.shopquick) { const c = currentDayIdx(); state.shopDays = d.shopquick === 'today' ? [c] : d.shopquick === 'next3' ? [c, (c + 1) % 7, (c + 2) % 7] : [0, 1, 2, 3, 4, 5, 6]; save(); rerenderKeepScroll(); haptic(); return; }
  if (d.mode) { ck.mode = d.mode; ck.result = null; ck.error = null; ck.emergency = false; rerenderKeepScroll(); return; }
  if (d.capply) { applyCheck(d.capply); return; }
  if (d.ideastar !== undefined) { toggleFav(ideas.list[+d.ideastar], SLOT_OF[ideas.meal]); rerenderKeepScroll(); return; }
  if (d.ideaapply) { const [i, scope] = d.ideaapply.split('|'); applyDish(ideas.meal, ideas.list[+i], scope); go('heute'); return; }
  if (d.favstar !== undefined) { const f = state.favorites[+d.favstar]; if (f) toggleFav(f); rerenderKeepScroll(); return; }
  if (d.favapply !== undefined) { openApply(state.favorites[+d.favapply]); return; }
  if (d.favdel !== undefined) { const f = state.favorites[+d.favdel]; if (f && confirm(`„${f.title}“ aus Meine Gerichte entfernen?`)) { state.favorites.splice(+d.favdel, 1); save(); rerenderKeepScroll(); } return; }
  if (d.dldel !== undefined) { removeDislike(+d.dldel); rerenderKeepScroll(); return; }
  if (d.subsheet !== undefined) { openSubSheet(null); return; }
  if (d.dlquick) { addDislike(d.dlquick); rerenderKeepScroll(); return; }
  if (d.badtoday !== undefined) { const rec = dayRecord(); rec.bad = !rec.bad; save(); rerenderKeepScroll(); haptic(); return; }
  if (d.badday) { const rec = state.days[d.badday]; if (rec) { rec.bad = !rec.bad; save(); rerenderKeepScroll(); } return; }
  if (d.cheatpick !== undefined) { const c = CHEAT_IDEAS[+d.cheatpick]; cheatForm.title = c.title; cheatForm.kcal = String(c.kcal); rerenderKeepScroll(); const k = $('#cheatKcal'); if (k) k.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (d.cheatdel !== undefined) { if (confirm('Diesen Eintrag löschen?')) { state.bank.cheats.splice(+d.cheatdel, 1); save(); rerenderKeepScroll(); } return; }
  if (d.unweek) { const [di, mid] = d.unweek.split('|'); if (state.weekSwaps[di]) { delete state.weekSwaps[di][mid]; if (!Object.keys(state.weekSwaps[di]).length) delete state.weekSwaps[di]; } save(); rerenderKeepScroll(); toast('Original wiederhergestellt'); return; }
  if (d.prepswitch !== undefined) {
    if (prepActive()) { if (confirm('Vorkochen beenden? Die Tage gehen zurück auf den normalen Plan bzw. deine vorherigen Tausche.')) { endPrep(); rerenderKeepScroll(); } }
    else go('prep');
    return;
  }
  if (d.prepday !== undefined) { const i = +d.prepday; const s = prepDraft.days; const k = s.indexOf(i); if (k >= 0) s.splice(k, 1); else s.push(i); rerenderKeepScroll(); haptic(); return; }
  if (d.ostar !== undefined && route === 'prep') { toggleFav(prepDraft._all[+d.ostar], 'Abendessen'); rerenderKeepScroll(); return; }
  if (d.prepopt !== undefined) {
    const dish = prepDraft._all[+d.prepopt]; if (!dish) return;
    const k = favKey(dish.title); const i = prepDraft.sel.indexOf(k);
    prepDraft.touched = true;
    if (i >= 0) prepDraft.sel.splice(i, 1); else prepDraft.sel.push(k);
    haptic(); rerenderKeepScroll(); return;
  }
  if (d.prepai !== undefined) {
    if (prepDraft.busy) return;
    prepDraft.busy = true; prepDraft.error = null; rerenderKeepScroll();
    const target = prepTarget(prepDraft.days);
    generatePrepIdeas(target, prepDraft._all.map(x => x.title))
      .then(list => { prepDraft.aiList = [...prepDraft.aiList, ...list]; if (!list.length) prepDraft.error = { kind: 'warn', icon: 'info', html: 'Gerade keine passenden Vorschläge. Probier es nochmal.' }; })
      .catch(err => { prepDraft.error = friendlyError(err); })
      .finally(() => { prepDraft.busy = false; if (route === 'prep') rerenderKeepScroll(); });
    return;
  }
  if (d.prepstart !== undefined) {
    const chosen = prepDraft._all.filter(x => prepDraft.sel.includes(favKey(x.title)));
    if (!chosen.length || !prepDraft.days.length) return;
    startPrep(prepDraft.days, chosen.map(x => x._raw || x));
    prepDraft.sel = []; prepDraft.aiList = []; prepDraft.days = null; prepDraft.touched = false;
    toast('Vorkochen gestartet'); go('session'); return;
  }
  if (d.prepend !== undefined) { if (confirm('Vorkochen beenden? Die Tage gehen zurück auf den normalen Plan bzw. deine vorherigen Tausche.')) { endPrep(); go('heute'); } return; }
  if (d.step !== undefined) { const p = state.prep; if (!p) return; if (p.done[d.step]) delete p.done[d.step]; else { p.done[d.step] = true; popId = 'step' + d.step; } save(); rerenderKeepScroll(); haptic(); return; }
  if (d.timer !== undefined) { toggleTimer(+d.timer, d.tlabel || 'Timer', +d.tmin || 1); haptic(); return; }
  if (d.wake !== undefined) {
    if (wakeLock) { stopWake(); rerenderKeepScroll(); }
    else if ('wakeLock' in navigator) startWake().then(() => { if (!wakeLock) toast('Bildschirm-Sperre ließ sich nicht verhindern'); rerenderKeepScroll(); });
    else toast('Auf diesem Gerät nicht verfügbar');
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#sheet')) closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]')) { e.preventDefault(); e.target.click(); }
});
window.addEventListener('scroll', () => { $('#topbar').classList.toggle('scrolled', window.scrollY > 4); }, { passive: true });

let lastDate = todayISO();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayISO() !== lastDate) { lastDate = todayISO(); autoEndPrep(); render(false); }
});
function autoEndPrep() { if (prepActive() && state.prep.plan.every(p => p.date < todayISO())) { state.prep = null; save(); } }

/* ================= Start ================= */
(function start() {
  $('#tabbar').innerHTML = TABS.map(([r, icon, label]) => `<button class="tab" data-nav="${r}">${ic(icon)}<span>${label}</span></button>`).join('');
  const keys = Object.keys(state.days).sort();
  if (keys.length > 60) {
    keys.slice(0, keys.length - 60).forEach(k => { const c = dayCredit(k); if (c > 0) state.bank.archived.push({ date: k, amount: c }); delete state.days[k]; });
    save();
  }
  autoEndPrep();
  const fresh = recomputeSubs();
  const r = location.hash.slice(1);
  route = TITLES[r] ? r : 'heute';
  render(true);
  if (fresh.length) setTimeout(() => openSubSheet(null), 350);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(reg => reg.update()).catch(() => {});
  }
})();
