// كلمات مسهمة شعرية — الصيغة 2. يعمل في المتصفح وداخل تطبيق أندرويد (جسر window.Android).
(function () {
'use strict';
const VERSION = '0.2.0';
const $ = id => document.getElementById(id);
const norm = s => (s || '').replace(/[أإآ]/g, 'ا').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const isoLocal = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const TODAY = isoLocal(new Date());
const fmtTime = s => { s = s | 0; const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + pad2(m) : pad2(m)) + ':' + pad2(s % 60); };
const arDate = (iso, o) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('ar-MA', o || { weekday: 'long', day: 'numeric', month: 'long' }); };
const LETTERS = 'ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىي';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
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
} : {
  async get(path) { try { const r = await fetch(path, { cache: 'no-store' }); if (!r.ok) return null; return { data: await r.json(), origin: 'remote' }; } catch (e) { return null; } },
  async http(o) { try { const r = await fetch(o.url, { method: o.method, headers: o.headers, body: o.body }); return { status: r.status, text: await r.text() }; } catch (e) { return { status: 0, text: '' }; } },
};
let IMG_BASE = '', POETS = {}, CFG = {};

// ---------------- التخزين المحلي ----------------
const prefs = Object.assign({ zoom: 1, vib: true, auto: true, theme: '' }, store.get('mh-p', {}));
const savePrefs = () => store.set('mh-p', prefs);
const hist = () => store.get('mh-h', {});
function putHist(e) { const h = hist(); h[e.pid] = Object.assign(h[e.pid] || {}, e); store.set('mh-h', h); }
const stKey = pid => 'mh-s-' + pid;
function applyTheme() { if (prefs.theme) document.documentElement.dataset.theme = prefs.theme; else delete document.documentElement.dataset.theme; }
applyTheme();

function stats() {
  const h = Object.values(hist()), done = h.filter(e => e.done);
  const days = new Set(done.filter(e => e.kind === 'daily').map(e => e.date));
  let streak = 0; const d = new Date();
  if (!days.has(isoLocal(d))) d.setDate(d.getDate() - 1);
  while (days.has(isoLocal(d))) { streak++; d.setDate(d.getDate() - 1); }
  const times = done.map(e => e.t).filter(Boolean);
  return { played: h.length, done: done.length, clean: done.filter(e => !e.hints).length, streak, best: times.length ? Math.min(...times) : 0 };
}

// ---------------- الشبكات ----------------
function upgrade(p) {
  if (p.format === 1) { p = Object.assign({}, p, { format: 2, width: p.size, height: p.size, images: [] }); }
  p.images = p.images || [];
  p.words.forEach(w => { w.verse.poet_short = w.verse.poet_short || w.verse.poet; });
  return p;
}
async function loadDaily(date) {
  let r = await Host.get('puzzles/' + date + '.json', 'cache');
  if (r) return { p: upgrade(r.data), origin: r.origin, kind: 'daily', date };
  const idx = await Host.get('puzzles/index.json', 'remote');
  const all = idx ? idx.data.puzzles.map(x => x.date).sort() : [];
  const past = all.filter(d => d <= date);
  let pick = past[past.length - 1];
  if (!pick && all.length) pick = all[Math.floor(Date.now() / 864e5) % all.length];
  if (!pick) return null;
  r = await Host.get('puzzles/' + pick + '.json', 'cache');
  return r ? { p: upgrade(r.data), origin: 'latest', kind: 'daily', date: pick } : null;
}
async function loadGroupPuzzle(gid, n) {
  const r = await Host.get('puzzles/groups/' + gid + '/' + pad2(n) + '.json', 'cache');
  return r ? { p: upgrade(r.data), origin: r.origin, kind: 'group', group: gid, number: n } : null;
}
let GROUPS = [], INDEX = [];
async function loadLists() {
  const [g, i, pj] = await Promise.all([Host.get('puzzles/groups.json', 'remote'), Host.get('puzzles/index.json', 'remote'), Host.get('poets/poets.json', 'remote')]);
  GROUPS = g ? g.data.groups : []; INDEX = i ? i.data.puzzles.map(x => x.date).sort() : []; POETS = pj ? pj.data : {};
}

