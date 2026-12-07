/* Ernährungsplan-Begleiter – App-Logik */
'use strict';

const APP_VERSION = '1.2.0';

/* ================= Speicher ================= */
const STORE_KEY = 'ep-state-v1';
const defaultState = () => ({
  days: {},          // 'YYYY-MM-DD' -> { eaten:{id:{kcal,protein}}, swap:{id:dish}, dayIdx, bad }
  override: null,    // { date, dayIdx }
  have: {},          // dayIdx -> { date, items:{} }
  shop: {},          // key -> true
  settings: { apiKey: '', model: 'auto', workingModel: '' },
  dislikes: ['Fisch'],
  favorites: [],     // gespeicherte Gerichte
  weekSwaps: {},     // dayIdx -> { mealId: dish }  (dauerhaft für diesen Wochentag)
  bank: { archived: [], cheats: [] }
});
let state = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') {
      const d = defaultState();
      const st = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, bank: { ...d.bank, ...(s.bank || {}) } };
      // ältere Ersatz-Einträge umwandeln
      Object.values(st.days).forEach(r => {
        Object.keys(r.swap || {}).forEach(k => { const w = r.swap[k]; if (w && !w.title) w.title = w.label || 'Ersatz'; });
      });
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
const CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PHONE_SVG = '<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg>';
const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const BURGER_GOAL = 800;
const BANK_MAX_PER_DAY = 300;

function todayISO(d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function realDayIdx(d = new Date()) { return (d.getDay() + 6) % 7; }
function currentDayIdx() {
  const o = state.override;
  if (o && o.date === todayISO()) return o.dayIdx;
  return realDayIdx();
}
function dayRecord(date = todayISO()) {
  if (!state.days[date]) state.days[date] = { eaten: {}, swap: {}, dayIdx: date === todayISO() ? currentDayIdx() : realDayIdx(new Date(date + 'T12:00:00')) };
  const r = state.days[date];
  r.eaten = r.eaten || {}; r.swap = r.swap || {};
  return r;
}
function mealTimeLabel(m) { return m.time === 'Tag' ? 'über den Tag' : m.time + ' Uhr'; }
function fmtQty(n, unit) {
  const num = Number.isInteger(n) ? String(n) : (n === 0.5 ? '½' : String(Math.round(n * 10) / 10).replace('.', ','));
  const PL = { Portion: 'Portionen', Scheibe: 'Scheiben', Flasche: 'Flaschen', Packung: 'Packungen', Dose: 'Dosen', Pizza: 'Pizzen' };
  if (n > 1 && PL[unit]) unit = PL[unit];
  return `${num} ${unit}`.trim();
}
function pct(a, b) { if (!b) return a ? '+∞' : '±0 %'; const p = Math.round((a - b) / b * 100); return (p > 0 ? '+' : p < 0 ? '−' : '±') + Math.abs(p) + ' %'; }

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function haptic() { if (navigator.vibrate) navigator.vibrate(10); }

/* ================= Gerichte, Tausch & Favoriten ================= */
function cleanDish(d, src) {
  return {
    title: String(d.title || 'Gericht').slice(0, 80),
    desc: d.desc || '',
    kcal: Math.round(Number(d.kcal) || 0),
    protein: Math.round(Number(d.protein) || 0),
    ing: Array.isArray(d.ing) ? d.ing : null,
    steps: d.steps || '',
    src: d.src || src || 'fix'
  };
}
function planDish(mealId) { const m = MEALS[mealId]; return cleanDish({ title: m.title, desc: m.desc, kcal: m.kcal, protein: m.protein, ing: m.ing, src: 'plan' }); }

/* Welches Gericht gilt für diese Mahlzeit? (heute-Tausch > dauerhafter Tausch > Plan) */
function effectiveDish(mealId, dayIdx, rec) {
  if (rec && rec.swap && rec.swap[mealId]) return { ...rec.swap[mealId], scope: 'today' };
  const w = state.weekSwaps[dayIdx];
  if (w && w[mealId]) return { ...w[mealId], scope: 'week' };
  return null;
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
  const d = cleanDish(dish);
  if (scope === 'week') {
    if (!state.weekSwaps[di]) state.weekSwaps[di] = {};
    state.weekSwaps[di][mealId] = d;
    delete rec.swap[mealId];
  } else {
    rec.swap[mealId] = d;
  }
  save();
  toast(scope === 'week' ? `${d.title} ✓ jeden ${DAYS[di]}` : `${d.title} ✓ für heute`);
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
function isFav(title) { return state.favorites.some(f => favKey(f.title) === favKey(title)); }
function toggleFav(dish, slot) {
  const k = favKey(dish.title);
  const i = state.favorites.findIndex(f => favKey(f.title) === k);
  if (i >= 0) { state.favorites.splice(i, 1); toast('Aus „Meine Gerichte“ entfernt'); }
  else { state.favorites.unshift({ ...cleanDish(dish), src: 'fav', slot: slot || dish.slot || '' }); toast('⭐ Gespeichert in „Meine Gerichte“'); }
  save(); haptic();
}

/* "Mag ich nicht" */
function stem(t) { t = String(t).trim().toLowerCase(); return t.length > 4 ? t.replace(/(en|n|e|s)$/, '') : t; }
function dishText(d) {
  const ing = (d.ing || []).map(i => Array.isArray(i) ? ingName(i[0]) : '').join(' ');
  return `${d.title} ${d.desc || ''} ${ing} ${d.steps || ''}`.toLowerCase();
}
function dislikeHit(d) {
  const txt = dishText(d);
  return state.dislikes.find(t => t.trim() && txt.includes(stem(t))) || null;
}

/* ================= Zutaten-Logik ================= */
function ingName(key) { const s = SHOP.find(x => x.id === key); return s ? s.name : key; }
const normUnit = (u) => (u === 'Scheibe' ? 'Scheiben' : (u || ''));
function dishIngredients(mealId, dish) {
  if (!dish) return MEALS[mealId].ing;
  if (dish.ing && dish.ing.length) return dish.ing;
  return [['Gericht: ' + dish.title, null, dish.desc ? dish.desc.slice(0, 70) : 'deine Alternative']];
}
/* Liste von [key, n, unit, label] zusammenfassen */
function aggregate(entries) {
  const map = new Map();
  entries.forEach(([key, n, unit, label]) => {
    const u = normUnit(unit);
    const k = n == null ? key + '|txt' : key + '|' + u;
    if (!map.has(k)) map.set(k, { key, k, n: 0, unit: u, texts: [], labels: [], name: ingName(key) });
    const e = map.get(k);
    if (n == null) e.texts.push(unit); else e.n += n;
    if (label && !e.labels.includes(label)) e.labels.push(label);
  });
  return [...map.values()].map(e => {
    let unit = e.unit;
    if (unit === 'Scheiben' && e.n === 1) unit = 'Scheibe';
    return { ...e, qtyText: e.texts.length ? [...new Set(e.texts)].join(' + ') : fmtQty(e.n, unit) };
  });
}
function ingredientsForDay(di) {
  const rec = dayRecord();
  const entries = [];
  planForDay(di).forEach(mid => {
    const d = effectiveDish(mid, di, rec);
    const label = MEALS[mid].time === 'Tag' ? 'Trinken' : MEALS[mid].time;
    dishIngredients(mid, d).forEach(([k, n, u]) => entries.push([k, n, u, label]));
  });
  return aggregate(entries);
}
function weekEntries(withSwaps) {
  const entries = [];
  for (let di = 0; di < 7; di++) {
    planForDay(di).forEach(mid => {
      const d = withSwaps ? effectiveDish(mid, di, null) : null;
      dishIngredients(mid, d).forEach(([k, n, u]) => entries.push([k, n, u, DAYS_SHORT[di]]));
    });
  }
  return entries;
}
function hasWeekSwaps() { return Object.values(state.weekSwaps).some(o => o && Object.keys(o).length); }

/* Wochen-Einkaufsliste (passt sich an dauerhafte Tausche an) */
function shoppingList() {
  const base = SHOP.filter(s => !s.extra).map(s => ({ key: s.id, name: s.name, qty: s.qty, note: s.note || '' }));
  if (!hasWeekSwaps()) return { items: base, removed: [], added: [] };
  const sumBy = (entries) => {
    const m = {};
    entries.forEach(([k, n, u]) => { if (n == null) return; const kk = k + '|' + normUnit(u); m[kk] = (m[kk] || 0) + n; });
    return m;
  };
  const b = sumBy(weekEntries(false)), now = sumBy(weekEntries(true));
  const items = [], removed = [];
  base.forEach(s => {
    const keys = Object.keys(b).filter(k => k.startsWith(s.key + '|'));
    if (!keys.length) { items.push(s); return; }
    const bt = keys.reduce((a, k) => a + b[k], 0);
    const nt = Object.keys(now).filter(k => k.startsWith(s.key + '|')).reduce((a, k) => a + now[k], 0);
    const unit = keys[0].split('|')[1];
    if (nt === 0) removed.push({ ...s, note: 'durch Tausch nicht nötig' });
    else if (Math.abs(nt - bt) > 0.01) items.push({ ...s, note: [s.note, `${nt < bt ? 'weniger' : 'mehr'}: Bedarf ca. ${fmtQty(nt, unit)} statt ${fmtQty(bt, unit)}`].filter(Boolean).join(' · '), changed: true });
    else items.push(s);
  });
  const shopIds = new Set(SHOP.map(s => s.id));
  const addEntries = weekEntries(true).filter(([k]) => !shopIds.has(k));
  const added = aggregate(addEntries).map(e => ({ key: 'add:' + e.k, name: e.name.replace(/^Gericht: /, ''), qty: e.qtyText, note: 'für ' + e.labels.join(', '), added: true }));
  return { items, removed, added };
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
  ev.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.type === 'plus' ? -1 : 1) - (b.type === 'plus' ? -1 : 1) || a.ts - b.ts);
  return ev;
}
function bankBalance() {
  let bal = 0;
  bankEvents().forEach(e => { bal = Math.max(0, bal + e.amount); });
  return bal;
}

