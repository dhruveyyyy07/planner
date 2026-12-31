window.plannerPush = function (sb, uid) {
  var A = window.WP.app;
  var saved = {}; try { saved = JSON.parse(localStorage.getItem('planner.remind')) || {}; } catch (e) {}
  var p = Object.assign({ water: true, waterEvery: 2, waterFrom: 540, waterTo: 1260, tasks: true, lead: 10, digest: true, nudges: true, morning: 480, evening: 1260 }, saved);
  function hhmm(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
  async function subscription() { var reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); }
  async function call(action) { var r = await sb.functions.invoke('remind', { body: { action: action } }); if (r.error) throw new Error('The reminder service did not answer. Check the "remind" function in Supabase.'); return r.data; }

  window.plannerPushOff = async function () {
    if (!('serviceWorker' in navigator)) return;
    var s = await subscription(); if (!s) return;
    await sb.from('push_subs').delete().eq('endpoint', s.endpoint); await s.unsubscribe();
  };

  function panel() {
    var box = document.createElement('div'); box.id = 'login';
    var check = function (k, t) { return '<label><input type="checkbox" data-k="' + k + '"> ' + t + '</label>'; };
    var time = function (k, t) { return '<label>' + t + ' <input type="time" data-k="' + k + '"></label>'; };
    var pick = function (k, t, o, unit) { return '<label>' + t + ' <select data-k="' + k + '">' + o.map(function (n) { return '<option value="' + n + '">' + n + ' ' + unit + '</option>'; }).join('') + '</select></label>'; };
    box.innerHTML = '<div style="max-height:92vh;overflow:auto"><h2>Reminders</h2>' + check('water', 'Water') + pick('waterEvery', 'Every', [1, 2, 3], 'hours') + time('waterFrom', 'From') + time('waterTo', 'Until') +
      check('tasks', 'Before each task') + pick('lead', 'How early', [0, 10, 30, 60], 'min') + check('digest', 'Morning list of today’s tasks') + check('nudges', 'Top 3 and habit nudges') +
      time('morning', 'Morning') + time('evening', 'Evening') + '<button class="go" data-a="on">Save and turn on</button><button data-a="test">Send a test</button><button data-a="off">Turn off on this device</button><button data-a="close">Close</button><p role="alert"></p></div>';
    document.body.appendChild(box);
    var msg = box.querySelector('p');
    box.querySelectorAll('[data-k]').forEach(function (el) { var v = p[el.dataset.k]; if (el.type === 'checkbox') el.checked = v; else el.value = el.type === 'time' ? hhmm(v) : v; });
    box.addEventListener('click', async function (e) {
      var a = e.target.dataset.a; if (!a) return;
      if (a === 'close') return box.remove();
      try {
        if (!('serviceWorker' in navigator) || !window.PushManager) throw new Error('This browser cannot receive notifications.');
        if (a === 'on') {
          if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications are blocked. Allow them in your browser or phone settings.');
          msg.textContent = 'Please wait';
          box.querySelectorAll('[data-k]').forEach(function (el) { p[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.type === 'time' ? +el.value.slice(0, 2) * 60 + +el.value.slice(3) : +el.value; });
          var reg = await navigator.serviceWorker.ready, s = await reg.pushManager.getSubscription();
          if (!s) {
            var raw = atob((await call('key')).key.replace(/-/g, '+').replace(/_/g, '/'));
            s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, function (c) { return c.charCodeAt(0); }) });
          }
          var res = await sb.from('push_subs').upsert({ endpoint: s.endpoint, user_id: uid, sub: s.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, prefs: p });
          if (res.error) throw new Error(res.error.message);
          localStorage.setItem('planner.remind', JSON.stringify(p));
          msg.textContent = 'Reminders are on for this device.';
        } else if (a === 'test') { msg.textContent = (await call('test')).sent ? 'Test sent.' : 'Turn reminders on first.'; }
        else { await window.plannerPushOff(); msg.textContent = 'Turned off.'; }
      } catch (err) { msg.textContent = err.message; }
    });
  }

  var style = document.createElement('style');
  style.textContent = '#rem{position:fixed;right:4.6rem;top:calc(env(safe-area-inset-top,0px) + .2rem);z-index:40;background:none;border:0;color:#aaa;font-size:.75rem}@media(max-width:760px){#rem{display:none}}#login label{display:flex;justify-content:space-between;align-items:center;gap:.6rem}#login label input,#login label select{padding:.35rem .6rem}';
  document.head.appendChild(style);
  function button(id) { var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Reminders'; if (id) b.id = id; b.onclick = panel; return b; }
  document.body.appendChild(button('rem'));
  var sheet = document.getElementById('msheet');
  if (sheet) {
    var add = function () { if (!sheet.querySelector('[data-rem]')) { var b = button(); b.setAttribute('data-rem', ''); b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg><span>Reminders</span>'; sheet.appendChild(b); } };
    new MutationObserver(add).observe(sheet, { childList: true }); add();
  }
};
