/* ترحيل جلسة قديمة للمفتاح المشترك */
try {
  const olds = ['eduneers_grades_session','eduneers_attendance_session','eduneers_session_token'];
  if (!localStorage.getItem('eduneers_shared_session')) {
    for (const k of olds) {
      const v = localStorage.getItem(k);
      if (v) { localStorage.setItem('eduneers_shared_session', v); break; }
    }
  }
  // مسح المفاتيح القديمة دايماً عشان ما ترجّعش جلسة بعد تسجيل الخروج
  for (const k of olds) localStorage.removeItem(k);
} catch (e) {}
/* eduneers_session_migrate */
/* ثيم موحّد + روابط على نفس الاستضافة (audit 2026-12-28):
   على Vercel الروابط تفضل Vercel (جلسة منفصلة لكل دومين)، وعلى GitHub
   تفضل GitHub (جلسة مشتركة نفس الـorigin). نفس التاب دايماً. */
(function () {
  try {
    if (/\.vercel\.app$/.test(location.hostname)) {
      var map = { 'Eduneers-Owner': 'https://eduneers-owner.vercel.app/',
                  'Eduneers-Grades': 'https://eduneers-grades.vercel.app/',
                  'Eduneers-Attendance': 'https://eduneers-attendance.vercel.app/' };
      document.querySelectorAll('a[href*="eng-minahanna.github.io/Eduneers-"]').forEach(function (a) {
        for (var k in map) if (a.href.indexOf('/' + k + '/') !== -1) {
          a.href = map[k] + (a.hash || ''); break;
        }
      });
    }
  } catch (e) {}
})();
function eduneersTheme() {
  try {
    return localStorage.getItem('eduneers_theme') ||
      localStorage.getItem('eduneers_owner_theme') ||
      localStorage.getItem('gk-theme') || null;
  } catch (e) { return null; }
}
function applySharedTheme(theme, save) {
  var dark = theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
  if (document.body) {
    document.body.classList.toggle('dark', dark);
    document.body.classList.toggle('dark-mode', dark);
  }
  var btn = document.getElementById('themeBtn');
  if (btn) btn.textContent = dark ? '☀' : '☾';
  if (save) {
    try {
      localStorage.setItem('eduneers_theme', dark ? 'dark' : 'light');
      localStorage.setItem('eduneers_owner_theme', dark ? 'dark' : 'light');
      localStorage.setItem('gk-theme', dark ? 'dark' : 'light');
    } catch (e) {}
  }
}
function toggleSharedTheme() {
  applySharedTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true);
}

/* روابط القائمة الجانبية حسب الدور والاستضافة (2026-12-30):
   مفيش روابط من الاستضافة التانية أبداً عشان اليوزر ما يتشتتش —
   على GitHub تظهر روابط GitHub بس (قسم الدرجات + الإدارة العليا)
   وقسم Vercel مخفي تماماً، وعلى Vercel يظهر قسم Vercel بس
   (نفس الوجهات حسب الدور) وأقسام GitHub مخفية.
   Cadre = الحضور بس، Coordinator = الدرجات + الحضور، وأدوار الإدارة
   (Owner / CO-Founder / Team Manager / Cadre Manager) = الكل.
   قبل معرفة الدور الأقسام مخفية تماماً، ونفس التاب دايماً (من غير target). */
function applySidebarRole(role) {
  var onVercel = /\.vercel\.app$/.test(location.hostname);
  var admin = ['Owner', 'CO-Founder', 'Team Manager', 'Cadre Manager'].indexOf(role) !== -1;
  var allowed = admin
    ? ['platform', 'dashboard', 'dashboard-react', 'grades', 'attendance', 'owner', 'tools', 'team-manager']
    : role === 'Coordinator' ? ['grades', 'attendance']
    : role === 'Cadre' ? ['attendance'] : [];
  var section = document.getElementById('sideVercelSection');
  if (section) {
    section.hidden = !onVercel || allowed.length === 0;
    section.querySelectorAll('[data-vercel-link]').forEach(function (a) {
      a.hidden = !onVercel || allowed.indexOf(a.getAttribute('data-vercel-link')) === -1;
      try { a.classList.toggle('side-current', new URL(a.href).hostname === location.hostname); } catch (e) {}
    });
  }
  var sideAdmin = document.getElementById('sideAdminSection');
  if (sideAdmin) sideAdmin.hidden = onVercel || !admin;
  var sideGrades = document.getElementById('sideGradesSection');
  if (sideGrades) sideGrades.hidden = onVercel || !(admin || role === 'Coordinator');
  if (role) {
    var sideAttendance = document.getElementById('sideAttendanceSection');
    if (sideAttendance) sideAttendance.hidden = !(admin || role === 'Coordinator' || role === 'Cadre');
  }
}

/* eduneers_sso_click_handoff + central logout/redirect helpers (2026-12-28).
   Cross-site Vercel links get #sso=<session> appended at click time only —
   the token is never written into the DOM href. Same tab always. */
