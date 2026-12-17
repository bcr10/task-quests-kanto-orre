(function () {
  'use strict';
  var D = window.PXG;
  var $ = function (id) { return document.getElementById(id); };
  var TASK = {}, QUEST = {};
  D.tasks.forEach(function (t) { TASK[t.id] = t; });
  D.quests.forEach(function (q) { QUEST[q.id] = q; });
  var NAMES = Object.keys(D.idx);

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function slug(s) { return norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  var BYSLUG = {};
  NAMES.forEach(function (n) { BYSLUG[slug(n)] = n; });
  function fx(n) {
    if (!n) return '';
    if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + 'M';
    if (n >= 1e3) return Math.round(n / 1e3) + 'k';
    return String(n);
  }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1]; }
  var I = {
    quest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h10a2 2 0 0 1 2 2v12"/><path d="M6 21a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h10v14a2 2 0 0 0 2 2H6z"/><path d="M8 10h4M8 14h4"/></svg>',
    task: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M9 7h8v8"/></svg>'
  };
  function av(name, size) {
    var img = D.img[name];
    return '<span class="av' + (size ? ' ' + size : '') + '" aria-hidden="true">' + esc(name.replace(/^(Shiny|Nightmare|Galarian|Alolan) /, '').charAt(0)) +
      (img ? '<img src="' + esc(img) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') + '</span>';
  }
  // a sprite that fails to load (blocked or missing) leaves the letter behind
  document.addEventListener('error', function (e) { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
  function plink(n) { return D.idx[n] ? '<button class="plink" data-p="' + esc(n) + '">' + esc(n) + '</button>' : esc(n); }
  function groupsOf(n) {
    var g = {}, order = [];
    (D.idx[n] || []).forEach(function (u) {
      var k = u[0] + u[1];
      if (!g[k]) { g[k] = { k: u[0], id: u[1], acts: [] }; order.push(k); }
      g[k].acts.push([u[2], u[3]]);
    });
    return order.map(function (k) { return g[k]; });
  }
  function counts(n) {
    var c = { q: 0, t: 0, xp: 0 };
    groupsOf(n).forEach(function (g) { if (g.k === 'q') c.q++; else { c.t++; c.xp += TASK[g.id].xp; } });
    return c;
  }
  function countText(c) {
    var a = [];
    if (c.q) a.push(c.q + (c.q > 1 ? ' quests' : ' quest'));
    if (c.t) a.push(c.t + (c.t > 1 ? ' tasks' : ' task'));
    return a.join(' · ');
  }
  var toastT;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 1400);
  }

  // ---------- cards ----------
  function stepHTML(s) {
    var body;
    if (s.ty === 'multiple_kills') {
      body = (s.tot || '') + ' no total entre ' + list(s.t.map(function (x) { return plink(x.n); }));
    } else {
      body = s.t.map(function (x) {
        var name = x.l ? '<a href="' + esc(x.l) + '" target="_blank" rel="noopener">' + esc(x.n) + '</a>' : x.k === 'p' ? plink(x.n) : esc(x.n);
        var q = x.q && x.k !== 'n' ? esc(x.q) + ' ' : '';
        var from = x.from ? ' <span class="ex">(loot de ' + list(x.from.map(plink)) + ')</span>' : '';
        return q + name + from;
      }).join(', ');
    }
    var rw = [];
    if (s.xp) rw.push('<span class="x">+' + fx(s.xp) + ' XP</span>');
    (s.it || []).forEach(function (it) { rw.push('<span>' + esc(it.trim()) + '</span>'); });
    return '<li><span class="a">' + esc(s.a) + '</span> ' + body + (rw.length ? '<div class="rw">' + rw.join('') + '</div>' : '') + '</li>';
  }
  function mineHTML(name, acts) {
    if (!acts) return '';
    return '<div class="mine">' + av(name, 'sm') + '<span><b>' + esc(name) + ':</b> ' +
      acts.map(function (a) { return esc(a[0] + (a[1] ? ' ' + a[1] : '')); }).join(' · ') + '</span></div>';
  }
  function head(kind, title, loc, xp) {
    return '<div class="ch"><span class="badge">' + I[kind] + '</span><div><h3>' + esc(title) + '</h3>' +
      (loc ? '<div class="loc">' + I.pin + '<span>' + esc(loc) + '</span></div>' : '') + '</div>' + xp + '</div>';
  }
  function taskCard(t, name, acts) {
    var meta = [];
    if (t.lv) meta.push('<span class="pill">Nível ' + t.lv + '</span>');
    if (t.vip) meta.push('<span class="pill vip">VIP</span>');
    if (t.xy) meta.push('<button class="copy" data-xy="' + esc(t.xy) + '" title="Copiar coordenada">' + I.copy + esc(t.xy) + '</button>');
    var loc = t.c && t.c !== t.r ? t.c + ', ' + t.r : t.r;
    return '<article class="card t">' + head('task', t.n, loc, t.xp ? '<span class="xp">' + fx(t.xp) + ' XP</span>' : '<span class="xp none">sem XP</span>') +
      (meta.length ? '<div class="meta">' + meta.join('') + '</div>' : '') + mineHTML(name, acts) +
      '<ol class="steps">' + t.s.map(stepHTML).join('') + '</ol>' +
      (t.ex ? '<p class="ex">' + esc(t.ex) + '</p>' : '') + '</article>';
  }
  function questCard(q, name, acts) {
    var meta = ['<span class="pill">' + (q.lv ? 'Nível ' + q.lv : 'Qualquer nível') + '</span>'];
    if (q.vip) meta.push('<span class="pill vip">VIP</span>');
    var others = (q.p || []).filter(function (p) { return p !== name; });
    var rw = q.rw.length > 150 ? q.rw.slice(0, 147).replace(/[ ,]+[^ ,]*$/, '') + '…' : q.rw;
    var xp = q.xp ? q.xp.replace(/\s*(de\s*)?(exp|experi[eê]ncia)\.?$/i, '') : '';
    return '<article class="card q">' + head('quest', q.n, q.r.join(' · '), xp ? '<span class="xp">' + esc(xp) + ' XP</span>' : '') +
      '<div class="meta">' + meta.join('') + '</div>' + mineHTML(name, acts) +
      (rw ? '<p class="desc"><b>Recompensas:</b> ' + esc(rw) + '</p>' : '') +
      (others.length ? '<div class="also"><div class="also-h">' + (name ? 'Também pede' : 'Pokémon pedidos') + ' <i>' + others.length + '</i></div><div class="pks">' +
        others.map(function (p) { return '<button class="pk" data-p="' + esc(p) + '">' + av(p, 'sm') + esc(p) + '</button>'; }).join('') +
        '</div><button class="tog" hidden><span>Ver tudo</span>' + I.chev + '</button></div>' : '') +
      '<a class="wiki" href="' + esc(q.l) + '" target="_blank" rel="noopener">Abrir na wiki ' + I.out + '</a></article>';
  }

  function fitAlso(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('.also'), function (el) {
      if (el.classList.contains('open')) return;
      var pks = el.querySelector('.pks');
      el.querySelector('.tog').hidden = pks.scrollHeight <= pks.clientHeight + 2;
    });
  }
  var fitT;
  window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(function () { fitAlso(); }, 150); });

  // ---------- search tab ----------
  var input = $('poke'), sug = $('sug'), active = -1, shown = [];
  function suggest() {
    var v = norm(input.value.trim());
    if (!v) { closeSug(); return; }
    var a = [], b = [];
    NAMES.forEach(function (n) { var k = norm(n); if (k.indexOf(v) === 0) a.push(n); else if (k.indexOf(v) > 0) b.push(n); });
    shown = a.concat(b).slice(0, 8);
    active = shown.length ? 0 : -1;
    sug.innerHTML = shown.length ? shown.map(function (n, i) {
      return '<li role="option" id="o' + i + '" data-p="' + esc(n) + '" aria-selected="' + (i === active) + '">' + av(n) + '<b>' + esc(n) + '</b><small>' + countText(counts(n)) + '</small></li>';
    }).join('') : '<li aria-disabled="true">Nenhuma task ou quest pede esse pokémon.</li>';
    sug.hidden = false; input.setAttribute('aria-expanded', 'true');
  }
  function closeSug() { sug.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function mark() {
    Array.prototype.forEach.call(sug.children, function (li, i) { li.setAttribute('aria-selected', i === active); });
    if (active >= 0 && sug.children[active]) { input.setAttribute('aria-activedescendant', 'o' + active); sug.children[active].scrollIntoView({ block: 'nearest' }); }
  }
  function pick(n) { closeSug(); input.blur(); location.hash = 'p-' + slug(n); }
  input.addEventListener('input', suggest);
  input.addEventListener('focus', function () { if (input.value) suggest(); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && shown.length) { active = (active + 1) % shown.length; mark(); e.preventDefault(); }
    else if (e.key === 'ArrowUp' && shown.length) { active = (active - 1 + shown.length) % shown.length; mark(); e.preventDefault(); }
    else if (e.key === 'Enter' && active >= 0 && !sug.hidden) { pick(shown[active]); e.preventDefault(); }
    else if (e.key === 'Escape') closeSug();
  });
  sug.addEventListener('mousedown', function (e) { var li = e.target.closest('li[data-p]'); if (li) { e.preventDefault(); pick(li.getAttribute('data-p')); } });
  document.addEventListener('click', function (e) { if (!e.target.closest('.combo')) closeSug(); });

  // most useful targets: quests weigh double, tasks count when they pay 100k+ XP
  var popular = NAMES.map(function (n) {
    var s = 0;
    groupsOf(n).forEach(function (g) { s += g.k === 'q' ? 2 : (TASK[g.id].xp >= 1e5 ? 1 : 0); });
    return { n: n, s: s };
  }).sort(function (a, b) { return b.s - a.s; }).slice(0, 12);
  $('pop').innerHTML = popular.map(function (p) {
    return '<button class="tile" data-p="' + esc(p.n) + '">' + av(p.n) + '<span><b>' + esc(p.n) + '</b><small>' + countText(counts(p.n)) + '</small></span></button>';
  }).join('');

  function showPokemon(name) {
    input.value = name;
    $('hero').classList.add('compact');
    $('popwrap').hidden = true;
    var gs = groupsOf(name);
    var qs = gs.filter(function (g) { return g.k === 'q'; });
    var ts = gs.filter(function (g) { return g.k === 't'; }).sort(function (a, b) { return TASK[b.id].xp - TASK[a.id].xp; });
    var c = counts(name), n = qs.length + ts.length;
    var h = '<div class="pkhead">' + av(name, 'xl') + '<div><h2>' + esc(name) + '</h2>' +
      '<p>' + (n > 1 ? 'Aceite tudo antes de caçar: o mesmo abate conta para todas as missões abaixo.' : 'Só uma missão pede este pokémon.') + '</p>' +
      '<div class="stats"><div class="stat q"><b>' + c.q + '</b><span>' + (c.q === 1 ? 'quest' : 'quests') + '</span></div>' +
      '<div class="stat t"><b>' + c.t + '</b><span>' + (c.t === 1 ? 'task' : 'tasks') + '</span></div>' +
      (c.xp ? '<div class="stat"><b>' + fx(c.xp) + '</b><span>XP somando as tasks</span></div>' : '') + '</div></div></div>';
    h += '<h3 class="sec">Quests <i>' + qs.length + '</i></h3>' + (qs.length ? '<div class="grid">' + qs.map(function (g) { return questCard(QUEST[g.id], name, g.acts); }).join('') + '</div>'
      : '<p class="empty">Nenhuma quest mapeada pede ' + esc(name) + '.</p>');
    h += '<h3 class="sec">Tasks <i>' + ts.length + '</i></h3>' + (ts.length ? '<div class="grid">' + ts.map(function (g) { return taskCard(TASK[g.id], name, g.acts); }).join('') + '</div>'
      : '<p class="empty">Nenhuma task pede ' + esc(name) + '.</p>');
    $('result').innerHTML = h;
    fitAlso($('result'));
  }
  function clearPokemon() {
    input.value = ''; $('result').innerHTML = '';
    $('hero').classList.remove('compact'); $('popwrap').hidden = false;
  }

  // ---------- region chips ----------
  function chips(el, regs, onPick) {
    var c = {};
    regs.forEach(function (r) { c[r] = (c[r] || 0) + 1; });
    var keys = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; });
    el.innerHTML = '<button data-r="" aria-pressed="true">Todas</button>' + keys.map(function (r) {
      return '<button data-r="' + esc(r) + '" aria-pressed="false">' + esc(r) + '<i>' + c[r] + '</i></button>';
    }).join('');
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      Array.prototype.forEach.call(el.children, function (x) { x.setAttribute('aria-pressed', x === b); });
      onPick(b.getAttribute('data-r'));
    });
  }

  // ---------- tasks tab ----------
  D.tasks.forEach(function (t) {
    t._s = norm([t.n, t.c, t.r].concat(t.s.map(function (s) { return s.t.map(function (x) { return x.n + ' ' + (x.from || []).join(' '); }).join(' '); })).join(' '));
  });
  var tReg = '', tLimit = 48;
  chips($('treg'), D.tasks.map(function (t) { return t.r; }), function (r) { tReg = r; renderTasks(true); });
  function renderTasks(reset) {
    if (reset) tLimit = 48;
    var q = norm($('tq').value.trim()), onlyXp = $('txp').checked, sort = $('tsort').value;
    var arr = D.tasks.filter(function (t) { return (!q || t._s.indexOf(q) > -1) && (!tReg || t.r === tReg) && (!onlyXp || t.xp > 0); });
    arr.sort(sort === 'name' ? function (a, b) { return a.n.localeCompare(b.n); } : sort === 'lv' ? function (a, b) { return a.lv - b.lv || b.xp - a.xp; } : function (a, b) { return b.xp - a.xp; });
    $('tcount').textContent = arr.length + (arr.length === 1 ? ' task encontrada' : ' tasks encontradas');
    $('tgrid').innerHTML = arr.slice(0, tLimit).map(function (t) { return taskCard(t); }).join('');
    $('tmore').hidden = arr.length <= tLimit;
    $('tmore').textContent = 'Mostrar mais (' + (arr.length - tLimit) + ')';
  }
  $('tq').addEventListener('input', function () { renderTasks(true); });
  $('tsort').addEventListener('change', function () { renderTasks(true); });
  $('txp').addEventListener('change', function () { renderTasks(true); });
  $('tmore').addEventListener('click', function () { tLimit += 48; renderTasks(false); });

  // ---------- quests tab ----------
  D.quests.forEach(function (q) { q._s = norm([q.n, q.r.join(' '), q.rw, (q.p || []).join(' ')].join(' ')); });
  var qReg = '';
  chips($('qreg'), [].concat.apply([], D.quests.map(function (q) { return q.r; })), function (r) { qReg = r; renderQuests(); });
  function renderQuests() {
    var q = norm($('qq').value.trim()), sort = $('qsort').value;
    var arr = D.quests.filter(function (x) { return (!q || x._s.indexOf(q) > -1) && (!qReg || x.r.indexOf(qReg) > -1); });
    arr.sort(sort === 'name' ? function (a, b) { return a.n.localeCompare(b.n); } : function (a, b) { return a.lv - b.lv || a.n.localeCompare(b.n); });
    $('qcount').textContent = arr.length + (arr.length === 1 ? ' quest encontrada' : ' quests encontradas');
    $('qgrid').innerHTML = arr.map(function (x) { return questCard(x); }).join('');
    fitAlso($('qgrid'));
  }
  $('qq').addEventListener('input', renderQuests);
  $('qsort').addEventListener('change', renderQuests);

  // ---------- shared clicks ----------
  document.addEventListener('click', function (e) {
    var p = e.target.closest('[data-p]');
    if (p && !p.closest('#sug')) { pick(p.getAttribute('data-p')); window.scrollTo(0, 0); return; }
    var tg = e.target.closest('.tog');
    if (tg) {
      var box = tg.parentNode, open = box.classList.toggle('open');
      tg.querySelector('span').textContent = open ? 'Ver menos' : 'Ver tudo';
      return;
    }
    var b = e.target.closest('.copy');
    if (b) {
      var xy = b.getAttribute('data-xy');
      if (navigator.clipboard) navigator.clipboard.writeText(xy).then(function () { toast('Coordenada copiada: ' + xy); }, function () { toast(xy); });
      else toast(xy);
    }
  });

  // ---------- routing ----------
  var rendered = {};
  function route() {
    var h = location.hash.replace('#', '');
    var tab = h === 'tasks' || h === 'quests' ? h : 'buscar';
    ['buscar', 'tasks', 'quests'].forEach(function (k) {
      $('v-' + k).hidden = k !== tab;
      $('tab-' + k).setAttribute('aria-selected', k === tab);
    });
    if (tab === 'tasks' && !rendered.t) { renderTasks(true); rendered.t = 1; }
    if (tab === 'quests' && !rendered.q) { renderQuests(); rendered.q = 1; }
    if (h.indexOf('p-') === 0 && BYSLUG[h.slice(2)]) showPokemon(BYSLUG[h.slice(2)]);
    else if (tab === 'buscar') clearPokemon();
  }
  window.addEventListener('hashchange', route);
  $('n-tasks').textContent = D.tasks.length;
  $('n-quests').textContent = D.quests.length;
  $('src').textContent = D.src;
  route();
})();
