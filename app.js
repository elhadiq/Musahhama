// كلمات مسهمة شعرية — الصيغة 2. يعمل في المتصفح وداخل تطبيق أندرويد (جسر window.Android).
(function () {
'use strict';
const VERSION = '0.22.0.0';
const $ = id => document.getElementById(id);
const norm = s => (s || '').replace(/[أإآ]/g, 'ا').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const isoLocal = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const TODAY = isoLocal(new Date());
const fmtTime = s => { s = s | 0; const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + pad2(m) : pad2(m)) + ':' + pad2(s % 60); };
const LETTERS = 'ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىي';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
// صورة شاعر لم تُحمَّل تُزال وتبقى البطاقة المكتوبة (دون شيفرة داخل الصفحة، لتسمح بها سياسة الأمان)
document.addEventListener('error', e => { if (e.target && e.target.tagName === 'IMG') e.target.remove(); }, true);
let toastT;
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }

// ---------------- المصدر: أندرويد أو المتصفح ----------------
const native = !!(window.Android && typeof window.Android.call === 'function');
const pending = {}; let seq = 0;
window.__nativeCb = (id, json) => { const f = pending[id]; delete pending[id]; if (f) f(JSON.parse(json)); };
const call = (method, args) => new Promise(res => { const id = 'c' + (++seq); pending[id] = res; window.Android.call(method, JSON.stringify(args || {}), id); });
const Host = native ? {
  async get(path, prefer) { const r = await call('get', { path, prefer: prefer || 'cache' }); try { return r && r.text ? { data: JSON.parse(r.text), origin: r.origin } : null; } catch (e) { return null; } },
  http: o => call('http', o),
  settings: () => call('getSettings'),
  saveSettings: s => call('setSettings', s),
  speak: text => call('speak', { text }),
  hush: () => call('hush'),
  copy: text => call('copy', { text }),
  share: text => call('share', { text }),
} : {
  async copy(text) {
    try { await navigator.clipboard.writeText(text); return { ok: true }; } catch (e) {}
    try { const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok ? { ok: true } : { error: 'copy' }; } catch (e) { return { error: 'copy' }; }
  },
  async share(text) {
    if (navigator.share) { try { await navigator.share({ text }); return { ok: true }; } catch (e) { return { error: 'cancel' }; } }
    return this.copy(text).then(r => r.ok ? { ok: true, copied: true } : r);
  },
  async speak(text) {
    const ss = window.speechSynthesis; if (!ss || !window.SpeechSynthesisUtterance) return { error: 'nospeech' };
    const vs = ss.getVoices(), v = vs.find(x => /^ar/i.test(x.lang));
    if (vs.length && !v) return { error: 'nolang' };
    ss.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = v ? v.lang : 'ar'; if (v) u.voice = v; u.rate = 0.85;
    ss.speak(u); return { ok: true };
  },
  async hush() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} return { ok: true }; },
  settings: async () => ({}),
  // الشبكات تُحفظ في المتصفح بعد كل جلب، فتُلعب إن انقطع الاتصال
  async get(path) {
    const ck = 'mh-c:' + path, keep = /^puzzles\//.test(path);
    try {
      const r = await fetch(path, { cache: 'no-store', redirect: 'error' });
      if (r.ok) { const data = await r.json(); if (keep) try { localStorage.setItem(ck, JSON.stringify(data)); } catch (e) {} return { data, origin: 'remote' }; }
    } catch (e) {}
    if (keep) try { const t = localStorage.getItem(ck); if (t) return { data: JSON.parse(t), origin: 'cache' }; } catch (e) {}
    return null;
  },
  async http(o) { try { const r = await fetch(o.url, { method: o.method, headers: o.headers, body: o.body }); return { status: r.status, text: await r.text() }; } catch (e) { return { status: 0, text: '' }; } },
};
let IMG_BASE = '', POETS = {}, CFG = {};

// ---------------- التخزين المحلي ----------------
const prefs = Object.assign({ zoom: 1, vib: true, auto: true, theme: '', sound: true, syskb: false, lock: false }, store.get('mh-p', {}));
if (!['', 'light', 'dark', 'saver'].includes(prefs.theme)) prefs.theme = '';
prefs.zoom = Math.min(2.2, Math.max(0.7, +prefs.zoom || 1));
const savePrefs = () => store.set('mh-p', prefs);
const hist = () => store.get('mh-h', {});
function putHist(e) { const h = hist(); h[e.pid] = Object.assign(h[e.pid] || {}, e); store.set('mh-h', h); }
const stKey = pid => 'mh-s-' + pid;
// التصاميم: الضحى (مشرق)، السَّمَر (داكن)، على هوى الجهاز، القنديل (أسود خالص لتوفير البطارية).
// «على هوى الجهاز» يصير القنديل تلقائياً إن كان الهاتف في وضع توفير البطارية.
let powerSave = false;
function applyTheme() {
  const t = prefs.theme || (powerSave ? 'saver' : '');
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  const dark = t === 'dark' || t === 'saver' || (!t && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'saver' ? '#000000' : dark ? '#1b1b1d' : '#3b1f4f';
}
applyTheme();

// ---------------- النقاط ----------------
// تكسب نقاطاً بحل الشبكات، وتصرفها على كشف حرف أو كلمة.
const PTS = { start: 30, solve: 50, clean: 20, letter: 5, word: 15 };
// نقاط الشبكة (هي نفسها في الخادم): نقطة لكل حرف، و10 للإتمام، ومكافأة سرعة حتى 15 تنقص نقطة كل دقيقة، و3 تُخصم عن كل مساعدة
const SCORE_RULES = 'نقطة لكل حرف في الشبكة، و10 نقاط لإتمامها، ومكافأة سرعة حتى 15 نقطة تنقص نقطة كل دقيقة، وتُخصم 3 نقاط عن كل مساعدة. ثم تُضرب النقاط في 1.5 للشبكة المتوسطة وفي 2 للصعبة. لوحة المجموعة تجمع أحسن نقاطك في كل شبكة منها.';
const LEVELS = { 1: ['سهل', 1], 2: ['متوسط', 1.5], 3: ['صعب', 2] };
const lvOf = lv => LEVELS[lv] || LEVELS[1];
const gridScore = (cells, secs, hints, lv) => Math.round(lvOf(lv)[1] * Math.max(0, cells + 10 + Math.max(0, 15 - Math.floor(secs / 60)) - 3 * (hints || 0)));
const wallet = () => store.get('mh-pts', { bal: PTS.start, earned: 0, spent: 0 });
function addPts(n) { const w = wallet(); w.bal += n; if (n > 0) w.earned += n; else w.spent -= n; store.set('mh-pts', w); showPts(); return w.bal; }
function showPts() { const b = wallet().bal; if ($('pts')) $('pts').textContent = b; }
function pay(cost, what) {
  const b = wallet().bal;
  if (b < cost) { toast(`${what} يحتاج ${cost} نقاط، ورصيدك ${b}. حلّ شبكة لتكسب ${PTS.solve} نقطة.`); sound('bad'); return false; }
  addPts(-cost); return true;
}

// ---------------- الصوت ----------------
let AC = null;
function tone(f, d, v, at) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = AC.currentTime + (at || 0), o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(v || 0.05, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + d + 0.02);
  } catch (e) {}
}
function sound(k) {
  if (!prefs.sound) return;
  if (k === 'key') tone(620, 0.05, 0.035);
  else if (k === 'bad') tone(180, 0.16, 0.06);
  else if (k === 'word') { tone(660, 0.12, 0.05); tone(990, 0.18, 0.05, 0.09); }
  else if (k === 'done') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 0.05, i * 0.12));
}
function buzz(ms) { if (prefs.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (x) {} }

function stats() {
  const h = Object.values(hist()), done = h.filter(e => e.done);
  // السلسلة: أيام متتالية حُلّت فيها شبكة واحدة على الأقل (يومية أو من مجموعة)
  const dayOf = e => e.dd || (e.kind === 'daily' && e.date) || isoLocal(new Date(e.last || 0));
  const days = new Set(done.map(dayOf));
  let streak = 0; const d = new Date();
  const today = days.has(isoLocal(d));
  if (!today) d.setDate(d.getDate() - 1);
  while (days.has(isoLocal(d))) { streak++; d.setDate(d.getDate() - 1); }
  let bestStreak = 0, run = 0, prev = null;
  [...days].sort().forEach(x => { const t = Date.parse(x + 'T12:00:00'); run = prev !== null && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; prev = t; bestStreak = Math.max(bestStreak, run); });
  const eras = {}; done.forEach(e => { for (const k in (e.eras || {})) eras[k] = (eras[k] || 0) + (+e.eras[k] || 0); });
  const times = done.map(e => e.t).filter(Boolean);
  return { played: h.length, done: done.length, clean: done.filter(e => !e.hints).length, streak, today, bestStreak, eras, best: times.length ? Math.min(...times) : 0 };
}

// ---------------- الشبكات ----------------
// كل شبكة تأتي من الموقع تُفحص قبل عرضها: أبعاد معقولة، وأجوبة عربية، وكلمات داخل الشبكة.
const AR = /^[\u0621-\u064A]{2,12}$/, INT = Number.isInteger;
function valid(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.words) || !p.words.length || p.words.length > 120) return false;
  const Wd = p.width || p.size, Ht = p.height || p.size;
  if (!INT(Wd) || !INT(Ht) || Wd < 3 || Ht < 3 || Wd > 20 || Ht > 20) return false;
  for (const w of p.words) {
    if (!w || (w.dir !== 'A' && w.dir !== 'D') || !INT(w.n) || !INT(w.row) || !INT(w.col) || typeof w.answer !== 'string' || !AR.test(w.answer)) return false;
    if (!w.verse || typeof w.verse.text !== 'string' || !INT(w.verse.word_index) || (w.verse.text_v != null && typeof w.verse.text_v !== 'string')) return false;
    const L = w.answer.length, er = w.dir === 'D' ? w.row + L - 1 : w.row, ec = w.dir === 'A' ? w.col + L - 1 : w.col;
    if (w.row < 0 || w.col < 0 || er >= Ht || ec >= Wd) return false;
    if (w.clue != null) {
      if (!Array.isArray(w.clue) || w.clue.length !== 2 || !w.clue.every(INT)) return false;
      const [a, b] = w.clue, opts = [[w.row, w.col - 1], [w.row - 1, w.col]];
      if (!opts.some(([x, y]) => x === a && y === b) || a < 0 || b < 0) return false;
    } else if (w.dir === 'A' ? w.col < 1 : w.row < 1) return false;
  }
  if (p.images != null && !Array.isArray(p.images)) return false;
  for (const im of p.images || []) if (!im || ![im.row, im.col, im.h, im.w].every(INT) || im.row < 0 || im.col < 0 || im.h < 1 || im.w < 1 || im.row + im.h > Ht || im.col + im.w > Wd) return false;
  return true;
}
function upgrade(p) {
  if (p.format === 1) { p = Object.assign({}, p, { format: 2, width: p.size, height: p.size, images: [] }); }
  p.images = p.images || [];
  p.words.forEach(w => { w.verse.poet_short = w.verse.poet_short || w.verse.poet; });
  return p;
}
// الشبكات تُطلب من الموقع في كل مرة (لا تُحفظ في الجهاز)، وتُفحص قبل عرضها.
async function getPuzzle(path) { const r = await Host.get(path, 'remote'); return r && valid(r.data) ? r : null; }
async function loadDaily(date) {
  if (listsReady) await listsReady;
  let r = await getPuzzle('puzzles/' + date + '.json');
  if (r) return { p: upgrade(r.data), origin: r.origin, kind: 'daily', date };
  const all = INDEX;
  const past = all.filter(d => d <= date);
  let pick = past[past.length - 1];
  if (!pick && all.length) pick = all[Math.floor(Date.now() / 864e5) % all.length];
  if (!pick) return null;
  r = await getPuzzle('puzzles/' + pick + '.json');
  return r ? { p: upgrade(r.data), origin: 'latest', kind: 'daily', date: pick } : null;
}
async function loadGroupPuzzle(gid, n) {
  if (listsReady) await listsReady;
  if (!/^[a-z0-9_-]+$/.test(gid) || !INT(n)) return null;
  const r = await getPuzzle('puzzles/groups/' + gid + '/' + pad2(n) + '.json');
  return r ? { p: upgrade(r.data), origin: r.origin, kind: 'group', group: gid, number: n } : null;
}
let GROUPS = [], INDEX = [];
async function loadLists() {
  const [g, i, pj] = await Promise.all([Host.get('puzzles/groups.json', 'remote'), Host.get('puzzles/index.json', 'remote'), Host.get('poets/poets.json', 'remote')]);
  const okG = x => x && typeof x.id === 'string' && /^[a-z0-9_-]+$/.test(x.id) && typeof x.title === 'string' && INT(x.count) && x.count > 0 && x.count < 1000;
  const okD = x => x && typeof x.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.date);
  GROUPS = g && g.data && Array.isArray(g.data.groups) ? g.data.groups.filter(okG) : [];
  const items = i && i.data && Array.isArray(i.data.puzzles) ? i.data.puzzles.filter(okD) : [];
  INDEX = items.map(x => x.date).sort();
  POETS = pj && pj.data && typeof pj.data === 'object' ? pj.data : {};
}