/* ================= Navigation ================= */
const TITLES = {
  heute: 'Heute', zutaten: 'Was brauch ich?', einkauf: 'Einkaufsliste', check: 'KI-Check',
  mehr: 'Mehr', regeln: 'Meine Regeln', notfall: 'Notfall', einstellungen: 'Einstellungen', verlauf: 'Verlauf',
  konto: 'Burger-Konto', gerichte: 'Meine Gerichte', neu: 'Mal was Neues', magnicht: 'Mag ich nicht'
};
const TAB_OF = { regeln: 'mehr', einstellungen: 'mehr', verlauf: 'mehr', notfall: 'mehr', konto: 'heute', gerichte: 'mehr', neu: 'mehr', magnicht: 'mehr' };
let route = 'heute';

function go(r) {
  if (!TITLES[r]) r = 'heute';
  closeSheet(true);
  if (location.hash !== '#' + r) history.replaceState(null, '', '#' + r);
  route = r;
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => {
  const r = location.hash.slice(1);
  if (r !== route) { route = TITLES[r] ? r : 'heute'; render(); window.scrollTo(0, 0); }
});

function render() {
  $('#pageTitle').textContent = TITLES[route];
  const tab = TAB_OF[route] || route;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.nav === tab));
  $('#main').innerHTML = VIEWS[route]();
  if (AFTER[route]) AFTER[route]();
}
function rerenderKeepScroll() { const y = window.scrollY; render(); window.scrollTo(0, y); }

/* ================= HEUTE ================= */
function daySwitcher(sel) {
  const real = realDayIdx();
  return `<div class="days">${DAYS_SHORT.map((d, i) =>
    `<button class="day ${i === sel ? 'active' : ''} ${i === real ? 'today' : ''}" data-day="${i}" aria-label="${DAYS[i]}">${d}</button>`
  ).join('')}</div>`;
}
function starBtn(attr, on) {
  return `<button class="star-btn ${on ? 'on' : ''}" ${attr} aria-label="${on ? 'Aus Meine Gerichte entfernen' : 'In Meine Gerichte speichern'}">${on ? '★' : '☆'}</button>`;
}
function bankCard() {
  const bal = bankBalance();
  const p = Math.min(100, bal / BURGER_GOAL * 100);
  const ready = bal >= BURGER_GOAL;
  return `<button class="card bank-card ${ready ? 'ready' : ''}" data-nav="konto">
    <div class="bank-row"><span class="bank-emoji">🍔</span><span class="bank-txt"><span class="bank-label">Burger-Konto</span>
    <span class="bank-val"><b>${fmt(bal)}</b> kcal</span></span><span class="chev">›</span></div>
    <div class="bar"><span style="width:${p}%;background:var(--kcal)"></span></div>
    <div class="small ${ready ? '' : 'muted'}" style="margin-top:8px">${ready ? '<b>Du hast dir einen richtigen Burger verdient 🍔</b> – tippen für Ideen' : 'Füllt sich nebenbei an Tagen mit genug Protein'}</div>
  </button>`;
}

function viewHeute() {
  const di = currentDayIdx();
  const rec = dayRecord();
  const t = dayTotals();
  const ids = planForDay(di);
  const kPct = Math.min(100, t.kcal / GOALS.kcal * 100);
  const pPct = Math.min(100, t.protein / GOALS.proteinMax * 100);
  const pMin = GOALS.proteinMin / GOALS.proteinMax * 100;
  const isOverride = di !== realDayIdx();

  const meals = ids.map(id => {
    const m = MEALS[id];
    const d = effectiveDish(id, di, rec);
    const v = mealValues(id, rec, todayISO(), di);
    const done = !!rec.eaten[id];
    const est = d && (d.src === 'ai' || d.src === 'check') ? 'ca. ' : '';
    const shown = d || planDish(id);
    return `
    <div class="meal ${done ? 'done' : ''} ${m.main ? 'main' : ''}">
      <div class="meal-time">${m.time === 'Tag' ? '💧' : esc(m.time)}${m.timeNote ? `<small>${esc(m.timeNote)}</small>` : ''}</div>
      <div class="meal-body">
        <div class="meal-title">${esc(shown.title)}</div>
        <div class="meal-desc">${esc(shown.desc)}</div>
        <div class="meal-nums"><span class="n-kcal">${est}${fmt(v.kcal)} kcal</span><span class="n-prot">${est}${fmt(v.protein)} g Protein</span></div>
        ${d ? `<div class="swap-tag">🔁 statt ${esc(m.title)} · ${d.scope === 'week' ? 'jeden ' + DAYS[di] : 'nur heute'}</div>` : ''}
        <div class="meal-actions">
          <button class="alt-btn" data-swap="${id}">🔁 Tauschen</button>
          ${starBtn(`data-favmeal="${id}"`, isFav(shown.title))}
        </div>
      </div>
      <button class="check ${done ? 'on' : ''}" data-eat="${id}" aria-label="${esc(shown.title)} gegessen" aria-pressed="${done}">${CHECK_SVG}</button>
    </div>`;
  }).join('');

  return `
    ${daySwitcher(di)}
    ${isOverride ? `<div class="day-hint">Plan von <b>${DAYS[di]}</b> gewählt · <button data-day="${realDayIdx()}">zurück zu heute</button></div>` : `<div class="day-hint">${DAYS[di]}, ${new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}</div>`}
    <div class="card progress">
      <div class="prog-row">
        <div class="prog-head"><span class="prog-label">Kalorien</span><span class="prog-val"><b>${fmt(t.kcal)}</b> / ${fmt(GOALS.kcal)} kcal</span></div>
        <div class="bar kcal"><span style="width:${kPct}%"></span></div>
      </div>
      <div class="prog-row">
        <div class="prog-head"><span class="prog-label">Protein</span><span class="prog-val"><b>${fmt(t.protein)}</b> / ${GOALS.proteinMin}–${GOALS.proteinMax} g</span></div>
        <div class="bar prot"><span style="width:${pPct}%"></span><i class="mark" style="left:${pMin}%"></i></div>
      </div>
      <p class="muted small" style="margin:12px 0 0">${t.eatenCount} von ${ids.length} erledigt · Plan heute: ${fmt(t.planKcal)} kcal · ${fmt(t.planProt)} g Protein</p>
    </div>
    ${bankCard()}
    <div class="section-title">Tagesplan</div>
    ${meals}
    <button class="bad-toggle ${rec.bad ? 'on' : ''}" data-badtoday>
      <span class="box">${CHECK_SVG}</span>
      <span><b>Schlechter Tag</b><br><span class="muted small">Übelkeit oder kein Appetit – zählt nicht fürs Burger-Konto. Iss, was geht (Regel 4).</span></span>
    </button>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn" data-nav="neu">✨ Mal was Neues</button>
      <button class="btn" data-nav="check">🤖 KI-Check</button>
    </div>
  `;
}

/* ================= SHEETS (Fenster von unten) ================= */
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
  setTimeout(() => w.remove(), 250);
}

function dishOption(d, i, m, selIdx, extraNote) {
  const sel = selIdx === i;
  const fit = fitsMeal(d, m);
  const est = d.src === 'ai' ? 'ca. ' : '';
  const hit = dislikeHit(d);
  return `<div class="alt-opt ${sel ? 'sel' : ''}" data-opt="${i}" role="button" tabindex="0">
    <span class="alt-txt">
      <span class="alt-title">${esc(d.title)}${d.fromPlan ? ' <span class="badge">aus dem Plan</span>' : ''}${d.src === 'ai' ? ' <span class="badge">KI</span>' : ''}</span>
      <span class="alt-desc">${esc(d.desc)}</span>
      ${d.steps && sel ? `<span class="alt-desc" style="margin-top:6px">📝 ${esc(d.steps)}</span>` : ''}
      ${d.ing && d.ing.length && sel ? `<span class="alt-desc" style="margin-top:6px">🛒 ${esc(d.ing.map(x => x[1] == null ? `${ingName(x[0])} (${x[2]})` : `${ingName(x[0])} ${fmtQty(x[1], x[2])}`).join(', '))}</span>` : ''}
      <span class="meal-nums"><span class="n-kcal">${est}${fmt(d.kcal)} kcal</span><span class="n-prot">${est}${fmt(d.protein)} g P</span><span class="muted">${pct(d.kcal, m.kcal)} kcal · ${pct(d.protein, m.protein)} P</span></span>
      ${!fit ? '<span class="alt-warn">Weicht mehr als 15 % ab</span>' : ''}
      ${hit ? `<span class="alt-warn">⚠️ enthält „${esc(hit)}“ (Mag ich nicht)</span>` : ''}
      ${extraNote ? `<span class="alt-warn">${extraNote}</span>` : ''}
    </span>
    <span class="opt-side">${starBtn(`data-ostar="${i}"`, isFav(d.title))}<span class="radio">${sel ? CHECK_SVG : ''}</span></span>
  </div>`;
}

