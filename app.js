'use strict';
/* 手帳アプリ(試作)。データはこの端末の localStorage だけに保存する。外部には送らない。 */
const KEY = 'techo-v1';
const COLORS = ['#3f6fb0', '#c2703a', '#7a9a6e', '#a0527c', '#b08a2e', '#c24a4a', '#3f8f8f', '#7a6bb0', '#8a7f6e', '#5f7f55'];
const WD = ['日', '月', '火', '水', '木', '金', '土'];
/* 祝日(2026-2027)。年が増えたら追記する */
const HOL = new Set(('2026-01-01 2026-01-12 2026-02-11 2026-02-23 2026-03-20 2026-04-29 2026-05-03 2026-05-04 2026-05-05 2026-05-06 2026-07-20 2026-08-11 2026-09-21 2026-09-22 2026-09-23 2026-10-12 2026-11-03 2026-11-23 ' +
  '2027-01-01 2027-01-11 2027-02-11 2027-02-23 2027-03-21 2027-03-22 2027-04-29 2027-05-03 2027-05-04 2027-05-05 2027-07-19 2027-08-11 2027-09-20 2027-09-23 2027-10-11 2027-11-03 2027-11-23').split(' '));

/* 六曜:旧暦の月の初日(新月の日)と月の番号。2025-12-20〜2028-01-26に対応。範囲外は表示しない
   (月の番号+旧暦の日)÷6 の余り 0=大安 1=赤口 2=先勝 3=友引 4=先負 5=仏滅 */
const LUNAR = [["2025-12-20", 11], ["2026-01-19", 12], ["2026-02-17", 1], ["2026-03-19", 2], ["2026-04-17", 3], ["2026-05-17", 4], ["2026-06-15", 5], ["2026-07-14", 6], ["2026-08-13", 7], ["2026-09-11", 8], ["2026-10-11", 9], ["2026-11-09", 10], ["2026-12-09", 11], ["2027-01-08", 12], ["2027-02-07", 1], ["2027-03-08", 2], ["2027-04-07", 3], ["2027-05-06", 4], ["2027-06-05", 5], ["2027-07-04", 6], ["2027-08-02", 7], ["2027-09-01", 8], ["2027-09-30", 9], ["2027-10-29", 10], ["2027-11-28", 11], ["2027-12-28", 12], ["2028-01-27", 1]];
const ROKUYO = ['大安', '赤口', '先勝', '友引', '先負', '仏滅'];
function rokuyo(key) {
  const t = Date.UTC(...key.split('-').map((v, i) => i === 1 ? v - 1 : +v));
  let hit = null;
  for (const [s, m] of LUNAR) { const u = Date.UTC(...s.split('-').map((v, i) => i === 1 ? v - 1 : +v)); if (u <= t) hit = [u, m]; else break; }
  if (!hit || t > Date.UTC(2028, 1, 24)) return '';
  return ROKUYO[(hit[1] + Math.round((t - hit[0]) / 864e5) + 1) % 6];
}

/* アイコンの候補(自分で絵文字を入力してもよい) */
const ICONS = ['💼', '🏫', '🎒', '🚌', '🏠', '🐕', '🐾', '🏥', '🦷', '💊', '🥊', '🎹', '🏊', '⚽', '📚', '✏️', '🎂', '🍽️', '🛒', '✈️', '👩', '👨', '👧', '👦', '👶', '⭐', '❤️', '🔔'];
const DEFAULT_COLS = ['自分', '習い事', '学校', '下校', '放デイ', '病院', 'パパ休み', '犬'];
let state = load();
const now = new Date();
let cur = { y: now.getFullYear(), m: now.getMonth() };

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.cols) && s.data) return s;
  } catch (e) { /* 壊れていたら初期化 */ }
  return { cols: DEFAULT_COLS.map((n, i) => ({ id: 'c' + (i + 1), name: n, color: COLORS[i % COLORS.length] })), data: {} };
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

const pad = n => String(n).padStart(2, '0');
const ymd = (y, m, d) => y + '-' + pad(m + 1) + '-' + pad(d);
const $ = id => document.getElementById(id);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function entries(key) {
  const d = state.data[key] || {};
  return state.cols.filter(c => d[c.id] && d[c.id].trim()).map(c => ({ col: c, text: d[c.id].trim() }));
}