// ---------------- بطاقة الشاعر ----------------
const PAL = [['#5b2f7a', '#3b1f4f'], ['#8a2a3f', '#4f1426'], ['#7a5a1c', '#4a360f'], ['#1f5a5a', '#113737'], ['#2f4f7a', '#1b2e4a'], ['#6b3b2a', '#3f2117']];
function poetCard(name) {
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = PAL[h % PAL.length], im = POETS[name];
  const img = im && typeof im.src === 'string' && /^[\w\-\/]+\.(jpe?g|png|webp)$/i.test(im.src) && !im.src.includes('..') ? `<img alt="" src="${esc(IMG_BASE + im.src)}">` : '';
  return `<div class="poetcard" style="--pc1:${a};--pc2:${b}">${esc(name)}${img}</div>`;
}

// ---------------- التنقل ----------------
const SCREENS = ['sHome', 'sGroups', 'sGroup', 'sMe', 'sSettings', 'sDedic', 'sTeacher', 'sGame'];
let current = 'sHome';
function show(id, push) {
  if (current === 'sGame' && id !== 'sGame') leaveGame();
  SCREENS.forEach(s => { $(s).hidden = s !== id; });
  current = id;
  document.body.classList.toggle('playing', id === 'sGame');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === id || (id === 'sGroup' && b.dataset.tab === 'sGroups')));
  if (push) history.pushState({ s: id }, ''); else history.replaceState({ s: id }, '');
  window.scrollTo(0, 0);
  if (id === 'sHome') renderHome(); else if (id === 'sGroups') renderGroups(); else if (id === 'sMe') renderMe(); else if (id === 'sSettings') renderSettings();
}
window.addEventListener('popstate', e => {
  const s = e.state && e.state.s;
  if (current === 'sGame') { show(lastScreen || 'sHome', false); return; }
  if (current === 'sGroup') { show('sGroups', false); return; }
  show(SCREENS.includes(s) && s !== 'sGame' ? s : 'sHome', false);
});
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.tab, false));
$('homeAll').onclick = () => show('sGroups', false);
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => history.back());
document.querySelectorAll('[data-dedic]').forEach(b => b.onclick = () => show('sDedic', true));
let lastScreen = 'sHome';