// ---------------- بطاقة الشاعر ----------------
const PAL = [['#5b2f7a', '#3b1f4f'], ['#8a2a3f', '#4f1426'], ['#7a5a1c', '#4a360f'], ['#1f5a5a', '#113737'], ['#2f4f7a', '#1b2e4a'], ['#6b3b2a', '#3f2117']];
function poetCard(name) {
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = PAL[h % PAL.length], im = POETS[name];
  const img = im && im.src ? `<img alt="" src="${esc(IMG_BASE + im.src)}" onerror="this.remove()">` : '';
  return `<div class="poetcard" style="--pc1:${a};--pc2:${b}">${esc(name)}${img}</div>`;
}

// ---------------- التنقل ----------------
const SCREENS = ['sHome', 'sGroups', 'sGroup', 'sHistory', 'sMe', 'sGame'];
let current = 'sHome';
function show(id, push) {
  if (current === 'sGame' && id !== 'sGame') leaveGame();
  SCREENS.forEach(s => { $(s).hidden = s !== id; });
  current = id;
  document.body.classList.toggle('playing', id === 'sGame');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === id || (id === 'sGroup' && b.dataset.tab === 'sGroups')));
  if (push) history.pushState({ s: id }, ''); else history.replaceState({ s: id }, '');
  window.scrollTo(0, 0);
  if (id === 'sHome') renderHome(); else if (id === 'sGroups') renderGroups(); else if (id === 'sHistory') renderHistory(); else if (id === 'sMe') renderMe();
}
window.addEventListener('popstate', e => {
  const s = e.state && e.state.s;
  if (current === 'sGame') { show(lastScreen || 'sHome', false); return; }
  if (current === 'sGroup') { show('sGroups', false); return; }
  show(SCREENS.includes(s) && s !== 'sGame' ? s : 'sHome', false);
});
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.tab, false));
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => history.back());
let lastScreen = 'sHome';

