'use strict';
const CFG = window.EDUNEERS_GRADES_CONFIG;
const $ = (id) => document.getElementById(id);
const SESSION_KEY = 'eduneers_attendance_session';
const CACHE_KEY = 'eduneers_attendance_cache';
let me = null, sessionToken = null, currentGroup = null, groups = [];
let onlineTasks = [], cancelledTasks = [], currentTask = 1;
const log = [];

async function backend(action, payload = {}, idToken = null) {
  const body = { action, ...payload };
  if (idToken) body.idToken = idToken;
  else if (sessionToken) body.sessionToken = sessionToken;
  const res = await fetch(CFG.backendUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  const out = await res.json();
  if (!out.ok) throw new Error(out.message || 'حصل خطأ، جرّب تاني.');
  return out;
}

function saveCache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ me, currentGroup, groups, onlineTasks, cancelledTasks }));
  } catch (e) { /* عادي */ }
}

function renderTasks() {
  const box = $('taskChips'); box.innerHTML = '';
  for (let t = 1; t <= 17; t++) {
    const b = document.createElement('button');
    b.type = 'button';
    const blocked = onlineTasks.includes(t) || cancelledTasks.includes(t);
    b.className = 'chip' + (currentTask === t ? ' active' : '') + (blocked ? ' blocked' : '');
    b.textContent = 'Task ' + t + (cancelledTasks.includes(t) ? ' 🚫 ملغي'
      : onlineTasks.includes(t) ? ' 🌐 أونلاين' : '');
    b.onclick = () => { currentTask = t; renderTasks(); $('studentNumber').focus(); };
    box.appendChild(b);
  }
  $('groupTitle').textContent = currentGroup ? 'Group ' + currentGroup.letter : 'الجروب';
  const sel = $('groupSelect');
  sel.hidden = !(me && ['Owner', 'CO-Founder', 'Team Manager', 'Cadre Manager'].includes(me.role));
  if (!sel.hidden) {
    sel.innerHTML = groups.map((g) =>
      `<option value="${g.letter}" ${currentGroup && g.letter === currentGroup.letter ? 'selected' : ''}>Group ${g.letter}${g.sheetId ? '' : ' (من غير شيت)'}</option>`).join('');
  }
}
$('groupSelect').onchange = () => {
  currentGroup = groups.find((g) => g.letter === $('groupSelect').value) || null;
  saveCache(); renderTasks();
};

function renderLog() {
  $('logList').innerHTML = log.length ? log.map((x) =>
    `<div class="log-row"><span>${x.present ? '✅' : '❌'} ${x.name}</span>
     <span class="code" dir="ltr">${x.code}</span><span>Task ${x.task}</span></div>`).join('')
    : '<p class="hint">لسه ما سجلتش حد.</p>';
}

async function mark(present) {
  const status = $('markStatus');
  const number = $('studentNumber').value.trim();
  status.hidden = false;
  if (!number) { status.textContent = '❗ اكتب رقم الطالب الأول.'; return; }
  status.textContent = '⏳ بنسجل…';
  try {
    const out = await backend('markAttendance', {
      letter: currentGroup ? currentGroup.letter : undefined,
      task: currentTask, number, present,
    });
    log.unshift(out);
    renderLog();
    status.textContent = (present ? '✅ اتسجل حاضر + Attitude 5: ' : '❌ اتسجل غائب + Attitude 0: ') + out.name + ' (' + out.code + ')';
    $('studentNumber').value = '';
    $('studentNumber').focus();
  } catch (e) {
    status.textContent = '❗ ' + e.message;
  }
}
$('presentBtn').onclick = () => mark(true);
$('absentBtn').onclick = () => mark(false);
$('studentNumber').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') mark(true);
});

function enterApp() {
  $('loginView').hidden = true;
  $('appView').hidden = false;
  $('userEmail').textContent = me.name + ' — ' + me.role;
  $('userEmail').hidden = false;
  $('logoutBtn').hidden = false;
  renderTasks();
  $('studentNumber').focus();
}

async function afterLogin(data) {
  me = data.user;
  if (Array.isArray(data.onlineTasks)) onlineTasks = data.onlineTasks;
  if (Array.isArray(data.cancelledTasks)) cancelledTasks = data.cancelledTasks;
  if (['Owner', 'CO-Founder', 'Team Manager', 'Cadre Manager'].includes(me.role)) {
    try {
      groups = (await backend('listGroups')).groups;
      currentGroup = groups.find((g) => g.sheetId) || groups[0] || null;
    } catch (e) { currentGroup = data.group || null; }
  } else {
    currentGroup = data.group || null;
    groups = currentGroup ? [currentGroup] : [];
  }
  saveCache();
  enterApp();
}

$('logoutBtn').onclick = async () => {
  try { await backend('logout'); } catch (e) { /* عادي */ }
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(CACHE_KEY);
  location.reload();
};

function initAuth() {
  if (!window.google || !google.accounts) { setTimeout(initAuth, 300); return; }
  google.accounts.id.initialize({
    client_id: CFG.googleClientId,
    callback: async (resp) => {
      try {
        const data = await backend('login', {}, resp.credential);
        sessionToken = data.sessionToken;
        localStorage.setItem(SESSION_KEY, sessionToken);
        await afterLogin(data);
      } catch (e) {
        $('loginError').textContent = e.message;
        $('loginError').hidden = false;
      }
    },
  });
  google.accounts.id.renderButton($('googleBtn'), { theme: 'outline', size: 'large', text: 'signin_with' });
  const saved = localStorage.getItem(SESSION_KEY);
  const cacheRaw = localStorage.getItem(CACHE_KEY);
  if (saved && cacheRaw) {
    try {
      const cache = JSON.parse(cacheRaw);
      sessionToken = saved;
      me = cache.me; currentGroup = cache.currentGroup; groups = cache.groups || [];
      onlineTasks = cache.onlineTasks || []; cancelledTasks = cache.cancelledTasks || [];
      if (me) {
        enterApp();
        backend('me').then(afterLogin).catch(() => { /* الشبكة واقعة، نفضل داخلين */ });
        return;
      }
    } catch (e) { /* كاش بايظ */ }
  }
}
initAuth();