// ---------------- الشاشة الرئيسية ----------------
async function renderHome() {
  $('hello').textContent = 'رصيدك ' + wallet().bal + ' نقطة';
  const st = stats();
  $('stats').innerHTML = [[st.streak, 'أيام متتالية'], [st.done, 'شبكة محلولة'], [st.clean, 'دون مساعدة']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
  $('liveCard').hidden = !Auth.on();
  Board.home();
  $('streakHint').textContent = st.streak && !st.today ? `حلّ شبكة اليوم لتصير سلسلتك ${st.streak + 1} أيام.` : st.today ? `سلسلتك ${st.streak} ${st.streak === 1 ? 'يوم' : 'أيام'}، وأطولها ${st.bestStreak}.` : '';
  const h = hist(), todayH = Object.values(h).find(e => e.kind === 'daily' && e.date === TODAY);
  const mini = '<div class="mini" aria-hidden="true">' + Array.from({ length: 25 }, (_, i) => `<i class="${[0, 6, 7, 12, 18, 13, 14].includes(i) ? 'f' : i === 3 ? 'r' : ''}"></i>`).join('') + '</div>';
  const btn = todayH && todayH.done ? `حُلّت في ${fmtTime(todayH.t)} ✓ · راجعها` : todayH ? `أكمل (${todayH.pct || 0}٪)` : 'العب شبكة اليوم';
  $('todayCard').innerHTML = `<div><div class="k">شبكة جديدة كل يوم</div><div class="t">شبكة اليوم</div><div class="v">أبيات جديدة تنتظر كلماتها الناقصة</div></div>${mini}<button id="playToday">${btn}</button>`;
  $('playToday').onclick = () => openDaily(TODAY);
  const open = Object.values(h).filter(e => !e.done && !(e.kind === 'daily' && e.date === TODAY)).sort((a, b) => b.last - a.last).slice(0, 2);
  $('continue').innerHTML = open.length ? '<h2>تابع اللعب</h2><ol class="list">' + open.map(histItem).join('') + '</ol>' : '';
  bindHist($('continue'));
  await listsReady;
  const past = INDEX.filter(d => d < TODAY).slice(-10).reverse();
  $('pastDays').innerHTML = past.length ? past.map(d => { const e = Object.values(h).find(x => x.kind === 'daily' && x.date === d); return `<button class="chip ${e && e.done ? 'done' : ''}" data-d="${d}"><b>${dailyNo(d)}</b><span>${e && e.done ? 'محلولة ✓' : 'شبكة'}</span></button>`; }).join('') : '<p class="note">لا شبكات سابقة بعد.</p>';
  $('pastDays').querySelectorAll('[data-d]').forEach(b => b.onclick = () => openDaily(b.dataset.d));
  // في الرئيسية أربع مجموعات فقط: الأكثر إنجازاً عند اللاعب، ثم الأحدث لعباً، ثم ترتيب الموقع
  $('gCount').textContent = GROUPS.length;
  $('homeGroups').innerHTML = topGroups(h, 4).map(groupCard).join('') || '<p class="note">لا مجموعات بعد.</p>';
  bindGroups($('homeGroups'));
}
const dailyNo = d => { const i = INDEX.indexOf(d); return i < 0 ? '' : i + 1; };
const dailyName = d => d === TODAY ? 'شبكة اليوم' : 'الشبكة اليومية ' + dailyNo(d);
function topGroups(h, n) {
  const sc = {};
  for (const e of Object.values(h)) if (e.group) { const x = sc[e.group] = sc[e.group] || { done: 0, part: 0, last: 0 }; if (e.done) x.done++; else x.part++; x.last = Math.max(x.last, e.last || 0); }
  const z = { done: 0, part: 0, last: 0 };
  return GROUPS.map((g, i) => [g, sc[g.id] || z, i]).sort((a, b) => b[1].done - a[1].done || b[1].part - a[1].part || b[1].last - a[1].last || a[2] - b[2]).slice(0, n).map(x => x[0]);
}
function groupDone(gid) { return Object.values(hist()).filter(e => e.group === gid && e.done).length; }
function groupCard(g) {
  const d = groupDone(g.id);
  return `<div class="gcard" data-g="${esc(g.id)}" role="button" tabindex="0"><span class="orn" aria-hidden="true">${esc(g.title.replace(/^ال/, "").slice(0, 1))}</span><div><b>${esc(g.title)}</b><br><span>${esc(g.subtitle || '')}</span></div><div><span>${d} / ${g.count}</span><div class="bar"><i style="width:${Math.round(100 * d / Math.max(1, g.count))}%"></i></div></div></div>`;
}
function bindGroups(el) { el.querySelectorAll('[data-g]').forEach(c => c.onclick = () => openGroup(c.dataset.g)); }
const KINDS = [['عام', 'من كل العصور والأنواع'], ['نوع', 'حسب النوع'], ['عصر', 'حسب العصر'], ['غرض', 'حسب الغرض']];
// كل المجموعات مقسومة على أقسامها (في الرئيسية وفي شاشة المجموعات)
function groupedHTML(tag) {
  const known = KINDS.map(k => k[0]), sec = (title, gs) => gs.length ? `<${tag} class="gsec">${esc(title)}</${tag}><div class="cards">${gs.map(groupCard).join('')}</div>` : '';
  return KINDS.map(([k, t]) => sec(t, GROUPS.filter(g => (g.kind || 'عصر') === k))).join('') + sec('مجموعات أخرى', GROUPS.filter(g => g.kind && !known.includes(g.kind)));
}
async function renderGroups() {
  await listsReady;
  { const st = DL.st(), all = GROUPS.every(g => st[g.id] >= g.count) && st.daily >= INDEX.length; $('dlAll').textContent = all ? 'كل الشبكات محمّلة في جهازك ✓ (حدّثها)' : '⬇ حمّل كل الشبكات للعب دون إنترنت'; }
  $('groupList').innerHTML = groupedHTML('h2') || '<p class="note">لا مجموعات بعد.</p>'; bindGroups($('groupList'));
}
let curGroup = null;
function openGroup(gid) {
  curGroup = GROUPS.find(g => g.id === gid); if (!curGroup) return;
  $('gTitle').textContent = curGroup.title; $('gSub').textContent = curGroup.subtitle || '';
  renderGroup(); lastScreen = 'sGroup'; show('sGroup', true);
}
function renderGroup() {
  const g = curGroup, h = hist();
  const d = groupDone(g.id);
  $('gProg').firstElementChild.style.width = Math.round(100 * d / Math.max(1, g.count)) + '%';
  const tile = i => {
    const e = h[g.id + '-' + pad2(i + 1)];
    return `<button class="tile ${e && e.done ? 'done' : e ? 'part' : ''}" data-n="${i + 1}">${i + 1}<span>${e && e.done ? fmtTime(e.t) + ' ✓' : e ? (e.pct || 0) + '٪' : ''}</span></button>`;
  };
  const idx = Array.from({ length: g.count }, (_, i) => i);
  // الشبكات مرتبة: سهل ثم متوسط ثم صعب (إن عرف الفهرس مستوى كل شبكة)
  $('gTiles').innerHTML = Array.isArray(g.lv) ? [1, 2, 3].map(l => {
    const t = idx.filter(i => (g.lv[i] || 1) === l); if (!t.length) return '';
    return `<div class="lvh lv${l}">${lvOf(l)[0]} <small>(${t.length}) · النقاط ×${lvOf(l)[1]}</small></div>` + t.map(tile).join('');
  }).join('') : idx.map(tile).join('');
  $('gTiles').querySelectorAll('[data-n]').forEach(b => b.onclick = () => openGroupPuzzle(g.id, +b.dataset.n));
  $('gBoard').hidden = !Auth.on();
  const dl = DL.st()[g.id];
  $('gDl').textContent = dl >= g.count ? `محمّلة في جهازك ✓ (${dl} شبكة)، تُلعب دون إنترنت` : '⬇ حمّل المجموعة للعب دون إنترنت';
}

// ---------------- السجل ----------------
let hFilter = 'all';
function histItem(e) {
  const where = e.kind === 'daily' ? dailyName(e.date) : (e.title || e.pid);
  const sub = e.done ? `<span class="ok">✓ ${fmtTime(e.t)}${e.hints ? ' · ' + e.hints + ' مساعدة' : ''}</span>` : `<span class="s">${e.pct || 0}٪ · ${fmtTime(e.t)}</span>`;
  return `<li data-pid="${esc(e.pid)}"><div><b>${esc(where)}</b><div class="s">${e.kind === 'daily' ? 'شبكة يومية' : 'من المجموعات'}</div></div>${sub}<div class="bar"><i style="width:${e.done ? 100 : e.pct || 0}%"></i></div></li>`;
}
function bindHist(el) {
  el.querySelectorAll('li[data-pid]').forEach(li => li.onclick = () => {
    const e = hist()[li.dataset.pid]; if (!e) return;
    if (e.kind === 'daily') openDaily(e.date); else if (e.kind === 'teacher') T.open(e.code); else openGroupPuzzle(e.group, e.number);
  });
}
function renderHistory() {
  const all = Object.values(hist()).sort((a, b) => b.last - a.last).filter(e => hFilter === 'all' || (hFilter === 'done') === !!e.done);
  $('hList').innerHTML = all.length ? all.map(histItem).join('') : '<p class="note">لم تلعب أي شبكة بعد. ابدأ بشبكة اليوم.</p>';
  bindHist($('hList'));
}
$('hFilter').onclick = e => { const b = e.target.closest('button'); if (!b) return; hFilter = b.dataset.f; $('hFilter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderHistory(); };

// ---------------- حسابي ----------------
const BADGES = [
  ['1', 'أول شبكة', s => s.done >= 1], ['10', 'عشر شبكات', s => s.done >= 10], ['50', 'خمسون شبكة', s => s.done >= 50],
  ['✦', 'حلّ دون مساعدة', s => s.clean >= 1], ['3', 'ثلاثة أيام متتالية', s => s.streak >= 3], ['7', 'أسبوع كامل', s => s.streak >= 7],
  ['⏱', 'أقل من 5 دقائق', s => s.best && s.best < 300], ['▦', 'مجموعة كاملة', () => GROUPS.some(g => groupDone(g.id) >= g.count)],
  ['30', 'شهر كامل', s => s.bestStreak >= 30],
];
// أوسمة العصور: تُنال بعدد الأبيات المحلولة من كل عصر
const ERA_GOAL = 50;
const ERA_BADGES = [
  [['جاهلي', 'مخضرم'], 'صاحب المعلقات', 'الجاهلية وصدر الإسلام'],
  [['أموي'], 'راوية بني أمية', 'العصر الأموي'],
  [['عباسي'], 'نديم بغداد', 'العصر العباسي'],
  [['أندلسي', 'مغربي'], 'وشّاح الأندلس', 'الأندلس والمغرب'],
  [['مملوكي'], 'أديب الدول المتتابعة', 'عصر الدول المتتابعة'],
  [['حديث'], 'صوت النهضة', 'العصر الحديث'],
];
function renderMe() {
  const s = stats();
  $('meStats').innerHTML = [[s.done, 'محلولة'], [s.streak, 'أيام متتالية'], [s.best ? fmtTime(s.best) : '—', 'أفضل وقت']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
  $('badges').innerHTML = BADGES.map(([ic, t, f]) => `<div class="badge ${f(s) ? 'on' : ''}"><b>${ic}</b>${t}</div>`).join('');
  $('eraBadges').innerHTML = ERA_BADGES.map(([eras, t, sub]) => { const n = eras.reduce((a, e) => a + (s.eras[e] || 0), 0); return `<div class="badge era ${n >= ERA_GOAL ? 'on' : ''}"><b>${Math.min(n, ERA_GOAL)}/${ERA_GOAL}</b>${t}<span>${sub}</span></div>`; }).join('');
  $('ver').textContent = 'الإصدار ' + VERSION + (native ? ' · تطبيق أندرويد' : ' · نسخة المتصفح');
  renderAccount();
  renderHistory();
}
function renderSettings() {
  $('sSound').checked = prefs.sound; $('sVib').checked = prefs.vib; $('sSys').checked = prefs.syskb; $('sLock').checked = prefs.lock; $('sAuto').checked = prefs.auto;
  $('sThemes').querySelectorAll('[data-t]').forEach(b => { const on = b.dataset.t === prefs.theme; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  $('sThemeNote').textContent = !prefs.theme && powerSave ? 'هاتفك في وضع توفير البطارية، فاللعبة الآن على القنديل.' : '';
  const w = wallet();
  $('ptsInfo').innerHTML = `<p>رصيدك <b>${w.bal}</b> نقطة. جمعت ${w.earned} وصرفت ${w.spent}.</p><p>نقاط كل شبكة تحلّها: ${SCORE_RULES}<br>كشف حرف: ${PTS.letter} نقاط من رصيدك. كشف كلمة كاملة: ${PTS.word} نقطة.</p>`;
  if (native) {
    $('notifWrap').hidden = false;
    $('sHour').innerHTML = Array.from({ length: 17 }, (_, i) => i + 6).map(h => `<option value="${h}">${pad2(h)}:00</option>`).join('');
    Host.settings().then(st => { $('sNotify').checked = !!st.notify; $('sHour').value = st.hour; $('sNote').textContent = st.note || ''; });
  }
}
$('sThemes').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; prefs.theme = b.dataset.t; savePrefs(); applyTheme(); renderSettings(); };
$('sSound').onchange = () => { prefs.sound = $('sSound').checked; savePrefs(); sound('key'); };
$('sVib').onchange = () => { prefs.vib = $('sVib').checked; savePrefs(); buzz(20); };
$('sSys').onchange = () => { prefs.syskb = $('sSys').checked; savePrefs(); applyKb(); };
$('sLock').onchange = () => { prefs.lock = $('sLock').checked; savePrefs(); showLock(); };
$('sAuto').onchange = () => { prefs.auto = $('sAuto').checked; savePrefs(); };
const saveNative = () => Host.saveSettings({ notify: $('sNotify').checked, hour: +$('sHour').value }).then(st => { $('sNote').textContent = st.note || ''; });
$('sNotify').onchange = saveNative; $('sHour').onchange = saveNative;

// ---------------- الحساب والمزامنة (Supabase) ----------------
const Auth = {
  on: () => !!(CFG.supabase_url && CFG.supabase_anon_key),
  sess: () => store.get('mh-auth', null),
  async req(path, method, body, useToken, extra) {
    const s = this.sess();
    const headers = Object.assign({ apikey: CFG.supabase_anon_key, 'Content-Type': 'application/json' }, extra || {});
    if (useToken && s && s.access_token) headers.Authorization = 'Bearer ' + s.access_token; // المفتاح العام ليس JWT
    const r = await Host.http({ method, url: CFG.supabase_url.replace(/\/$/, '') + path, headers, body: body ? JSON.stringify(body) : null });
    let data = null; try { data = r.text ? JSON.parse(r.text) : null; } catch (e) {}
    return { status: r.status, data };
  },
  keep(d, name) {
    if (!d || !d.access_token) return false;
    store.set('mh-auth', { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000 - 60000,
      user: { id: d.user.id, email: d.user.email }, name: name || (d.user.user_metadata && d.user.user_metadata.name) || d.user.email.split('@')[0] });
    return true;
  },
  async fresh() {
    const s = this.sess(); if (!s) return false;
    if (Date.now() < s.expires_at) return true;
    const r = await this.req('/auth/v1/token?grant_type=refresh_token', 'POST', { refresh_token: s.refresh_token });
    if (r.status === 200 && this.keep(r.data, s.name)) return true;
    return false;
  },
  site() { return CFG.site_url || (native ? '' : location.origin + location.pathname); },
  back() { const u = this.site(); return u ? '?redirect_to=' + encodeURIComponent(u) : ''; },
  async signup(email, password, name) {
    const r = await this.req('/auth/v1/signup' + this.back(), 'POST', { email, password, data: { name } });
    if (r.status >= 400 || !r.data) return { err: errMsg(r) };
    if (this.keep(r.data, name)) { await this.profile(); return { ok: true }; }
    return { info: native ? 'أرسلنا رسالة تأكيد إلى بريدك. اضغط الرابط فيها، ثم عد إلى التطبيق وسجّل الدخول.'
                          : 'أرسلنا رسالة تأكيد إلى بريدك. اضغط الرابط فيها، فيعيدك إلى اللعبة وقد دخلت حسابك.' };
  },
  async resend(email) {
    const r = await this.req('/auth/v1/resend' + this.back(), 'POST', { type: 'signup', email });
    return r.status < 300 ? 'أعدنا إرسال رسالة التأكيد. انظر في البريد، وفي الرسائل غير المرغوبة أيضاً.' : errMsg(r);
  },
  // العودة من رابط التأكيد: الخادم يضع الرمز بعد # في العنوان
  async fromLink() {
    if (native || !location.hash || location.hash.length < 10) return false;
    const h = new URLSearchParams(location.hash.slice(1));
    if (!h.get('access_token') && !h.get('error') && !h.get('error_code')) return false;
    history.replaceState(null, '', location.pathname + location.search);
    if (!h.get('access_token')) {
      toast(/expired/i.test(h.get('error_code') + ' ' + h.get('error_description')) ? 'انتهت صلاحية رابط التأكيد. سجّل الدخول لنرسل لك رابطاً جديداً.' : 'تعذّر تأكيد البريد بهذا الرابط. جرّب تسجيل الدخول.');
      return true;
    }
    const tok = h.get('access_token');
    const u = await Host.http({ method: 'GET', url: CFG.supabase_url.replace(/\/$/, '') + '/auth/v1/user', headers: { apikey: CFG.supabase_anon_key, Authorization: 'Bearer ' + tok }, body: null });
    let user = null; try { user = JSON.parse(u.text); } catch (e) {}
    if (u.status !== 200 || !user || !user.id) { toast('تأكّد بريدك. سجّل الدخول الآن.'); return true; }
    this.keep({ access_token: tok, refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600, user });
    await this.profile(); await this.sync();
    toast('تأكّد بريدك. مرحباً ' + this.sess().name);
    return true;
  },
  async login(email, password) {
    const r = await this.req('/auth/v1/token?grant_type=password', 'POST', { email, password });
    if (r.status !== 200 || !this.keep(r.data)) return { err: errMsg(r), unconfirmed: /not.?confirmed/i.test(JSON.stringify(r.data || '')) };
    await this.profile();  // يضمن ظهور الاسم في لوحة الصدارة بعد التأكيد
    return { ok: true };
  },
  async logout() { await this.req('/auth/v1/logout', 'POST', null, true); localStorage.removeItem('mh-auth'); },
  async profile() { const s = this.sess(); if (!s) return; await this.req('/rest/v1/profiles', 'POST', [{ id: s.user.id, name: s.name }], true, { Prefer: 'resolution=merge-duplicates' }); },
  async sync() {
    if (!this.on() || !(await this.fresh())) return;
    const r = await this.req('/rest/v1/progress?select=puzzle_id,data', 'GET', null, true);
    if (r.status !== 200 || !Array.isArray(r.data)) return;
    const h = hist();
    for (const row of r.data) {
      const rem = row.data && row.data.h, loc = h[row.puzzle_id];
      if (!rem) continue;
      if (!loc || (rem.done && !loc.done) || (!!rem.done === !!loc.done && rem.last > loc.last)) { h[row.puzzle_id] = rem; if (row.data.s) store.set(stKey(row.puzzle_id), row.data.s); }
    }
    store.set('mh-h', h);
    const since = store.get('mh-synced', 0);
    const up = Object.values(h).filter(e => e.last > since).map(e => ({ puzzle_id: e.pid, data: { h: e, s: store.get(stKey(e.pid), null) }, updated_at: new Date(e.last).toISOString() }));
    if (up.length) { const w = await this.req('/rest/v1/progress', 'POST', up, true, { Prefer: 'resolution=merge-duplicates' }); if (w.status < 300) store.set('mh-synced', Date.now()); }
  },
  async board() { if (!(await this.fresh())) return []; const r = await this.req('/rest/v1/rpc/leaderboard', 'POST', {}, true); return r.status === 200 && Array.isArray(r.data) ? r.data : []; },
};
function errMsg(r) {
  const m = r.data && (r.data.msg || r.data.error_description || r.data.message || r.data.error) || '';
  if (/not.?confirmed/i.test(m)) return 'لم يُؤكَّد بريدك بعد. افتح رسالة التأكيد واضغط الرابط فيها، ثم سجّل الدخول.';
  if (/rate.?limit|too many/i.test(m) || r.status === 429) return 'أُرسل عدد كبير من الرسائل في هذه الساعة. حاول بعد قليل.';
  if (/invalid login/i.test(m)) return 'البريد أو كلمة السر غير صحيحين.';
  if (/already registered/i.test(m)) return 'هذا البريد مسجّل من قبل. سجّل الدخول.';
  if (/password/i.test(m)) return 'كلمة السر قصيرة: 6 أحرف على الأقل.';
  if (!r.status) return 'لا اتصال بالإنترنت.';
  return 'تعذّر ذلك الآن، حاول بعد قليل.';
}
function renderAccount() {
  const s = Auth.sess(), el = $('account');
  if (!Auth.on()) {
    $('meSub').textContent = 'تلعب دون حساب، وتقدّمك محفوظ في هذا الجهاز';
    el.innerHTML = '<b>لاعب ضيف</b><p class="note">تسجيل الدخول غير مفعّل في هذه النسخة بعد. كل ما تلعبه محفوظ في هذا الجهاز ويبقى بعد غلق التطبيق.</p>';
    return;
  }
  if (s) {
    $('meSub').textContent = s.name;
    el.innerHTML = `<b>${esc(s.name)}</b><div class="note">${esc(s.user.email)} · تقدّمك يُحفظ في حسابك ويظهر على أي جهاز تدخل منه.</div><div class="btnrow" style="justify-content:flex-start;margin-top:8px"><button id="aSync">مزامنة الآن</button><button id="aOut">تسجيل الخروج</button></div>`;
    $('aSync').onclick = async () => { await Auth.sync(); toast('تمت المزامنة'); renderMe(); };
    $('aOut').onclick = async () => { await Auth.logout(); renderMe(); };
    $('boardWrap').hidden = false;
    Auth.board().then(rows => { $('board').innerHTML = rows.length ? rows.map((r, i) => `<li><b>${i + 1}. ${esc(r.name)}</b><span class="s">${r.solved} شبكة · ${r.clean} دون مساعدة</span></li>`).join('') : '<p class="note">لا أحد بعد.</p>'; });
    return;
  }
  $('meSub').textContent = 'سجّل الدخول ليُحفظ تقدّمك في حسابك';
  $('boardWrap').hidden = true;
  el.innerHTML = `<div class="seg" id="aMode"><button data-m="in" class="on">تسجيل الدخول</button><button data-m="up">حساب جديد</button></div>
   <form class="form" id="aForm"><input type="text" id="aName" placeholder="اسمك في اللعبة" autocomplete="nickname" hidden>
   <input type="email" id="aEmail" placeholder="البريد الإلكتروني" autocomplete="email" required dir="ltr">
   <input type="password" id="aPass" placeholder="كلمة السر (6 أحرف على الأقل)" autocomplete="current-password" required dir="ltr" minlength="6">
   <button class="pri" id="aGo">دخول</button><p class="note" id="aMsg"></p></form>`;
  let mode = 'in';
  $('aMode').onclick = e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.m; $('aMode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); $('aName').hidden = mode !== 'up'; $('aGo').textContent = mode === 'up' ? 'إنشاء الحساب' : 'دخول'; };
  $('aForm').onsubmit = async e => {
    e.preventDefault(); $('aMsg').textContent = '…';
    const em = $('aEmail').value.trim(), pw = $('aPass').value, nm = $('aName').value.trim() || em.split('@')[0];
    const r = mode === 'up' ? await Auth.signup(em, pw, nm) : await Auth.login(em, pw);
    if (r.ok) { await Auth.sync(); toast('مرحباً ' + Auth.sess().name); renderMe(); const pr = store.get('mh-room', null); if (pr) { store.set('mh-room', null); Live.askCode(pr); } return; }
    $('aMsg').textContent = r.err || r.info;
    if (r.unconfirmed) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.id = 'aResend'; b.textContent = 'أعد إرسال رسالة التأكيد';
      b.onclick = async () => { b.disabled = true; $('aMsg').textContent = await Auth.resend(em); };
      $('aMsg').append(' ', b);
    }
  };
}

// ---------------- اللعب ----------------
let LV = null;  // التحدي المباشر الجاري، إن وُجد
let P = null, META = null, W = [], S = null, letterAt = {}, wordsAt = {}, clueOf = {}, tick = null;
const key = (r, c) => r + '_' + c;
const cellsOf = w => [...w.answer].map((_, k) => w.dir === 'A' ? [w.row, w.col + k] : [w.row + k, w.col]);
// خانة التعريف: بجوار أول حرف في اتجاه الكلمة، أو (السهم المنكسر) في الجهة الأخرى منه
const clueCell = w => Array.isArray(w.clue) ? w.clue : w.dir === 'A' ? [w.row, w.col - 1] : [w.row - 1, w.col];
const bent = w => Array.isArray(w.clue) && !(w.dir === 'A' ? w.clue[0] === w.row && w.clue[1] === w.col - 1 : w.clue[0] === w.row - 1 && w.clue[1] === w.col);
const ARROW = { A: '◀', D: '▼',
  // منكسر: إلى أسفل ثم إلى اليسار (كلمة أفقية تعريفها فوقها)، وإلى اليسار ثم إلى أسفل (كلمة عمودية تعريفها بجانبها)
  Ab: '<svg viewBox="0 0 12 12" width="1em" height="1em"><path d="M9 1v6H3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M1 7l3-2.6v5.2z" fill="currentColor"/></svg>',
  Db: '<svg viewBox="0 0 12 12" width="1em" height="1em"><path d="M11 3H5v6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 11L2.4 8h5.2z" fill="currentColor"/></svg>' };

async function openDaily(date) { const r = await loadDaily(date); if (!r) { toast('لا توجد شبكة متاحة الآن. تأكد من الاتصال.'); return; } if (r.origin === 'latest' && r.date !== date) toast('شبكة هذا اليوم لم تُنشر بعد، فهذه آخر شبكة منشورة.'); startGame(r); }
async function openGroupPuzzle(gid, n) { const r = await loadGroupPuzzle(gid, n); if (!r) { toast('تعذّر تحميل هذه الشبكة. تأكد من الاتصال.'); return; } startGame(r); }

function startGame(r, live) {
  if (current !== 'sGame') lastScreen = current;
  P = r.p; META = r;
  const pid = r.kind === 'daily' ? r.date : P.id;
  META.pid = pid;
  W = P.words.map(w => Object.assign({}, w, { cells: cellsOf(w) }));
  letterAt = {}; wordsAt = {}; clueOf = {};
  W.forEach((w, i) => {
    w.cells.forEach(([a, b], k) => { const kk = key(a, b); letterAt[kk] = w.answer[k]; (wordsAt[kk] = wordsAt[kk] || []).push([i, k]); });
    const ck = key(...clueCell(w)); (clueOf[ck] = clueOf[ck] || []).push(i);
  });
  const sig = W.map(w => w.n + w.dir + w.row + '_' + w.col + w.answer).join('|');
  const old = store.get(live ? 'mh-s-live-' + live : stKey(pid), {});
  // إن تغيّرت الشبكة نفسها (أعيد نشرها) نبدأ من جديد بدل حروف لا تناسبها
  S = Object.assign({ v: {}, shown: {}, sel: 0, pos: 0, t: 0, hints: 0, done: false, sig }, old.sig === sig ? old : {});
  if (S.sel >= W.length) S.sel = 0;
  $('pTitle').textContent = r.kind === 'daily' ? dailyName(r.date) : P.title || P.id;
  if (P.level) $('pTitle').textContent += ' · ' + lvOf(P.level)[0];
  $('pInfo').textContent = W.length + ' بيتاً' + (r.kind === 'teacher' ? ' · شبكة المدرّس' : r.kind === 'group' ? ' · ' + (GROUPS.find(g => g.id === r.group) || {}).title : '');
  document.body.classList.toggle('live', !!live);
  buildGrid(); showPts(); showLock(); applyKb();
  show('sGame', true);
  layout(); paint(); focusCur(); focusSys();
  if (live) Live.bar(); else { touchHist(); if (!S.done && r.kind !== 'teacher' && Auth.on() && Auth.sess()) Live.rpc('start_grid', { p_puzzle: pid }); }
  $('timer').textContent = fmtTime(S.t);
  startTick();
}
// المؤقت لا يعمل إلا والشبكة ظاهرة على الشاشة وغير محلولة، ويتوقف حين يُخفى التطبيق.
function stopTick() { clearInterval(tick); tick = null; }
function startTick() {
  stopTick();
  if (current === 'sGame' && P && !S.done && !document.hidden)
    tick = setInterval(() => { S.t++; $('timer').textContent = fmtTime(S.t); if (S.t % 10 === 0) save(); }, 1000);
}
function leaveGame() { stopTick(); if (LV) { Live.leave(); hidePop(); return; } if (P) { save(); touchHist(); Auth.on() && Auth.sess() && Auth.sync(); } hidePop(); }

function buildGrid() {
  const g = $('grid'), Wd = P.width, Ht = P.height, imgAt = {}, imgCover = {};
  P.images.forEach((im, j) => { for (let a = 0; a < im.h; a++) for (let b = 0; b < im.w; b++) imgCover[key(im.row + a, im.col + b)] = j; imgAt[key(im.row, im.col)] = j; });
  g.style.gridTemplateColumns = `repeat(${Wd},var(--cs))`;
  g.style.gridTemplateRows = `repeat(${Ht},var(--cs))`;
  let h = '';
  for (let r = 0; r < Ht; r++) for (let c = 0; c < Wd; c++) {
    const k = key(r, c), pos = `grid-row:${r + 1};grid-column:${c + 1}`;
    if (k in imgCover) {
      if (!(k in imgAt)) continue;
      const im = P.images[imgAt[k]], wi = W.findIndex(w => w.n === im.n && w.dir === im.dir && !w.clue);
      h += `<div class="c I" style="grid-row:${r + 1}/span ${im.h};grid-column:${c + 1}/span ${im.w}" data-w="${wi}">${poetCard(im.poet_short)}<span class="ar">${im.dir === 'A' ? '◀' : '▼'}</span></div>`;
    } else if (letterAt[k]) h += `<div class="c L" id="c${k}" data-k="${k}" style="${pos}"></div>`;
    else if (clueOf[k]) {
      // ترتيب الكلمتين في خانة واحدة: أفقي مستقيم، عمودي منكسر، عمودي مستقيم، أفقي منكسر
      const rank = i => ({ A: 0, Db: 1, D: 2, Ab: 3 })[W[i].dir + (bent(W[i]) ? 'b' : '')];
      const ws = clueOf[k].slice().sort((a, b) => rank(a) - rank(b));
      h += `<div class="c C${ws.length > 1 ? ' two' : ''}" style="${pos}">${ws.map(i => { const b = bent(W[i]); return `<div class="q ${W[i].dir}${b ? ' b' : ''}" data-w="${i}"><span class="t">${esc(W[i].verse.poet_short)}</span><span class="ar" aria-hidden="true">${ARROW[W[i].dir + (b ? 'b' : '')]}</span></div>`; }).join('')}</div>`;
    } else h += `<div class="c X" style="${pos}" aria-hidden="true"></div>`;
  }
  g.innerHTML = h;
  CE = {}; g.querySelectorAll('.c.L').forEach(e => { CE[e.dataset.k] = e; });
}
function layout() {
  const wrap = $('gridWrap'), avail = wrap.clientWidth - 16 - 2 * (P.width + 1);
  const base = Math.max(34, Math.min(64, Math.floor(avail / P.width)));
  document.documentElement.style.setProperty('--cs', Math.round(base * prefs.zoom) + 'px');
}
let rzT = null;
window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (current === 'sGame' && P) layout(); }, 150); });

// يُعرض البيت مشكولاً إن وُجد له نص مشكول (text_v)، والكلمة الناقصة خانات تمتلئ بما يكتبه اللاعب.
const HARAKA = /[\u064B-\u0652\u0670]/;
function splitVowelled(tok, pre) {
  let i = 0, n = 0;
  while (i < tok.length && n < pre.length) { if (!HARAKA.test(tok[i])) n++; i++; }
  while (i < tok.length && HARAKA.test(tok[i])) i++;
  return [tok.slice(0, i), tok.slice(i)];
}
function slotsHTML(w) {
  return '<span class="blank slots">' + w.cells.map(([r, c], k) => { const v = S.v[key(r, c)] || ''; return `<i class="${v ? 'f' : ''}${w === W[S.sel] && k === S.pos ? ' cur' : ''}">${esc(v)}</i>`; }).join('') + '</span>';
}
function verseHTML(w, fill, live) {
  const v = w.verse, t = (v.text_v || v.text).split(' ');
  const out = t.map((x, i) => {
    if (i !== v.word_index) return esc(x);
    const [pre, ans] = v.text_v ? splitVowelled(x, v.prefix || '') : [v.prefix || '', w.answer];
    return esc(pre) + (fill ? `<span class="blank">${esc(ans)}</span>` : live ? slotsHTML(w) : '<span class="blank">…</span>');
  }).join(' ');
  const parts = out.split(' * ');
  return `<span class="h">${parts[0]}</span><span class="h">${parts[1] || ''}</span>`;
}
const solved = w => w.cells.every(([r, c], k) => norm(S.v[key(r, c)]) === norm(w.answer[k]));
// الرسم جزئي: مع كل حرف تُحدَّث الخانة التي تغيّرت وكلماتها فقط، لا الشبكة كلها.
let CE = {}, WS = [], painted = { sel: -1, cur: null }, clueSig = '';
const cellOk = k => (wordsAt[k] || []).some(([i]) => WS[i]);
function drawCell(k) {
  const e = CE[k]; if (!e) return;
  const v = S.v[k] || ''; if (e.textContent !== v) e.textContent = v;
  e.classList.toggle('shown', !!S.shown[k]); e.classList.toggle('ok', cellOk(k) && !S.shown[k]);
  if (LV) { const o = Live.owner(k); e.classList.toggle('mine', o === LV.me); e.classList.toggle('theirs', !!o && o !== LV.me); }
}
function paint(keys) {
  if (!keys) {
    WS = W.map(solved); painted = { sel: -1, cur: null }; clueSig = '';
    for (const k in CE) { CE[k].classList.remove('on', 'cur'); drawCell(k); }
    document.querySelectorAll('#grid [data-w].on').forEach(e => e.classList.remove('on'));
  } else if (keys.length) {
    const touch = new Set(keys);
    keys.forEach(k => (wordsAt[k] || []).forEach(([i]) => { const s2 = solved(W[i]); if (s2 !== WS[i]) { WS[i] = s2; W[i].cells.forEach(c => touch.add(key(...c))); } }));
    touch.forEach(drawCell);
  }
  if (painted.sel !== S.sel) {
    if (painted.sel >= 0 && W[painted.sel]) {
      W[painted.sel].cells.forEach(c => CE[key(...c)].classList.remove('on'));
      document.querySelectorAll(`#grid [data-w="${painted.sel}"]`).forEach(e => e.classList.remove('on'));
    }
    W[S.sel].cells.forEach(c => CE[key(...c)].classList.add('on'));
    document.querySelectorAll(`#grid [data-w="${S.sel}"]`).forEach(e => e.classList.add('on'));
    painted.sel = S.sel;
  }
  const ck = key(...W[S.sel].cells[S.pos]);
  if (painted.cur !== ck) { if (painted.cur && CE[painted.cur]) CE[painted.cur].classList.remove('cur'); CE[ck].classList.add('cur'); painted.cur = ck; }
  drawClue();
}
function drawClue() {
  const w = W[S.sel], sig = S.sel + ':' + !!WS[S.sel];
  const sl = sig === clueSig && $('clue').querySelector('.slots');
  if (sl) { sl.outerHTML = slotsHTML(w); return; }
  clueSig = sig;
  $('clue').innerHTML = `<div class="pcard">${poetCard(w.verse.poet_short)}</div><div><div class="lab">${w.n} ${w.dir === 'A' ? 'أفقياً ←' : 'عمودياً ↓'} · ${w.answer.length} أحرف</div><div class="verse">${verseHTML(w, !!WS[S.sel], true)}</div><div class="poet">${esc(w.verse.poet)}</div></div>`;
}
function save() { if (P) store.set(LV ? 'mh-s-live-' + LV.room : stKey(META.pid), S); }
function pct() { const ks = Object.keys(letterAt); return Math.round(100 * ks.filter(k => norm(S.v[k]) === norm(letterAt[k])).length / ks.length); }
function touchHist() {
  if (LV) return;
  if (META.kind === 'teacher' && META.code === 'draft') return;
  putHist({ pid: META.pid, kind: META.kind, code: META.code || null, date: META.date || null, group: META.group || null, number: META.number || null,
    title: META.kind === 'daily' ? 'شبكة اليوم' : P.title, last: Date.now(), pct: pct(), done: S.done, t: S.t, hints: S.hints,
    dd: S.done ? isoLocal(new Date(S.doneAt || Date.now())) : undefined, eras: S.done ? S.eras : undefined });
}
function focusCur() { const e = $('c' + key(...W[S.sel].cells[S.pos])); if (e) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function select(i, p) { S.sel = i; S.pos = p || 0; paint([]); focusCur(); }
function nextOpen(from) {
  for (let s = 1; s <= W.length; s++) { const i = (from + s) % W.length; if (!solved(W[i])) { const p = W[i].cells.findIndex(([r, c], k) => norm(S.v[key(r, c)]) !== norm(W[i].answer[k])); return [i, Math.max(0, p)]; } }
  return null;
}
function afterChange(keys) {
  paint(keys || []);
  if (LV) Live.tryClaims();
  if (WS.every(Boolean)) { finish(); return; }
  if (WS[S.sel] && prefs.auto) { const n = nextOpen(S.sel); if (n) { select(n[0], n[1]); save(); return; } }
  focusCur(); save();
}
function type(ch) {
  if (S.done) { toast('الشبكة محلولة. ارجع لتختار غيرها.'); return; }
  const w = W[S.sel], k = key(...w.cells[S.pos]);
  const e = $('c' + k);
  if (S.v[k] && ((LV && Live.owner(k)) || cellOk(k))) { if (S.pos < w.cells.length - 1) S.pos++; afterChange([]); return; }  // حرف في كلمة صحيحة لا يُغيَّر، والخانة الفارغة تقبل الكتابة دائماً
  if (prefs.lock && norm(ch) !== norm(w.answer[S.pos])) {
    // القفل: يبقى المؤشر هنا حتى يُكتب الحرف الصحيح
    S.v[k] = ch; delete S.shown[k]; paint([k]); const e2 = $('c' + k); e2 && e2.classList.add('bad'); sound('bad'); buzz(40); save(); return;
  }
  const was = solved(w);
  S.v[k] = ch; delete S.shown[k];
  e && e.classList.remove('bad', 'good');
  buzz(8);
  if (!was && solved(w) && !W.every(solved)) sound('word'); else sound('key');
  if (S.pos < w.cells.length - 1) S.pos++;
  afterChange([k]);
}
function back() {
  if (S.done) return;
  const w = W[S.sel]; let k = key(...w.cells[S.pos]);
  if (!S.v[k] && S.pos > 0) { S.pos--; k = key(...w.cells[S.pos]); }
  if ((LV && Live.owner(k)) || cellOk(k)) { if (S.pos > 0) { S.pos--; paint([]); } return; }   // حرف في كلمة صحيحة لا يُمسح
  delete S.v[k]; delete S.shown[k]; paint([k]); save();
}
function toggleDir() {
  const here = key(...W[S.sel].cells[S.pos]), other = (wordsAt[here] || []).find(([i]) => i !== S.sel);
  if (other) select(other[0], other[1]);
}
function finish() {
  S.done = true; S.doneAt = Date.now(); stopTick();
  S.eras = {}; W.forEach(w => { const e = w.verse.era; if (e) S.eras[e] = (S.eras[e] || 0) + 1; });
  if (LV) { Live.finishLocal(); return; }
  let won = 0;
  if (!S.paid) { won = gridScore(Object.keys(letterAt).length, S.t, S.hints, P.level); S.paid = won; addPts(won); }
  save(); touchHist(); paint(); sound('done'); buzz([30, 60, 30]);
  if (Auth.on() && Auth.sess()) Auth.sync();
  $('doneTxt').textContent = `حللت ${W.length} بيتاً في ${fmtTime(S.t)}` + (S.hints ? ` مستعيناً ${S.hints} مرة.` : ' دون أي مساعدة.') + (won ? ` ربحت ${won} نقطة، ورصيدك الآن ${wallet().bal}.` : '');
  $('dNext').textContent = META.kind === 'group' ? 'الشبكة التالية' : 'الرئيسية';
  const st = stats();
  $('doneStreak').textContent = st.streak > 1 ? `سلسلتك: ${st.streak} أيام متتالية. عد غداً لتطول.` : 'بدأت سلسلتك اليوم. حلّ شبكة غداً لتصير يومين.';
  $('doneList').innerHTML = fullVerses();
  $('doneScore').textContent = '';
  $('dDone').showModal();
  Board.submit();
}
$('dNext').onclick = () => {
  $('dDone').close();
  if (META.kind === 'group') { const g = GROUPS.find(x => x.id === META.group); if (g && META.number < g.count) { openGroupPuzzle(g.id, META.number + 1); return; } }
  history.back();
};
$('dStay').onclick = () => { $('dDone').close(); showVerses(); };
function glossHTML(v) { return v.gloss && v.gloss.length ? `<div class="gloss"><b>من مختار الصحاح للرازي</b>${v.gloss.map(g => `<div><span class="gw">${esc(g.w)}</span> (مادة ${esc(g.root)}): ${esc(g.t)}</div>`).join('')}</div>` : ''; }
function verseMeta(v) { return [v.poet, v.era && v.era !== 'مجهول' ? 'العصر ' + v.era : '', v.theme ? 'في ' + v.theme : ''].filter(Boolean).map(esc).join(' · '); }
function fullVerses() {
  return W.map((w, i) => `<li><span class="verse">${verseHTML(w, true)}</span><div class="s">${verseMeta(w.verse)}</div>${w.verse.meaning ? `<div class="mean">${esc(w.verse.meaning)}</div>` : ''}${glossHTML(w.verse)}<button class="say" data-say="${i}" type="button">▷ استمع</button></li>`).join('');
}
function showVerses() {
  $('vList').innerHTML = W.map((w, i) => { const ok = S.done || solved(w); return `<li><b>${w.n} ${w.dir === 'A' ? '←' : '↓'}</b> <span class="verse">${verseHTML(w, ok)}</span><div class="s">${ok ? verseMeta(w.verse) : esc(w.verse.poet)}</div>${ok && w.verse.meaning ? `<div class="mean">${esc(w.verse.meaning)}</div>` : ''}${ok ? glossHTML(w.verse) : ''}<div class="src">${esc(w.verse.source)}</div>${ok ? `<button class="say" data-say="${i}" type="button">▷ استمع</button>` : ''}</li>`; }).join('');
  $('dVerses').showModal();
}
// الإلقاء: بصوت الجهاز (قراءة آلية، لا إلقاء شاعر)
function verseText(w) { return (w.verse.text_v || w.verse.text).replace(/\s*\*\s*/, '، '); }
async function recite(i, btn) {
  const w = W[i]; if (!w) return;
  const r = await Host.speak(verseText(w));
  if (r && r.error) toast(r.error === 'nolang' ? 'لا يوجد صوت عربي في هذا الجهاز. ثبّت العربية في إعدادات «تحويل النص إلى كلام».' : 'الإلقاء غير متاح في هذا الجهاز.');
  else if (btn) { btn.classList.add('on'); setTimeout(() => btn.classList.remove('on'), 1500); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) recite(+b.dataset.say, b); });
$('tVerses').onclick = showVerses;
$('dVClose').onclick = () => { $('dVerses').close(); Host.hush(); };

$('grid').addEventListener('click', e => {
  const q = e.target.closest('[data-w]');
  if (q) { const i = +q.dataset.w; if (i >= 0) select(i, 0); return; }
  const ce = e.target.closest('.c.L'); if (!ce) return;
  const k = ce.dataset.k, ws = wordsAt[k], cur = key(...W[S.sel].cells[S.pos]);
  if (cur === k && ws.length > 1) { toggleDir(); return; }
  // الكلمة التي حرفها الأول أقرب إلى الخانة، وعند التساوي تبقى الكلمة الحالية
  const ch = ws.reduce((x, y) => y[1] < x[1] || (y[1] === x[1] && y[0] === S.sel) ? y : x); select(ch[0], ch[1]);
});
$('grid').addEventListener('click', focusSys);
$('clue').addEventListener('click', focusSys);
$('tCheck').onclick = () => {
  if (LV) { toast('لا مساعدة بالنقاط في التحدي: كل كلمة تجدها بنفسك.'); return; } 
  let bad = 0, empty = 0;
  document.querySelectorAll('#grid .c.L').forEach(e => {
    const k = e.dataset.k, v = S.v[k]; e.classList.remove('bad', 'good');
    if (!v) { empty++; return; }
    if (norm(v) === norm(letterAt[k])) e.classList.add('good'); else { e.classList.add('bad'); bad++; }
  });
  toast(bad ? `${bad} من الحروف تحتاج مراجعة، وهي بالأحمر.` : empty ? 'كل ما كتبته صحيح.' : 'كل الحروف صحيحة.');
};
$('tLetter').onclick = () => {
  if (LV) { toast('لا مساعدة بالنقاط في التحدي: كل كلمة تجدها بنفسك.'); return; } if (S.done) return;
  const w = W[S.sel]; let p = S.pos;
  if (norm(S.v[key(...w.cells[p])]) === norm(w.answer[p])) { const q = w.cells.findIndex(([r, c], k) => norm(S.v[key(r, c)]) !== norm(w.answer[k])); if (q < 0) return; p = q; }
  if (!pay(PTS.letter, 'كشف الحرف')) return;
  const k = key(...w.cells[p]); S.v[k] = w.answer[p]; S.shown[k] = 1; S.hints++; S.pos = Math.min(p + 1, w.cells.length - 1);
  afterChange([k]);
};
$('tWord').onclick = () => {
  if (LV) { toast('لا مساعدة بالنقاط في التحدي: كل كلمة تجدها بنفسك.'); return; } 
  if (S.done) return;
  const w = W[S.sel]; let n = 0;
  if (solved(w)) return;
  if (!pay(PTS.word, 'كشف الكلمة')) return;
  const ch = [];
  w.cells.forEach(([r, c], k) => { const kk = key(r, c); if (norm(S.v[kk]) !== norm(w.answer[k])) { S.v[kk] = w.answer[k]; S.shown[kk] = 1; n++; ch.push(kk); } });
  if (n) S.hints++; afterChange(ch);
};
// المسح لا يمسّ حرفاً في كلمة صحيحة (ولا حرفاً كُشف، ولا كلمة أخذها لاعب في التحدي)
$('tClear').onclick = () => {
  if (S.done) return;
  const w = W[S.sel], ks = w.cells.map(([r, c]) => key(r, c));
  if (WS[S.sel]) { toast('هذه الكلمة صحيحة، فلا تُمسح.'); return; }
  ks.forEach(k => { if (!S.shown[k] && !cellOk(k) && !(LV && Live.owner(k))) delete S.v[k]; CE[k] && CE[k].classList.remove('bad', 'good'); });
  S.pos = Math.max(0, ks.findIndex(k => !cellOk(k))); paint(ks); save();
};
const LOCK_SVG = on => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/><path d="${on ? 'M8 10.5V7.5a4 4 0 0 1 8 0v3' : 'M8 10.5V7.5a4 4 0 0 1 7.6-1.7'}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
function showLock() { const b = $('tLock'); b.innerHTML = LOCK_SVG(prefs.lock); b.setAttribute('aria-pressed', prefs.lock); b.classList.toggle('on', prefs.lock); b.title = prefs.lock ? 'القفل مفعّل' : 'القفل معطّل'; }
$('tLock').onclick = () => { prefs.lock = !prefs.lock; savePrefs(); showLock(); toast(prefs.lock ? 'القفل مفعّل: لا يتقدّم المؤشر حتى تكتب الحرف الصحيح.' : 'القفل معطّل.'); };
$('cLetter').textContent = PTS.letter; $('cWord').textContent = PTS.word;
const sysIn = $('sysIn'), ZW = '\u200b';
function applyKb() { $('kb').hidden = !!prefs.syskb; document.body.classList.toggle('syskb', !!prefs.syskb); }
function focusSys() { if (!prefs.syskb || current !== 'sGame') return; sysIn.value = ZW; try { sysIn.focus({ preventScroll: true }); } catch (e) { sysIn.focus(); } }
sysIn.addEventListener('input', () => {
  const v = sysIn.value;
  if (!v.includes(ZW) && !v.replace(/\s/g, '')) back();
  else for (const ch of v.replace(ZW, '')) if (LETTERS.includes(ch)) type(ch);
  sysIn.value = ZW;
});
$('tIn').onclick = () => { prefs.zoom = Math.min(2.2, +(prefs.zoom + 0.15).toFixed(2)); savePrefs(); layout(); focusCur(); };
$('tOut').onclick = () => { prefs.zoom = Math.max(0.7, +(prefs.zoom - 0.15).toFixed(2)); savePrefs(); layout(); focusCur(); };

// ---------------- لوحة المفاتيح ----------------
const ROWS = [['ج', 'ح', 'خ', 'ه', 'ع', 'غ', 'ف', 'ق', 'ث', 'ص', 'ض'], ['ط', 'ك', 'م', 'ن', 'ت', 'ا', 'ل', 'ب', 'ي', 'س', 'ش'], ['⌫', 'د', 'ظ', 'ز', 'و', 'ة', 'ى', 'ر', 'ؤ', 'ء', 'ذ']];
const ALT = { 'ا': ['أ', 'إ', 'آ'], 'ي': ['ئ'], 'ى': ['ئ'], 'ء': ['أ', 'إ', 'ئ', 'ؤ'], 'و': ['ؤ'], 'ه': ['ة'] };
$('kb').innerHTML = ROWS.map(r => '<div class="r">' + r.map(k => k === '⌫' ? '<button class="del" data-k="del" aria-label="حذف">⌫</button>' : `<button data-k="${k}" class="${ALT[k] ? 'hasalt' : ''}">${k}</button>`).join('') + '</div>').join('');
let lpT = null, lpFired = false;
function hidePop() { $('pop').hidden = true; }
$('kb').addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b) return; lpFired = false; clearTimeout(lpT);
  const k = b.dataset.k;
  if (ALT[k]) lpT = setTimeout(() => {
    lpFired = true; const pop = $('pop'), r = b.getBoundingClientRect();
    pop.innerHTML = [k].concat(ALT[k]).map(x => `<button data-a="${x}">${x}</button>`).join('');
    pop.hidden = false;
    const pw = pop.offsetWidth;
    pop.style.left = Math.max(4, Math.min(window.innerWidth - pw - 4, r.left + r.width / 2 - pw / 2)) + 'px';
    pop.style.top = (r.top - pop.offsetHeight - 6) + 'px';
  }, 380);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => $('kb').addEventListener(t, () => clearTimeout(lpT)));
