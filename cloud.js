(async function () {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  var cfg = window.PLANNER_CONFIG, S = window.WP.store, A = window.WP.app;
  if (!window.supabase || cfg.url.indexOf('http') !== 0) { A.toast('Sync is not set up. Changes stay on this device.'); return; }
  var sb = window.supabase.createClient(cfg.url, cfg.key);
  var session = (await sb.auth.getSession()).data.session;
  if (!session) return login();
  var uid = session.user.id;
  // Never show one person's planner to the next person on a shared device.
  var owner = localStorage.getItem('planner.owner');
  if (owner !== uid) {
    if (owner) clearLocal();
    localStorage.setItem('planner.owner', uid);
    if (owner) return location.reload();
  }
  var last = localStorage.getItem('planner.synced') || '', seen = localStorage.getItem('planner.remote') || '', timer = 0, busy = false, again = false;
  function local() { return JSON.stringify(S.get()); }
  function mark(mine, cloud) { last = mine; seen = cloud; localStorage.setItem('planner.synced', mine); localStorage.setItem('planner.remote', cloud); }
  async function sync() {
    if (busy) { again = true; return; }
    busy = true;
    var res = await sb.from('planners').select('data').eq('user_id', uid).maybeSingle();
    if (!res.error) {
      var remote = res.data ? res.data.data : '';
      if (remote && remote !== seen && remote !== local()) {
        var fresh = !S.get().profile.setup;
        S.importText(remote); mark(local(), remote);
        if (fresh) A.begin(); else A.render();
      } else if (S.get().profile.setup && (local() !== last || !remote)) {
        var j = local();
        var up = await sb.from('planners').upsert({ user_id: uid, data: j, updated_at: new Date().toISOString() });
        if (!up.error) mark(j, j); else A.toast('Could not sync. Saved on this device.');
      }
    }
    busy = false;
    if (again) { again = false; sync(); }
  }
  S.on(function () { clearTimeout(timer); timer = setTimeout(sync, 1500); });
  window.addEventListener('online', sync);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(); });
  var out = document.createElement('button'); out.id = 'logout'; out.textContent = 'Log out';
  out.onclick = async function () {
    await sync();
    if (S.get().profile.setup && local() !== last) return A.toast('Not synced yet. Go online before logging out.');
    if (window.plannerPushOff) await window.plannerPushOff();
    await sb.auth.signOut(); clearLocal(); localStorage.removeItem('planner.owner'); location.reload();
  };
  document.body.appendChild(out);
  var script = document.createElement('script'); script.src = 'push.js';
  script.onload = function () { window.plannerPush(sb, uid); };
  document.body.appendChild(script);
  sync();

  function clearLocal() { ['ambitiousPlanner.v2', 'ambitiousPlanner.v2.reminded', 'planner.synced', 'planner.remote'].forEach(function (k) { localStorage.removeItem(k); }); }
  function login() {
    var box = document.createElement('div'); box.id = 'login';
    box.innerHTML = '<div><h1>Planner 2027</h1><input id="lu" placeholder="Username" autocapitalize="none" autocomplete="username"><input id="lp" type="password" placeholder="Password (6+ characters)" autocomplete="current-password"><button class="go" id="li">Log in</button><button id="ls">Create account</button><p id="lm" role="alert"></p></div>';
    document.body.appendChild(box);
    async function go(method) {
      var name = box.querySelector('#lu').value.trim().toLowerCase(), pw = box.querySelector('#lp').value, msg = box.querySelector('#lm');
      if (!/^[a-z0-9_]{3,20}$/.test(name)) { msg.textContent = 'Username: 3 to 20 letters, numbers or _'; return; }
      msg.textContent = 'Please wait';
      var res = await sb.auth[method]({ email: name + '@users.planner.local', password: pw });
      if (res.error) msg.textContent = res.error.message; else location.reload();
    }
    box.querySelector('#li').onclick = function () { go('signInWithPassword'); };
    box.querySelector('#ls').onclick = function () { go('signUp'); };
  }
})();
