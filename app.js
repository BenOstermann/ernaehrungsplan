/* Ernährungsplan-Begleiter – App-Logik */
'use strict';

/* ================= Speicher ================= */
const STORE_KEY = 'ep-state-v1';
const defaultState = () => ({
  days: {},          // 'YYYY-MM-DD' -> { eaten:{}, swap:{}, dayIdx }
  override: null,    // { date, dayIdx }
  have: {},          // dayIdx -> { date, items:{} }
  shop: {},          // id -> true
  settings: { apiKey: '', model: 'auto', workingModel: '' }
});
let state = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') {
      const d = defaultState();
      return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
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
const fmt = (n) => Math.round(n).toLocaleString('de-DE');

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
  if (!state.days[date]) state.days[date] = { eaten: {}, swap: {}, dayIdx: realDayIdx() };
  const r = state.days[date];
  r.eaten = r.eaten || {}; r.swap = r.swap || {};
  return r;
}
function mealValues(id, rec) {
  const sw = rec.swap[id];
  if (sw) return { kcal: sw.kcal, protein: sw.protein };
  return { kcal: MEALS[id].kcal, protein: MEALS[id].protein };
}
function dayTotals(date = todayISO()) {
  const rec = dayRecord(date);
  const ids = planForDay(date === todayISO() ? currentDayIdx() : (rec.dayIdx ?? 0));
  let kcal = 0, protein = 0, pk = 0, pp = 0;
  ids.forEach(id => {
    const v = mealValues(id, rec);
    pk += v.kcal; pp += v.protein;
    if (rec.eaten[id]) { kcal += v.kcal; protein += v.protein; }
  });
  return { kcal, protein, planKcal: pk, planProt: pp };
}
function fmtQty(n, unit) {
  const num = Number.isInteger(n) ? String(n) : (n === 0.5 ? '½' : String(n).replace('.', ','));
  return `${num} ${unit}`;
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function haptic() { if (navigator.vibrate) navigator.vibrate(10); }

/* ================= Navigation ================= */
const TITLES = {
  heute: 'Heute', zutaten: 'Was brauch ich?', einkauf: 'Einkaufsliste', check: 'KI-Check',
  mehr: 'Mehr', regeln: 'Meine Regeln', notfall: 'Notfall', einstellungen: 'Einstellungen', verlauf: 'Verlauf'
};
const TAB_OF = { regeln: 'mehr', einstellungen: 'mehr', verlauf: 'mehr', notfall: 'mehr' };
let route = 'heute';

function go(r) {
  if (!TITLES[r]) r = 'heute';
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
  const main = $('#main');
  main.innerHTML = VIEWS[route]();
  if (AFTER[route]) AFTER[route]();
}

/* ================= HEUTE ================= */
function daySwitcher(sel) {
  const real = realDayIdx();
  return `<div class="days">${DAYS_SHORT.map((d, i) =>
    `<button class="day ${i === sel ? 'active' : ''} ${i === real ? 'today' : ''}" data-day="${i}" aria-label="${DAYS[i]}">${d}</button>`
  ).join('')}</div>`;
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
    const sw = rec.swap[id];
    const v = mealValues(id, rec);
    const done = !!rec.eaten[id];
    return `
    <div class="meal ${done ? 'done' : ''} ${m.main ? 'main' : ''}">
      <div class="meal-time">${m.time === 'Tag' ? '💧' : esc(m.time)}${m.timeNote ? `<small>${esc(m.timeNote)}</small>` : ''}</div>
      <div class="meal-body">
        <div class="meal-title">${esc(sw ? sw.label : m.title)}</div>
        <div class="meal-desc">${esc(sw ? (sw.desc || '') : m.desc)}</div>
        <div class="meal-nums"><span class="n-kcal">${sw && !sw.alt ? 'ca. ' : ''}${fmt(v.kcal)} kcal</span><span class="n-prot">${sw && !sw.alt ? 'ca. ' : ''}${fmt(v.protein)} g Protein</span></div>
        ${sw ? `<div class="swap-tag">${esc(sw.emoji || '🔁')} statt ${esc(m.title)}${sw.alt ? '' : ' · KI-Schätzung'}<button class="x" data-unswap="${id}">zurück zum Plan</button></div>` : ''}
        <button class="alt-btn" data-alts="${id}">🔁 ${sw ? 'Andere Alternative' : 'Alternativen'}</button>
      </div>
      <button class="check ${done ? 'on' : ''}" data-eat="${id}" aria-label="${esc(m.title)} gegessen" aria-pressed="${done}">${CHECK_SVG}</button>
    </div>`;
  }).join('');

  const doneCount = ids.filter(id => rec.eaten[id]).length;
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
      <p class="muted small" style="margin:12px 0 0">${doneCount} von ${ids.length} erledigt · Plan heute: ${fmt(t.planKcal)} kcal · ${fmt(t.planProt)} g Protein</p>
    </div>
    <div class="section-title">Tagesplan</div>
    ${meals}
    <button class="btn ghost" data-nav="check">🤖 Was anderes? → KI-Check</button>
  `;
}

/* ================= ALTERNATIVEN-FENSTER ================= */
function diffTxt(n, unit) {
  if (n === 0) return `±0 ${unit}`;
  return `${n > 0 ? '+' : '−'}${fmt(Math.abs(n))} ${unit}`;
}
function openAlts(mealId) {
  closeAlts(true);
  const m = MEALS[mealId];
  const rec = dayRecord();
  const cur = rec.swap[mealId];
  const opts = alternativesFor(mealId);
  const optHtml = (o, i) => {
    const sel = cur && cur.alt && cur.label === o.title;
    const dk = o.kcal - m.kcal, dp = o.protein - m.protein;
    return `<button class="alt-opt ${sel ? 'sel' : ''}" data-pick="${i}">
      <span class="alt-txt"><span class="alt-title">${esc(o.title)}${o.fromPlan ? ' <span class="badge">aus dem Plan</span>' : ''}</span>
      <span class="alt-desc">${esc(o.desc)}</span>
      <span class="meal-nums"><span class="n-kcal">${fmt(o.kcal)} kcal</span><span class="n-prot">${fmt(o.protein)} g P</span><span class="muted">${diffTxt(dk, 'kcal')} · ${diffTxt(dp, 'g P')}</span></span></span>
      <span class="radio">${sel ? CHECK_SVG : ''}</span>
    </button>`;
  };
  const wrap = document.createElement('div');
  wrap.id = 'altSheet';
  wrap.innerHTML = `
    <div class="sheet-bg" data-close></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Alternativen">
      <div class="sheet-grip"></div>
      <div class="sheet-head"><div><div class="sheet-title">Alternativen</div><div class="muted small">${esc(m.time === 'Tag' ? 'Über den Tag' : m.time + ' Uhr')} · statt ${esc(m.title)}</div></div><button class="sheet-x" data-close aria-label="Schließen">×</button></div>
      <button class="alt-opt ${!cur ? 'sel' : ''}" data-pick="plan">
        <span class="alt-txt"><span class="alt-title">${esc(m.title)} <span class="badge">Plan</span></span><span class="alt-desc">${esc(m.desc)}</span>
        <span class="meal-nums"><span class="n-kcal">${fmt(m.kcal)} kcal</span><span class="n-prot">${fmt(m.protein)} g P</span></span></span>
        <span class="radio">${!cur ? CHECK_SVG : ''}</span>
      </button>
      ${opts.map(optHtml).join('')}
      <p class="muted small center" style="margin:14px 0 4px">Werte sind Richtwerte. Noch was anderes? Nutz den KI-Check.</p>
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => wrap.classList.add('open'));
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { closeAlts(); return; }
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const r = dayRecord();
    if (b.dataset.pick === 'plan') { delete r.swap[mealId]; toast('Plan-Mahlzeit'); }
    else {
      const o = opts[Number(b.dataset.pick)];
      r.swap[mealId] = { label: o.title, desc: o.desc, kcal: o.kcal, protein: o.protein, emoji: '🔁', alt: true };
      toast(o.title + ' ✓');
    }
    save(); haptic(); closeAlts(); render();
  });
}
function closeAlts(instant) {
  const w = $('#altSheet');
  document.body.classList.remove('noscroll');
  if (!w) return;
  if (instant) { w.remove(); return; }
  w.classList.remove('open');
  setTimeout(() => w.remove(), 250);
}