$('kb').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !P) return;
  if (lpFired) { lpFired = false; return; }
  hidePop();
  const k = b.dataset.k; if (k === 'del') back(); else type(k);
});
$('pop').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { type(b.dataset.a); hidePop(); } });
document.addEventListener('pointerdown', e => { if (!$('pop').hidden && !e.target.closest('#pop') && !e.target.closest('#kb')) hidePop(); });
$('kb').addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
  if (current !== 'sGame' || !P || document.querySelector('dialog[open]') || e.target === sysIn) return;
  if (e.key === 'Backspace') { e.preventDefault(); back(); }
  else if (e.key === 'Tab') { e.preventDefault(); select((S.sel + (e.shiftKey ? W.length - 1 : 1)) % W.length); }
  else if (e.key === ' ') { e.preventDefault(); toggleDir(); }
  else if (e.key.length === 1 && LETTERS.includes(e.key)) { e.preventDefault(); type(e.key); }
});
document.addEventListener('visibilitychange', () => {
  if (current !== 'sGame' || !P) return;
  if (document.hidden) { stopTick(); save(); touchHist(); } else startTick();
});


// ---------------- التحدي المباشر ----------------
// كل لاعب على هاتفه والشبكة نفسها؛ الخادم يفحص كل كلمة، وأول من يجدها يأخذ حروفها، وتظهر عند الآخرين.
const wkey = w => w.n + w.dir + (w.clue ? 'b' : '');
// رمز الغرفة من نص ملصق: الرمز وحده بأي حالة وبمسافات، أو رسالة الدعوة، أو رابطها
function roomCode(t) {
  t = String(t || '');
  const m = /[?&#]room=([A-Za-z0-9]{6})\b/.exec(t) || /رمز الغرفة\s*[:：]?\s*([A-Za-z0-9 -]{6,12})/.exec(t);
  const c = (m ? m[1] : t).replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z0-9]{6}$/.test(c) ? c : null;
}
const roomLink = code => (CFG.site_url || 'https://elhadiq.github.io/Musahhama/') + '?room=' + code;
const inviteText = code => `تحدَّني في «كلمات مسهمة شعرية»!\nرمز الغرفة: ${code}\nافتح «تحدَّ صديقاً» ثم «ادخل برمز»، أو افتح الرابط:\n${roomLink(code)}`;   // مثل 3A، و3Ab لكلمة سهمها منكسر
function rpcMsg(r) { const m = r && r.data && (r.data.message || r.data.msg) || ''; return /[\u0600-\u06FF]/.test(m) ? m : !r || !r.status ? 'لا اتصال بالإنترنت.' : 'تعذّر ذلك الآن، حاول بعد قليل.'; }
const Live = {
  async rpc(fn, args) { if (!(await Auth.fresh())) return { status: 401, data: null }; return Auth.req('/rest/v1/rpc/' + fn, 'POST', args, true); },
  async get(path) { if (!(await Auth.fresh())) return null; const r = await Auth.req('/rest/v1/' + path, 'GET', null, true); return r.status === 200 && Array.isArray(r.data) ? r.data : null; },
  ready() {
    if (!Auth.on()) { toast('اللعب مع صديق غير متاح في هذه النسخة.'); return false; }
    if (!Auth.sess()) { toast('سجّل الدخول أولاً من «حسابي» لتلعب مع صديق.'); show('sMe', false); return false; }
    if (!this.named) { this.named = true; Auth.profile(); }   // يضمن ظهور اسمك عند صديقك
    return true;
  },
  dlg(html) { $('lvBody').innerHTML = html; if (!$('dLive').open) $('dLive').showModal(); },
  close() { clearInterval(this.lobbyT); this.lobbyT = null; if ($('dLive').open) $('dLive').close(); },
  async create() {
    if (!this.ready()) return;
    this.dlg('<p class="note">أُنشئ الغرفة…</p>');
    const d = await loadDaily(TODAY); if (!d) { this.dlg('<p>تعذّر تحميل شبكة اليوم. تأكد من الاتصال.</p>'); return; }
    const r = await this.rpc('create_room', { p_puzzle: d.date });
    const row = r.status === 200 && Array.isArray(r.data) && r.data[0];
    if (!row) { this.dlg(`<p>${esc(rpcMsg(r))}</p>`); return; }
    this.lobby(row.room_id, row.code, d);
  },
  askCode(pre) {
    if (!this.ready()) return;
    this.dlg(`<h2>ادخل برمز صديقك</h2><form id="lvForm" class="form"><input id="lvCode" dir="ltr" autocomplete="off" autocapitalize="characters" placeholder="ABC123" required><p class="note">الصق الرمز، أو رسالة الدعوة كلها، أو رابطها.</p><button class="pri">ادخل</button><p class="note" id="lvMsg"></p></form>`);
    if (pre) $('lvCode').value = pre;
    $('lvCode').oninput = () => { const c = roomCode($('lvCode').value); if (c && c !== $('lvCode').value) $('lvCode').value = c; };
    $('lvForm').onsubmit = e => { e.preventDefault(); this.joinCode($('lvCode').value); };
  },
  async joinCode(text) {
    const code = roomCode(text), msg = t => { if ($('lvMsg')) $('lvMsg').textContent = t; else this.dlg(`<p>${esc(t)}</p>`); };
    if (!code) { msg('الرمز ستة أحرف وأرقام لاتينية.'); return; }
    msg('…');
    const r = await this.rpc('join_room', { p_code: code });
    const row = r.status === 200 && Array.isArray(r.data) && r.data[0];
    if (!row) { msg(rpcMsg(r)); return; }
    const d = await this.loadPid(row.puzzle_id);
    if (!d) { msg('تعذّر تحميل شبكة الغرفة.'); return; }
    this.lobby(row.room_id, code, d);
  },
  async loadPid(pid) {
    let m;
    if (/^\d{4}-\d\d-\d\d$/.test(pid)) { const d = await loadDaily(pid); return d && d.date === pid ? d : null; }
    if ((m = /^([a-z0-9_]+)-(\d{1,3})$/.exec(pid))) return loadGroupPuzzle(m[1], +m[2]);
    return null;
  },
  async names(ids) {
    const need = ids.filter(id => !(id in this.nameOf));
    if (need.length && /^[0-9a-f,-]+$/.test(need.join(','))) {
      const rows = await this.get('profiles?select=id,name&id=in.(' + need.join(',') + ')') || [];
      rows.forEach(x => { this.nameOf[x.id] = x.name; });
    }
    return ids.map(id => this.nameOf[id] || 'لاعب');
  },
  nameOf: {},
  async lobby(room, code, d) {
    const me = Auth.sess().user.id;
    const draw = async () => {
      const rm = await this.get('rooms?select=status&id=eq.' + room), pl = await this.get('room_players?select=user_id&room_id=eq.' + room);
      if (!rm || !rm[0]) return;
      if (rm[0].status === 'done') { this.close(); this.start(room, code, d, me); return; }
      if (rm[0].status === 'playing') { this.close(); this.start(room, code, d, me); return; }
      const ns = await this.names((pl || []).map(x => x.user_id));
      if (!$('dLive').open) return;
      this.dlg(`<h2>غرفة التحدي</h2><p class="note">أرسل هذا الرمز إلى صديقك ليدخل به من «تحدَّ صديقاً ← ادخل برمز». تبدأ اللعبة حين يدخل.</p><div class="lvcode" dir="ltr">${esc(code)}</div><div class="btnrow lvshare"><button type="button" class="pri" data-lvshare>مشاركة</button><button type="button" data-lvcopy>نسخ الرمز</button><button type="button" data-lvlink>نسخ الدعوة</button></div><p class="note">في الغرفة: ${ns.map(esc).join('، ') || '…'}</p>`);
      $('lvBody').querySelector('[data-lvcopy]').onclick = async () => toast((await Host.copy(code)).ok ? 'نُسخ الرمز ' + code : 'تعذّر النسخ. اضغط على الرمز مطوّلاً لتحديده.');
      $('lvBody').querySelector('[data-lvlink]').onclick = async () => toast((await Host.copy(inviteText(code))).ok ? 'نُسخت رسالة الدعوة مع الرابط' : 'تعذّر النسخ.');
      $('lvBody').querySelector('[data-lvshare]').onclick = async () => { const r = await Host.share(inviteText(code)); if (r.copied) toast('نُسخت رسالة الدعوة. الصقها لصديقك.'); else if (r.error && r.error !== 'cancel') toast('تعذّرت المشاركة.'); };
    };
    clearInterval(this.lobbyT); await draw(); if (!LV) this.lobbyT = setInterval(draw, 2500);
  },
  start(room, code, d, me) {
    LV = { room, code, me, claims: {}, letters: {}, tried: {}, status: 'playing', ended: false };
    startGame(d, room);
    this.connect(); this.poll(); LV.pollT = setInterval(() => this.poll(), 3000);
    toast('بدأ التحدي: أول من يجد الكلمة يأخذ حروفها.');
  },
  owner(k) { if (!LV) return null; for (const [i] of wordsAt[k] || []) { const o = LV.claims[wkey(W[i])]; if (o) return o; } return null; },
  // كل كلمة اكتملت عندي ولم يأخذها أحد: أرسلها إلى الخادم ليفحصها
  tryClaims() {
    if (!LV || LV.ended) return;
    W.forEach(w => {
      const wk = wkey(w);
      if (LV.claims[wk] || LV.tried[wk] || !solved(w)) return;
      const guess = w.cells.map(([r, c]) => S.v[key(r, c)] || '').join('');
      LV.tried[wk] = guess;
      this.rpc('claim_word', { p_room: LV.room, p_word: wk, p_guess: guess }).then(r => {
        if (!LV) return;
        const row = r.status === 200 && Array.isArray(r.data) && r.data[0];
        if (row && row.ok) { LV.claims[wk] = LV.me; sound('word'); this.repaint(); }
        else { delete LV.tried[wk]; this.poll(); }
      });
    });
  },
  apply(claims, players, status) {
    if (!LV) return;
    let changed = false;
    (claims || []).forEach(c => {
      if (LV.claims[c.word_key] === c.user_id) return;
      LV.claims[c.word_key] = c.user_id; changed = true;
      const w = W.find(x => wkey(x) === c.word_key);
      if (w) w.cells.forEach(([r, cc], j) => { S.v[key(r, cc)] = w.answer[j]; delete S.shown[key(r, cc)]; });
    });
    (players || []).forEach(p => { if (LV.letters[p.user_id] !== p.letters) { LV.letters[p.user_id] = p.letters; changed = true; } });
    if (status) LV.status = status;
    if (changed) { this.repaint(); this.bar(); }
    if (LV.status === 'done' || Object.keys(LV.claims).length >= W.length) this.end();
  },
  repaint() { if (!LV || current !== 'sGame') return; paint(); },
  async poll() {
    if (!LV) return;
    const room = LV.room;
    const [c, p, rm] = await Promise.all([this.get('room_claims?select=word_key,user_id,letters&room_id=eq.' + room), this.get('room_players?select=user_id,letters&room_id=eq.' + room), this.get('rooms?select=status&id=eq.' + room)]);
    if (LV && LV.room === room) this.apply(c, p, rm && rm[0] && rm[0].status);
  },
  connect() {
    const s = Auth.sess(); if (!s || !window.WebSocket || !/^https:\/\//.test(CFG.supabase_url)) return;
    let ws; try { ws = new WebSocket(CFG.supabase_url.replace(/^https/, 'wss').replace(/\/$/, '') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(CFG.supabase_anon_key) + '&vsn=1.0.0'); } catch (e) { return; }
    LV.ws = ws; let ref = 0; const room = LV.room, topic = 'realtime:room-' + room;
    const send = (t, ev, payload) => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: t, event: ev, payload, ref: String(++ref), join_ref: '1' })); };
    ws.onopen = () => {
      send(topic, 'phx_join', { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [
        { event: '*', schema: 'public', table: 'room_claims', filter: 'room_id=eq.' + room },
        { event: '*', schema: 'public', table: 'room_players', filter: 'room_id=eq.' + room },
        { event: '*', schema: 'public', table: 'rooms', filter: 'id=eq.' + room }] }, access_token: s.access_token });
      LV && (LV.hb = setInterval(() => send('phoenix', 'heartbeat', {}), 25000));
    };
    ws.onmessage = m => {
      let d; try { d = JSON.parse(m.data); } catch (e) { return; }
      if (!LV || LV.room !== room || d.event !== 'postgres_changes' || !d.payload || !d.payload.data) return;
      const x = d.payload.data, rec = x.record || {};
      if (x.table === 'room_claims') this.apply([rec], null, null);
      else if (x.table === 'room_players') this.apply(null, [rec], null);
      else if (x.table === 'rooms') this.apply(null, null, rec.status);
    };
    ws.onerror = () => {};
  },
  async bar() {
    if (!LV) return;
    const ids = Object.keys(LV.letters); const ns = await this.names(ids);
    const rows = ids.map((id, i) => ({ id, n: id === LV.me ? 'أنت' : ns[i], l: LV.letters[id] || 0 })).sort((a, b) => b.l - a.l);
    $('liveBar').hidden = false;
    $('liveBar').innerHTML = `<span class="lvc" dir="ltr">${esc(LV.code)}</span>` + rows.map(r => `<span class="${r.id === LV.me ? 'me' : 'op'}"><b>${r.l}</b> ${esc(r.n)}</span>`).join('');
  },
  finishLocal() { if (LV) this.poll(); },
  async end() {
    if (!LV || LV.ended) return;
    LV.ended = true; stopTick();
    const ids = Object.keys(LV.letters), ns = await this.names(ids);
    const rows = ids.map((id, i) => ({ id, n: id === LV.me ? 'أنت' : ns[i], l: LV.letters[id] || 0 })).sort((a, b) => b.l - a.l);
    const top = rows[0], tie = rows[1] && rows[1].l === top.l;
    const head = tie ? 'تعادل!' : top.id === LV.me ? 'فزت!' : 'فاز ' + top.n;
    this.dlg(`<h2>${esc(head)}</h2><ol class="list">${rows.map(r => `<li><b>${esc(r.n)}</b><span class="s">${r.l} حرفاً</span></li>`).join('')}</ol><h3>الأبيات كاملة</h3><ol class="list vfull">${fullVerses()}</ol>`);
  },
  leave() {
    if (!LV) return;
    clearInterval(LV.pollT); clearInterval(LV.hb);
    try { LV.ws && LV.ws.close(); } catch (e) {}
    if (!LV.ended) toast('خرجت من الغرفة ' + LV.code + '، وتعود إليها من «غرفي»');
    LV = null; document.body.classList.remove('live'); $('liveBar').hidden = true;
  },
};
Live.mine = async function () {
  if (!this.ready()) return;
  this.dlg('<h2>غرفي</h2><p class="note">…</p>');
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const rows = await this.get('rooms?select=id,code,puzzle_id,status,created_at&order=created_at.desc&limit=30&created_at=gte.' + encodeURIComponent(since));
  if (!rows) { this.dlg('<h2>غرفي</h2><p>تعذّر جلب غرفك. تأكد من الاتصال.</p>'); return; }
  await listsReady;
  const ST = { waiting: 'تنتظر صديقك', playing: 'جارية', done: 'انتهت' };
  const name = pid => /^\d{4}-/.test(pid) ? dailyName(pid) : ((GROUPS.find(g => pid.startsWith(g.id + '-')) || {}).title || '') + ' ' + +pid.split('-').pop();
  this.dlg(`<h2>غرفي</h2><p class="note">غرف الأيام السبعة الأخيرة. ادخل أيّها شئت، وتجد فيها ما وُجد من الكلمات.</p>` + (rows.length
    ? `<ol class="list rooms">${rows.map(x => `<li><div><b dir="ltr">${esc(x.code)}</b><div class="s">${esc(name(x.puzzle_id))} · ${ST[x.status] || ''}</div></div><button type="button" data-room="${esc(x.id)}">${x.status === 'done' ? 'النتيجة' : 'ادخل'}</button></li>`).join('')}</ol>`
    : '<p>لا غرف لك بعد. أنشئ غرفة أو ادخل برمز صديقك.</p>'));
  $('lvBody').querySelectorAll('[data-room]').forEach(b => b.onclick = async () => {
    const x = rows.find(y => y.id === b.dataset.room); if (!x) return;
    b.disabled = true;
    const d = await this.loadPid(x.puzzle_id);
    if (!d) { toast('تعذّر تحميل شبكة الغرفة.'); b.disabled = false; return; }
    this.lobby(x.id, x.code, d);
  });
};
$('lvMine').onclick = () => Live.mine();
$('lvNew').onclick = () => Live.create();
$('lvJoin').onclick = () => Live.askCode();
$('lvClose').onclick = () => { Live.close(); Host.hush(); };