(function () {
  var SIBLINGS = {
    'eduneers-grades.vercel.app': 1, 'eduneers-attendance.vercel.app': 1,
    'eduneers-owner.vercel.app': 1, 'eduneers-dashboard.vercel.app': 1,
    'eduneers-dashboard-react.vercel.app': 1, 'eduneers-tools.vercel.app': 1,
    'team-manager-responsibilities.vercel.app': 1,
    'eduneers-platform-mina-hannas-projects.vercel.app': 1
  };
  function centralBase() {
    return (location.hostname === 'eduneers-grades.vercel.app'
      ? location.origin : 'https://eduneers-grades.vercel.app') + '/sso.html';
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var url;
    try { url = new URL(a.href); } catch (err) { return; }
    if (!SIBLINGS[url.hostname] || url.hostname === location.hostname) return;
    var tok = null;
    try { tok = localStorage.getItem('eduneers_shared_session'); } catch (err) {}
    if (!tok) return;
    e.preventDefault();
    var h = url.hash ? url.hash.slice(1) : '';
    h = h.split('&').filter(function (p) { return p && p.indexOf('sso=') !== 0; }).join('&');
    url.hash = (h ? h + '&' : '') + 'sso=' + encodeURIComponent(tok);
    location.href = url.href;
  }, true);
  window.__eduneersSsoRedirectOnce = function () {
    if (window.__eduneersLoggingOut) return false;
    if (!/\.vercel\.app$/.test(location.hostname)) return false;
    if (/[?&]sso_tried=1(&|$)/.test(location.search)) return false;
    try {
      if (sessionStorage.getItem('eduneers_sso_tried')) return false;
      sessionStorage.setItem('eduneers_sso_tried', '1');
    } catch (e) {}
    var ret = new URL(location.href);
    ret.hash = '';
    ret.searchParams.set('sso_tried', '1');
    location.replace(centralBase() + '?return=' + encodeURIComponent(ret.href));
    return true;
  };
  window.__eduneersCentralLogout = function () {
    if (!/\.vercel\.app$/.test(location.hostname)) return false;
    var ret = location.origin + location.pathname + '?sso_tried=1';
    location.href = centralBase() + '?logout=1&return=' + encodeURIComponent(ret);
    return true;
  };
})();
/* /eduneers_sso_click_handoff */


/* شريط تحميل حقيقي بالحالة لحد ما يظهر تم */
let loadRaf = null, loadPct = 0, loadLast = 0, loadActive = 0, loadGen = 0, loadFailText = null;
function loadFill(p) {
  const f = document.getElementById('loadBarFill');
  if (f) f.style.transform = 'scaleX(' + (p / 100) + ')';
}
function loadStart(text) {
  const bar = document.getElementById('loadBar');
  if (!bar) return;
  loadActive++; loadGen++;
  bar.hidden = false;
  bar.classList.remove('done', 'fail');
  document.getElementById('loadBarText').textContent = '⏳ ' + text;
  loadPct = 8;
  loadFill(loadPct);
  cancelAnimationFrame(loadRaf);
  loadLast = performance.now();
  // requestAnimationFrame-synced (runs at the display refresh rate, e.g.
  // 120Hz where available; no interval, no fps cap). Time-based easing so
  // the speed is identical at 60Hz and 120Hz. Transform only, no layout.
  const step = (now) => {
    const dt = Math.min(100, now - loadLast);
    loadLast = now;
    loadPct = Math.min(90, loadPct + (92 - loadPct) * (1 - Math.pow(0.92, dt / 220)));
    loadFill(loadPct);
    if (loadPct < 90) loadRaf = requestAnimationFrame(step);
  };
  loadRaf = requestAnimationFrame(step);
}
function loadDone(text) {
  const bar = document.getElementById('loadBar');
  if (!bar) return;
  loadActive = Math.max(0, loadActive - 1);
  if (loadActive > 0) return; // لسه في طلبات شغالة، ما نظهرش تم بدري
  if (loadFailText) { const f = loadFailText; loadFailText = null; loadActive = 1; loadFail(f); return; }
  cancelAnimationFrame(loadRaf);
  bar.classList.add('done');
  loadFill(100);
  document.getElementById('loadBarText').textContent = '✅ تم — ' + text;
  const gen = loadGen;
  setTimeout(() => { if (gen === loadGen && loadActive === 0) bar.hidden = true; }, 1800);
}
function loadFail(text) {
  const bar = document.getElementById('loadBar');
  if (!bar) return;
  loadActive = Math.max(0, loadActive - 1);
  if (loadActive > 0) { loadFailText = text; return; }
  cancelAnimationFrame(loadRaf);
  bar.classList.add('fail');
  loadFill(100);
  document.getElementById('loadBarText').textContent = '❗ ' + text;
  const gen = loadGen;
  setTimeout(() => { if (gen === loadGen && loadActive === 0) bar.hidden = true; }, 3500);
}
const LOAD_LABELS = {
  login: 'تسجيل الدخول', me: 'التأكد من حسابك', listUsers: 'تحميل المستخدمين',
  listGroups: 'تحميل الجروبات', myGroup: 'تحميل جروبك', addUser: 'إضافة المستخدم',
  updateUser: 'تعديل المستخدم', setGroupSheet: 'ربط شيت الجروب', setGroupRound: 'تحديد الراوند',
  listStudentFiles: 'تحميل روابط الطلاب', setStudentFile: 'ربط ملف الطالب',
  deleteStudentFile: 'حذف رابط الطالب', setOnlineTasks: 'تحديد المحاضرات الأونلاين',
  setCancelledTasks: 'إلغاء التاسكات', listAudit: 'تحميل سجل التعديلات',
  listNotifications: 'تحميل الإشعارات', markNotificationsRead: 'تأكيد الإشعارات',
  markAttendance: 'تسجيل الحضور والـAttitude', bulkSet: 'تطبيق الدرجة على الكل',
  bulkSetValues: 'حفظ درجات كل الطلاب', postAnnouncement: 'نشر الإعلان',
  listAnnouncements: 'تحميل الإعلانات', logout: 'تسجيل الخروج', attendanceStats: 'تحميل أرقام الحضور',
};
async function backend(action, payload = {}, idToken = null, opts = {}) {
  const label = LOAD_LABELS[action] || action;
  if (!opts.silent) loadStart(label + '…');
  try {
    const out = await backendRaw(action, payload, idToken);
    if (!opts.silent) loadDone(label);
    return out;
  } catch (e) {
    if (!opts.silent) loadFail(label + ': ' + e.message);
    throw e;
  }
}