/* ================= ZUTATEN HEUTE ================= */
function ingredientsForDay(di) {
  const map = new Map();
  const rec = dayRecord();
  const extra = [];
  planForDay(di).forEach(mid => {
    const sw = rec.swap[mid];
    if (sw) {
      extra.push({ id: 'alt', key: 'alt|' + mid + '|' + sw.label, n: 1, unit: '', meals: [MEALS[mid].time === 'Tag' ? 'Trinken' : MEALS[mid].time], name: sw.label, qtyText: sw.desc || 'deine Alternative' });
      return;
    }
    MEALS[mid].ing.forEach(([id, n, unit]) => {
      const key = id + '|' + unit.replace(/^(Scheibe)$/, 'Scheiben');
      const u = unit === 'Scheibe' ? 'Scheiben' : unit;
      if (!map.has(key)) map.set(key, { id, key, n: 0, unit: u, meals: [] });
      const e = map.get(key);
      e.n += n; e.meals.push(MEALS[mid].time === 'Tag' ? 'Trinken' : MEALS[mid].time);
    });
  });
  return [...map.values()].map(e => {
    const s = SHOP.find(x => x.id === e.id);
    let unit = e.unit;
    if (unit === 'Scheiben' && e.n === 1) unit = 'Scheibe';
    return { ...e, name: s ? s.name : e.id, unit };
  }).concat(extra);
}
function haveMap(di) {
  const h = state.have[di];
  if (!h || h.date !== todayISO()) state.have[di] = { date: todayISO(), items: {} };
  return state.have[di].items;
}
function viewZutaten() {
  const di = currentDayIdx();
  const list = ingredientsForDay(di);
  const have = haveMap(di);
  const missing = list.filter(i => !have[i.key]);
  const got = list.filter(i => have[i.key]);
  const row = (i, on) => `
    <button class="item ${on ? 'on' : 'missing'}" data-have="${esc(i.key)}">
      <span class="box">${CHECK_SVG}</span>
      <span class="txt"><div class="name">${esc(i.name)}</div><div class="qty">${esc(i.qtyText || fmtQty(i.n, i.unit))} · für ${esc([...new Set(i.meals)].join(', '))}</div></span>
    </button>`;
  return `
    ${daySwitcher(di)}
    <div class="card">
      ${missing.length
        ? `<div class="counter-big" style="color:var(--kcal)">${missing.length} fehlen</div><p class="muted small" style="margin:4px 0 0">Tippe auf alles, was du schon da hast. Was fehlt, bleibt oben.</p>`
        : `<div class="counter-big" style="color:var(--accent)">Alles da ✓</div><p class="muted small" style="margin:4px 0 0">Du hast alles für ${DAYS[di]}.</p>`}
    </div>
    ${missing.length ? `<div class="section-title">Fehlt noch</div><div class="list">${missing.map(i => row(i, false)).join('')}</div>` : ''}
    ${got.length ? `<div class="section-title">Hab ich da</div><div class="list">${got.map(i => row(i, true)).join('')}</div>` : ''}
    <p class="muted small center">Häkchen gelten für heute und werden morgen automatisch zurückgesetzt.</p>
  `;
}