// ---------------- التحميل للعب دون إنترنت ----------------
const DL = {
  st: () => store.get('mh-dl', {}),
  mark(k, n) { const s = this.st(); s[k] = n; store.set('mh-dl', s); },
  async fetchAll(paths, label) {
    let ok = 0, i = 0;
    for (const p of paths) { i++; const r = await Host.get(p, 'remote'); if (r && valid(r.data)) ok++; if (i % 5 === 0) toast(`${label}: ${i} من ${paths.length}`); }
    return ok;
  },
  async group(g) {
    const ok = await this.fetchAll(Array.from({ length: g.count }, (_, k) => `puzzles/groups/${g.id}/${pad2(k + 1)}.json`), g.title);
    this.mark(g.id, ok); return ok;
  },
  async all() {
    await listsReady;
    let ok = 0, total = INDEX.length;
    const d = await this.fetchAll(INDEX.map(x => `puzzles/${x}.json`), 'الشبكات اليومية'); this.mark('daily', d); ok += d;
    for (const g of GROUPS) { total += g.count; ok += await this.group(g); }
    return [ok, total];
  },
};
$('gDl').onclick = async () => {
  const g = curGroup; $('gDl').disabled = true; $('gDl').textContent = 'جارٍ التحميل…';
  const ok = await DL.group(g); $('gDl').disabled = false;
  toast(ok >= g.count ? `حُمّلت «${g.title}» كاملة: ${ok} شبكة` : `حُمّل ${ok} من ${g.count}. تأكد من الاتصال وأعد المحاولة.`);
  if (curGroup === g) renderGroup();
};
$('dlAll').onclick = async () => {
  $('dlAll').disabled = true; $('dlAll').textContent = 'جارٍ تحميل كل الشبكات…';
  const [ok, total] = await DL.all(); $('dlAll').disabled = false;
  toast(ok >= total ? `حُمّلت كل الشبكات (${ok})، وتُلعب الآن دون إنترنت` : `حُمّل ${ok} من ${total}. تأكد من الاتصال وأعد المحاولة.`);
  renderGroups();
};