'use strict';
applySharedTheme(eduneersTheme() || 'dark', false);
document.getElementById('themeBtn').onclick = toggleSharedTheme;
const CFG = window.EDUNEERS_GRADES_CONFIG;
const $ = (id) => document.getElementById(id);
const SESSION_KEY = 'eduneers_shared_session';
const CACHE_KEY = 'eduneers_attendance_cache';
let me = null, sessionToken = null, currentGroup = null, groups = [];
let onlineTasks = [], cancelledTasks = [], currentTask = 1;
const log = [];
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}


async function backendRaw(action, payload = {}, idToken = null) {
  const body = { action, ...payload };
  if (idToken) body.idToken = idToken;
  else if (sessionToken) body.sessionToken = sessionToken;
  let res;
  try {
    res = await fetch(CFG.backendUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    });
  } catch (e) { throw new Error('مش قادر أوصل للـBackend. اتأكد من النت وحاول تاني.'); }
  let out;
  try { out = await res.json(); }
  catch (e) { throw new Error('رد الـBackend مش مفهوم. حاول تاني.'); }
  if (!out.ok) { const err = new Error(out.message || 'حصل خطأ، جرّب تاني.'); err.code = out.error; throw err; }
  return out;
}

function saveCache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ me, currentGroup, groups, onlineTasks, cancelledTasks }));
  } catch (e) { /* عادي */ }
}

function renderTasks() {
  const taskSelect = $('taskSelect');
  taskSelect.innerHTML = Array.from({ length: 17 }, (_, i) => i + 1).map((t) =>
    `<option value="${t}" ${currentTask === t ? 'selected' : ''}>Task ${t}${
      cancelledTasks.includes(t) ? ' 🚫 ملغي' : onlineTasks.includes(t) ? ' 🌐 أونلاين' : ''}</option>`).join('');
  const gb = $('groupBadge'), rb = $('roleBadge');
  gb.hidden = !currentGroup;
  gb.textContent = currentGroup ? 'Group ' + currentGroup.letter : '';
  rb.hidden = !me;
  rb.textContent = me ? me.role + (me.role === 'Cadre Manager' ? ' (متابعة بس)' : '') : '';
  // الـCadre Manager متابعة بس: أزرار التسجيل مقفولة عنده (والسيرفر بيرفض كمان).
  const viewOnly = me && me.role === 'Cadre Manager';
  ['presentBtn', 'absentBtn', 'batchPresentBtn', 'startCamBtn', 'studentNumber', 'batchNumbers']
    .forEach((id) => { if ($(id)) $(id).disabled = !!viewOnly; });
  $('sideRole').textContent = me ? me.role + (currentGroup ? ' · Group ' + currentGroup.letter : '') : '';
  // أقسام القائمة الجانبية + روابط Vercel حسب الدور (الكادر/الكوردينتور/الإدارة)
  applySidebarRole(me ? me.role : null);
  $('welcomeName').textContent = me ? '— ' + me.name : '';
  const sel = $('groupSelect');
  sel.hidden = !(me && ['Owner', 'CO-Founder', 'Team Manager', 'Cadre Manager'].includes(me.role));
  if (!sel.hidden) {
    sel.innerHTML = groups.map((g) =>
      `<option value="${g.letter}" ${currentGroup && g.letter === currentGroup.letter ? 'selected' : ''}>Group ${g.letter}${g.sheetId ? '' : ' (من غير شيت)'}</option>`).join('');
  }
}
$('taskSelect').onchange = () => { currentTask = Number($('taskSelect').value); renderTasks(); loadSheetStats(); __pushAttSel(); };
$('groupSelect').onchange = () => {
  currentGroup = groups.find((g) => g.letter === $('groupSelect').value) || null;
  try { if (currentGroup) localStorage.setItem('eduneers_attendance_group', currentGroup.letter); } catch (e) {}
  saveCache(); renderTasks(); loadSheetStats(); __pushAttSel();
};

let sheetStats = null, sheetStatsKey = null, sheetStatsSeq = 0, sheetStatsLoading = false, sheetStatsError = '';
/* مبدأ المتابعة الأصلي: أرقام وقائمة الحضور من الشيت نفسه للجروب
   والتاسك المختارين (attendanceStats)، وسجل الجلسة احتياطي بس لو
   الشيت ما ردش. فشل مؤقت ما يمسحش أرقام معروضة لنفس الجروب/التاسك. */