/* ================= EINKAUFSLISTE ================= */
function viewEinkauf() {
  const items = SHOP.filter(s => !s.extra);
  const open = items.filter(s => !state.shop[s.id]);
  const done = items.filter(s => state.shop[s.id]);
  const row = (s, on) => `
    <button class="item ${on ? 'on' : ''}" data-shop="${s.id}">
      <span class="box">${CHECK_SVG}</span>
      <span class="txt"><div class="name">${esc(s.name)}</div><div class="qty">${esc(s.qty)}${s.note ? ' · ' + esc(s.note) : ''}</div></span>
    </button>`;
  return `
    <div class="card">
      <div class="counter-big">${done.length} / ${items.length}</div>
      <p class="muted small" style="margin:4px 0 0">${open.length ? `Noch ${open.length} Sachen · Lidl/Netto` : 'Alles im Wagen 🎉'}</p>
      <div class="bar kcal" style="margin-top:12px"><span style="width:${done.length / items.length * 100}%;background:var(--accent)"></span></div>
    </div>
    ${open.length ? `<div class="section-title">Einkaufen</div><div class="list">${open.map(s => row(s, false)).join('')}</div>` : ''}
    ${done.length ? `<div class="section-title">Im Wagen</div><div class="list">${done.map(s => row(s, true)).join('')}</div>` : ''}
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

function viewCheck() {
  const ids = planForDay(currentDayIdx());
  if (!ck.meal || !ids.includes(ck.meal)) ck.meal = nextOpenMeal();
  const hasKey = !!state.settings.apiKey;
  const isSwap = ck.mode === 'swap';
  return `
    <div class="segment">
      <button data-mode="swap" class="${isSwap ? 'active' : ''}">Darf ich das essen?</button>
      <button data-mode="portion" class="${!isSwap ? 'active' : ''}">Portions-Check</button>
    </div>
    ${!hasKey ? `<div class="notice warn"><span class="emoji">🔑</span>Für den KI-Check brauchst du einmalig deinen kostenlosen Gemini-API-Key.<div class="form-gap"></div><button class="btn primary" data-nav="einstellungen" style="margin:0">Key eintragen</button></div>` : ''}
    <label class="lbl" for="ckMeal">${isSwap ? 'Welche Plan-Mahlzeit willst du ersetzen?' : 'Welche Mahlzeit ist auf dem Teller?'}</label>
    <select id="ckMeal" class="field">
      ${ids.map(id => `<option value="${id}" ${id === ck.meal ? 'selected' : ''}>${esc(MEALS[id].time === 'Tag' ? 'Tag' : MEALS[id].time)} · ${esc(MEALS[id].title)} (${MEALS[id].kcal} kcal)</option>`).join('')}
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
  if (r.type === 'swap') {
    const c = { gruen: ['green', '🟢', 'Passt!'], gelb: ['yellow', '🟡', 'Passt mit Anpassung'], rot: ['red', '🔴', 'Lieber nicht'] }[r.ampel] || ['yellow', '🟡', 'Passt mit Anpassung'];
    const plan = MEALS[r.meal];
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
      <button class="btn primary" data-apply="eat">Als Ersatz übernehmen + gegessen ✓</button>
      <button class="btn" data-apply="plan">Nur als Ersatz eintragen</button>` : `
      <button class="btn" data-apply="plan">Trotzdem als Ersatz eintragen</button>`}`;
  } else {
    const c = { 'zu viel': ['yellow', '🍽️', 'Zu viel'], 'okay': ['green', '👍', 'Passt so'], 'zu wenig': ['yellow', '🥄', 'Zu wenig'] }[r.urteil] || ['green', '👍', 'Passt so'];
    const plan = MEALS[r.meal];
    h += `<div class="result ${c[0]}">
      <div class="result-head"><span class="result-emoji">${c[1]}</span><div><div class="result-title">${esc(c[2])}</div><div class="muted small">verglichen mit ${esc(plan.title)}</div></div></div>
      <p>${esc(r.antwort)}</p>
      <div class="result-nums">
        <span class="pill">Teller: <b class="n-kcal">ca. ${fmt(r.kcal)}</b> kcal · <b class="n-prot">${fmt(r.protein)}</b> g P</span>
        <span class="pill">Plan: <b>${plan.kcal}</b> kcal · <b>${plan.protein}</b> g P</span>
      </div>
      <div class="est">Alle Werte sind grobe KI-Schätzungen anhand des Fotos.</div>
    </div>
    ${ck.emergency ? '' : `<button class="btn primary" data-apply="portion">Diese Werte für die Mahlzeit nehmen + gegessen ✓</button>`}`;
  }
  return h;
}