// ---------------- لوحات الصدارة ----------------
const Board = {
  answers() { const o = {}; W.forEach(w => { o[wkey(w)] = w.cells.map(([r, c]) => S.v[key(r, c)] || '').join(''); }); return o; },
  async submit() {
    if (!Auth.on() || LV || META.kind === 'teacher') return;
    if (!Auth.sess()) { $('doneScore').textContent = `نقاطك ${S.paid || 0}. سجّل الدخول لتظهر في لوحة الصدارة.`; return; }
    const pid = META.pid, item = { p_puzzle: pid, p_answers: this.answers(), p_hints: S.hints || 0 };
    const r = await Live.rpc('submit_grid', item);
    const row = r.status === 200 && Array.isArray(r.data) && r.data[0];
    if (!row && !r.status) this.queue(item);   // دون إنترنت: تُرسل حين يعود الاتصال
    if (!META || META.pid !== pid) return;
    $('doneScore').textContent = row ? `نقاطك في لوحة هذه الشبكة ${row.score}، وترتيبك ${row.rank} من ${row.players}.` : !r.status ? `نقاطك ${S.paid || 0}. تُرسل إلى لوحة الصدارة حين يعود الاتصال.` : rpcMsg(r);
  },
  queue(item) { const q = store.get('mh-subq', []).filter(x => x.p_puzzle !== item.p_puzzle); q.push(item); store.set('mh-subq', q.slice(-200)); },
  async flush() {
    if (!Auth.on() || !Auth.sess()) return;
    const q = store.get('mh-subq', []); if (!q.length) return;
    const left = [];
    for (const it of q) { const r = await Live.rpc('submit_grid', it); if (!r.status) left.push(it); }
    store.set('mh-subq', left);
  },
  async week(full) {
    if (!Auth.on()) return null;
    if (Auth.sess()) await Auth.fresh();
    const r = await Auth.req('/rest/v1/rpc/board_week', 'POST', {}, !!Auth.sess());
    return r.status === 200 && Array.isArray(r.data) ? r.data : null;
  },
  async home() {
    const rows = await this.week();
    if (!rows || !rows.length) { $('weekCard').hidden = true; return; }
    const top = rows.slice(0, 3), me = rows.find(x => x.me);
    const show = me && !top.includes(me) ? top.concat([me]) : top;
    $('weekSub').textContent = ' · ' + rows.length + ' لاعب';
    $('weekList').innerHTML = show.map(x => `<li class="${x.me ? 'me' : ''}"><b>${x.rank}. ${esc(x.name)}</b><span class="s">${x.score} نقطة · ${x.grids} شبكة</span></li>`).join('');
    $('weekCard').hidden = false;
  },
  async show(kind, id, title) {
    const fn = kind === 'grid' ? 'board_grid' : kind === 'week' ? 'board_week' : 'board_collection', arg = kind === 'grid' ? { p_puzzle: id } : kind === 'week' ? {} : { p_collection: id };
    $('bTitle').textContent = title; $('bList').innerHTML = '<li class="note">…</li>'; $('bRules').textContent = SCORE_RULES;
    if (!$('dBoard').open) $('dBoard').showModal();
    if (Auth.sess()) await Auth.fresh();
    const r = await Auth.req('/rest/v1/rpc/' + fn, 'POST', arg, !!Auth.sess());
    const rows = r.status === 200 && Array.isArray(r.data) ? r.data : null;
    $('bList').innerHTML = !rows ? `<li class="note">${esc(rpcMsg(r))}</li>` : !rows.length ? '<li class="note">لا أحد بعد. كن الأول!</li>'
      : rows.map(x => `<li class="${x.me ? 'me' : ''}"><b>${x.rank}. ${esc(x.name)}</b><span class="s">${x.score} نقطة${kind === 'grid' ? ' · ' + fmtTime(x.seconds) : ' · ' + x.grids + ' شبكة'}</span></li>`).join('');
    if (kind === 'week') $('bRules').textContent = 'مجموع نقاطك في كل الشبكات التي حللتها هذا الأسبوع، ويبدأ الأسبوع يوم الإثنين. ' + SCORE_RULES;
  },
};
$('dBGrid').onclick = () => Board.show('grid', META.pid, 'لوحة صدارة: ' + (META.kind === 'daily' ? dailyName(META.date) : P.title || META.pid));
$('gBoard').onclick = () => Board.show('coll', curGroup.id, 'لوحة صدارة: ' + curGroup.title);
$('bClose').onclick = () => $('dBoard').close();
$('weekCard').onclick = () => Board.show('week', null, 'صدارة الأسبوع');