// ---------------- الشاشة الرئيسية ----------------
async function renderHome() {
  $('hello').textContent = arDate(TODAY, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const st = stats();
  $('stats').innerHTML = [[st.streak, 'أيام متتالية'], [st.done, 'شبكة محلولة'], [st.clean, 'دون مساعدة']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
  const h = hist(), todayH = Object.values(h).find(e => e.kind === 'daily' && e.date === TODAY);
  const mini = '<div class="mini" aria-hidden="true">' + Array.from({ length: 25 }, (_, i) => `<i class="${[0, 6, 7, 12, 18, 13, 14].includes(i) ? 'f' : i === 3 ? 'r' : ''}"></i>`).join('') + '</div>';
  const btn = todayH && todayH.done ? `حُلّت في ${fmtTime(todayH.t)} ✓ · راجعها` : todayH ? `أكمل (${todayH.pct || 0}٪)` : 'العب شبكة اليوم';
  $('todayCard').innerHTML = `<div><div class="k">${esc(arDate(TODAY))}</div><div class="t">شبكة اليوم</div><div class="v">أبيات جديدة تنتظر كلماتها الناقصة</div></div>${mini}<button id="playToday">${btn}</button>`;
  $('playToday').onclick = () => openDaily(TODAY);
  const open = Object.values(h).filter(e => !e.done && !(e.kind === 'daily' && e.date === TODAY)).sort((a, b) => b.last - a.last).slice(0, 2);
  $('continue').innerHTML = open.length ? '<h2>تابع اللعب</h2><ol class="list">' + open.map(histItem).join('') + '</ol>' : '';
  bindHist($('continue'));
  await listsReady;
  const past = INDEX.filter(d => d < TODAY).slice(-10).reverse();
  $('pastDays').innerHTML = past.length ? past.map(d => { const e = Object.values(h).find(x => x.kind === 'daily' && x.date === d); return `<button class="chip ${e && e.done ? 'done' : ''}" data-d="${d}"><b>${esc(arDate(d, { day: 'numeric' }))}</b><span>${esc(arDate(d, { month: 'short' }))}${e && e.done ? ' ✓' : ''}</span></button>`; }).join('') : '<p class="note">لا أيام سابقة بعد.</p>';
  $('pastDays').querySelectorAll('[data-d]').forEach(b => b.onclick = () => openDaily(b.dataset.d));
  $('homeGroups').innerHTML = GROUPS.slice(0, 4).map(groupCard).join('') || '<p class="note">لا مجموعات بعد.</p>';
  bindGroups($('homeGroups'));
}
function groupDone(gid) { return Object.values(hist()).filter(e => e.group === gid && e.done).length; }
function groupCard(g) {
  const d = groupDone(g.id);
  return `<div class="gcard" data-g="${esc(g.id)}" role="button" tabindex="0"><span class="orn" aria-hidden="true">${esc(g.title.slice(0, 1))}</span><div><b>${esc(g.title)}</b><br><span>${esc(g.subtitle || '')}</span></div><div><span>${d} / ${g.count}</span><div class="bar"><i style="width:${Math.round(100 * d / Math.max(1, g.count))}%"></i></div></div></div>`;
}
function bindGroups(el) { el.querySelectorAll('[data-g]').forEach(c => c.onclick = () => openGroup(c.dataset.g)); }
async function renderGroups() { await listsReady; $('groupList').innerHTML = GROUPS.map(groupCard).join('') || '<p class="note">لا مجموعات بعد.</p>'; bindGroups($('groupList')); }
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
  $('gTiles').innerHTML = Array.from({ length: g.count }, (_, i) => {
    const e = h[g.id + '-' + pad2(i + 1)];
    return `<button class="tile ${e && e.done ? 'done' : e ? 'part' : ''}" data-n="${i + 1}">${i + 1}<span>${e && e.done ? fmtTime(e.t) + ' ✓' : e ? (e.pct || 0) + '٪' : ''}</span></button>`;
  }).join('');
  $('gTiles').querySelectorAll('[data-n]').forEach(b => b.onclick = () => openGroupPuzzle(g.id, +b.dataset.n));
}

// ---------------- السجل ----------------
let hFilter = 'all';
function histItem(e) {
  const where = e.kind === 'daily' ? 'شبكة يوم ' + arDate(e.date) : (e.title || e.pid);
  const sub = e.done ? `<span class="ok">✓ ${fmtTime(e.t)}${e.hints ? ' · ' + e.hints + ' مساعدة' : ''}</span>` : `<span class="s">${e.pct || 0}٪ · ${fmtTime(e.t)}</span>`;
  return `<li data-pid="${esc(e.pid)}"><div><b>${esc(where)}</b><div class="s">آخر لعب: ${esc(new Date(e.last).toLocaleString('ar-MA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</div></div>${sub}<div class="bar"><i style="width:${e.done ? 100 : e.pct || 0}%"></i></div></li>`;
}
function bindHist(el) {
  el.querySelectorAll('li[data-pid]').forEach(li => li.onclick = () => {
    const e = hist()[li.dataset.pid]; if (!e) return;
    if (e.kind === 'daily') openDaily(e.date); else openGroupPuzzle(e.group, e.number);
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
  ['١', 'أول شبكة', s => s.done >= 1], ['١٠', 'عشر شبكات', s => s.done >= 10], ['٥٠', 'خمسون شبكة', s => s.done >= 50],
  ['✦', 'حلّ دون مساعدة', s => s.clean >= 1], ['٣', 'ثلاثة أيام متتالية', s => s.streak >= 3], ['٧', 'أسبوع كامل', s => s.streak >= 7],
  ['⏱', 'أقل من 5 دقائق', s => s.best && s.best < 300], ['▦', 'مجموعة كاملة', () => GROUPS.some(g => groupDone(g.id) >= g.count)],
];
function renderMe() {
  const s = stats();
  $('meStats').innerHTML = [[s.done, 'محلولة'], [s.streak, 'أيام متتالية'], [s.best ? fmtTime(s.best) : '—', 'أفضل وقت']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
  $('badges').innerHTML = BADGES.map(([ic, t, f]) => `<div class="badge ${f(s) ? 'on' : ''}"><b>${ic}</b>${t}</div>`).join('');
  $('sVib').checked = prefs.vib; $('sAuto').checked = prefs.auto; $('sTheme').value = prefs.theme;
  $('ver').textContent = 'الإصدار ' + VERSION + (native ? ' · تطبيق أندرويد' : ' · نسخة المتصفح');
  renderAccount();
  if (native) {
    $('rowNotify').hidden = false; $('rowHour').hidden = false;
    $('sHour').innerHTML = Array.from({ length: 17 }, (_, i) => i + 6).map(h => `<option value="${h}">${pad2(h)}:00</option>`).join('');
    Host.settings().then(st => { $('sNotify').checked = !!st.notify; $('sHour').value = st.hour; $('sNote').textContent = st.note || ''; });
  }
}
$('sVib').onchange = () => { prefs.vib = $('sVib').checked; savePrefs(); };
$('sAuto').onchange = () => { prefs.auto = $('sAuto').checked; savePrefs(); };
$('sTheme').onchange = () => { prefs.theme = $('sTheme').value; savePrefs(); applyTheme(); };
const saveNative = () => Host.saveSettings({ notify: $('sNotify').checked, hour: +$('sHour').value }).then(st => { $('sNote').textContent = st.note || ''; });
$('sNotify').onchange = saveNative; $('sHour').onchange = saveNative;

// ---------------- الحساب والمزامنة (Supabase) ----------------
const Auth = {
  on: () => !!(CFG.supabase_url && CFG.supabase_anon_key),
  sess: () => store.get('mh-auth', null),
  async req(path, method, body, useToken, extra) {
    const s = this.sess();
    const headers = Object.assign({ apikey: CFG.supabase_anon_key, 'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (useToken && s ? s.access_token : CFG.supabase_anon_key) }, extra || {});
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
  async signup(email, password, name) {
    const r = await this.req('/auth/v1/signup', 'POST', { email, password, data: { name } });
    if (r.status >= 400 || !r.data) return { err: errMsg(r) };
    if (this.keep(r.data, name)) { await this.profile(); return { ok: true }; }
    return { info: 'أرسلنا رسالة تأكيد إلى بريدك. افتحها ثم سجّل الدخول.' };
  },
  async login(email, password) {
    const r = await this.req('/auth/v1/token?grant_type=password', 'POST', { email, password });
    if (r.status !== 200 || !this.keep(r.data)) return { err: errMsg(r) };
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
  async board() { const r = await this.req('/rest/v1/rpc/leaderboard', 'POST', {}, true); return r.status === 200 && Array.isArray(r.data) ? r.data : []; },
};
function errMsg(r) {
  const m = r.data && (r.data.msg || r.data.error_description || r.data.message || r.data.error) || '';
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
    if (r.ok) { await Auth.sync(); toast('مرحباً ' + Auth.sess().name); renderMe(); } else $('aMsg').textContent = r.err || r.info;
  };
}

// ---------------- اللعب ----------------
let P = null, META = null, W = [], S = null, letterAt = {}, wordsAt = {}, clueOf = {}, tick = null;
const key = (r, c) => r + '_' + c;
const cellsOf = w => [...w.answer].map((_, k) => w.dir === 'A' ? [w.row, w.col + k] : [w.row + k, w.col]);
const clueCell = w => w.dir === 'A' ? [w.row, w.col - 1] : [w.row - 1, w.col];

async function openDaily(date) { const r = await loadDaily(date); if (!r) { toast('لا توجد شبكة متاحة الآن. تأكد من الاتصال.'); return; } if (r.origin === 'latest' && r.date !== date) toast('شبكة هذا اليوم لم تُنشر بعد، فهذه آخر شبكة منشورة.'); startGame(r); }
async function openGroupPuzzle(gid, n) { const r = await loadGroupPuzzle(gid, n); if (!r) { toast('تعذّر تحميل هذه الشبكة. تأكد من الاتصال.'); return; } startGame(r); }

function startGame(r) {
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
  const old = store.get(stKey(pid), {});
  // إن تغيّرت الشبكة نفسها (أعيد نشرها) نبدأ من جديد بدل حروف لا تناسبها
  S = Object.assign({ v: {}, shown: {}, sel: 0, pos: 0, t: 0, hints: 0, done: false, sig }, old.sig === sig ? old : {});
  if (S.sel >= W.length) S.sel = 0;
  $('pTitle').textContent = r.kind === 'daily' ? 'شبكة ' + arDate(r.date) : P.title || P.id;
  $('pInfo').textContent = W.length + ' بيتاً' + (r.kind === 'group' ? ' · ' + (GROUPS.find(g => g.id === r.group) || {}).title : '');
  buildGrid();
  show('sGame', true);
  layout(); paint(); focusCur();
  touchHist();
  clearInterval(tick);
  tick = setInterval(() => { if (current === 'sGame' && !S.done && !document.hidden) { S.t++; $('timer').textContent = fmtTime(S.t); if (S.t % 5 === 0) save(); } }, 1000);
  $('timer').textContent = fmtTime(S.t);
}
function leaveGame() { clearInterval(tick); if (P) { save(); touchHist(); Auth.on() && Auth.sess() && Auth.sync(); } hidePop(); }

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
      const im = P.images[imgAt[k]], wi = W.findIndex(w => w.n === im.n && w.dir === im.dir);
      h += `<div class="c I" style="grid-row:${r + 1}/span ${im.h};grid-column:${c + 1}/span ${im.w}" data-w="${wi}">${poetCard(im.poet_short)}<span class="ar">${im.dir === 'A' ? '◀' : '▼'}</span></div>`;
    } else if (letterAt[k]) h += `<div class="c L" id="c${k}" data-k="${k}" style="${pos}"></div>`;
    else if (clueOf[k]) {
      const ws = clueOf[k].slice().sort((a, b) => (W[a].dir > W[b].dir ? 1 : -1));
      h += `<div class="c C${ws.length > 1 ? ' two' : ''}" style="${pos}">${ws.map(i => `<div class="q ${W[i].dir}" data-w="${i}"><span class="t">${esc(W[i].verse.poet_short)}</span><span class="ar" aria-hidden="true">${W[i].dir === 'A' ? '◀' : '▼'}</span></div>`).join('')}</div>`;
    } else h += `<div class="c X" style="${pos}" aria-hidden="true"></div>`;
  }
  g.innerHTML = h;
}
function layout() {
  const wrap = $('gridWrap'), avail = wrap.clientWidth - 16 - 2 * (P.width + 1);
  const base = Math.max(34, Math.min(64, Math.floor(avail / P.width)));
  document.documentElement.style.setProperty('--cs', Math.round(base * prefs.zoom) + 'px');
}
window.addEventListener('resize', () => { if (current === 'sGame') layout(); });

function verseHTML(w, fill) {
  const v = w.verse, t = v.text.split(' ');
  const out = t.map((x, i) => i === v.word_index ? esc(v.prefix || '') + `<span class="blank">${fill ? esc(w.answer) : '…'}</span>` : esc(x)).join(' ');
  const parts = out.split(' * ');
  return `<span class="h">${parts[0]}</span><span class="h">${parts[1] || ''}</span>`;
}
const solved = w => w.cells.every(([r, c], k) => norm(S.v[key(r, c)]) === norm(w.answer[k]));
function paint() {
  const w = W[S.sel], mine = new Set(w.cells.map(x => key(...x)));
  const okCells = new Set(); W.forEach(x => { if (solved(x)) x.cells.forEach(c => okCells.add(key(...c))); });
  document.querySelectorAll('#grid .c.L').forEach(e => {
    const k = e.dataset.k; e.textContent = S.v[k] || '';
    e.classList.toggle('on', mine.has(k)); e.classList.remove('cur');
    e.classList.toggle('shown', !!S.shown[k]); e.classList.toggle('ok', okCells.has(k) && !S.shown[k]);
  });
  const cur = $('c' + key(...w.cells[S.pos])); if (cur) cur.classList.add('cur');
  document.querySelectorAll('#grid [data-w]').forEach(e => e.classList.toggle('on', +e.dataset.w === S.sel));
  $('clue').innerHTML = `<div class="pcard">${poetCard(w.verse.poet_short)}</div><div><div class="lab">${w.n} ${w.dir === 'A' ? 'أفقياً ←' : 'عمودياً ↓'} · ${w.answer.length} أحرف</div><div class="verse">${verseHTML(w, solved(w))}</div><div class="poet">${esc(w.verse.poet)}</div></div>`;
}
function save() { if (P) store.set(stKey(META.pid), S); }
function pct() { const ks = Object.keys(letterAt); return Math.round(100 * ks.filter(k => norm(S.v[k]) === norm(letterAt[k])).length / ks.length); }
function touchHist() {
  putHist({ pid: META.pid, kind: META.kind, date: META.date || null, group: META.group || null, number: META.number || null,
    title: META.kind === 'daily' ? 'شبكة اليوم' : P.title, last: Date.now(), pct: pct(), done: S.done, t: S.t, hints: S.hints });
}
function focusCur() { const e = $('c' + key(...W[S.sel].cells[S.pos])); if (e) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function select(i, p) { S.sel = i; S.pos = p || 0; paint(); focusCur(); }
function nextOpen(from) {
  for (let s = 1; s <= W.length; s++) { const i = (from + s) % W.length; if (!solved(W[i])) { const p = W[i].cells.findIndex(([r, c], k) => norm(S.v[key(r, c)]) !== norm(W[i].answer[k])); return [i, Math.max(0, p)]; } }
  return null;
}
function afterChange() {
  const w = W[S.sel];
  if (W.every(solved)) { finish(); return; }
  if (solved(w) && prefs.auto) { const n = nextOpen(S.sel); if (n) { select(n[0], n[1]); save(); return; } }
  paint(); focusCur(); save();
}
function type(ch) {
  if (S.done) { toast('الشبكة محلولة. ارجع لتختار غيرها.'); return; }
  const w = W[S.sel], k = key(...w.cells[S.pos]);
  S.v[k] = ch; delete S.shown[k];
  const e = $('c' + k); e && e.classList.remove('bad', 'good');
  if (prefs.vib && navigator.vibrate) try { navigator.vibrate(8); } catch (x) {}
  if (S.pos < w.cells.length - 1) S.pos++;
  afterChange();
}
function back() {
  if (S.done) return;
  const w = W[S.sel]; let k = key(...w.cells[S.pos]);
  if (!S.v[k] && S.pos > 0) { S.pos--; k = key(...w.cells[S.pos]); }
  delete S.v[k]; delete S.shown[k]; paint(); save();
}
function toggleDir() {
  const here = key(...W[S.sel].cells[S.pos]), other = (wordsAt[here] || []).find(([i]) => i !== S.sel);
  if (other) select(other[0], other[1]);
}
function finish() {
  S.done = true; S.doneAt = Date.now(); save(); touchHist(); paint();
  if (Auth.on() && Auth.sess()) Auth.sync();
  $('doneTxt').textContent = `حللت ${W.length} بيتاً في ${fmtTime(S.t)}` + (S.hints ? ` مستعيناً ${S.hints} مرة.` : ' دون أي مساعدة.');
  $('dNext').textContent = META.kind === 'group' ? 'الشبكة التالية' : 'الرئيسية';
  $('dDone').showModal();
}
$('dNext').onclick = () => {
  $('dDone').close();
  if (META.kind === 'group') { const g = GROUPS.find(x => x.id === META.group); if (g && META.number < g.count) { openGroupPuzzle(g.id, META.number + 1); return; } }
  history.back();
};
$('dStay').onclick = () => { $('dDone').close(); showVerses(); };
function showVerses() {
  $('vList').innerHTML = W.map(w => `<li><b>${w.n} ${w.dir === 'A' ? '←' : '↓'}</b> <span class="verse">${verseHTML(w, S.done || solved(w))}</span><div class="s">${esc(w.verse.poet)}</div><div class="src">${esc(w.verse.source)}</div></li>`).join('');
  $('dVerses').showModal();
}
$('tVerses').onclick = showVerses;
$('dVClose').onclick = () => $('dVerses').close();

$('grid').addEventListener('click', e => {
  const q = e.target.closest('[data-w]');
  if (q) { const i = +q.dataset.w; if (i >= 0) select(i, 0); return; }
  const ce = e.target.closest('.c.L'); if (!ce) return;
  const k = ce.dataset.k, ws = wordsAt[k], cur = key(...W[S.sel].cells[S.pos]);
  if (cur === k && ws.length > 1) { toggleDir(); return; }
  const ch = ws.find(([i]) => i === S.sel) || ws[0]; select(ch[0], ch[1]);
});
$('tCheck').onclick = () => {
  let bad = 0, empty = 0;
  document.querySelectorAll('#grid .c.L').forEach(e => {
    const k = e.dataset.k, v = S.v[k]; e.classList.remove('bad', 'good');
    if (!v) { empty++; return; }
    if (norm(v) === norm(letterAt[k])) e.classList.add('good'); else { e.classList.add('bad'); bad++; }
  });
  toast(bad ? `${bad} من الحروف تحتاج مراجعة، وهي بالأحمر.` : empty ? 'كل ما كتبته صحيح.' : 'كل الحروف صحيحة.');
};
$('tLetter').onclick = () => {
  if (S.done) return;
  const w = W[S.sel]; let p = S.pos;
  if (norm(S.v[key(...w.cells[p])]) === norm(w.answer[p])) { const q = w.cells.findIndex(([r, c], k) => norm(S.v[key(r, c)]) !== norm(w.answer[k])); if (q < 0) return; p = q; }
  const k = key(...w.cells[p]); S.v[k] = w.answer[p]; S.shown[k] = 1; S.hints++; S.pos = Math.min(p + 1, w.cells.length - 1);
  afterChange();
};
$('tWord').onclick = () => {
  if (S.done) return;
  const w = W[S.sel]; let n = 0;
  w.cells.forEach(([r, c], k) => { const kk = key(r, c); if (norm(S.v[kk]) !== norm(w.answer[k])) { S.v[kk] = w.answer[k]; S.shown[kk] = 1; n++; } });
  if (n) S.hints++; afterChange();
};
$('tClear').onclick = () => { if (S.done) return; W[S.sel].cells.forEach(([r, c]) => { const k = key(r, c); if (!S.shown[k]) delete S.v[k]; }); S.pos = 0; paint(); save(); };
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
  if (current !== 'sGame' || !P || document.querySelector('dialog[open]')) return;
  if (e.key === 'Backspace') { e.preventDefault(); back(); }
  else if (e.key === 'Tab') { e.preventDefault(); select((S.sel + (e.shiftKey ? W.length - 1 : 1)) % W.length); }
  else if (e.key === ' ') { e.preventDefault(); toggleDir(); }
  else if (e.key.length === 1 && LETTERS.includes(e.key)) { e.preventDefault(); type(e.key); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && current === 'sGame') { save(); touchHist(); } });

// ---------------- البدء ----------------
let listsReady;
(async function boot() {
  if (native) { try { const st = await Host.settings(); IMG_BASE = st.base || ''; } catch (e) {} }
  else $('dlApp').hidden = false;  // زر تنزيل التطبيق في نسخة المتصفح فقط
  const c = await Host.get('config.json', 'remote'); CFG = c ? c.data : {};
  listsReady = loadLists();
  const q = new URLSearchParams(location.search);
  show('sHome', false);
  if (q.get('d') && /^\d{4}-\d\d-\d\d$/.test(q.get('d'))) openDaily(q.get('d'));
  else if (q.get('play') === 'today') openDaily(TODAY);
  if (Auth.on() && Auth.sess()) Auth.sync().then(() => { if (current === 'sHome') renderHome(); });
})();
})();