async function loadSheetStats() {
  if (!currentGroup) return;
  const key = currentGroup.letter + ':' + currentTask;
  const seq = ++sheetStatsSeq;
  sheetStatsLoading = true; sheetStatsError = '';
  renderLog(); // «جاري التحميل» بدل وميض أصفار لحد ما أرقام الشيت توصل
  try {
    const out = await backendRaw('attendanceStats', { letter: currentGroup.letter, task: currentTask });
    if (seq !== sheetStatsSeq) return; // رد قديم بعد تغيير جروب/تاسك
    sheetStats = out; sheetStatsKey = key;
  } catch (e) {
    if (seq !== sheetStatsSeq) return;
    if (sheetStatsKey !== key) { sheetStats = null; sheetStatsKey = null; }
    // الخطأ يظهر بدل أصفار صامتة: شيت مش مربوط/تاب ناقص/صلاحية.
    sheetStatsError = e.message || 'مش قادر أجيب بيانات الحضور من الشيت.';
  }
  if (seq === sheetStatsSeq) sheetStatsLoading = false;
  renderLog();
}
function renderLog() {
  if (!currentGroup && me) {
    $('kpiGrid').innerHTML = '<p class="hint">❗ مش مسند ليك جروب في المنظومة، فمفيش حضور يظهر أو يتسجل. كلّم المالك يسندك لجروب من داشبورد المالك.</p>';
    $('sessionBar').innerHTML = ''; $('logList').innerHTML = '';
    return;
  }
  if (sheetStatsError && !sheetStats) {
    $('kpiGrid').innerHTML = '<p class="hint">❗ ' + escapeHtml(sheetStatsError) + '</p>';
    $('sessionBar').innerHTML = '';
    $('logList').innerHTML = '<p class="hint">الأرقام مش ظاهرة لأن الشيت ما ردش — دي مش أصفار حقيقية. اتأكد إن شيت الجروب مربوط من داشبورد المالك وإن حساب الباك إند له صلاحية عليه.</p>';
    return;
  }
  const statsKey = currentGroup ? currentGroup.letter + ':' + currentTask : null;
  if (sheetStatsLoading && sheetStatsKey !== statsKey && !log.length) {
    $('kpiGrid').innerHTML = '<p class="hint">جاري تحميل بيانات الحضور…</p>';
    $('sessionBar').innerHTML = '';
    $('logList').innerHTML = '<p class="hint">جاري التحميل…</p>';
    return;
  }
  const present = sheetStats ? sheetStats.present : log.filter((x) => x.present).length;
  const absent = sheetStats ? sheetStats.absent : log.length - present;
  const recorded = sheetStats ? sheetStats.recorded : log.length;
  const pct = recorded ? Math.round(100 * present / recorded) : 0;
  const kpi = (v, label, icon, cls) =>
    `<div class="kpi ${cls}"><span>${label}</span><b>${v}</b><i>${icon}</i></div>`;
  $('kpiGrid').innerHTML =
    kpi(recorded + (sheetStats ? ' / ' + sheetStats.total : ''), 'اتسجل حضوره في Task ' + currentTask, '👥', 'kpi-blue') +
    kpi(present, 'حاضر', '✅', 'kpi-green') +
    kpi(absent, 'غائب', '❌', 'kpi-pink') +
    kpi(pct + '%', 'نسبة الحضور', '📊', 'kpi-cyan');
  $('sessionBar').innerHTML = recorded
    ? `<div class="stacked-bar">
         <div style="width:${pct}%;background:#16a34a"></div>
         <div style="width:${100 - pct}%;background:#ec4899"></div>
       </div>
       <div class="level-legend">
         <span><i style="background:#16a34a"></i>حاضر <b>${present}</b></span>
         <span><i style="background:#ec4899"></i>غائب <b>${absent}</b></span>
       </div>`
    : '<p class="hint">لسه مفيش حضور متسجل في التاسك ده في الشيت.</p>';
  const sheetRows = sheetStats
    ? sheetStats.students.filter((x) => x.attendance !== null).map((x) =>
      `<div class="log-row"><span>${x.attendance > 0 ? '✅' : '❌'} ${escapeHtml(x.name)}</span>
       <span class="code" dir="ltr">${escapeHtml(x.code)}</span><span>Task ${currentTask}</span></div>`).join('')
    : '';
  $('logList').innerHTML = sheetRows ||
    (log.length ? log.map((x) =>
      `<div class="log-row"><span>${x.present ? '✅' : '❌'} ${escapeHtml(x.name)}</span>
       <span class="code" dir="ltr">${escapeHtml(x.code)}</span><span>Task ${x.task}</span></div>`).join('')
      : '<p class="hint">لسه مفيش حضور متسجل في التاسك ده.</p>');
}

/* ===== طابور حضور محلي موثوق (2026-12-30) =====
   الإدخال فوري: الرقم يتحفظ في localStorage ويتشال من الخانة على طول،
   والإرسال للباك إند/الشيت بيتم في الخلفية واحد ورا التاني.
   - مفيش فقد عند التحديث أو قطع النت: الطابور محفوظ وبيكمل لوحده.
   - إعادة محاولة تلقائية بتراجع تدريجي عند فشل الشبكة، وفور رجوع النت.
   - خطأ دائم من السيرفر (رقم غلط/تاسك ملغي...) بيقف في قائمة فاشلة
     ظاهرة بزر إعادة/حذف، وما يعطّلش اللي بعده.
   - تكرار نفس الطالب في نفس التاسك وهو لسه في الطابور: آخر اختيار
     (حاضر/غائب) هو اللي يكسب، من غير ما يتسجل مرتين.
   - الطابور مربوط بصاحبه: ما يتبعتش بجلسة مستخدم تاني. */