/* ---- 月間(左ページ) ---- */
function renderMonth() {
  $('title').textContent = cur.y + '年' + (cur.m + 1) + '月';
  const wk = $('week'); wk.textContent = '';
  [1, 2, 3, 4, 5, 6, 0].forEach(i => wk.appendChild(el('div', i === 0 ? 'sun' : i === 6 ? 'sat' : '', WD[i])));
  const grid = $('grid'); grid.textContent = '';
  const first = new Date(cur.y, cur.m, 1);
  const lead = (first.getDay() + 6) % 7; /* 月曜はじまり */
  const days = new Date(cur.y, cur.m + 1, 0).getDate();
  const total = Math.ceil((lead + days) / 7) * 7;
  const todayKey = ymd(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i < total; i++) {
    const dt = new Date(cur.y, cur.m, 1 - lead + i);
    const inMonth = dt.getMonth() === cur.m;
    const key = ymd(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const b = el('button', 'cell');
    if (!inMonth) b.classList.add('out');
    if (dt.getDay() === 0) b.classList.add('sun');
    if (dt.getDay() === 6) b.classList.add('sat');
    if (HOL.has(key)) b.classList.add('hol');
    if (key === todayKey) b.classList.add('today');
    const top = el('span', 'top'); top.appendChild(el('span', 'n', dt.getDate()));
    const rk = rokuyo(key); if (rk) top.appendChild(el('span', 'rk' + (rk === '大安' ? ' good' : ''), rk));
    if (key === todayKey) top.appendChild(el('span', 'tg', '今日')); /* 今日の目印 */
    b.appendChild(top);
    const es = entries(key).filter(x => !x.col.hideMonth);
    es.slice(0, 3).forEach(x => {
      const s = el('span', 'e'); s.style.color = x.col.color;
      if (x.col.icon) s.appendChild(el('span', 'ic', x.col.icon)); /* 折り返しの行は、アイコンの幅だけ右から始まる */
      s.appendChild(el('span', 'tx', x.text)); b.appendChild(s);
    });
    if (es.length > 3) b.appendChild(el('span', 'more', '+' + (es.length - 3)));
    b.addEventListener('click', () => openDay(key));
    grid.appendChild(b);
  }
}

/* ---- 1日1行(右ページ):1列に1人(紙の右ページと同じ) ---- */
function renderList() {
  const ul = $('list'); ul.textContent = '';
  const days = new Date(cur.y, cur.m + 1, 0).getDate();
  const todayKey = ymd(now.getFullYear(), now.getMonth(), now.getDate());
  const cols = state.cols; /* 欄は全部出す。多いときは左右にスライドする */
  ul.style.setProperty('--n', cols.length);
  const head = el('li', 'lhead'); head.appendChild(el('span', 'd'));
  cols.forEach(c => { const h = el('span', 'h', (c.icon ? c.icon + ' ' : '') + c.name); h.style.borderColor = c.color; h.style.color = c.color; head.appendChild(h); });
  ul.appendChild(head);
  for (let d = 1; d <= days; d++) {
    const key = ymd(cur.y, cur.m, d);
    const dt = new Date(cur.y, cur.m, d);
    const li = el('li');
    if (dt.getDay() === 0) li.classList.add('sun');
    if (dt.getDay() === 6) li.classList.add('sat');
    if (HOL.has(key)) li.classList.add('hol');
    if (key === todayKey) { li.classList.add('today'); li.id = 'today-row'; }
    const b = el('button');
    const dd = el('span', 'd'); dd.appendChild(el('span', 'dn', String(d))); dd.appendChild(el('small', 'wd', WD[dt.getDay()]));
    { const rk = rokuyo(key); if (rk) dd.appendChild(el('small', 'rk' + (rk === '大安' ? ' good' : ''), rk)); }
    b.appendChild(dd);
    const dat = state.data[key] || {};
    cols.forEach(c => { const v = (dat[c.id] || '').trim(); const cell = el('span', 'c', v); cell.style.color = v ? c.color : ''; b.appendChild(cell); });
    b.addEventListener('click', () => openDay(key));
    li.appendChild(b); ul.appendChild(li);
  }
}

function render() { renderMonth(); renderList(); }

/* ---- 下からのシート ---- */
function showSheet(title, buildBody) {
  $('sheetTitle').textContent = title;
  const body = $('sheetBody'); body.textContent = '';
  buildBody(body);
  $('sheet').hidden = false;
  body.querySelectorAll('textarea').forEach(x => x._fit && x._fit()); /* 表示してから高さを合わせる */
}
function closeSheet() { $('sheet').hidden = true; render(); }
$('sheetClose').addEventListener('click', closeSheet);
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });

function openDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  showSheet(m + '月' + d + '日(' + WD[dt.getDay()] + ')', body => {
    state.cols.forEach(c => {
      const row = el('div', 'row'); row.style.setProperty('--c', c.color);
      row.appendChild(el('label', null, (c.icon ? c.icon + ' ' : '') + c.name));
      const inp = el('textarea'); inp.rows = 1; inp.enterKeyHint = 'enter';
      inp.value = (state.data[key] && state.data[key][c.id]) || '';
      const fit = () => { inp.style.height = 'auto'; inp.style.height = inp.scrollHeight + 2 + 'px'; };
      inp.addEventListener('input', () => {
        fit();
        if (!state.data[key]) state.data[key] = {};
        state.data[key][c.id] = inp.value;
        if (Object.values(state.data[key]).every(v => !v.trim())) delete state.data[key];
        save();
      });
      inp._fit = fit; row.appendChild(inp); body.appendChild(row);
    });
  });
}

/* 確認は、ボタンをもう一度押す形にする(内蔵ブラウザなどでは confirm / alert が使えないため) */
function twoTap(btn, warn, fn) {
  const orig = btn.textContent; let armed = false, timer = null;
  btn.addEventListener('click', e => {
    e.stopPropagation();
    if (!armed) { armed = true; btn.textContent = warn; btn.classList.add('armed'); timer = setTimeout(() => { armed = false; btn.textContent = orig; btn.classList.remove('armed'); }, 4000); return; }
    clearTimeout(timer); armed = false; btn.textContent = orig; btn.classList.remove('armed'); fn();
  });
}
function notice(msg) { const n = $('sheetBody').querySelector('.msg') || $('sheetBody').appendChild(el('p', 'note msg')); n.textContent = msg; }