// ---------------- شبكة المدرّس ----------------
// يكتب المدرّس أبياتاً ويختار من كل بيت كلمة، فتُبنى منها شبكة تتقاطع كلماتها حيث أمكن.
// تبقى الشبكة خاصة به وبتلامذته عبر رمز، ولا تدخل المجموعات العامة إلا باقتراح يوافق عليه صاحب التطبيق.
const TAR = /[\u064B-\u0652\u0670\u0640]/g, PUNC = /[،؛.!؟?:"«»()\[\]{}…,]/g;
const T = {
  rows: store.get('mh-tdraft', null) || { title: '', text: '', pick: {}, poet: {} },
  built: null,
  save() { store.set('mh-tdraft', this.rows); },
  // سطر لكل بيت: الصدر * العجز | الشاعر
  parse(text) {
    return text.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 40).map(l => {
      let [v, poet] = l.split('|'); poet = (poet || '').trim();
      v = v.replace(PUNC, ' ').replace(/\s*(\*|\t|\s{3,}|-{2,})\s*/, ' * ').replace(/\*(?=.*\*)/g, ' ').replace(/\s+/g, ' ').trim();
      if (!v.includes(' * ')) v = v.replace(/^(.*?\S)\s*$/, '$1');
      return { v, poet };
    });
  },
  toks: v => v.split(' '),
  okTok: t => AR.test(t.replace(TAR, '')),
  defPick(v) { // أطول كلمة صالحة في العجز، ثم في البيت كله
    const t = this.toks(v), star = t.indexOf('*'); let best = -1, bl = 0;
    t.forEach((x, i) => { const L = x.replace(TAR, '').length; if (x !== '*' && this.okTok(x) && L <= 8 && (L > bl || (L === bl && i > star))) { best = i; bl = L; } });
    return best;
  },
  render() {
    const R = this.rows, V = this.parse(R.text);
    $('tTitle').value = R.title; if ($('tText').value !== R.text) $('tText').value = R.text;
    $('tVerses').innerHTML = V.length ? V.map((x, i) => {
      const t = this.toks(x.v); let p = R.pick[x.v]; if (!(p >= 0 && p < t.length && this.okTok(t[p]))) p = this.defPick(x.v);
      return `<li><div class="tv">${t.map((w, j) => w === '*' ? '<span class="tsep">*</span>' : `<button type="button" class="tw${j === p ? ' on' : ''}" data-i="${i}" data-j="${j}"${this.okTok(w) ? '' : ' disabled'}>${esc(w)}</button>`).join(' ')}</div><div class="s">${esc(x.poet || 'دون اسم شاعر')}</div></li>`;
    }).join('') : '<li class="note">اكتب الأبيات أعلاه، بيتاً في كل سطر.</li>';
    $('tVerses').querySelectorAll('.tw').forEach(b => b.onclick = () => { const x = V[+b.dataset.i]; R.pick[x.v] = +b.dataset.j; this.save(); this.render(); });
    $('tCount').textContent = V.length ? `${V.length} بيتاً. الكلمة المظلّلة هي التي تُخفى، والمس غيرها لتغييرها.` : '';
  },
  entries() {
    const V = this.parse(this.rows.text);
    return V.map((x, i) => {
      const t = this.toks(x.v); let p = this.rows.pick[x.v]; if (!(p >= 0 && p < t.length && this.okTok(t[p]))) p = this.defPick(x.v);
      if (p < 0) return null;
      const plain = x.v.replace(TAR, ''), vowelled = plain !== x.v;
      return { answer: t[p].replace(TAR, ''), verse: { id: 't' + i, poet: x.poet || 'بيت من اختيار المدرّس', poet_short: (x.poet || 'المدرّس').split(' ').slice(0, 2).join(' '), text: plain, text_v: vowelled ? x.v : undefined, word_index: p, prefix: '', source: 'من اختيار المدرّس', era: '', theme: '' } };
    }).filter(Boolean);
  },
  // بناء الشبكة: نضع الكلمات الأطول أولاً، وكل كلمة تقطع ما وُضع قبلها إن أمكن، ونجرّب ترتيبات كثيرة ونأخذ أحسنها.
  build(E, tries) {
    const N = 15, best = { placed: [], score: -1 };
    for (let t = 0; t < (tries || 300); t++) {
      const order = E.map((e, i) => i).sort((a, b) => (E[b].answer.length - E[a].answer.length) + (t ? (Math.random() - .5) * 6 : 0));
      const L = {}, C = {}, D = {}, placed = [];
      const at = (r, c) => r + ',' + c;
      const fits = (w, r, c, d) => {
        const n = w.length, dr = d === 'D' ? 1 : 0, dc = d === 'A' ? 1 : 0, cr = r - dr, cc = c - dc, er = r + dr * n, ec = c + dc * n;
        if (cr < 0 || cc < 0 || r + dr * (n - 1) >= N || c + dc * (n - 1) >= N) return -1;
        const ck = at(cr, cc); if (ck in L || (C[ck] || 0) >= 2) return -1;
        if (er < N && ec < N && at(er, ec) in L) return -1;
        let x = 0;
        for (let k = 0; k < n; k++) {
          const q = at(r + dr * k, c + dc * k);
          if (q in C) return -1;
          if (q in L) { if (norm(L[q]) !== norm(w[k]) || (D[q] || '').includes(d)) return -1; x++; }
        }
        return x;
      };
      const put = (e, r, c, d) => {
        const w = e.answer, dr = d === 'D' ? 1 : 0, dc = d === 'A' ? 1 : 0, ck = at(r - dr, c - dc);
        C[ck] = (C[ck] || 0) + 1;
        for (let k = 0; k < w.length; k++) { const q = at(r + dr * k, c + dc * k); L[q] = L[q] || w[k]; D[q] = (D[q] || '') + d; }
        placed.push({ e, r, c, d });
      };
      let bb = null;
      const box = (r, c, d, n) => { const r2 = d === 'D' ? r + n - 1 : r, c2 = d === 'A' ? c + n - 1 : c, r1 = d === 'D' ? r - 1 : r, c1 = d === 'A' ? c - 1 : c;
        return bb ? [Math.min(bb[0], r1), Math.min(bb[1], c1), Math.max(bb[2], r2), Math.max(bb[3], c2)] : [r1, c1, r2, c2]; };
      for (const i of order) {
        const w = E[i].answer; let cand = null;
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const d of ['A', 'D']) {
          const x = fits(w, r, c, d); if (x < 0 || (placed.length && !x && cand && cand.x > 0)) continue;
          const b = box(r, c, d, w.length), area = (b[2] - b[0] + 1) * (b[3] - b[1] + 1);
          const s = (placed.length ? x * 1000 : 0) - area - Math.abs((b[2] - b[0]) - (b[3] - b[1])) * 3 + Math.random();
          if (!cand || s > cand.s) cand = { r, c, d, s, x };
        }
        if (cand && (cand.x > 0 || !placed.length || t > 0)) { put(E[i], cand.r, cand.c, cand.d); bb = box(cand.r, cand.c, cand.d, w.length); }
      }
      const cross = Object.values(D).filter(s => s.length > 1).length;
      const area = bb ? (bb[2] - bb[0] + 1) * (bb[3] - bb[1] + 1) : 0;
      const score = placed.length * 1e6 + cross * 1e3 - area;
      if (score > best.score) Object.assign(best, { placed, score, bb, cross });
    }
    if (!best.placed.length) return null;
    const [r0, c0, r1, c1] = best.bb, Wd = Math.max(3, c1 - c0 + 1), Ht = Math.max(3, r1 - r0 + 1);
    const ws = best.placed.map(p => ({ dir: p.d, row: p.r - r0, col: p.c - c0, answer: p.e.answer, verse: p.e.verse }))
      .sort((a, b) => a.row - b.row || a.col - b.col || (a.dir > b.dir ? 1 : -1));
    let n = 0, last = ''; ws.forEach(w => { const k = w.row + ',' + w.col; if (k !== last) n++; last = k; w.n = n; w.clue = w.dir === 'A' ? [w.row, w.col - 1] : [w.row - 1, w.col]; });
    const left = E.filter(e => !best.placed.some(p => p.e === e)).map(e => e.answer);
    return { p: { format: 2, width: Wd, height: Ht, words: ws, images: [] }, left, cross: best.cross };
  },
  doBuild() {
    const E = this.entries();
    if (E.length < 2) { toast('اكتب بيتين على الأقل.'); return; }
    const b = this.build(E);
    if (!b || !valid(b.p)) { $('tResult').innerHTML = '<p class="note">تعذّر بناء شبكة من هذه الأبيات. جرّب اختيار كلمات أخرى.</p>'; return; }
    b.p.title = (this.rows.title || 'شبكة المدرّس').slice(0, 80); b.p.id = 't-draft';
    this.built = b;
    $('tResult').innerHTML = `<p class="note">شبكة ${b.p.width}×${b.p.height} فيها ${b.p.words.length} كلمة، تتقاطع في ${b.cross} خانة.${b.left.length ? ` لم تتسع لـ: ${b.left.map(esc).join('، ')}. اختر من أبياتها كلمات أخرى أو احذفها.` : ''}</p>
      <div class="btnrow"><button type="button" id="tTry">جرّبها</button><button type="button" class="pri" id="tSave">احفظها وأعطني الرمز</button></div>`;
    $('tTry').onclick = () => startGame({ p: upgrade(JSON.parse(JSON.stringify(b.p))), kind: 'teacher', code: 'draft' });
    $('tSave').onclick = () => this.saveGrid();
  },
  async saveGrid() {
    if (!Auth.on() || !Auth.sess()) { toast('سجّل الدخول من «حسابي» لتحفظ الشبكة.'); return; }
    const p = JSON.parse(JSON.stringify(this.built.p)); delete p.id;
    const r = await Live.rpc('save_teacher_grid', { p_title: p.title, p_puzzle: p });
    if (r.status !== 200 || typeof r.data !== 'string') { toast(rpcMsg(r)); return; }
    this.showCode(r.data, p.title); this.mine();
  },
  link: code => (CFG.site_url || 'https://elhadiq.github.io/Musahhama/') + '?t=' + code,
  showCode(code, title) {
    Live.dlg(`<h2>${esc(title)}</h2><p class="note">أعطِ تلامذتك هذا الرمز، فيفتحونها من «المجموعات ← شبكة من أستاذك». لا يراها غيرهم.</p><div class="lvcode" dir="ltr">${esc(code)}</div><div class="btnrow"><button type="button" class="pri" id="tShare">مشاركة</button><button type="button" id="tCopy">نسخ الرمز</button></div>`);
    const msg = `شبكة «${title}» في الكلمات المسهمة الشعرية.\nرمزها: ${code}\n${this.link(code)}`;
    $('tShare').onclick = () => Host.share(msg); $('tCopy').onclick = () => Host.copy(code).then(x => toast(x.ok ? 'نُسخ الرمز' : 'تعذّر النسخ'));
  },
  async mine() {
    const el = $('tMine'); if (!Auth.on() || !Auth.sess()) { el.innerHTML = '<p class="note">سجّل الدخول من «حسابي» لتحفظ شبكاتك وتعطي تلامذتك رموزها.</p>'; return; }
    if (!(await Auth.fresh())) return;
    const [g, pr] = await Promise.all([Auth.req('/rest/v1/teacher_grids?select=id,code,title,created_at&order=created_at.desc&limit=50', 'GET', null, true), Auth.req('/rest/v1/grid_proposals?select=grid,status', 'GET', null, true)]);
    if (g.status !== 200 || !Array.isArray(g.data)) { el.innerHTML = '<p class="note">تعذّر تحميل شبكاتك الآن.</p>'; return; }
    const ST = { pending: 'مقترحة، بانتظار المراجعة', accepted: 'قُبلت للنشر', rejected: 'لم تُقبل للنشر' }, P2 = {};
    (Array.isArray(pr.data) ? pr.data : []).forEach(x => { P2[x.grid] = x.status; });
    el.innerHTML = g.data.length ? `<ol class="list">${g.data.map(x => `<li><div><b>${esc(x.title)}</b><div class="s"><span dir="ltr">${esc(x.code)}</span>${P2[x.id] ? ' · ' + ST[P2[x.id]] : ''}</div></div><div class="btnrow"><button type="button" data-to="${esc(x.code)}">افتح</button><button type="button" data-tc="${esc(x.code)}" data-tt="${esc(x.title)}">الرمز</button>${P2[x.id] ? '' : `<button type="button" data-tp="${esc(x.id)}">اقترح للنشر</button>`}<button type="button" data-td="${esc(x.id)}">احذف</button></div></li>`).join('')}</ol>` : '<p class="note">لم تحفظ شبكة بعد.</p>';
    el.querySelectorAll('[data-to]').forEach(b => b.onclick = () => this.open(b.dataset.to));
    el.querySelectorAll('[data-tc]').forEach(b => b.onclick = () => this.showCode(b.dataset.tc, b.dataset.tt));
    el.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => this.propose(b.dataset.tp));
    el.querySelectorAll('[data-td]').forEach(b => b.onclick = async () => {
      if (!confirm('تُحذف الشبكة ولا يفتحها تلامذتك بعد الآن. أتحذفها؟')) return;
      const r = await Auth.req('/rest/v1/teacher_grids?id=eq.' + encodeURIComponent(b.dataset.td), 'DELETE', null, true);
      toast(r.status < 300 ? 'حُذفت' : rpcMsg(r)); this.mine();
    });
  },
  propose(id) {
    Live.dlg(`<h2>اقتراح للنشر</h2><p class="note">تُعرض أبيات الشبكة على صاحب التطبيق. إن وافق دخلت أبياتها المجموعات العامة بعد مراجعتها في مصادرها، وتُبنى منها شبكات متقاطعة. تبقى شبكتك عند تلامذتك كما هي.</p><textarea id="tNote" maxlength="500" rows="3" placeholder="ملاحظة اختيارية: مصدر الأبيات، المستوى الدراسي…"></textarea><div class="btnrow"><button type="button" class="pri" id="tSend">أرسل الاقتراح</button></div>`);
    $('tSend').onclick = async () => {
      const r = await Auth.req('/rest/v1/grid_proposals', 'POST', { grid: id, note: $('tNote').value.trim() || null }, true, { Prefer: 'return=minimal' });
      $('dLive').close(); toast(r.status < 300 ? 'أُرسل الاقتراح، وهو بانتظار المراجعة' : rpcMsg(r)); this.mine();
    };
  },
  // التلميذ: يفتح الشبكة بالرمز، وتُحفظ في الجهاز ليلعبها دون اتصال
  async open(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) { toast('الرمز ستة أحرف وأرقام.'); return; }
    let d = store.get('mh-t-' + code, null);
    if (Auth.on()) { const r = await Auth.req('/rest/v1/rpc/get_teacher_grid', 'POST', { p_code: code }, !!Auth.sess()); if (r.status === 200 && r.data && r.data.puzzle) { d = r.data; store.set('mh-t-' + code, d); } else if (r.status === 200) { store.set('mh-t-' + code, null); d = null; } }
    if (!d || !valid(d.puzzle)) { toast(d === null ? 'لا شبكة بهذا الرمز. تأكد منه، أو اتصل بالإنترنت.' : 'تعذّر فتح هذه الشبكة.'); return; }
    const p = upgrade(Object.assign({}, d.puzzle, { id: 't-' + code, title: d.title }));
    startGame({ p, kind: 'teacher', code });
  },
  ask() {
    Live.dlg(`<h2>شبكة من أستاذك</h2><p class="note">اكتب الرمز الذي أعطاك إياه أستاذك.</p><input id="tCode" dir="ltr" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="ABC123"><div class="btnrow"><button type="button" class="pri" id="tGo">افتحها</button></div>`);
    $('tGo').onclick = () => { const c = $('tCode').value; $('dLive').close(); this.open(c); };
  },
  show() {
    show('sTeacher', true); this.render(); this.mine();
  },
};
$('tText').oninput = () => { T.rows.text = $('tText').value; T.save(); clearTimeout(T._t); T._t = setTimeout(() => T.render(), 400); };
$('tTitle').oninput = () => { T.rows.title = $('tTitle').value; T.save(); };
$('tBuild').onclick = () => T.doBuild();
document.querySelectorAll('[data-teacher]').forEach(b => b.onclick = () => T.show());
document.querySelectorAll('[data-tcode]').forEach(b => b.onclick = () => T.ask());