/* --- Tauschen --- */
const aiCache = {}; // mealId -> { busy, list, error }
function openSwap(mealId) {
  const ctx = { mealId, sel: null, opts: [] };
  ctx.render = () => {
    const m = MEALS[mealId];
    const di = currentDayIdx();
    const rec = dayRecord();
    const cur = effectiveDish(mealId, di, rec);
    const favs = state.favorites.filter(f => fitsMeal(f, m));
    const favsOther = state.favorites.filter(f => !fitsMeal(f, m));
    const fixed = fixedAlternatives(mealId).filter(d => !dislikeHit(d) && !favs.some(f => favKey(f.title) === favKey(d.title))).slice(0, 5);
    const ai = aiCache[mealId] || {};
    const aiList = (ai.list || []);
    ctx.opts = [...favs, ...fixed, ...aiList, ...favsOther];
    let i = 0;
    const sec = (title, list) => list.length ? `<div class="section-title">${title}</div>` + list.map(d => dishOption(d, i++, m, ctx.sel)).join('') : (i += 0, '');
    const favHtml = favs.length ? sec('⭐ Meine Gerichte', favs) : `<div class="section-title">⭐ Meine Gerichte</div><p class="muted small" style="margin:0 4px 6px">${state.favorites.length ? 'Keins deiner gespeicherten Gerichte passt in der Größe (±15 %) – siehe ganz unten.' : 'Noch nichts gespeichert – tipp bei einem Gericht auf ☆.'}</p>`;
    const fixHtml = sec('Passende Alternativen (±15 %)', fixed);
    const aiHtml = `<div class="section-title">🤖 KI-Ideen</div>` +
      aiList.map(d => dishOption(d, i++, m, ctx.sel)).join('') +
      (ai.error ? `<div class="notice ${ai.error.kind === 'err' ? 'err' : 'warn'}"><span class="emoji">${ai.error.emoji}</span>${ai.error.html}</div>` : '') +
      `<button class="btn" data-aimore ${ai.busy ? 'disabled' : ''}>${ai.busy ? '<span class="spinner"></span> KI denkt nach …' : (aiList.length ? '3 weitere KI-Ideen' : '3 neue Ideen per KI')}</button>`;
    const selDish = ctx.sel != null ? ctx.opts[ctx.sel] : null;
    return `
      <div class="sheet-head"><div><div class="sheet-title">Tauschen</div><div class="muted small">${esc(mealTimeLabel(m))} · Plan: ${esc(m.title)} (${m.kcal} kcal · ${m.protein} g P)</div></div><button class="sheet-x" data-close aria-label="Schließen">×</button></div>
      ${cur ? `<div class="card small" style="margin-bottom:10px">Gerade: <b>${esc(cur.title)}</b> (${cur.scope === 'week' ? 'jeden ' + DAYS[di] : 'nur heute'})</div><button class="btn" data-restore>↩︎ Original wiederherstellen</button>` : ''}
      ${favHtml}${fixHtml}${aiHtml}${favsOther.length ? sec('⭐ Weitere gespeicherte (andere Größe)', favsOther) : ''}
      <div class="sheet-foot ${selDish ? 'show' : ''}">
        ${selDish ? `<div class="small muted" style="margin-bottom:8px">„${esc(selDish.title)}“ übernehmen:</div>
        <div class="btn-row"><button class="btn primary" data-apply-scope="today">Nur heute</button><button class="btn primary" data-apply-scope="week">Jeden ${DAYS[di]}</button></div>` : ''}
      </div>`;
  };
  ctx.onClick = async (e) => {
    const m = MEALS[mealId];
    const st = e.target.closest('[data-ostar]');
    if (st) { e.stopPropagation(); toggleFav(ctx.opts[+st.dataset.ostar], SLOT_OF[mealId]); const keep = ctx.opts[ctx.sel]; renderSheet(); if (keep) { ctx.sel = ctx.opts.findIndex(o => favKey(o.title) === favKey(keep.title)); renderSheet(); } return; }
    const o = e.target.closest('[data-opt]');
    if (o) { ctx.sel = +o.dataset.opt === ctx.sel ? null : +o.dataset.opt; renderSheet(); return; }
    const a = e.target.closest('[data-apply-scope]');
    if (a && ctx.sel != null) { applyDish(mealId, ctx.opts[ctx.sel], a.dataset.applyScope); closeSheet(); render(); return; }
    if (e.target.closest('[data-restore]')) { restoreOriginal(mealId); closeSheet(); render(); return; }
    if (e.target.closest('[data-aimore]')) {
      const c = aiCache[mealId] = aiCache[mealId] || { list: [] };
      if (c.busy) return;
      c.busy = true; c.error = null; renderSheet();
      try {
        const avoid = ctx.opts.map(d => d.title);
        const list = await generateIdeas(mealId, avoid);
        c.list = [...(c.list || []), ...list];
        if (!list.length) c.error = { kind: 'warn', emoji: '🤔', html: 'Die KI hatte gerade keine passenden Ideen (oder alle enthielten etwas von „Mag ich nicht“). Probier es nochmal.' };
      } catch (err) { c.error = friendlyError(err); }
      c.busy = false;
      if (sheetCtx === ctx) renderSheet();
      return;
    }
    void m;
  };
  openSheet(ctx);
}

/* --- Gericht in den Plan übernehmen (Mahlzeit wählen) --- */
function openApply(dish, preMeal) {
  const di = currentDayIdx();
  const ids = planForDay(di);
  const ctx = { meal: preMeal && ids.includes(preMeal) ? preMeal : null };
  if (!ctx.meal) {
    // passendste Mahlzeit vorauswählen
    let best = null, bd = Infinity;
    ids.forEach(id => { const d = Math.abs(MEALS[id].kcal - dish.kcal) / MEALS[id].kcal + Math.abs(MEALS[id].protein - dish.protein) / Math.max(MEALS[id].protein, 5); if (d < bd) { bd = d; best = id; } });
    ctx.meal = best;
  }
  ctx.render = () => `
    <div class="sheet-head"><div><div class="sheet-title">In den Plan</div><div class="muted small">${esc(dish.title)} · ${fmt(dish.kcal)} kcal · ${fmt(dish.protein)} g P</div></div><button class="sheet-x" data-close aria-label="Schließen">×</button></div>
    <div class="section-title">Statt welcher Mahlzeit?</div>
    ${ids.map(id => {
      const m = MEALS[id]; const sel = ctx.meal === id;
      return `<div class="alt-opt ${sel ? 'sel' : ''}" data-pickmeal="${id}" role="button" tabindex="0"><span class="alt-txt"><span class="alt-title">${esc(m.time === 'Tag' ? '💧' : m.time)} · ${esc(m.title)}</span>
        <span class="meal-nums"><span class="n-kcal">${m.kcal} kcal</span><span class="n-prot">${m.protein} g P</span>${fitsMeal(dish, m) ? '<span class="badge">passt ±15 %</span>' : ''}</span></span><span class="opt-side"><span class="radio">${sel ? CHECK_SVG : ''}</span></span></div>`;
    }).join('')}
    <div class="sheet-foot show"><div class="btn-row"><button class="btn primary" data-apply-scope="today">Nur heute</button><button class="btn primary" data-apply-scope="week">Jeden ${DAYS[di]}</button></div></div>`;
  ctx.onClick = (e) => {
    const p = e.target.closest('[data-pickmeal]');
    if (p) { ctx.meal = p.dataset.pickmeal; renderSheet(); return; }
    const a = e.target.closest('[data-apply-scope]');
    if (a && ctx.meal) { applyDish(ctx.meal, dish, a.dataset.applyScope); closeSheet(); go('heute'); }
  };
  openSheet(ctx);
}