const QUEUE_KEY = 'eduneers_attendance_queue_v1';
let attQueue = [];
try { attQueue = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); if (!Array.isArray(attQueue)) attQueue = []; }
catch (e) { attQueue = []; }
let queueSending = false, queueRetryTimer = null, queueBackoff = 3000, queueSentSinceStats = 0;
const queueRecentSent = {}; // letter:task:number -> present (لتنبيه التكرار في نفس الجلسة)
function queueOwner() { return me ? (me.email || me.name || '') : ''; }
function queueSave() {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(attQueue)); } catch (e) {}
}
function queuePending() { return attQueue.filter((x) => x.status === 'pending'); }
function queueFailedItems() { return attQueue.filter((x) => x.status === 'failed'); }
function renderQueue() {
  const card = $('queueCard'); if (!card) return;
  const pend = queuePending(), fail = queueFailedItems();
  card.hidden = attQueue.length === 0;
  if (card.hidden) return;
  const mine = pend.filter((x) => !x.owner || x.owner === queueOwner()).length;
  let txt = '';
  if (pend.length) {
    txt = (queueSending ? '⏳ بيتبعت في الخلفية… ' : '🕐 في الانتظار… ') +
      'لسه ' + pend.length + ' ما اتبعتش' +
      (navigator.onLine === false ? ' (النت قاطع، هيتبعتوا لوحدهم أول ما يرجع)' : '') +
      (mine < pend.length ? ' — منهم ' + (pend.length - mine) + ' بتوع حساب تاني، هيتبعتوا لما يدخل بحسابه' : '') +
      '. كمّل تسجيل عادي، مفيش حاجة هتضيع.';
  }
  if (fail.length) txt += (txt ? ' ' : '') + '❗ ' + fail.length + ' ما اتسجلش (شوف تحت).';
  $('queueStatus').textContent = txt;
  $('queueRetryBtn').hidden = pend.length === 0;
  $('queueFailed').innerHTML = fail.map((x) =>
    '<div class="log-row"><span>❗ رقم ' + escapeHtml(x.number) + ' — Group ' + escapeHtml(x.letter) +
    ' Task ' + x.task + ' ' + (x.present ? 'حاضر' : 'غائب') + ': ' + escapeHtml(x.error || '') + '</span>' +
    '<button class="btn" type="button" data-qretry="' + x.id + '">إعادة</button>' +
    '<button class="btn" type="button" data-qdel="' + x.id + '">حذف</button></div>').join('');
  $('queueFailed').querySelectorAll('[data-qretry]').forEach((b) => {
    b.onclick = () => {
      const it = attQueue.find((x) => x.id === b.dataset.qretry);
      if (it) { it.status = 'pending'; it.error = ''; it.attempts = 0; queueSave(); renderQueue(); processQueue(); }
    };
  });
  $('queueFailed').querySelectorAll('[data-qdel]').forEach((b) => {
    b.onclick = () => {
      attQueue = attQueue.filter((x) => x.id !== b.dataset.qdel);
      queueSave(); renderQueue();
    };
  });
}
function enqueueAttendance(present, number, statusEl) {
  const status = statusEl || $('markStatus');
  status.hidden = false;
  number = String(number == null ? '' : number).trim();
  if (!number) { status.textContent = '❗ اكتب رقم الطالب الأول.'; return null; }
  if (!currentGroup) { status.textContent = '❗ مش مسند ليك جروب، كلّم المالك يسندك لجروب الأول.'; return null; }
  if (!currentGroup.sheetId) { status.textContent = '❗ شيت Group ' + currentGroup.letter + ' لسه مش مربوط، فالحضور مش هيوصل لأي مكان. اربطه من داشبورد المالك الأول.'; return null; }
  if (!/^\d+$/.test(number)) { status.textContent = '❗ اكتب رقم الطالب بس، مثال 1 أو 20.'; return null; }
  if (me && me.role === 'Cadre Manager') { status.textContent = '❗ الـCadre Manager متابعة بس.'; return null; }
  const letter = currentGroup.letter, task = currentTask;
  const dup = attQueue.find((x) => x.status === 'pending' && x.letter === letter &&
    x.task === task && String(x.number) === number);
  if (dup) {
    dup.present = present; dup.ts = Date.now();
    queueSave(); renderQueue();
    status.textContent = '↻ رقم ' + number + ' كان لسه في الطابور، حدّثناه لـ' + (present ? 'حاضر' : 'غائب') + ' — سجّل اللي بعده.';
    return dup;
  }
  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    letter, task, number, present, owner: queueOwner(),
    ts: Date.now(), attempts: 0, status: 'pending', error: '',
  };
  attQueue.push(item);
  queueSave(); renderQueue();
  const already = queueRecentSent[letter + ':' + task + ':' + number];
  status.textContent = '✅ اتحفظ رقم ' + number + ' ' + (present ? 'حاضر' : 'غائب') +
    (already !== undefined ? ' (كان متسجل قبل كده في التاسك ده، هيتأكد تاني)' : '') +
    ' — سجّل اللي بعده على طول.';
  processQueue();
  return item;
}
async function processQueue() {
  if (queueSending || !sessionToken) { renderQueue(); return; }
  const item = attQueue.find((x) => x.status === 'pending' &&
    (!x.owner || !queueOwner() || x.owner === queueOwner()));
  if (!item) { renderQueue(); return; }
  queueSending = true; renderQueue();
  try {
    const out = await backendRaw('markAttendance', {
      letter: item.letter, task: item.task, number: item.number, present: item.present,
    });
    attQueue = attQueue.filter((x) => x.id !== item.id);
    queueRecentSent[item.letter + ':' + item.task + ':' + item.number] = item.present;
    queueBackoff = 3000;
    log.unshift(out);
    queueSave();
    queueSentSinceStats++;
    // حدّث المتابعة من الشيت لما الطابور يفضى أو كل 5، مش مع كل طالب.
    if (queuePending().length === 0 || queueSentSinceStats >= 5) {
      queueSentSinceStats = 0;
      if (currentGroup && item.letter === currentGroup.letter && item.task === currentTask) loadSheetStats();
      else renderLog();
    } else renderLog();
  } catch (e) {
    item.attempts = (item.attempts || 0) + 1;
    if (e && ['unauthorized', 'not_registered', 'disabled'].includes(e.code)) {
      // الجلسة وقعت/الحساب اتوقف: العنصر يفضل في الانتظار ويتبعت بعد
      // دخول صحيح، مش يتحول لفشل دائم محتاج إعادة يدوية.
      item.error = e.message; queueSave(); renderQueue();
      queueSending = false;
      return;
    } else if (e && e.code) {
      // خطأ دائم من السيرفر: يقف ظاهر وما يعطّلش اللي بعده.
      item.status = 'failed'; item.error = e.message;
      queueSave();
    } else {
      // شبكة/رد مش مفهوم: يفضل في الطابور وإعادة بتراجع تدريجي.
      queueSave();
      clearTimeout(queueRetryTimer);
      queueRetryTimer = setTimeout(processQueue, queueBackoff);
      queueBackoff = Math.min(30000, queueBackoff * 2);
      queueSending = false; renderQueue();
      return;
    }
  }
  queueSending = false; renderQueue();
  if (queuePending().length) processQueue();
}
window.addEventListener('online', () => { queueBackoff = 3000; processQueue(); });
setInterval(() => { if (queuePending().length && !queueSending) processQueue(); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) processQueue(); });