// ---------------- البدء ----------------
let listsReady;
(async function boot() {
  if (native) { try { const st = await Host.settings(); IMG_BASE = st.base || ''; powerSave = !!st.powerSave; applyTheme(); } catch (e) {} }
  else $('dlApp').hidden = false;  // زر تنزيل التطبيق في نسخة المتصفح فقط
  const c = await Host.get('config.json', 'remote'); CFG = c ? c.data : {};
  listsReady = loadLists();
  if (window.matchMedia) try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) {}
  const q = new URLSearchParams(location.search);
  show('sHome', false);
  if (q.get('d') && /^\d{4}-\d\d-\d\d$/.test(q.get('d'))) openDaily(q.get('d'));
  else if (q.get('play') === 'today') openDaily(TODAY);
  const rc = roomCode(q.get('room') ? '?room=' + q.get('room') : '');
  const tc = (q.get('t') || '').toUpperCase();
  if (/^[A-Z0-9]{6}$/.test(tc)) { history.replaceState(null, '', location.pathname); T.open(tc); return; }
  if (rc && Auth.on()) { history.replaceState(null, '', location.pathname); if (Auth.sess()) Live.joinCode(rc); else { toast('سجّل الدخول ثم ادخل الغرفة ' + rc); show('sMe', false); store.set('mh-room', rc); } return; }
  if (Auth.on() && await Auth.fromLink()) { document.querySelector('#tabs [data-tab="sMe"]').click(); const pr = store.get('mh-room', null); if (pr && Auth.sess()) { store.set('mh-room', null); Live.askCode(pr); } return; }
  if (Auth.on() && Auth.sess()) Auth.sync().then(() => { if (current === 'sHome') renderHome(); Board.flush(); });
  window.addEventListener('online', () => { if (Auth.on() && Auth.sess()) { Auth.sync(); Board.flush(); } });
})();
})();