/* ================= KI: neue Gerichtsideen ================= */
async function generateIdeas(mealId, avoidTitles) {
  const m = MEALS[mealId];
  const lo = Math.round(m.kcal - Math.max(m.kcal * 0.15, 30)), hi = Math.round(m.kcal + Math.max(m.kcal * 0.15, 30));
  const plo = Math.max(0, Math.round(m.protein - Math.max(m.protein * 0.15, 3))), phi = Math.round(m.protein + Math.max(m.protein * 0.15, 3));
  const avoid = [...new Set([...(avoidTitles || []), m.title])].slice(0, 30);
  const prompt = `${aiContext()}

Schlage genau 3 neue, unterschiedliche Gerichte vor, die die Plan-Mahlzeit "${m.title}" (${mealTimeLabel(m)}, ${m.kcal} kcal, ${m.protein} g Protein) ersetzen können.
Bedingungen:
- ca. ${m.kcal} kcal (erlaubt ${lo}–${hi}) und ca. ${m.protein} g Protein (erlaubt ${plo}–${phi})
- passend zur Tageszeit (${mealTimeLabel(m)})${m.main || /^(1[89]|2)/.test(m.time) ? ' – abends nichts sehr Fettiges/Frittiertes in großer Menge' : ''}
- in seinem Stil, max. 10 Minuten, Airfryer/Mikrowelle, Zutaten von Lidl/Netto
- KEINE Gerichte, die er schon kennt: ${avoid.join('; ')}

Antworte NUR mit JSON:
{"gerichte":[{"titel":"max. 5 Wörter","kurz":"1 kurzer Satz","zutaten":[{"name":"Zutat","menge":"z. B. 150 g"}],"anleitung":"max. 5 kurze Sätze","kcal":Zahl,"protein":Zahl}]}`;
  const data = await callGemini(prompt, null);
  const arr = Array.isArray(data.gerichte) ? data.gerichte : Array.isArray(data) ? data : [];
  const num = (x) => { const n = Number(String(x ?? '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) ? Math.round(n) : 0; };
  return arr.slice(0, 3).map(g => cleanDish({
    title: g.titel || g.title,
    desc: g.kurz || '',
    kcal: num(g.kcal), protein: num(g.protein),
    ing: (Array.isArray(g.zutaten) ? g.zutaten : []).map(z => typeof z === 'string' ? [z, null, ''] : [String(z.name || ''), null, String(z.menge || '')]).filter(z => z[0]),
    steps: String(g.anleitung || '').split(/(?<=[.!?])\s+/).slice(0, 5).join(' '),
    src: 'ai'
  })).filter(d => d.kcal > 0 && !dislikeHit(d));
}

/* ================= ZUTATEN HEUTE ================= */
function haveMap(di) {
  const h = state.have[di];
  if (!h || h.date !== todayISO()) state.have[di] = { date: todayISO(), items: {} };
  return state.have[di].items;
}
function viewZutaten() {
  const di = currentDayIdx();
  const list = ingredientsForDay(di);
  const have = haveMap(di);
  const missing = list.filter(i => !have[i.k]);
  const got = list.filter(i => have[i.k]);
  const row = (i, on) => `
    <button class="item ${on ? 'on' : 'missing'}" data-have="${esc(i.k)}">
      <span class="box">${CHECK_SVG}</span>
      <span class="txt"><div class="name">${esc(i.name.replace(/^Gericht: /, '🔁 '))}</div><div class="qty">${esc(i.qtyText)} · für ${esc(i.labels.join(', '))}</div></span>
    </button>`;
  return `
    ${daySwitcher(di)}
    <div class="card">
      ${missing.length
        ? `<div class="counter-big" style="color:var(--kcal)">${missing.length} fehlen</div><p class="muted small" style="margin:4px 0 0">Tippe auf alles, was du schon da hast. Was fehlt, bleibt oben. Getauschte Gerichte sind schon eingerechnet.</p>`
        : `<div class="counter-big" style="color:var(--accent)">Alles da ✓</div><p class="muted small" style="margin:4px 0 0">Du hast alles für ${DAYS[di]}.</p>`}
    </div>
    ${missing.length ? `<div class="section-title">Fehlt noch</div><div class="list">${missing.map(i => row(i, false)).join('')}</div>` : ''}
    ${got.length ? `<div class="section-title">Hab ich da</div><div class="list">${got.map(i => row(i, true)).join('')}</div>` : ''}
    <p class="muted small center">Häkchen gelten für heute und werden morgen automatisch zurückgesetzt.</p>
  `;
}

/* ================= EINKAUFSLISTE ================= */
function viewEinkauf() {
  const { items, removed, added } = shoppingList();
  const all = [...items, ...added];
  const open = all.filter(s => !state.shop[s.key]);
  const done = all.filter(s => state.shop[s.key]);
  const row = (s, on) => `
    <button class="item ${on ? 'on' : ''}" data-shop="${esc(s.key)}">
      <span class="box">${CHECK_SVG}</span>
      <span class="txt"><div class="name">${s.added ? '<span class="badge" style="margin:0 6px 0 0">neu</span>' : ''}${esc(s.name)}</div><div class="qty ${s.changed ? 'changed' : ''}">${esc(s.qty)}${s.note ? ' · ' + esc(s.note) : ''}</div></span>
    </button>`;
  return `
    <div class="card">
      <div class="counter-big">${done.length} / ${all.length}</div>
      <p class="muted small" style="margin:4px 0 0">${open.length ? `Noch ${open.length} Sachen · Lidl/Netto` : 'Alles im Wagen 🎉'}</p>
      <div class="bar kcal" style="margin-top:12px"><span style="width:${all.length ? done.length / all.length * 100 : 0}%;background:var(--accent)"></span></div>
      ${hasWeekSwaps() ? '<p class="muted small" style="margin:10px 0 0">🔁 Angepasst an deine dauerhaften Tausche.</p>' : ''}
    </div>
    ${open.length ? `<div class="section-title">Einkaufen</div><div class="list">${open.map(s => row(s, false)).join('')}</div>` : ''}
    ${done.length ? `<div class="section-title">Im Wagen</div><div class="list">${done.map(s => row(s, true)).join('')}</div>` : ''}
    ${removed.length ? `<div class="section-title">Diese Woche nicht nötig</div><div class="list">${removed.map(s => `<div class="item"><span class="txt"><div class="name muted" style="text-decoration:line-through">${esc(s.name)}</div><div class="qty">${esc(s.note)}</div></span></div>`).join('')}</div>` : ''}
    <div class="form-gap"></div>
    <button class="btn danger" id="shopReset">Liste zurücksetzen</button>
  `;
}

/* ================= KI-CHECK ================= */
const ck = { mode: 'swap', meal: null, text: '', photo: null, busy: false, result: null, error: null, emergency: false };

function nextOpenMeal() {
  const rec = dayRecord();
  const ids = planForDay(currentDayIdx());
  return ids.find(id => !rec.eaten[id] && id !== 'trinken') || ids[0];
}
function keyNotice() {
  return `<div class="notice warn"><span class="emoji">🔑</span>Für KI-Funktionen brauchst du einmalig deinen kostenlosen Gemini-API-Key.<div class="form-gap"></div><button class="btn primary" data-nav="einstellungen" style="margin:0">Key eintragen</button></div>`;
}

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
    <label class="lbl" for="ckMeal">${isSwap ? 'Welche Plan-Mahlzeit willst du ersetzen?' : 'Welche Mahlzeit ist auf dem Teller?'}</label>
    <select id="ckMeal" class="field">
      ${ids.map(id => `<option value="${id}" ${id === ck.meal ? 'selected' : ''}>${esc(MEALS[id].time)} · ${esc(MEALS[id].title)} (${MEALS[id].kcal} kcal)</option>`).join('')}
    </select>
    <div class="form-gap"></div>
    <label class="lbl" for="ckText">${isSwap ? 'Was willst du stattdessen essen?' : 'Notiz (optional)'}</label>
    <textarea id="ckText" class="field" rows="3" placeholder="${isSwap ? 'z. B. 2 Stück Pizza Margherita vom Italiener' : 'z. B. „hab extra Sauce drauf“'}">${esc(ck.text)}</textarea>
    <div class="form-gap"></div>
    ${ck.photo ? `<div class="photo-preview"><img src="${ck.photo}" alt="Foto"><button id="photoDel" aria-label="Foto entfernen">×</button></div>` : ''}
    <div class="btn-row">
      <button class="btn" id="camBtn"><svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8.5 7l1.5-3h4l1.5 3"/><circle cx="12" cy="13.5" r="3.4"/></svg>Kamera</button>
      <button class="btn" id="libBtn"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>Mediathek</button>
    </div>
    <input type="file" id="camInput" class="hidden-input" accept="image/*" capture="environment">
    <input type="file" id="libInput" class="hidden-input" accept="image/*">
    <div class="form-gap"></div>
    <button class="btn primary" id="ckGo" ${ck.busy ? 'disabled' : ''}>${ck.busy ? '<span class="spinner"></span> KI denkt nach …' : (isSwap ? 'Prüfen' : 'Portion checken')}</button>
    <div id="ckOut">${renderCheckOut()}</div>
  `;
}

function emergencyBox() {
  return `<div class="emergency"><b>⚠️ Das klingt nach einem möglichen Notfall.</b><br>Geh bitte sofort in die Notaufnahme oder ruf den Notruf an – nicht abwarten.
    <a class="call-btn" href="tel:112">${PHONE_SVG} 112 anrufen</a></div>`;
}

function renderCheckOut() {
  let h = '';
  if (ck.emergency) h += emergencyBox();
  if (ck.error) h += `<div class="notice ${ck.error.kind === 'err' ? 'err' : 'warn'}"><span class="emoji">${ck.error.emoji}</span>${ck.error.html}</div>`;
  const r = ck.result;
  if (!r) return h;
  const plan = MEALS[r.meal];
  if (r.type === 'swap') {
    const c = { gruen: ['green', '🟢', 'Passt!'], gelb: ['yellow', '🟡', 'Passt mit Anpassung'], rot: ['red', '🔴', 'Lieber nicht'] }[r.ampel] || ['yellow', '🟡', 'Passt mit Anpassung'];
    h += `<div class="result ${c[0]}">
      <div class="result-head"><span class="result-emoji">${c[1]}</span><div><div class="result-title">${esc(r.titel || c[2])}</div><div class="muted small">statt ${esc(plan.title)}</div></div></div>
      <p>${esc(r.antwort)}</p>
      ${r.anpassung ? `<div class="alt">✏️ <b>Anpassung:</b> ${esc(r.anpassung)}</div>` : ''}
      ${r.alternative ? `<div class="alt">💡 <b>Alternative:</b> ${esc(r.alternative)}</div>` : ''}
      ${r.kcal > 0 ? `<div class="result-nums">
        <span class="pill">Dein Essen: <b class="n-kcal">ca. ${fmt(r.kcal)}</b> kcal · <b class="n-prot">${fmt(r.protein)}</b> g P</span>
        ${r.ampel === 'gelb' && r.kcalAngepasst ? `<span class="pill">Angepasst: <b class="n-kcal">ca. ${fmt(r.kcalAngepasst)}</b> kcal · <b class="n-prot">${fmt(r.proteinAngepasst)}</b> g P</span>` : ''}
        <span class="pill">Plan: <b>${plan.kcal}</b> kcal · <b>${plan.protein}</b> g P</span>
      </div>
      <div class="est">Alle Werte sind grobe KI-Schätzungen.</div>` : ''}
    </div>
    ${ck.emergency ? '' : r.ampel !== 'rot' ? `
      <button class="btn primary" data-capply="eat">Als Ersatz übernehmen + gegessen ✓</button>
      <button class="btn" data-capply="plan">Nur als Ersatz eintragen</button>` : `
      <button class="btn" data-capply="plan">Trotzdem als Ersatz eintragen</button>`}`;
  } else {
    const c = { 'zu viel': ['yellow', '🍽️', 'Zu viel'], 'okay': ['green', '👍', 'Passt so'], 'zu wenig': ['yellow', '🥄', 'Zu wenig'] }[r.urteil] || ['green', '👍', 'Passt so'];
    h += `<div class="result ${c[0]}">
      <div class="result-head"><span class="result-emoji">${c[1]}</span><div><div class="result-title">${esc(c[2])}</div><div class="muted small">verglichen mit ${esc(plan.title)}</div></div></div>
      <p>${esc(r.antwort)}</p>
      <div class="result-nums">
        <span class="pill">Teller: <b class="n-kcal">ca. ${fmt(r.kcal)}</b> kcal · <b class="n-prot">${fmt(r.protein)}</b> g P</span>
        <span class="pill">Plan: <b>${plan.kcal}</b> kcal · <b>${plan.protein}</b> g P</span>
      </div>
      <div class="est">Alle Werte sind grobe KI-Schätzungen anhand des Fotos.</div>
    </div>
    ${ck.emergency ? '' : '<button class="btn primary" data-capply="portion">Diese Werte für die Mahlzeit nehmen + gegessen ✓</button>'}`;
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
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
    img.src = url;
  });
}

const EMERGENCY_RX = /(starke?n?|heftige?n?|extreme?n?|krasse?n?)\s+(bauch|magen)\s*schmerz|bauchschmerz\w*.{0,30}(rücken|stark|heftig|extrem|krass)|(rücken).{0,30}bauchschmerz|dauer[\s-]*erbrech|(ständig|dauernd|immer wieder|nonstop|ununterbrochen)\s+(kotz|erbrech|übergeb)|nichts\s+(bleibt\s+)?drin|harte?n?\s+bauch|bauch\s+(ist\s+)?(ganz\s+)?hart|aufgebläht.{0,40}(kein|ohne)|gelbe\s+(haut|augen)|kaum\s+urin|herzrasen|ohnmacht|bewusstlos|blut\s+(erbroch|im\s+stuhl|gekotzt)/i;

function aiContext() {
  const now = new Date();
  const time = now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const t = dayTotals();
  return `Aktuelle Uhrzeit: ${time} Uhr (${DAYS[realDayIdx()]}).
Heute bisher gegessen: ca. ${t.kcal} kcal und ${t.protein} g Protein (Plan für heute gesamt: ${t.planKcal} kcal, ${t.planProt} g Protein).`;
}

async function runCheck() {
  if (ck.busy) return;
  ck.error = null; ck.result = null;
  ck.emergency = EMERGENCY_RX.test(ck.text);
  const isSwap = ck.mode === 'swap';
  if (isSwap && !ck.text.trim() && !ck.photo) { ck.error = { kind: 'warn', emoji: '✍️', html: 'Schreib kurz, was du essen willst, oder mach ein Foto.' }; return renderCheckOnly(); }
  if (!isSwap && !ck.photo) { ck.error = { kind: 'warn', emoji: '📸', html: 'Mach zuerst ein Foto von deinem Teller.' }; return renderCheckOnly(); }
  if (!state.settings.apiKey) { ck.error = friendlyError({ kind: 'nokey' }); return renderCheckOnly(); }

  const m = MEALS[ck.meal];
  const context = `${aiContext()}
Plan-Mahlzeit: "${m.title}" um ${mealTimeLabel(m)} – ${m.desc} – ${m.kcal} kcal, ${m.protein} g Protein.`;
  let prompt;
  if (isSwap) {
    prompt = `${context}

Der Nutzer will diese Plan-Mahlzeit ersetzen durch: ${ck.text.trim() ? '"' + ck.text.trim() + '"' : '(siehe Foto)'}${ck.photo ? ' – Foto des Essens ist angehängt.' : ''}

Schätze grob kcal und Protein der Alternative, vergleiche mit der Plan-Mahlzeit und bewerte mit Ampel:
- "gruen" = passt
- "gelb" = passt mit Anpassung (z. B. nur die Hälfte, Proteinpudding dazu)
- "rot" = lieber nicht (kurzer Grund + Alternative, die nichts von "Mag ich nicht" enthält)

Antworte NUR mit JSON:
{"ampel":"gruen|gelb|rot","titel":"max. 6 Wörter","kcal":Zahl,"protein":Zahl,"antwort":"1–3 kurze lockere Sätze mit Grund, Werte als Schätzung","anpassung":"bei gelb: konkrete Anpassung, sonst leer","kcal_angepasst":Zahl oder null,"protein_angepasst":Zahl oder null,"alternative":"bei rot: bessere Alternative, sonst leer","notfall":true|false}`;
  } else {
    prompt = `${context}

Auf dem Foto ist der Teller des Nutzers.${ck.text.trim() ? ' Notiz vom Nutzer: "' + ck.text.trim() + '".' : ''}
Schätze grob kcal und Protein der Menge auf dem Foto und sag, ob die Menge zur Plan-Mahlzeit passt.

Antworte NUR mit JSON:
{"urteil":"zu viel|okay|zu wenig","kcal":Zahl,"protein":Zahl,"antwort":"1–3 kurze lockere Sätze, z. B. was weglassen oder ergänzen, Werte als Schätzung","notfall":true|false}`;
  }

  ck.busy = true; renderCheckOnly(true);
  try {
    const data = await callGemini(prompt, ck.photo);
    if (data.notfall === true) ck.emergency = true;
    const num = (x) => { const n = Number(String(x ?? '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(n) && n > 0 ? Math.round(n) : 0; };
    if (isSwap) {
      let ampel = String(data.ampel || '').toLowerCase().replace('ü', 'ue');
      if (!['gruen', 'gelb', 'rot'].includes(ampel)) ampel = ampel.includes('rot') ? 'rot' : ampel.includes('gr') ? 'gruen' : 'gelb';
      ck.result = {
        type: 'swap', meal: ck.meal, ampel,
        titel: data.titel, antwort: data.antwort || '', anpassung: data.anpassung || '', alternative: data.alternative || '',
        kcal: num(data.kcal), protein: num(data.protein),
        kcalAngepasst: num(data.kcal_angepasst), proteinAngepasst: num(data.protein_angepasst),
        label: (ck.text.trim() || 'Ersatz (Foto)').slice(0, 60)
      };
    } else {
      let u = String(data.urteil || 'okay').toLowerCase();
      u = u.includes('viel') ? 'zu viel' : u.includes('wenig') ? 'zu wenig' : 'okay';
      ck.result = { type: 'portion', meal: ck.meal, urteil: u, antwort: data.antwort || '', kcal: num(data.kcal), protein: num(data.protein) };
    }
  } catch (e) {
    ck.error = friendlyError(e);
  } finally {
    ck.busy = false;
    renderCheckOnly(true);
  }
}

function renderCheckOnly(full) {
  if (route !== 'check') return;
  if (full) rerenderKeepScroll(); else $('#ckOut').innerHTML = renderCheckOut();
  const out = $('#ckOut');
  if ((ck.result || ck.error || ck.emergency) && out && out.firstElementChild) out.firstElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function applyCheck(kind) {
  const r = ck.result; if (!r) return;
  const rec = dayRecord();
  if (r.type === 'swap') {
    const useAdj = r.ampel === 'gelb' && r.kcalAngepasst;
    rec.swap[r.meal] = cleanDish({
      title: r.label,
      desc: 'KI-Check: ' + ({ gruen: 'passt', gelb: 'passt mit Anpassung', rot: 'lieber nicht' }[r.ampel]) + (r.anpassung ? ' – ' + r.anpassung : ''),
      kcal: useAdj ? r.kcalAngepasst : r.kcal,
      protein: useAdj ? (r.proteinAngepasst || r.protein) : r.protein,
      src: 'check'
    });
    if (kind === 'eat') rec.eaten[r.meal] = true;
  } else {
    rec.swap[r.meal] = cleanDish({ title: MEALS[r.meal].title + ' (Foto-Check)', desc: 'Werte aus dem Portions-Check', kcal: r.kcal, protein: r.protein, ing: MEALS[r.meal].ing, src: 'check' });
    rec.eaten[r.meal] = true;
  }
  save();
  ck.result = null; ck.text = ''; ck.photo = null; ck.emergency = false;
  toast('Eingetragen ✓');
  go('heute');
}

/* ================= Gemini ================= */
const MODEL_CHAIN = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-lite-latest'];

class AIError extends Error { constructor(kind, status, detail) { super(kind); this.kind = kind; this.status = status; this.detail = detail; } }

function systemPrompt() {
  const list = state.dislikes.filter(Boolean);
  return AI_SYSTEM_PROMPT + (list.length
    ? `\n\nMAG ICH NICHT – diese Lebensmittel NIEMALS vorschlagen, auch nicht als Zutat, Sauce oder Beilage: ${list.join(', ')}.`
    : '');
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
  else {
    const w = state.settings.workingModel;
    models = w ? [w, ...MODEL_CHAIN.filter(x => x !== w)] : [...MODEL_CHAIN];
  }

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
    } catch (e) {
      throw new AIError(e.name === 'AbortError' ? 'timeout' : 'network');
    }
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
  const k = e && e.kind;
  const map = {
    nokey: ['warn', '🔑', 'Noch kein Gemini-API-Key eingetragen. Unter <b>Mehr → Einstellungen</b> kannst du ihn einmalig eintragen – kostenlos. Tauschen mit deinen gespeicherten und den festen Gerichten geht auch ohne.'],
    offline: ['warn', '📶', 'Du bist gerade offline. Die KI braucht Internet – Tauschen mit deinen gespeicherten und den festen Gerichten klappt trotzdem.'],
    network: ['warn', '📶', 'Keine Verbindung zur KI. Check kurz dein Internet und probier es nochmal.'],
    timeout: ['warn', '⏳', 'Die KI hat zu lange gebraucht. Probier es gleich nochmal.'],
    quota: ['warn', '😴', 'Das kostenlose KI-Limit ist gerade aufgebraucht. Warte ein paar Minuten (oder bis morgen) und probier es dann nochmal. Bis dahin: halt dich an den Plan oder nimm eine feste Alternative 💪'],
    badkey: ['err', '🔑', 'Der API-Key scheint nicht zu stimmen. Prüf ihn unter <b>Mehr → Einstellungen</b> (am besten neu reinkopieren).'],
    region: ['warn', '🌍', 'Gemini ist von hier aus gerade nicht erreichbar. Probier es später nochmal.'],
    busy: ['warn', '🛠️', 'Gemini ist gerade überlastet. Probier es in ein paar Minuten nochmal.'],
    blocked: ['warn', '🙈', 'Die KI wollte darauf nicht antworten. Formulier es etwas anders oder nimm ein anderes Foto.'],
    empty: ['warn', '🤔', 'Die KI hat nichts zurückgegeben. Probier es bitte nochmal.'],
    parse: ['warn', '🤔', 'Die Antwort der KI war unklar. Probier es bitte nochmal.'],
    model: ['warn', '🧩', 'Das KI-Modell ist gerade nicht verfügbar. Stell unter Einstellungen „Automatisch“ ein oder probier es später.']
  };
  const v = map[k] || ['warn', '🤷', 'Da hat etwas nicht geklappt. Probier es bitte nochmal.'];
  return { kind: v[0], emoji: v[1], html: v[2] };
}

/* ================= MAL WAS NEUES ================= */
const ideas = { meal: null, list: [], busy: false, error: null };
function dishCard(d, i, attrPrefix, mealId) {
  const m = mealId ? MEALS[mealId] : null;
  const est = d.src === 'ai' ? 'ca. ' : '';
  return `<div class="card idea">
    <div class="idea-head"><div class="idea-title">${esc(d.title)}</div>${starBtn(`data-${attrPrefix}star="${i}"`, isFav(d.title))}</div>
    ${d.slot ? `<div class="muted small">${esc(d.slot)}</div>` : ''}
    ${d.desc ? `<p class="muted small" style="margin:4px 0 8px">${esc(d.desc)}</p>` : ''}
    <div class="meal-nums" style="margin:0 0 10px"><span class="n-kcal">${est}${fmt(d.kcal)} kcal</span><span class="n-prot">${est}${fmt(d.protein)} g Protein</span>${m ? `<span class="muted">${fitsMeal(d, m) ? '✓ passt (±15 %)' : 'weicht etwas ab'}</span>` : ''}</div>
    ${d.ing && d.ing.length ? `<div class="idea-sub">Zutaten</div><ul class="idea-ing">${d.ing.map(x => `<li>${esc(x[1] == null ? `${x[2] ? x[2] + ' ' : ''}${ingName(x[0])}` : `${fmtQty(x[1], x[2])} ${ingName(x[0])}`)}</li>`).join('')}</ul>` : ''}
    ${d.steps ? `<div class="idea-sub">So geht's</div><p class="small" style="margin:0 0 10px">${esc(d.steps)}</p>` : ''}
    ${d.src === 'ai' ? '<div class="est" style="margin:0 0 10px">Werte sind grobe KI-Schätzungen.</div>' : ''}
    ${attrPrefix === 'idea' ? `<div class="btn-row"><button class="btn primary" data-ideaapply="${i}|today">Heute übernehmen</button><button class="btn" data-ideaapply="${i}|week">Jeden ${DAYS[currentDayIdx()]}</button></div>`
      : `<div class="btn-row"><button class="btn primary" data-favapply="${i}">In den Plan</button><button class="btn danger" data-favdel="${i}">Entfernen</button></div>`}
  </div>`;
}
function viewNeu() {
  const ids = planForDay(currentDayIdx());
  if (!ideas.meal || !ids.includes(ideas.meal)) ideas.meal = ids.find(id => MEALS[id].main);
  const m = MEALS[ideas.meal];
  return `
    <p class="muted" style="margin:0 4px 14px">Die KI schlägt dir 3 neue Gerichte in deinem Stil vor – schnell, Airfryer/Mikrowelle, Lidl/Netto. Gut ⭐ speichern, dann gehen sie auch offline beim Tauschen.</p>
    ${!state.settings.apiKey ? keyNotice() : ''}
    <label class="lbl" for="neuMeal">Für welche Mahlzeit?</label>
    <select id="neuMeal" class="field">${ids.map(id => `<option value="${id}" ${id === ideas.meal ? 'selected' : ''}>${esc(MEALS[id].time)} · ${esc(MEALS[id].title)} (${MEALS[id].kcal} kcal · ${MEALS[id].protein} g P)</option>`).join('')}</select>
    <div class="form-gap"></div>
    <button class="btn primary" id="neuGo" ${ideas.busy ? 'disabled' : ''}>${ideas.busy ? '<span class="spinner"></span> KI denkt nach …' : '✨ 3 Ideen holen'}</button>
    ${ideas.error ? `<div class="notice ${ideas.error.kind === 'err' ? 'err' : 'warn'}"><span class="emoji">${ideas.error.emoji}</span>${ideas.error.html}</div>` : ''}
    <div id="ideaList">${ideas.list.map((d, i) => dishCard(d, i, 'idea', ideas.meal)).join('')}</div>
    ${state.dislikes.length ? `<p class="muted small center">Ausgeschlossen: ${esc(state.dislikes.join(', '))} · <button class="linkish" data-nav="magnicht">ändern</button></p>` : ''}
    <p class="muted small center">Ziel: ca. ${m.kcal} kcal und ${m.protein} g Protein (±15 %).</p>
  `;
}

/* ================= MEINE GERICHTE ================= */
function viewGerichte() {
  const f = state.favorites;
  return `
    <button class="back" data-nav="mehr">‹ Mehr</button>
    ${f.length ? f.map((d, i) => dishCard(d, i, 'fav')).join('') : `<div class="card center"><div style="font-size:40px">⭐</div><p>Noch keine Gerichte gespeichert.</p><p class="muted small">Tipp bei jedem Gericht auf ☆ – im Tagesplan, beim Tauschen oder bei „Mal was Neues“. Gespeicherte Gerichte erscheinen beim Tauschen ganz oben und funktionieren auch ohne Internet.</p></div>`}
    <button class="btn" data-nav="neu">✨ Mal was Neues</button>
  `;
}

/* ================= MAG ICH NICHT ================= */
const DISLIKE_IDEAS = ['Paprika', 'Zwiebeln', 'Pilze', 'Brokkoli', 'Tomaten', 'Gurke', 'Spinat', 'Erbsen', 'Mais', 'Bohnen', 'Oliven', 'Kokos'];
function viewMagNicht() {
  const list = state.dislikes;
  const sugg = DISLIKE_IDEAS.filter(x => !list.some(l => stem(l) === stem(x)));
  return `
    <button class="back" data-nav="mehr">‹ Mehr</button>
    <p class="muted" style="margin:0 4px 14px">Was hier steht, schlägt dir die KI <b>nie</b> vor. Feste Alternativen mit diesen Zutaten werden beim Tauschen ausgeblendet.</p>
    <div class="add-row">
      <input id="dlInput" class="field" type="text" placeholder="z. B. Paprika" autocomplete="off" enterkeyhint="done">
      <button class="btn primary" id="dlAdd">+</button>
    </div>
    <div class="section-title">Mag ich nicht (${list.length})</div>
    ${list.length ? `<div class="chips">${list.map((d, i) => `<span class="chip">${esc(d)}<button data-dldel="${i}" aria-label="${esc(d)} löschen">×</button></span>`).join('')}</div>` : '<p class="muted small" style="margin:0 4px">Noch nichts eingetragen.</p>'}
    ${sugg.length ? `<div class="section-title">Schnell hinzufügen</div><div class="chips">${sugg.map(s => `<button class="chip add" data-dlquick="${esc(s)}">+ ${esc(s)}</button>`).join('')}</div>` : ''}
  `;
}
function addDislike(v) {
  v = String(v || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!v) return;
  if (state.dislikes.some(d => stem(d) === stem(v))) { toast('Steht schon drauf'); return; }
  state.dislikes.push(v); save(); toast(`„${v}“ eingetragen`);
  Object.keys(aiCache).forEach(k => delete aiCache[k]);
}

/* ================= BURGER-KONTO ================= */
const CHEAT_IDEAS = [
  { title: 'Burger vom Laden', desc: 'z. B. Cheeseburger + kleine Pommes', kcal: 800 },
  { title: 'Döner', desc: 'Hähnchen-Döner mit Soße', kcal: 700 },
  { title: 'Pizza vom Italiener', desc: 'halbe große Pizza – Rest morgen', kcal: 750 }
];
const cheatForm = { title: '', kcal: '' };
function viewKonto() {
  const bal = bankBalance();
  const ready = bal >= BURGER_GOAL;
  const ev = bankEvents().slice().reverse().slice(0, 30);
  return `
    <button class="back" data-nav="heute">‹ Heute</button>
    <div class="card center">
      <div style="font-size:48px;line-height:1">🍔</div>
      <div class="counter-big" style="margin-top:6px">${fmt(bal)} kcal</div>
      <div class="bar" style="margin:12px 0 8px"><span style="width:${Math.min(100, bal / BURGER_GOAL * 100)}%;background:var(--kcal)"></span></div>
      <div class="muted small">${ready ? 'Ziel erreicht!' : `${fmt(BURGER_GOAL)} kcal = ein richtiger Burger`}</div>
    </div>
    ${ready ? `<div class="card reward">
      <div class="result-title">Du hast dir einen richtigen Burger verdient 🍔</div>
      <div class="list" style="margin:12px 0 0;background:transparent">${CHEAT_IDEAS.map((c, i) => `<button class="item" data-cheatpick="${i}"><span class="txt"><div class="name">${esc(c.title)}</div><div class="qty">${esc(c.desc)} · ca. ${fmt(c.kcal)} kcal</div></span><span class="chev">＋</span></button>`).join('')}</div>
    </div>` : ''}
    <div class="notice small">
      <b>Gut zu wissen</b><br>
      🕐 Lieber tagsüber oder am frühen Abend – nicht direkt vor dem Schlafen.<br>
      🐢 In Ruhe essen, nicht alles auf einmal runterschlingen. Wenn du satt bist: Rest einpacken.<br>
      ➕ Das Cheat-Meal zählt aufs Konto, nicht in deinen Tagesfortschritt.
    </div>
    <div class="section-title">Cheat-Meal eintragen</div>
    <div class="chips" style="margin-bottom:10px">${CHEAT_IDEAS.map((c, i) => `<button class="chip add" data-cheatpick="${i}">${esc(c.title)}</button>`).join('')}</div>
    <input id="cheatTitle" class="field" type="text" placeholder="Was gab's?" value="${esc(cheatForm.title)}">
    <div class="form-gap"></div>
    <div class="add-row"><input id="cheatKcal" class="field" type="number" inputmode="numeric" placeholder="ca. kcal" value="${esc(cheatForm.kcal)}"><button class="btn primary" id="cheatAdd" style="width:auto;padding:0 20px">Eintragen</button></div>
    <div class="section-title">So füllt sich das Konto</div>
    <div class="card small">
      Nebenbei: An Tagen, an denen du unter ${fmt(GOALS.kcal)} kcal bleibst <b>und</b> mindestens ${GOALS.proteinMin} g Protein schaffst, wandert die Differenz aufs Konto (max. ${BANK_MAX_PER_DAY} kcal pro Tag). Abgerechnet wird nach Tagesende.<br><br>
      Wichtig: <b>Iss trotzdem immer deinen Plan.</b> Mahlzeiten auslassen bringt nichts – das Konto ist nur ein Bonus.<br><br>
      Tage mit „Schlechter Tag“ (Übelkeit/kein Appetit) zählen nicht.
    </div>
    ${ev.length ? `<div class="section-title">Verlauf</div><div class="list">${ev.map(e => {
      const dt = new Date(e.date + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
      return `<div class="hist-row"><span class="d">${e.type === 'cheat' ? '🍔 ' + esc(e.title || 'Cheat-Meal') : 'Gutschrift'}<br><span class="muted small">${esc(dt)}</span></span><span class="v ${e.type === 'cheat' ? 'neg' : 'pos'}">${e.amount > 0 ? '+' : '−'}${fmt(Math.abs(e.amount))} kcal${e.type === 'cheat' ? `<br><button class="linkish" data-cheatdel="${e.idx}">löschen</button>` : ''}</span></div>`;
    }).join('')}</div>` : ''}
  `;
}

/* ================= MEHR / REGELN / NOTFALL / VERLAUF / EINSTELLUNGEN ================= */
function viewMehr() {
  const hasKey = !!state.settings.apiKey;
  return `
    <div class="list">
      <button class="menu-item" data-nav="gerichte"><span class="ico">⭐</span>Meine Gerichte <span class="muted small" style="margin-left:6px">${state.favorites.length || ''}</span><span class="chev">›</span></button>
      <button class="menu-item" data-nav="neu"><span class="ico">✨</span>Mal was Neues<span class="chev">›</span></button>
      <button class="menu-item" data-nav="magnicht"><span class="ico">🚫</span>Mag ich nicht <span class="muted small" style="margin-left:6px">${state.dislikes.length || ''}</span><span class="chev">›</span></button>
      <button class="menu-item" data-nav="konto"><span class="ico">🍔</span>Burger-Konto <span class="muted small" style="margin-left:6px">${fmt(bankBalance())} kcal</span><span class="chev">›</span></button>
    </div>
    <div class="list">
      <button class="menu-item" data-nav="regeln"><span class="ico">📋</span>Meine 5 Regeln<span class="chev">›</span></button>
      <button class="menu-item" data-nav="notfall"><span class="ico" style="background:rgba(248,113,113,.18)">🚨</span>Notfall<span class="chev">›</span></button>
      <button class="menu-item" data-nav="verlauf"><span class="ico">📈</span>Verlauf<span class="chev">›</span></button>
      <button class="menu-item" data-nav="einstellungen"><span class="ico">⚙️</span>Einstellungen ${hasKey ? '' : '<span class="muted small" style="margin-left:6px">· Key fehlt</span>'}<span class="chev">›</span></button>
    </div>
    <p class="muted small center" style="margin-top:20px">Alle Daten bleiben nur auf diesem iPhone.<br>Die App ersetzt keine ärztliche Beratung.</p>
  `;
}

function viewRegeln() {
  return `
    <button class="back" data-nav="mehr">‹ Mehr</button>
    ${RULES.map((r, i) => `<div class="rule"><div class="rule-num">${i + 1}</div><div><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p></div></div>`).join('')}
  `;
}

function viewNotfall() {
  return `
    <a class="call-btn" href="tel:112">${PHONE_SVG} 112 anrufen</a>
    <div class="section-title">Sofort 112 / Notaufnahme bei</div>
    <div class="list">${WARNINGS.map(w => `<div class="warn-item"><span class="dot"></span><span>${esc(w)}</span></div>`).join('')}</div>
    <div class="card small">
      <b>Am Telefon sagen:</b> Wo bist du? Was ist passiert? Dass du ein GLP-1-Mittel nimmst. Dann warten, bis nachgefragt wird.
    </div>
    <div class="card small muted">Nicht sicher, ob Notfall? Ärztlicher Bereitschaftsdienst: <a href="tel:116117" style="color:var(--prot);font-weight:700">116 117</a></div>
  `;
}

function viewVerlauf() {
  const dates = Object.keys(state.days).sort().reverse().slice(0, 30);
  const rows = dates.map(d => {
    const rec = state.days[d];
    const t = dayTotals(d);
    const dt = new Date(d + 'T12:00:00');
    const label = d === todayISO() ? 'Heute' : dt.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
    const pOk = t.protein >= GOALS.proteinMin;
    const c = dayCredit(d);
    return `<div class="hist-row"><span class="d">${esc(label)}<br><span class="muted small">${t.eatenCount}/${t.count} Mahlzeiten${c ? ` · 🍔 +${c}` : ''}</span><br>
      <button class="mini-toggle ${rec.bad ? 'on' : ''}" data-badday="${d}">${rec.bad ? '✓ ' : ''}Schlechter Tag</button></span>
      <span class="v"><span class="n-kcal">${fmt(t.kcal)} kcal</span><br><span class="n-prot">${fmt(t.protein)} g P</span> ${pOk ? '✓' : ''}</span></div>`;
  }).join('');
  return `
    <button class="back" data-nav="mehr">‹ Mehr</button>
    ${dates.length ? `<div class="list">${rows}</div>` : '<div class="card muted center">Noch kein Verlauf. Hake auf „Heute“ deine Mahlzeiten ab.</div>'}
    <p class="muted small center">✓ = Proteinziel (${GOALS.proteinMin} g) erreicht · 🍔 = Gutschrift Burger-Konto</p>
  `;
}

function viewEinstellungen() {
  const s = state.settings;
  const swaps = Object.entries(state.weekSwaps).flatMap(([di, o]) => Object.entries(o || {}).map(([mid, d]) => ({ di: +di, mid, d })));
  return `
    <button class="back" data-nav="mehr">‹ Mehr</button>
    <div class="section-title">KI (Google Gemini)</div>
    <label class="lbl" for="apiKey">Gemini-API-Key</label>
    <input id="apiKey" class="field" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="AIza…" value="${esc(s.apiKey)}">
    <div class="form-gap"></div>
    <div class="btn-row">
      <button class="btn" id="keyShow">Anzeigen</button>
      <button class="btn" id="keyPaste">Einfügen</button>
    </div>
    <div class="form-gap"></div>
    <button class="btn primary" id="keySave">Speichern & testen</button>
    <div id="keyOut"></div>
    <p class="muted small">Der Key wird nur auf diesem Gerät gespeichert und nur direkt an Google geschickt. Kostenlos holen: <b>aistudio.google.com</b> → „Get API key“.</p>
    ${s.apiKey ? '<button class="btn ghost" id="keyDel">Key löschen</button>' : ''}

    <div class="section-title">KI-Modell</div>
    <select id="model" class="field">
      <option value="auto" ${s.model === 'auto' ? 'selected' : ''}>Automatisch (empfohlen)</option>
      ${MODEL_CHAIN.map(m => `<option value="${m}" ${s.model === m ? 'selected' : ''}>${m}</option>`).join('')}
    </select>
    ${s.workingModel ? `<p class="muted small" style="margin-top:8px">Zuletzt genutzt: ${esc(s.workingModel)}</p>` : ''}

    <div class="section-title">Dauerhafte Tausche</div>
    ${swaps.length ? `<div class="list">${swaps.map(x => `<div class="hist-row"><span class="d">${DAYS[x.di]} · ${esc(MEALS[x.mid].time)}<br><span class="muted small">${esc(x.d.title)} statt ${esc(MEALS[x.mid].title)}</span></span><button class="linkish" data-unweek="${x.di}|${x.mid}">Original</button></div>`).join('')}</div>` : '<p class="muted small" style="margin:0 4px">Keine. Beim Tauschen „Jeden …“ wählen.</p>'}

    <div class="section-title">Daten</div>
    <button class="btn" id="resetToday">Heutige Häkchen zurücksetzen</button>
    <button class="btn danger" id="resetAll">Alle Daten löschen</button>
    <p class="muted small center" style="margin-top:18px">Version ${APP_VERSION}</p>
  `;
}

const VIEWS = {
  heute: viewHeute, zutaten: viewZutaten, einkauf: viewEinkauf, check: viewCheck, mehr: viewMehr,
  regeln: viewRegeln, notfall: viewNotfall, verlauf: viewVerlauf, einstellungen: viewEinstellungen,
  konto: viewKonto, gerichte: viewGerichte, neu: viewNeu, magnicht: viewMagNicht
};

/* Nach dem Rendern: Formular-Events */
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
    $('#neuMeal').addEventListener('change', e => { ideas.meal = e.target.value; ideas.list = []; ideas.error = null; render(); });
    $('#neuGo').addEventListener('click', async () => {
      if (ideas.busy) return;
      ideas.busy = true; ideas.error = null; rerenderKeepScroll();
      try {
        const avoid = [...fixedAlternatives(ideas.meal).map(d => d.title), ...state.favorites.map(f => f.title), ...ideas.list.map(d => d.title)];
        const list = await generateIdeas(ideas.meal, avoid);
        ideas.list = list;
        if (!list.length) ideas.error = { kind: 'warn', emoji: '🤔', html: 'Die KI hatte gerade keine passenden Ideen. Probier es nochmal.' };
      } catch (err) { ideas.error = friendlyError(err); }
      ideas.busy = false;
      if (route === 'neu') { rerenderKeepScroll(); const l = $('#ideaList'); if (l && l.firstElementChild) l.firstElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  },
  magnicht() {
    const inp = $('#dlInput');
    const add = () => { addDislike(inp.value); render(); setTimeout(() => $('#dlInput') && $('#dlInput').focus(), 50); };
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
      save(); render(); toast('Eingetragen – genieß es 🍔');
    });
  },
  einstellungen() {
    const inp = $('#apiKey');
    $('#keyShow').addEventListener('click', (e) => {
      inp.type = inp.type === 'password' ? 'text' : 'password';
      e.target.textContent = inp.type === 'password' ? 'Anzeigen' : 'Verbergen';
    });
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
      btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Teste …';
      try {
        await callGemini('Antworte nur mit diesem JSON: {"ok":true}', null, key);
        out.innerHTML = '<div class="notice"><span class="emoji">✅</span>Gespeichert – der Key funktioniert!</div>';
      } catch (err) {
        const f = friendlyError(err);
        const pre = err.kind === 'badkey' ? '' : 'Gespeichert. Test gerade nicht möglich: ';
        out.innerHTML = `<div class="notice ${f.kind === 'err' ? 'err' : 'warn'}"><span class="emoji">${f.emoji}</span>${pre}${f.html}</div>`;
      }
      btn.disabled = false; btn.textContent = 'Speichern & testen';
    });
    const del = $('#keyDel');
    if (del) del.addEventListener('click', () => { if (confirm('API-Key wirklich löschen?')) { state.settings.apiKey = ''; save(); render(); toast('Key gelöscht'); } });
    $('#model').addEventListener('change', e => { state.settings.model = e.target.value; save(); toast('Gespeichert'); });
    $('#resetToday').addEventListener('click', () => {
      if (confirm('Alle Häkchen und Tausche von heute zurücksetzen?')) { delete state.days[todayISO()]; save(); toast('Heute zurückgesetzt'); }
    });
    $('#resetAll').addEventListener('click', () => {
      if (confirm('Wirklich ALLE Daten löschen (Häkchen, Verlauf, Einkaufsliste, Gerichte, Burger-Konto, API-Key)?')) {
        state = defaultState(); save(); render(); toast('Alles gelöscht');
      }
    });
  },
  einkauf() {
    $('#shopReset').addEventListener('click', () => {
      if (confirm('Einkaufsliste zurücksetzen? Alle Häkchen werden entfernt.')) { state.shop = {}; save(); render(); toast('Liste zurückgesetzt'); }
    });
  }
};

/* ================= Klick-Delegation ================= */
document.addEventListener('click', (e) => {
  if (e.target.closest('#sheet')) return; // Fenster hat eigene Klicks
  const t = e.target.closest('[data-nav],[data-day],[data-eat],[data-have],[data-shop],[data-mode],[data-capply],[data-swap],[data-favmeal],[data-ideastar],[data-ideaapply],[data-favstar],[data-favapply],[data-favdel],[data-dldel],[data-dlquick],[data-badtoday],[data-badday],[data-cheatpick],[data-cheatdel],[data-unweek]');
  if (!t) return;
  const d = t.dataset;
  if (d.nav) { if (d.nav === route) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; } go(d.nav); return; }
  if (d.day !== undefined) {
    const i = Number(d.day);
    state.override = i === realDayIdx() ? null : { date: todayISO(), dayIdx: i };
    dayRecord().dayIdx = i;
    save(); render(); haptic(); return;
  }
  if (d.eat) {
    const rec = dayRecord();
    rec.dayIdx = currentDayIdx();
    if (rec.eaten[d.eat]) delete rec.eaten[d.eat]; else rec.eaten[d.eat] = true;
    dayTotals(); save(); rerenderKeepScroll(); haptic(); return;
  }
  if (d.swap) { openSwap(d.swap); return; }
  if (d.favmeal) {
    const id = d.favmeal; const dish = effectiveDish(id, currentDayIdx(), dayRecord()) || planDish(id);
    toggleFav(dish, SLOT_OF[id]); rerenderKeepScroll(); return;
  }
  if (d.have) { const h = haveMap(currentDayIdx()); if (h[d.have]) delete h[d.have]; else h[d.have] = true; save(); rerenderKeepScroll(); haptic(); return; }
  if (d.shop) { if (state.shop[d.shop]) delete state.shop[d.shop]; else state.shop[d.shop] = true; save(); rerenderKeepScroll(); haptic(); return; }
  if (d.mode) { ck.mode = d.mode; ck.result = null; ck.error = null; ck.emergency = false; render(); return; }
  if (d.capply) { applyCheck(d.capply); return; }
  if (d.ideastar !== undefined) { toggleFav(ideas.list[+d.ideastar], SLOT_OF[ideas.meal]); rerenderKeepScroll(); return; }
  if (d.ideaapply) { const [i, scope] = d.ideaapply.split('|'); applyDish(ideas.meal, ideas.list[+i], scope); go('heute'); return; }
  if (d.favapply !== undefined) { openApply(state.favorites[+d.favapply]); return; }
  if (d.favdel !== undefined) { const f = state.favorites[+d.favdel]; if (f && confirm(`„${f.title}“ aus Meine Gerichte entfernen?`)) { state.favorites.splice(+d.favdel, 1); save(); rerenderKeepScroll(); } return; }
  if (d.dldel !== undefined) { const v = state.dislikes.splice(+d.dldel, 1); save(); Object.keys(aiCache).forEach(k => delete aiCache[k]); rerenderKeepScroll(); toast(`„${v[0]}“ gelöscht`); return; }
  if (d.dlquick) { addDislike(d.dlquick); rerenderKeepScroll(); return; }
  if (d.badtoday !== undefined) { const rec = dayRecord(); rec.bad = !rec.bad; save(); rerenderKeepScroll(); haptic(); if (rec.bad) toast('Okay – zählt heute nicht. Iss, was geht 💛'); return; }
  if (d.badday) { const rec = state.days[d.badday]; if (rec) { rec.bad = !rec.bad; save(); rerenderKeepScroll(); } return; }
  if (d.cheatpick !== undefined) {
    const c = CHEAT_IDEAS[+d.cheatpick]; cheatForm.title = c.title; cheatForm.kcal = String(c.kcal);
    render(); const k = $('#cheatKcal'); if (k) k.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
  }
  if (d.cheatdel !== undefined) { if (confirm('Diesen Eintrag löschen?')) { state.bank.cheats.splice(+d.cheatdel, 1); save(); rerenderKeepScroll(); } return; }
  if (d.unweek) { const [di, mid] = d.unweek.split('|'); if (state.weekSwaps[di]) { delete state.weekSwaps[di][mid]; if (!Object.keys(state.weekSwaps[di]).length) delete state.weekSwaps[di]; } save(); rerenderKeepScroll(); toast('Original wiederhergestellt'); return; }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#sheet')) closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]')) { e.preventDefault(); e.target.click(); }
});

/* Tageswechsel erkennen (App bleibt im Hintergrund offen) */
let lastDate = todayISO();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayISO() !== lastDate) { lastDate = todayISO(); render(); }
});

/* ================= Start ================= */
(function start() {
  // alte Tage (> 60) aufräumen – Gutschriften bleiben erhalten
  const keys = Object.keys(state.days).sort();
  if (keys.length > 60) {
    keys.slice(0, keys.length - 60).forEach(k => {
      const c = dayCredit(k);
      if (c > 0) state.bank.archived.push({ date: k, amount: c });
      delete state.days[k];
    });
    save();
  }
  const r = location.hash.slice(1);
  route = TITLES[r] ? r : 'heute';
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !reloaded) { reloaded = true; location.reload(); }
    });
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  }
})();