async function mark(present, givenNumber, statusEl, opts) {
  const number = givenNumber != null ? String(givenNumber).trim() : $('studentNumber').value.trim();
  const item = enqueueAttendance(present, number, statusEl);
  if (item && givenNumber == null) {
    // الرقم يتشال فوراً والتركيز يرجع للخانة: اللي بعده على طول.
    $('studentNumber').value = '';
    $('studentNumber').focus();
  }
  return item;
}

$('presentBtn').onclick = () => mark(true);
$('absentBtn').onclick = () => mark(false);
$('studentNumber').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') mark(true);
});

/* Android/browser back button: undo the last in-site tap instead of
   leaving the site. Tab changes and the sidebar push a history
   entry; back closes the overlay first, then returns to the previous tab.
   The first entry is seeded with replaceState (and the restored tab
   replaces it), so back at the initial state exits normally — no trap.
   Auth/session/backend are untouched. */
let __backTab = 'scanner';
let __backApplying = false;
function __backState(tab, overlay, sel) { return { eduneersBack: 1, tab: tab, overlay: overlay || null, sel: sel || null }; }
function __backPush(tab, overlay) {
  try {
    const cur = history.state;
    if (cur && cur.eduneersBack && cur.tab === tab && (cur.overlay || null) === (overlay || null)) return;
    history.pushState(__backState(tab, overlay), '', location.href);
  } catch (e) {}
}
function __backReplace(tab, overlay) {
  try { history.replaceState(__backState(tab, overlay), '', location.href); } catch (e) {}
}
function __backTabChange(which, opts) {
  const prev = __backTab;
  __backTab = which;
  if (__backApplying || (opts && opts.fromHistory)) return;
  if (opts && opts.restore) { __backReplace(which, null); return; }
  const cur = history.state;
  const overlayOpen = !!(cur && cur.eduneersBack && cur.overlay);
  if (which !== prev && !overlayOpen) __backPush(which, null);
  else if (overlayOpen) __backReplace(which, null); // choosing from an overlay consumes its entry
}
function __backShowSidebar(open) {
  const sb = document.getElementById('sidebar');
  const ov = document.getElementById('sidebarOverlay');
  if (sb) sb.hidden = !open;
  if (ov) ov.hidden = !open;
}
function __backOpenSidebar() {
  const sb = document.getElementById('sidebar');
  if (!sb || !sb.hidden) return;
  __backShowSidebar(true);
  __backPush(__backTab, 'sidebar');
}
function __backCloseSidebar() {
  const cur = history.state;
  if (cur && cur.eduneersBack && cur.overlay === 'sidebar') history.back();
  else __backShowSidebar(false);
}
window.addEventListener('popstate', (e) => {
  const s = e.state;
  __backApplying = true;
  try {
    if (s && s.eduneersBack) {
      if (s.tab && s.tab !== __backTab) switchView(s.tab, { fromHistory: true });
        if (s.sel) { currentTask = s.sel.task;
          if (s.sel.group) { const g = groups.find((x) => x.letter === s.sel.group);
            if (g) { currentGroup = g; saveCache(); } }
          renderTasks(); loadSheetStats(); }
        if (s.overlay !== 'scanner' && typeof stopScanner === 'function') stopScanner();
      __backShowSidebar(s.overlay === 'sidebar');
    } else {
      __backShowSidebar(false);
    }
  } finally { __backApplying = false; }
});
__backReplace(__backTab, null); // seed initial entry; back here exits the site
function __pushAttSel() {
  try { history.pushState(__backState(__backTab, null,
    { task: currentTask, group: currentGroup ? currentGroup.letter : null }), '', location.href); } catch (e) {}
}
function switchView(view, opts) {
  if (['scanner', 'manual', 'batch', 'dashboard'].indexOf(view) < 0) view = 'scanner';
  __backTabChange(view, opts);
  try { localStorage.setItem('eduneers_attendance_tab', view); } catch (e) {}
  document.querySelectorAll('.view-section').forEach((el) => {
    el.hidden = el.id !== 'view-' + view;
  });
  document.querySelectorAll('.tab-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.view === view);
    el.setAttribute('aria-selected', el.dataset.view === view ? 'true' : 'false');
  });
  $('sidebar').hidden = true;
  $('sidebarOverlay').hidden = true;
  if (view !== 'scanner') stopScanner();
  if (view === 'dashboard') loadSheetStats();
}
document.querySelectorAll('[data-view]').forEach((el) => {
  el.addEventListener('click', (e) => { e.preventDefault(); switchView(el.dataset.view); });
});
setTimeout(() => { const v = localStorage.getItem('eduneers_attendance_tab'); if (v && v !== 'scanner') switchView(v, { restore: true }); }, 800);
$('menuBtn').onclick = __backOpenSidebar;
$('sidebarClose').onclick = __backCloseSidebar;
$('sidebarOverlay').onclick = __backCloseSidebar;