/* Bild verkleinern (spart Datenvolumen und KI-Limit) */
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

/* Notfall-Stichworte lokal erkennen (zusätzlich zur KI) */
const EMERGENCY_RX = /(starke?n?|heftige?n?|extreme?n?|krasse?n?)\s+(bauch|magen)\s*schmerz|bauchschmerz\w*.{0,30}(rücken|stark|heftig|extrem|krass)|(rücken).{0,30}bauchschmerz|dauer[\s-]*erbrech|(ständig|dauernd|immer wieder|nonstop|ununterbrochen)\s+(kotz|erbrech|übergeb)|nichts\s+(bleibt\s+)?drin|harte?n?\s+bauch|bauch\s+(ist\s+)?(ganz\s+)?hart|aufgebläht.{0,40}(kein|ohne)|gelbe\s+(haut|augen)|kaum\s+urin|herzrasen|ohnmacht|bewusstlos|blut\s+(erbroch|im\s+stuhl|gekotzt)/i;

async function runCheck() {
  if (ck.busy) return;
  ck.error = null; ck.result = null;
  ck.emergency = EMERGENCY_RX.test(ck.text);
  const isSwap = ck.mode === 'swap';

  if (isSwap && !ck.text.trim() && !ck.photo) {
    ck.error = { kind: 'warn', emoji: '✍️', html: 'Schreib kurz, was du essen willst, oder mach ein Foto.' };
    return renderCheckOnly();
  }
  if (!isSwap && !ck.photo) {
    ck.error = { kind: 'warn', emoji: '📸', html: 'Mach zuerst ein Foto von deinem Teller.' };
    return renderCheckOnly();
  }
  if (!state.settings.apiKey) {
    ck.error = { kind: 'warn', emoji: '🔑', html: 'Noch kein Gemini-API-Key eingetragen. Unter <b>Mehr → Einstellungen</b> kannst du ihn einmalig eintragen – kostenlos.' };
    return renderCheckOnly();
  }

  const m = MEALS[ck.meal];
  const now = new Date();
  const time = now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const t = dayTotals();
  const context = `Aktuelle Uhrzeit: ${time} Uhr (${DAYS[realDayIdx()]}).
Heute bisher gegessen: ca. ${t.kcal} kcal und ${t.protein} g Protein (Plan für heute gesamt: ${t.planKcal} kcal, ${t.planProt} g Protein).
Plan-Mahlzeit: "${m.title}" um ${m.time === 'Tag' ? 'über den Tag' : m.time + ' Uhr'} – ${m.desc} – ${m.kcal} kcal, ${m.protein} g Protein.`;

  let prompt;
  if (isSwap) {
    prompt = `${context}

Der Nutzer will diese Plan-Mahlzeit ersetzen durch: ${ck.text.trim() ? '"' + ck.text.trim() + '"' : '(siehe Foto)'}${ck.photo ? ' – Foto des Essens ist angehängt.' : ''}

Schätze grob kcal und Protein der Alternative, vergleiche mit der Plan-Mahlzeit und bewerte mit Ampel:
- "gruen" = passt
- "gelb" = passt mit Anpassung (z. B. nur die Hälfte, Proteinpudding dazu)
- "rot" = lieber nicht (kurzer Grund + Alternative)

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
  if (full) {
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
    if (ck.result || ck.error) {
      const out = $('#ckOut');
      if (out && out.firstElementChild) out.firstElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } else {
    $('#ckOut').innerHTML = renderCheckOut();
    const out = $('#ckOut');
    if (out.firstElementChild) out.firstElementChild.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function applyResult(kind) {
  const r = ck.result; if (!r) return;
  const rec = dayRecord();
  if (r.type === 'swap') {
    const useAdj = r.ampel === 'gelb' && r.kcalAngepasst;
    rec.swap[r.meal] = {
      label: r.label, desc: 'KI-Check: ' + ({ gruen: 'passt', gelb: 'passt mit Anpassung', rot: 'lieber nicht' }[r.ampel]) + (r.anpassung ? ' – ' + r.anpassung : ''),
      kcal: useAdj ? r.kcalAngepasst : r.kcal,
      protein: useAdj ? (r.proteinAngepasst || r.protein) : r.protein,
      emoji: { gruen: '🟢', gelb: '🟡', rot: '🔴' }[r.ampel]
    };
    if (kind === 'eat') rec.eaten[r.meal] = true;
  } else {
    rec.swap[r.meal] = { label: MEALS[r.meal].title + ' (Foto-Check)', kcal: r.kcal, protein: r.protein, emoji: '📸' };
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

async function callGemini(prompt, photoDataUrl, keyOverride) {
  const key = (keyOverride || state.settings.apiKey || '').trim();
  if (!key) throw new AIError('nokey');
  if (!navigator.onLine) throw new AIError('offline');

  const parts = [{ text: prompt }];
  if (photoDataUrl) parts.push({ inline_data: { mime_type: 'image/jpeg', data: photoDataUrl.split(',')[1] } });
  const body = JSON.stringify({
    system_instruction: { parts: [{ text: AI_SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.4 }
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
      const to = setTimeout(() => ctrl.abort(), 45000);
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
    if (status === 404 || (status === 400 && /not found|not supported|is not available|unsupported/i.test(msg))) {
      lastErr = new AIError('model', status, msg); continue;
    }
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
  let t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t); } catch (e) { /* weiter */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { /* weiter */ } }
  throw new AIError('parse');
}

function friendlyError(e) {
  const k = e && e.kind;
  const map = {
    nokey: ['warn', '🔑', 'Noch kein Gemini-API-Key eingetragen. Unter <b>Mehr → Einstellungen</b> kannst du ihn einmalig eintragen.'],
    offline: ['warn', '📶', 'Du bist gerade offline. Der KI-Check braucht Internet – der Rest der App läuft auch ohne.'],
    network: ['warn', '📶', 'Keine Verbindung zur KI. Check kurz dein Internet und probier es nochmal.'],
    timeout: ['warn', '⏳', 'Die KI hat zu lange gebraucht. Probier es gleich nochmal.'],
    quota: ['warn', '😴', 'Das kostenlose KI-Limit ist gerade aufgebraucht. Warte ein paar Minuten (oder bis morgen) und probier es dann nochmal. Bis dahin: halt dich an den Plan und die Regeln 💪'],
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

/* ================= MEHR ================= */
function viewMehr() {
  const hasKey = !!state.settings.apiKey;
  return `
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

const PHONE_SVG = '<svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg>';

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
    const ids = planForDay(d === todayISO() ? currentDayIdx() : (rec.dayIdx ?? 0));
    let k = 0, p = 0, n = 0;
    ids.forEach(id => { if (rec.eaten && rec.eaten[id]) { const v = mealValues(id, { swap: rec.swap || {} }); k += v.kcal; p += v.protein; n++; } });
    const dt = new Date(d + 'T12:00:00');
    const label = d === todayISO() ? 'Heute' : dt.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
    const pOk = p >= GOALS.proteinMin;
    return `<div class="hist-row"><span class="d">${esc(label)}<br><span class="muted small">${n}/${ids.length} Mahlzeiten</span></span><span class="v"><span class="n-kcal">${fmt(k)} kcal</span><br><span class="n-prot">${fmt(p)} g P</span> ${pOk ? '✓' : ''}</span></div>`;
  }).join('');
  return `
    <button class="back" data-nav="mehr">‹ Mehr</button>
    ${dates.length ? `<div class="list">${rows}</div>` : '<div class="card muted center">Noch kein Verlauf. Hake auf „Heute“ deine Mahlzeiten ab.</div>'}
    <p class="muted small center">✓ = Proteinziel (${GOALS.proteinMin} g) erreicht</p>
  `;
}

