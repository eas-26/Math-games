/* مشترك بين صفحة الطالبات والألعاب - إعداد معلمة الرياضيات : آلاء الشثري */
(function () {
  'use strict';
  var API = window.MG_API || '';
  var K_NAME = 'mg_name', K_QUEUE = 'mg_queue', K_RES = 'mg_results', K_LOGIN = 'mg_login_at';
  var GAMES = [
    { n: 1, title: 'مغامرة اليرقة', sub: 'القيمة المنزلية حتى ١٠٠ والأنماط' },
    { n: 2, title: 'مغامرة الجمع', sub: 'طرائق الجمع' },
    { n: 3, title: 'مغامرة الطرح', sub: 'طرائق الطرح' },
    { n: 4, title: 'مغامرة البيانات', sub: 'تمثيل البيانات وقراءتها' },
    { n: 5, title: 'مغامرة الجمع الكبير', sub: 'جمع الأعداد المكونة من رقمين' },
    { n: 6, title: 'مغامرة الطرح الكبير', sub: 'طرح الأعداد المكونة من رقمين' }
  ];
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };
  function timeout(ms) {
    if (typeof AbortController === 'undefined') return {};
    var c = new AbortController(); setTimeout(function () { c.abort(); }, ms); return { signal: c.signal };
  }
  function get(params) {
    var q = API + (API.indexOf('?') > -1 ? '&' : '?') + params + '&t=' + Date.now();
    return fetch(q, Object.assign({ cache: 'no-store' }, timeout(9000))).then(function (r) { return r.json(); });
  }
  function post(body) {
    return fetch(API, Object.assign({ method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }, timeout(12000)))
      .then(function (r) { return r.json(); });
  }
  function queue() { try { return JSON.parse(store.get(K_QUEUE) || '[]'); } catch (e) { return []; } }
  function saveQueue(q) { store.set(K_QUEUE, JSON.stringify(q.slice(-50))); }

  var MG = {
    games: GAMES,
    configured: API.indexOf('http') === 0,
    name: function () { return store.get(K_NAME) || ''; },
    setName: function (n) { store.set(K_NAME, n); store.del(K_LOGIN); },
    clearName: function () { store.del(K_NAME); store.del(K_LOGIN); },
    config: function () { return get('action=config'); },
    post: post,
    get: get,
    /* تسجيل الدخول (مرة كل ساعة على نفس الجهاز) */
    login: function (name, force) {
      var last = +store.get(K_LOGIN) || 0;
      if (!force && Date.now() - last < 3600000) return Promise.resolve();
      return post({ action: 'login', name: name }).then(function (r) { if (r && r.ok) store.set(K_LOGIN, String(Date.now())); }).catch(function () {});
    },
    results: function () { try { return JSON.parse(store.get(K_RES) || '{}'); } catch (e) { return {}; } },
    flush: function () {
      var q = queue(); if (!q.length || !MG.configured) return Promise.resolve();
      saveQueue([]);
      return q.reduce(function (p, item) {
        return p.then(function () { return post(item).then(function (r) { if (!r || !r.ok) throw 0; }); }).catch(function () { saveQueue(queue().concat([item])); });
      }, Promise.resolve());
    },
    /* تسجيل نتيجة لعبة كاملة */
    report: function (game, score, correct, total, stars, card) {
      var name = MG.name(); if (!name) return;
      var all = MG.results(), cur = all[game] || { best: 0, stars: 0, plays: 0 };
      cur.plays += 1; if (score > cur.best) cur.best = score; if (stars > cur.stars) cur.stars = stars; all[game] = cur;
      store.set(K_RES, JSON.stringify(all));
      var item = { action: 'result', name: name, game: game, score: score, correct: correct, total: total, stars: stars };
      var line = document.createElement('div'); line.className = 'best'; line.textContent = 'جاري تسجيل نتيجتك ...';
      if (card) card.appendChild(line);
      if (!MG.configured) { line.textContent = ''; return; }
      post(item).then(function (r) {
        if (r && r.ok) line.textContent = 'تم تسجيل نتيجتك يا ' + name; else throw 0;
      }).catch(function () {
        saveQueue(queue().concat([item]));
        line.textContent = 'لم يتصل الإنترنت ، سنسجّل نتيجتك لاحقًا';
      });
    },
    /* حارس صفحة اللعبة: لا اسم ← الرئيسية ، اللعبة مغلقة ← الرئيسية */
    guard: function (n) {
      if (!MG.configured) return;
      if (!MG.name()) { location.replace('../index.html'); return; }
      document.documentElement.style.visibility = 'hidden';
      var show = function () { document.documentElement.style.visibility = ''; };
      MG.config().then(function (c) {
        if (c && c.ok && c.games && c.games[n] && !c.games[n].open) location.replace('../index.html'); else show();
      }).catch(show);
      setTimeout(show, 4000);
      MG.flush();
    },
    when: function (ts) {
      try { return new Date(ts).toLocaleDateString('ar-SA-u-ca-gregory', { weekday: 'long' }); } catch (e) { return ''; }
    }
  };
  window.MG = MG;
})();