/* ---- 設定(記録欄の編集・バックアップ) ---- */
function openSettings() {
  showSheet('設定', body => {
    body.appendChild(el('p', 'note', '記録欄の名前を変えたり、増やしたり、消したりできます。消した欄の入力内容は見えなくなります。'));
    state.cols.forEach((c, idx) => {
      const card = el('div', 'card'); card.style.setProperty('--c', c.color);
      /* 1行目:並べ替え・名前・消す */
      const row = el('div', 'row set');
      const mv = el('span', 'mv');
      [['▲', -1], ['▼', 1]].forEach(([ch, dlt]) => {
        const b = el('button', null, ch); b.disabled = idx + dlt < 0 || idx + dlt >= state.cols.length;
        b.addEventListener('click', () => { const j = idx + dlt; [state.cols[idx], state.cols[j]] = [state.cols[j], state.cols[idx]]; save(); openSettings(); });
        mv.appendChild(b);
      });
      row.appendChild(mv);
      const inp = el('input'); inp.type = 'text'; inp.value = c.name;
      inp.addEventListener('input', () => { c.name = inp.value || ' '; save(); });
      const del = el('button', 'del', '消す');
      twoTap(del, 'もう一度押すと消す', () => { state.cols = state.cols.filter(x => x.id !== c.id); save(); openSettings(); });
      row.appendChild(inp); row.appendChild(del); card.appendChild(row);
      /* 2行目:アイコン・色・月間に出す */
      const r2 = el('div', 'row2');
      const ic = el('input'); ic.type = 'text'; ic.className = 'icon'; ic.maxLength = 4; ic.placeholder = '絵'; ic.value = c.icon || '';
      ic.addEventListener('input', () => { c.icon = ic.value.trim(); save(); });
      const pick = el('button', 'pickbtn', 'アイコンを選ぶ');
      const strip = el('div', 'strip'); strip.hidden = true;
      ICONS.forEach(x => { const b = el('button', null, x); b.addEventListener('click', () => { c.icon = x; ic.value = x; save(); strip.hidden = true; }); strip.appendChild(b); });
      const none = el('button', null, 'なし'); none.addEventListener('click', () => { c.icon = ''; ic.value = ''; save(); strip.hidden = true; }); strip.appendChild(none);
      pick.addEventListener('click', () => { strip.hidden = !strip.hidden; });
      const sw = el('span', 'swatches');
      COLORS.forEach(col => {
        const s = el('button', 'sw' + (col === c.color ? ' on' : '')); s.style.background = col; s.setAttribute('aria-label', '色');
        s.addEventListener('click', () => { c.color = col; save(); openSettings(); });
        sw.appendChild(s);
      });
      const mc = el('label', 'mchk'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !c.hideMonth;
      cb.addEventListener('change', () => { c.hideMonth = !cb.checked; save(); });
      mc.appendChild(cb); mc.appendChild(document.createTextNode('月間にも出す'));
      r2.appendChild(ic); r2.appendChild(pick); r2.appendChild(mc); card.appendChild(r2); card.appendChild(strip); card.appendChild(sw);
      body.appendChild(card);
    });
    const btns = el('div', 'btns');
    const add = el('button', null, '欄を追加');
    add.addEventListener('click', () => {
      const id = 'c' + Date.now();
      state.cols.push({ id, name: '新しい欄', color: COLORS[state.cols.length % COLORS.length] }); save(); openSettings();
    });
    const exp = el('button', null, 'バックアップを保存');
    exp.addEventListener('click', exportData);
    const imp = el('button', null, 'バックアップを読み込む');
    imp.addEventListener('click', () => $('file').click());
    const pc = el('button', null, 'PCから取り込む');
    twoTap(pc, 'もう一度押すと置き換える', () => {
      fetch('transfer.json', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(); return r.json(); })
        .then(s => { if (!s || !Array.isArray(s.cols) || typeof s.data !== 'object') throw new Error(); state = s; save(); closeSheet(); })
        .catch(() => notice('PCから取り込めませんでした(PCの配信が止まっているか、ファイルがありません)'));
    });
    btns.appendChild(add); btns.appendChild(exp); btns.appendChild(imp); btns.appendChild(pc); body.appendChild(btns);
    body.appendChild(el('p', 'note', 'データはこの端末の中だけに保存されます。機種変更やブラウザのデータ削除の前に、バックアップを保存してください。'));
  });
}
const file = el('input'); file.type = 'file'; file.accept = 'application/json'; file.id = 'file'; file.hidden = true;
document.body.appendChild(file);
file.addEventListener('change', () => {
  const f = file.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!s || !Array.isArray(s.cols) || typeof s.data !== 'object') throw new Error('形式が違います');
      /* ファイルを選んだ時点で、置き換えの意思があるものとする */
      state = s; save(); closeSheet();
    } catch (e) { notice('読み込めませんでした:' + e.message); }
  };
  r.readAsText(f); file.value = '';
});
function exportData() {
  const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = 'techo-backup-' + ymd(now.getFullYear(), now.getMonth(), now.getDate()) + '.json';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---- 操作 ---- */
function move(delta) { cur = { y: cur.y, m: cur.m + delta }; const d = new Date(cur.y, cur.m, 1); cur = { y: d.getFullYear(), m: d.getMonth() }; render(); }
$('prev').addEventListener('click', () => move(-1));
$('next').addEventListener('click', () => move(1));
$('today').addEventListener('click', () => { cur = { y: now.getFullYear(), m: now.getMonth() }; render(); scrollToToday(); });
$('gear').addEventListener('click', openSettings);

const pager = $('pager');
function goPage(p) { pager.scrollTo({ left: p * pager.clientWidth, behavior: 'smooth' }); }
$('dots').addEventListener('click', e => { const p = e.target.dataset.p; if (p != null) goPage(Number(p)); });
pager.addEventListener('scroll', () => {
  const p = Math.round(pager.scrollLeft / pager.clientWidth);
  document.querySelectorAll('#dots button').forEach((b, i) => b.classList.toggle('on', i === p));
}, { passive: true });
function scrollToToday() { const r = $('today-row'), pg = $('pageList'); if (r) pg.scrollTop = Math.max(0, r.offsetTop - pg.clientHeight / 2); }

/* パソコン(マウス)でも、つかんで動かせるようにする(スマホの指の操作は、ブラウザ任せ)
   ・1日1行の表:つかんで動かす。端まで動かしたあと、さらに引くと月間(または1日1行)に切り替わる
   ・月間:左へ引くと1日1行に切り替わる */
(function () {
  const pg = $('pageList'); let drag = null, moved = false, startEdge = null;
  const atEdge = dir => dir < 0 ? pg.scrollLeft >= pg.scrollWidth - pg.clientWidth - 1 : pg.scrollLeft <= 1;
  pager.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    drag = { x: e.clientX, y: e.clientY, sl: pg.scrollLeft, st: pg.scrollTop, inList: pg.contains(e.target) };
    moved = false;
    startEdge = { left: atEdge(1), right: atEdge(-1) };
  });
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
    if (moved && drag.inList) { pg.scrollLeft = drag.sl - dx; pg.scrollTop = drag.st - dy; }
  });
  window.addEventListener('pointerup', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const dir = dx < 0 ? -1 : 1; /* -1=左へ引いた=次のページ */
      const canMoveTable = drag.inList && (dir < 0 ? !startEdge.right : !startEdge.left);
      if (!canMoveTable) goPage(dir < 0 ? 1 : 0);
    }
    drag = null;
  });
  pager.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  document.addEventListener('keydown', e => {
    if (!$('sheet').hidden || /INPUT|TEXTAREA/.test((e.target || {}).tagName || '')) return;
    if (e.key === 'ArrowLeft') goPage(0); else if (e.key === 'ArrowRight') goPage(1);
  });
})();

render();
scrollToToday();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