let scanner = null, lastScan = '';
async function stopScanner() {
  if (!scanner) return;
  try { await scanner.stop(); } catch (e) { /* واقفة أصلاً */ }
  scanner = null;
  $('reader').hidden = true;
  $('stopCamBtn').hidden = true;
  $('startCamBtn').hidden = false;
}
$('startCamBtn').onclick = async () => {
  const status = $('scanStatus');
  status.hidden = false;
  if (!window.Html5Qrcode) { status.textContent = '❗ مكتبة المسح ما حملتش، اتأكد من النت وحدّث الصفحة.'; return; }
  try {
    scanner = new Html5Qrcode('reader');
    $('reader').hidden = false;
    $('startCamBtn').hidden = true;
    $('stopCamBtn').hidden = false;
    status.textContent = '📷 وجّه الكاميرا على QR الطالب…';
    __backPush(__backTab, 'scanner');
    await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 240 },
      async (decoded) => {
        if (decoded === lastScan) return;
        lastScan = decoded;
        const m = String(decoded).toUpperCase().match(/^[A-Z](\d+)EDUR\d+$/) ||
          String(decoded).match(/^(\d+)$/);
        if (!m) { status.textContent = '❗ الكود ده مش كود طالب: ' + decoded; return; }
        const out = await mark(true, m[1], status);
        if (!$('continuousScan').checked) await stopScanner();
        else setTimeout(() => { lastScan = ''; }, 900);
        return out;
      }, () => { /* مفيش كود في الفريم */ });
  } catch (e) {
    status.textContent = '❗ مش قادر أفتح الكاميرا. اتأكد إنك سمحت للمتصفح يستخدمها وحاول تاني.';
    await stopScanner();
  }
};
$('stopCamBtn').onclick = () => {
  const cur = history.state;
  if (cur && cur.eduneersBack && cur.overlay === 'scanner') history.back();
  else stopScanner();
};

$('batchPresentBtn').onclick = () => {
  const status = $('batchStatus');
  const numbers = $('batchNumbers').value.split(/[\s,،]+/).map((x) => x.trim()).filter(Boolean)
    .map((raw) => {
      const m = raw.toUpperCase().match(/^(?:[A-Z])?(\d+)(?:EDUR\d*)?$/) ||
        raw.toUpperCase().match(/^(?:[A-Z])?(\d+)ED(?:UR\d*)?$/);
      return m ? m[1] : raw;
    });
  status.hidden = false;
  if (!numbers.length) { status.textContent = '❗ اكتب أرقام الطلاب الأول.'; return; }
  const uniq = [...new Set(numbers)];
  let queued = 0;
  for (const n of uniq) if (enqueueAttendance(true, n, status)) queued++;
  $('batchNumbers').value = '';
  status.textContent = '✅ اتحفظ ' + queued + ' طالب حاضر في الطابور وهيتبعتوا في الخلفية واحد ورا التاني' +
    (uniq.length !== numbers.length ? ' (شيلنا ' + (numbers.length - uniq.length) + ' تكرار)' : '') + '.';
};
$('queueRetryBtn').onclick = () => { queueBackoff = 3000; processQueue(); };

function enterApp() {
  $('loginView').hidden = true;
  $('appView').hidden = false;
  $('appTabs').hidden = false;
  $('userEmail').textContent = me.name + ' — ' + me.role;
  $('userEmail').hidden = false;
  $('logoutBtn').hidden = false;
  renderTasks();
  renderLog();
  renderQueue(); processQueue(); // كمّل أي طابور محفوظ من قبل التحديث/قطع النت
  // لو آخر تاب كان المتابعة واتفتح قبل ما الدخول يكمّل (جروب لسه
  // مش معروف وقتها)، حمّل أرقام الشيت دلوقتي بدل ما تفضل أصفار.
  if (!$('view-dashboard').hidden) loadSheetStats();
  if (!$('view-manual').hidden) $('studentNumber').focus();
}