function viewEinstellungen() {
  const s = state.settings;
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

    <div class="section-title">Daten</div>
    <button class="btn" id="resetToday">Heutige Häkchen zurücksetzen</button>
    <button class="btn danger" id="resetAll">Alle Daten löschen</button>
    <p class="muted small center" style="margin-top:18px">Version ${APP_VERSION}</p>
  `;
}

const APP_VERSION = '1.1.0';

const VIEWS = {
  heute: viewHeute, zutaten: viewZutaten, einkauf: viewEinkauf, check: viewCheck, mehr: viewMehr,
  regeln: viewRegeln, notfall: viewNotfall, verlauf: viewVerlauf, einstellungen: viewEinstellungen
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
      try { ck.photo = await resizeImage(f); ck.result = null; ck.error = null; renderCheckOnly(true); }
      catch (err) { toast('Foto konnte nicht geladen werden'); }
    };
    $('#camInput').addEventListener('change', onFile);
    $('#libInput').addEventListener('change', onFile);
    $('#camBtn').addEventListener('click', () => $('#camInput').click());
    $('#libBtn').addEventListener('click', () => $('#libInput').click());
    const del = $('#photoDel'); if (del) del.addEventListener('click', () => { ck.photo = null; renderCheckOnly(true); });
    $('#ckGo').addEventListener('click', () => { ck.text = $('#ckText').value; runCheck(); });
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
      if (confirm('Alle Häkchen und Ersatz-Mahlzeiten von heute zurücksetzen?')) { delete state.days[todayISO()]; save(); toast('Heute zurückgesetzt'); }
    });
    $('#resetAll').addEventListener('click', () => {
      if (confirm('Wirklich ALLE Daten löschen (Häkchen, Verlauf, Einkaufsliste, API-Key)?')) {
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
  const a = e.target.closest('[data-alts]');
  if (a) { openAlts(a.dataset.alts); return; }
  const t = e.target.closest('[data-nav],[data-day],[data-eat],[data-unswap],[data-have],[data-shop],[data-mode],[data-apply]');
  if (!t) return;
  const d = t.dataset;
  if (d.nav) { if (d.nav === route) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; } go(d.nav); return; }
  if (d.day !== undefined) {
    const i = Number(d.day);
    state.override = i === realDayIdx() ? null : { date: todayISO(), dayIdx: i };
    save(); render(); haptic(); return;
  }
  if (d.eat) {
    const rec = dayRecord();
    rec.dayIdx = currentDayIdx();
    rec.eaten[d.eat] = !rec.eaten[d.eat];
    if (!rec.eaten[d.eat]) delete rec.eaten[d.eat];
    save(); render(); haptic(); return;
  }
  if (d.unswap) { const rec = dayRecord(); delete rec.swap[d.unswap]; save(); render(); toast('Ersatz entfernt'); return; }
  if (d.have) { const h = haveMap(currentDayIdx()); h[d.have] = !h[d.have]; if (!h[d.have]) delete h[d.have]; save(); render(); haptic(); return; }
  if (d.shop) { state.shop[d.shop] = !state.shop[d.shop]; if (!state.shop[d.shop]) delete state.shop[d.shop]; save(); render(); haptic(); return; }
  if (d.mode) { ck.mode = d.mode; ck.result = null; ck.error = null; ck.emergency = false; render(); return; }
  if (d.apply) { applyResult(d.apply); return; }
});

/* Tageswechsel erkennen (App bleibt im Hintergrund offen) */
let lastDate = todayISO();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayISO() !== lastDate) { lastDate = todayISO(); render(); }
});

/* ================= Start ================= */
(function start() {
  // alte Tage (> 60) aufräumen
  const keys = Object.keys(state.days).sort();
  if (keys.length > 60) { keys.slice(0, keys.length - 60).forEach(k => delete state.days[k]); save(); }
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