async function afterLogin(data) {
  me = data.user;
  if (Array.isArray(data.onlineTasks)) onlineTasks = data.onlineTasks;
  if (Array.isArray(data.cancelledTasks)) cancelledTasks = data.cancelledTasks;
  if (['Owner', 'CO-Founder', 'Team Manager', 'Cadre Manager'].includes(me.role)) {
    try {
      groups = (await backend('listGroups', {}, null, { silent: true })).groups;
      currentGroup = groups.find((g) => g.letter === localStorage.getItem('eduneers_attendance_group'))
        || groups.find((g) => g.sheetId) || groups[0] || null;
    } catch (e) { currentGroup = data.group || null; }
  } else {
    currentGroup = data.group || null;
    groups = currentGroup ? [currentGroup] : [];
  }
  saveCache();
  enterApp();
}

$('logoutBtn').onclick = async () => {
  window.__eduneersLoggingOut = true;
  try { await backend('logout'); } catch (e) { /* عادي */ }
  for (const k of [SESSION_KEY, CACHE_KEY, 'eduneers_dashboard_cache', 'eduneers_grades_cache', 'eduneers_id_token_fallback', 'gk-auth'])
    try { localStorage.removeItem(k); } catch (e) {}
  if (!(window.__eduneersCentralLogout && window.__eduneersCentralLogout())) location.reload();
};

let gisInitialized = false;
function initAuth() {
  // استرجاع الجلسة المحفوظة ما يستناش مكتبة جوجل (بطيئة/محجوبة عند
  // بعض الشبكات): المسجل يدخل بجلسته، وزر جوجل يجهز لما المكتبة توصل.
  if (!window.google || !google.accounts) {
    setTimeout(initAuth, 300);
    if (!window.__eduneersAttRestoreTried) {
      window.__eduneersAttRestoreTried = true;
      restoreSavedSession();
    }
    return;
  }
  if (gisInitialized) return;
  gisInitialized = true;
  google.accounts.id.initialize({
    client_id: CFG.googleClientId,
    callback: async (resp) => {
      try {
        const data = await backend('login', {}, resp.credential);
        sessionToken = data.sessionToken;
        localStorage.setItem(SESSION_KEY, sessionToken);
        try { sessionStorage.removeItem('eduneers_sso_tried'); } catch (e) {}
        await afterLogin(data);
      } catch (e) {
        $('loginError').textContent = e.message;
        $('loginError').hidden = false;
      }
    },
  });
  google.accounts.id.renderButton($('googleBtn'), { theme: 'outline', size: 'large', text: 'signin_with' });
  restoreSavedSession();
}
function restoreSavedSession() {
  if (window.__eduneersAttRestored) return;
  window.__eduneersAttRestored = true;
  const saved = localStorage.getItem(SESSION_KEY);
  const cacheRaw = localStorage.getItem(CACHE_KEY);
  if (saved && !cacheRaw) {
    // جلسة جاية من موقع تاني (مالك/درجات): اتحقق منها وادخل على طول
    sessionToken = saved;
    backend('me', {}, null, { silent: true }).then(afterLogin).catch((e) => {
      if (e && ['unauthorized','not_registered','disabled'].includes(e.code)) {
        localStorage.removeItem(SESSION_KEY);
        if (window.__eduneersSsoRedirectOnce) window.__eduneersSsoRedirectOnce();
      } else {
        $('loginError').textContent = e.message; $('loginError').hidden = false;
      }
    });
    return;
  }
  if (saved && cacheRaw) {
    try {
      const cache = JSON.parse(cacheRaw);
      sessionToken = saved;
      me = cache.me; currentGroup = cache.currentGroup; groups = cache.groups || [];
      onlineTasks = cache.onlineTasks || []; cancelledTasks = cache.cancelledTasks || [];
      if (me) {
        enterApp();
        backend('me', {}, null, { silent: true }).then(afterLogin).catch((e) => {
          if (e && ['unauthorized', 'not_registered', 'disabled'].includes(e.code)) {
            // الحساب اتوقف أو اتشال: اخرج فوراً وامسح كل الكاش.
            for (const k of [SESSION_KEY, CACHE_KEY, 'eduneers_dashboard_cache', 'eduneers_grades_cache', 'eduneers_id_token_fallback', 'gk-auth'])
              try { localStorage.removeItem(k); } catch (err) {}
            if (!(window.__eduneersSsoRedirectOnce && window.__eduneersSsoRedirectOnce())) location.reload();
          }
          /* غير كده الشبكة واقعة، نفضل داخلين بالبيانات المحلية */
        });
        return;
      }
    } catch (e) { /* كاش بايظ */ }
  }
}
initAuth();

/* Bootstrap 5 theme sync */
(function () {
  const sync = () => {
    const dark = document.body.classList.contains('dark') ||
      document.body.classList.contains('dark-mode') ||
      document.documentElement.dataset.theme === 'dark';
    document.documentElement.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
  };
  sync();
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();

/* تزامن فوري للدخول والخروج بين المواقع التلاتة */
window.addEventListener('storage', (e) => {
  if (e.key !== 'eduneers_shared_session') return;
  if ((e.oldValue || null) === (e.newValue || null)) return; // مفيش تغيير حقيقي
  if (!e.newValue) {
    // خروج من موقع تاني: امسح الكاش المحلي عشان ما يدخلش ببيانات قديمة
    for (const k of ['eduneers_attendance_cache','eduneers_dashboard_cache','eduneers_grades_cache','eduneers_id_token_fallback','gk-auth'])
      try { localStorage.removeItem(k); } catch (err) {}
  }
  location.reload();
});
/* eduneers_shared_session_sync */
