/* Daylite Cannabis - site.js. No dependencies. Age gate, live open/closed status and hours arcs (Mount Laurel time),
   header mega menus and drawer, sticky pickup bar, the First Light hero (phase, parallax, sun), card tilt, scroll
   reveals, the scroll-linked scenes and the Inside-the-shop look-around viewer. Everything degrades to a still,
   readable page. */
(function () {
  'use strict';
  var D = document, H = D.documentElement, W = window;
  W.DL = { v: 1 };
  var RM = W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var FINE = W.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var HOURS = [[8,21],[8,22],[8,22],[8,22],[8,22],[8,22],[8,22]]; // Sun..Sat, 24h, America/New_York
  var $ = function (s, c) { return (c || D).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var store = {
    get: function (s, k) { try { return W[s].getItem(k); } catch (e) { return null; } },
    set: function (s, k, v) { try { W[s].setItem(k, v); } catch (e) { /* private mode */ } }
  };

  /* ---------------------------------------------------------------- time in Mount Laurel */
  function ny() {
    var o = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false })
      .formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    return { d: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday], m: (+o.hour % 24) * 60 + +o.minute };
  }
  function fmt(h) { var hh = Math.floor(h), mm = Math.round((h - hh) * 60); return (hh % 12 || 12) + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + (hh < 12 || hh === 24 ? '\u00A0AM' : '\u00A0PM'); }
  function status() {
    var n = ny(), oc = HOURS[n.d], o = oc[0] * 60, c = oc[1] * 60, open = n.m >= o && n.m < c, txt, short;
    if (open) {
      txt = (c - n.m <= 60 ? 'Closing soon · ' : 'Open now · Closes ') + fmt(oc[1]);
      short = 'Open til ' + fmt(oc[1]);
    } else if (n.m < o) {
      txt = 'Closed · Opens today at ' + fmt(oc[0]);
      short = 'Opens ' + fmt(oc[0]);
    } else {
      var nd = (n.d + 1) % 7;
      txt = 'Closed · Opens ' + (nd === 0 ? 'Sunday' : 'tomorrow') + ' at ' + fmt(HOURS[nd][0]);
      short = 'Opens ' + fmt(HOURS[nd][0]);
    }
    return { open: open, txt: txt, short: short, d: n.d, m: n.m, o: o, c: c };
  }
  function paintStatus() {
    var s = status();
    $$('[data-status-text]').forEach(function (el) { el.textContent = s.txt; });
    $$('[data-status-short]').forEach(function (el) { el.textContent = s.short; });
    $$('[data-status], [data-pickbar], [data-arc]').forEach(function (el) { el.setAttribute('data-open', s.open ? 'true' : 'false'); });
    $$('[data-hours-table] tr').forEach(function (tr) { tr.classList.toggle('is-today', +tr.getAttribute('data-day') === s.d); });
    $$('[data-arc]').forEach(function (a) { paintArc(a, s); });
    return s;
  }

  /* ---------------------------------------------------------------- hours arcs: sun on today's path, cursor reads the time */
  var CX = 160, CY = 160, R = 140;
  function arcPoint(p) { var t = Math.PI - p * Math.PI; return { x: CX + R * Math.cos(t), y: CY - R * Math.sin(t) }; }
  function paintArc(a, s) {
    var p = clamp((s.m - s.o) / (s.c - s.o), 0, 1);
    var pt = arcPoint(p);
    var sun = $('[data-arc-sun]', a), done = $('[data-arc-done]', a);
    if (sun) sun.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
    if (done) done.style.setProperty('--arc-off', (1 - p).toFixed(4));
    var op = $('[data-arc-open]', a), cl = $('[data-arc-close]', a);
    if (op) op.textContent = fmt(s.o / 60);
    if (cl) cl.textContent = fmt(s.c / 60);
    a._s = s;
  }
  function bindArc(a) {
    var svg = $('svg', a), cur = $('[data-arc-cursor]', a), tip = $('[data-arc-tip]', a);
    if (!svg || !cur) return;
    function move(e) {
      var r = svg.getBoundingClientRect(), sx = 320 / r.width;
      var x = (e.clientX - r.left) * sx - CX, y = CY - (e.clientY - r.top) * sx;
      var ang = Math.atan2(Math.max(y, 0), x), p = clamp(1 - ang / Math.PI, 0, 1), pt = arcPoint(p);
      cur.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');
      var s = a._s || status(), t = (s.o + p * (s.c - s.o)) / 60;
      if (tip) { tip.textContent = fmt(Math.round(t * 4) / 4); tip.style.left = (pt.x / sx) + 'px'; tip.style.top = (pt.y / sx) + 'px'; }
      a.classList.add('is-tracking');
    }
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerleave', function () { a.classList.remove('is-tracking'); });
  }

  /* ---------------------------------------------------------------- age gate */
  function gate() {
    var g = $('[data-gate]');
    if (!g) return;
    var ok = store.get('localStorage', 'dl-age21');
    function close() {
      g.classList.remove('is-open'); g.hidden = true; H.classList.remove('gate-pending');
      D.removeEventListener('keydown', trap, true);
      var m = $('#main'); if (m) m.focus({ preventScroll: true });
      evalBar(); D.dispatchEvent(new CustomEvent('dl-gate'));
    }
    var fresh = 0; // a double tap on Yes must not press whatever the next step puts in the same spot
    function step(name) {
      fresh = Date.now() + 500;
      $$('[data-gate-step]', g).forEach(function (s) { s.hidden = s.getAttribute('data-gate-step') !== name; });
      var t = $('[data-gate-step="' + name + '"] .gate__title', g); if (t) t.focus();
    }
    function trap(e) {
      if (e.key !== 'Tab') return;
      var f = $$('a[href], button:not([hidden])', g).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && D.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && D.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    if (ok) { g.hidden = true; H.classList.remove('gate-pending'); return; }
    g.hidden = false; g.classList.add('is-open'); H.classList.add('gate-pending');
    D.addEventListener('keydown', trap, true);
    var yes = $('[data-gate-yes]', g); if (yes) setTimeout(function () { yes.focus(); }, 60);
    g.addEventListener('click', function (e) {
      var t = e.target.closest('button, a');
      if (!t) return;
      if (Date.now() < fresh) { e.preventDefault(); return; }
      // someone who followed a link to the shop, or to one spot on a page, already knows where they are going
      if (t.hasAttribute('data-gate-yes')) { store.set('localStorage', 'dl-age21', String(Date.now())); if ($('[data-shop]') || location.hash.length > 1) { close(); answer(); } else step('route'); }
      else if (t.hasAttribute('data-gate-no')) { step('no'); }
      else if (t.hasAttribute('data-gate-close')) { close(); }
      else if (t.tagName === 'A') { store.set('localStorage', 'dl-age21', String(Date.now())); }
    });
  }
  function gateOpen() { var g = $('[data-gate]'); return !!(g && !g.hidden); }

  /* ---------------------------------------------------------------- header: mega menus + drawer */
  function header() {
    var items = $$('.has-mega');
    function shut(except) { items.forEach(function (li) { if (li !== except) { li.classList.remove('is-open'); $('.nav__btn', li).setAttribute('aria-expanded', 'false'); } }); }
    items.forEach(function (li) {
      var b = $('.nav__btn', li), tIn, tOut, byHover = false;
      function open() { shut(li); li.classList.add('is-open'); b.setAttribute('aria-expanded', 'true'); }
      // pointing at a menu opens it, so the click that follows keeps it open; the next click closes it
      b.addEventListener('click', function () { clearTimeout(tIn); if (li.classList.contains('is-open') && !byHover) shut(); else open(); byHover = false; });
      if (FINE) {
        li.addEventListener('mouseenter', function () { clearTimeout(tOut); if (!li.classList.contains('is-open')) tIn = setTimeout(function () { byHover = true; open(); }, 90); });
        li.addEventListener('mouseleave', function () { clearTimeout(tIn); tOut = setTimeout(function () { li.classList.remove('is-open'); b.setAttribute('aria-expanded', 'false'); }, 220); });
      }
      // no next element (a tap on plain text inside the menu) is not leaving it; a click outside is handled below
      li.addEventListener('focusout', function (e) { if (e.relatedTarget && !li.contains(e.relatedTarget)) { li.classList.remove('is-open'); b.setAttribute('aria-expanded', 'false'); } });
    });
    D.addEventListener('click', function (e) { if (!e.target.closest('.has-mega')) shut(); });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var o = $('.has-mega.is-open'); shut(); if (o) $('.nav__btn', o).focus(); closeDrawer(); hideWeek(); } });

    var dr = $('[data-drawer]'), opener = $('[data-drawer-open]');
    function openDrawer() {
      if (!dr) return;
      dr.hidden = false; requestAnimationFrame(function () { dr.classList.add('is-open'); });
      opener.setAttribute('aria-expanded', 'true'); D.body.style.overflow = 'hidden';
      var x = $('[data-drawer-close]', dr); if (x) x.focus();
      evalBar();
    }
    function closeDrawer() {
      if (!dr || dr.hidden) return;
      dr.classList.remove('is-open'); opener.setAttribute('aria-expanded', 'false'); D.body.style.overflow = '';
      setTimeout(function () { dr.hidden = true; evalBar(); }, 320); opener.focus();
    }
    W.DL.closeDrawer = closeDrawer;
    if (opener) opener.addEventListener('click', openDrawer);
    if (dr) {
      dr.addEventListener('click', function (e) { if (e.target === dr || e.target.closest('[data-drawer-close]')) closeDrawer(); });
      dr.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab') return;
        var f = $$('a[href], button', dr), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && D.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && D.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    }
  }
  function closeDrawer() { if (W.DL.closeDrawer) W.DL.closeDrawer(); }
  function drawerOpen() { var d = $('[data-drawer]'); return !!(d && !d.hidden); }

  /* ---------------------------------------------------------------- sticky pickup bar */
  var bar, footerIn = false, typing = false;
  function hideWeek() { var w = $('#pickbar-week'), b = $('[data-hours-pop]'); if (w && !w.hidden) { w.hidden = true; if (b) b.setAttribute('aria-expanded', 'false'); } }
  function evalBar() {
    if (!bar) return;
    var off = store.get('sessionStorage', 'dl-bar-off') === '1';
    var on = !off && !$('[data-shop]') && W.scrollY > W.innerHeight * 0.72 && !footerIn && !typing && !drawerOpen() && !gateOpen();
    bar.classList.toggle('is-on', on);
    bar.setAttribute('aria-hidden', on ? 'false' : 'true');
    $$('a, button', bar).forEach(function (el) { el.tabIndex = on ? 0 : -1; });
    if (!on) hideWeek();
  }
  function pickbar() {
    bar = $('[data-pickbar]');
    if (!bar) return;
    bar.hidden = false;
    var x = $('[data-pickbar-x]', bar), pop = $('[data-hours-pop]', bar), week = $('#pickbar-week');
    if (x) x.addEventListener('click', function () { store.set('sessionStorage', 'dl-bar-off', '1'); evalBar(); });
    if (pop && week) pop.addEventListener('click', function (e) { e.stopPropagation(); week.hidden = !week.hidden; pop.setAttribute('aria-expanded', week.hidden ? 'false' : 'true'); });
    D.addEventListener('click', function (e) { if (!e.target.closest('#pickbar-week')) hideWeek(); });
    var f = $('.ftr');
    if (f && 'IntersectionObserver' in W) new IntersectionObserver(function (en) { footerIn = en[0].isIntersecting; evalBar(); }, { rootMargin: '0px 0px -30% 0px' }).observe(f);
    D.addEventListener('focusin', function (e) { if (e.target.matches('input, textarea, select')) { typing = true; evalBar(); } });
    D.addEventListener('focusout', function (e) { if (e.target.matches('input, textarea, select')) { typing = false; evalBar(); } });
    W.addEventListener('scroll', evalBar, { passive: true });
    W.addEventListener('resize', evalBar);
    evalBar();
  }

  /* ---------------------------------------------------------------- the First Light hero */
  function phaseNow() {
    var o = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: false })
      .formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    var d = new Date(+o.year, +o.month - 1, +o.day), m = (+o.hour % 24) * 60 + +o.minute;
    var rd = Math.PI / 180, lat = 39.934, lng = -74.89, n = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (n - 1);
    var eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
    var dc = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    var ha = Math.acos(Math.cos(90.833 * rd) / (Math.cos(lat * rd) * Math.cos(dc)) - Math.tan(lat * rd) * Math.tan(dc)) / rd;
    var tz = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', timeZoneName: 'short' }).indexOf('EDT') > 0 ? -240 : -300;
    var rise = 720 - 4 * (lng + ha) - eq + tz, set = 720 - 4 * (lng - ha) - eq + tz;
    return m < rise - 40 || m > set + 35 ? 'night' : m < Math.max(rise + 90, 510) ? 'dawn' : m < set - 80 ? 'day' : 'dusk';
  }
  function hero() {
    var h = $('[data-hero]');
    if (!h) return;
    var stacked = W.matchMedia('(max-width: 47.5rem)'); // the CSS breakpoint where the hero stacks
    setInterval(function () { var p = phaseNow(); if (H.getAttribute('data-phase') !== p) H.setAttribute('data-phase', p); }, 60000);
    setTimeout(function () { store.set('sessionStorage', 'dl-sun', '1'); }, 3200);
    var clouds = $$('.cloud[hidden]', h);
    function wakeClouds() { // shown after the page has loaded; each fades in once its file arrives
      clouds.forEach(function (c) {
        function inn() { c.classList.remove('is-wait'); }
        if (c.complete && c.naturalWidth) inn(); else c.addEventListener('load', inn, { once: true });
        c.hidden = false;
      });
    }
    if (clouds.length) { if (D.readyState === 'complete') setTimeout(wakeClouds, 150); else W.addEventListener('load', function () { setTimeout(wakeClouds, 150); }, { once: true }); }
    if (RM) return;
    var inView = true, mx = 0, my = 0, tx = 0, ty = 0, raf = 0;
    if ('IntersectionObserver' in W) new IntersectionObserver(function (en) { inView = en[0].isIntersecting; }).observe(h);
    function frame() {
      raf = 0;
      if (!inView) return;
      tx += (mx - tx) * 0.08; ty += (my - ty) * 0.08;
      h.style.setProperty('--sy', Math.min(W.scrollY, 1400).toFixed(1));
      h.style.setProperty('--mx', tx.toFixed(4)); h.style.setProperty('--my', ty.toFixed(4));
      var copy = $('[data-hero-copy]', h);
      if (copy && !stacked.matches) { var k = clamp(W.scrollY / (h.offsetHeight * 0.8), 0, 1); copy.style.transform = 'translate3d(0,' + (k * -40).toFixed(1) + 'px,0)'; copy.style.opacity = (1 - k * 0.9).toFixed(3); }
      if (Math.abs(mx - tx) > 0.001 || Math.abs(my - ty) > 0.001) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    W.addEventListener('scroll', kick, { passive: true });
    if (FINE) h.addEventListener('pointermove', function (e) { var r = h.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; kick(); });
    kick();
  }

  /* ---------------------------------------------------------------- scroll scenes: sunrise, mural pan, parallax photos, story sun */
  function scenes() {
    var sun = $('[data-sunrise]'), mural = $('[data-mural]'), story = $('[data-story]');
    var par = $$('[data-speed]'), tiers = sun ? $$('.tier', sun) : [];
    if (!sun && !mural && !par.length && !story) return;
    var ticking = false;
    function prog(el) { var r = el.getBoundingClientRect(), vh = W.innerHeight; return clamp((vh - r.top) / (vh + r.height), 0, 1); }
    function run() {
      ticking = false;
      if (sun) {
        var p = clamp((prog(sun) - 0.12) / 0.55, 0, 1);
        sun.style.setProperty('--rise-p', p.toFixed(3));
        tiers.forEach(function (t, i) { t.classList.toggle('is-lit', p > 0.3 + i * 0.25); });
      }
      if (RM) return;
      if (mural) {
        var tr = $('.mural__track', mural), p2 = prog(mural), max = tr.offsetWidth - mural.offsetWidth;
        if (max > 0) tr.style.setProperty('--pan', (-p2 * max).toFixed(1) + 'px');
      }
      par.forEach(function (el) { var r = el.getBoundingClientRect(), c = r.top + r.height / 2 - W.innerHeight / 2; el.style.setProperty('--py', (c * (+el.getAttribute('data-speed') || 0)).toFixed(1) + 'px'); });
      if (story) { var open = $('.story__open', story); if (open) story.style.setProperty('--story-p', clamp(-open.getBoundingClientRect().top / (open.offsetHeight * 0.6) + 0.35, 0, 1).toFixed(3)); }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(run); } }
    W.addEventListener('scroll', onScroll, { passive: true });
    W.addEventListener('resize', onScroll);
    run();
  }

  /* ---------------------------------------------------------------- inside the shop: look around (home) */
  // One big viewer. A mouse looks around by moving over it, a finger by dragging sideways; a warm light follows the
  // pointer; scrolling the section into view walks you in (slow zoom). The room lenses open the next room like an iris
  // from the lens that was pressed; the arrow keys move between lenses. Reduced motion: a still photo, instant swaps.
  function look(root) {
    var stage = $('[data-look-stage]', root), views = $$('[data-look-view]', stage), btns = $$('[data-look-go]', root);
    var lbl = $('[data-look-label]', root), num = $('[data-look-num]', root);
    if (!stage || !views.length) return;
    var cur = 0, clear = 0;
    function show(i, ox, oy) {
      if (i === cur) return;
      var prev = views[cur], next = views[i];
      cur = i;
      btns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
      views.forEach(function (v, k) { if (k === i) v.removeAttribute('aria-hidden'); else v.setAttribute('aria-hidden', 'true'); });
      lbl.textContent = $('.look__rlbl', btns[i]).textContent; num.textContent = '0' + (i + 1);
      views.forEach(function (v) { if (v !== prev && v !== next) v.classList.remove('is-on', 'is-in'); });
      clearTimeout(clear);
      if (RM) { prev.classList.remove('is-on', 'is-in'); next.classList.add('is-on'); return; }
      next.style.setProperty('--ox', ox.toFixed(1) + '%'); next.style.setProperty('--oy', oy.toFixed(1) + '%');
      prev.classList.remove('is-in'); next.classList.remove('is-in');
      void next.offsetWidth; // restart the iris
      next.classList.add('is-on', 'is-in');
      clear = setTimeout(function () { views.forEach(function (v, k) { if (k !== cur) v.classList.remove('is-on'); }); next.classList.remove('is-in'); }, 1000);
    }
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () {
        var s = stage.getBoundingClientRect(), r = b.getBoundingClientRect();
        show(i, clamp((r.left + r.width / 2 - s.left) / s.width * 100, 0, 100), clamp((r.top + r.height / 2 - s.top) / s.height * 100, 0, 100));
      });
      b.addEventListener('keydown', function (e) {
        var to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
        if (to === null) return;
        e.preventDefault(); to = (to + btns.length) % btns.length; btns[to].focus(); btns[to].click();
      });
    });
    if (RM) return; // still photo, instant room swaps

    var MAX = 6, tx = 0, ty = 0, x = 0, y = 0, gx = 70, gy = 30, tgx = 70, tgy = 30, raf = 0, drag = null;
    function loop() {
      raf = 0;
      x += (tx - x) * 0.09; y += (ty - y) * 0.09; gx += (tgx - gx) * 0.14; gy += (tgy - gy) * 0.14;
      stage.style.setProperty('--px', x.toFixed(2)); stage.style.setProperty('--py', y.toFixed(2));
      stage.style.setProperty('--gx', gx.toFixed(1) + '%'); stage.style.setProperty('--gy', gy.toFixed(1) + '%');
      if (Math.abs(tx - x) > 0.02 || Math.abs(ty - y) > 0.02 || Math.abs(tgx - gx) > 0.1 || Math.abs(tgy - gy) > 0.1) raf = W.requestAnimationFrame(loop);
    }
    function kick() { if (!raf) raf = W.requestAnimationFrame(loop); }
    stage.addEventListener('pointerdown', function (e) {
      stage.classList.add('is-touched');
      if (e.pointerType !== 'mouse') drag = { cx: e.clientX, x: tx };
    });
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect(), nx = clamp((e.clientX - r.left) / r.width, 0, 1), ny = clamp((e.clientY - r.top) / r.height, 0, 1);
      tgx = nx * 100; tgy = ny * 100;
      if (e.pointerType === 'mouse') { tx = (0.5 - nx) * 2 * MAX; ty = (0.5 - ny) * 2 * MAX; stage.classList.add('is-touched'); }
      else if (drag) tx = clamp(drag.x + (e.clientX - drag.cx) / r.width * 3 * MAX, -MAX, MAX); // drag right to see more of the left
      kick();
    });
    function endDrag() { drag = null; }
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { tx = 0; ty = 0; tgx = 70; tgy = 30; kick(); } });
    // scrolling the section into view walks you in: the photo eases from 1.14 to 1.24
    var zt = false;
    function zoom() {
      zt = false;
      var r = root.getBoundingClientRect(), vh = W.innerHeight, p = clamp((vh - r.top) / (vh + r.height), 0, 1);
      stage.style.setProperty('--z', (1.14 + 0.1 * clamp((p - 0.15) / 0.5, 0, 1)).toFixed(3));
    }
    function onScroll() { if (!zt) { zt = true; W.requestAnimationFrame(zoom); } }
    W.addEventListener('scroll', onScroll, { passive: true });
    W.addEventListener('resize', onScroll);
    zoom();
  }

  /* ---------------------------------------------------------------- product-card tilt */
  function tilt() {
    if (!FINE || RM) return;
    $$('[data-tilt]').forEach(function (card) {
      var link = card.firstElementChild;
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        link.style.setProperty('--ry', (x * 14).toFixed(2) + 'deg'); link.style.setProperty('--rx', (-y * 12).toFixed(2) + 'deg');
      });
      card.addEventListener('pointerleave', function () { link.style.setProperty('--ry', '0deg'); link.style.setProperty('--rx', '0deg'); });
    });
  }

  /* ---------------------------------------------------------------- reveals + the tile sun-sweep */
  function reveals() {
    if (!('IntersectionObserver' in W)) return;
    var sel = '.sechead, .tile, .pcard, .step, .callout, .quote, .bcard, .person, .chapter__copy, .chapter__ph, .feature, .ccard, .learn, .disc__row, .storylinks li, .gallery3 figure, .tease__ph, .visit__side, .tkt';
    var els = $$(sel).filter(function (el) { return !el.closest('.hero, .mega, .drawer, .gate, .pickbar'); });
    var groups = new Map();
    els.forEach(function (el) {
      var p = el.parentElement, i = groups.get(p) || 0; groups.set(p, i + 1);
      el.setAttribute('data-rv', ''); el.style.setProperty('--rv-i', Math.min(i, 8));
    });
    H.classList.add('reveal-on');
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
    if (RM) return;
    var tio = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-swept'); tio.unobserve(e.target); } }); }, { threshold: 0.35 });
    $$('.tiles').forEach(function (t) { tio.observe(t); });
  }

  /* ---------------------------------------------------------------- boot */
  /* ---------------------------------------------------------------- the live menu inside the site (/shop/) */
  function shop() {
    var s = $('[data-shop]');
    if (!s) return;
    var MENU = s.getAttribute('data-menu'), box = $('[data-shop-frame]', s), f = $('iframe', box), pick = $('[data-shop-pick]', s), own = $('[data-shop-own]', s);
    var tabs = $$('[data-aisle]', s), names = tabs.map(function (a) { return a.getAttribute('data-aisle'); }), first = true, slow;
    function place() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ''; } }
    // only ever an address on the shop's own menu, whatever is typed after the #
    function address(h) {
      var m = h.match(/^search=(.+)/);
      if (m) return MENU + '/categories/all?search=' + encodeURIComponent(m[1].slice(0, 80));
      if (h === 'offers' || h === 'cart') return MENU + '/' + h;
      if (h && names.indexOf(h) > -1) return MENU + '/categories/' + h;
      if (/^(brands\/)?[a-z0-9-]+\/[a-z0-9.-]+$/i.test(h) || /^brands(\/[a-z0-9-]+)?$/i.test(h)) return MENU + '/' + h;
      return MENU;
    }
    // "Skip to content" and the like point at this page, not at an aisle
    function onPage(h) { return !!h && names.indexOf(h) < 0 && h !== 'cart' && h !== 'offers' && !!D.getElementById(h); }
    // a choice made from the footer or halfway down has to be seen: line the menu up under the two bars that stay on screen
    function view() {
      var r = box.getBoundingClientRect(), bars = $('.hdr').offsetHeight + $('.shopin__bar', s).offsetHeight;
      if (r.top < bars - 2 || r.bottom > W.innerHeight + 4) W.scrollTo({ top: Math.max(0, r.top + W.scrollY - bars) });
    }
    // the menu pins its "View cart" and "Checkout" bars to the bottom of the frame, so the frame ends where the screen ends
    function fit() { s.style.setProperty('--above', Math.round(box.getBoundingClientRect().top + W.scrollY) + 'px'); }
    // nothing in the menu can be reached while it loads or while the age check is open
    function hush() { f.inert = box.classList.contains('is-loading') || gateOpen(); }
    function show() {
      var h = place(), u = address(h), q = $('#shop-q', s);
      if (!first && onPage(h)) return;
      tabs.forEach(function (a) { if (a.getAttribute('data-aisle') === h) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      // the picker never keeps a choice: the same aisle can be picked again after the visitor has wandered off inside the menu
      var at = names.indexOf(h), where = at > -1 ? pick.options[at].text : h === 'cart' ? 'Your cart' : /^search=/.test(h) ? 'Search results' : u === MENU ? pick.options[0].text : 'On the menu';
      pick.selectedIndex = -1; pick.setAttribute('aria-label', 'Aisle. Now showing: ' + where); $('[data-shop-now]', s).textContent = where;
      if (q && D.activeElement !== q) q.value = /^search=/.test(h) ? h.slice(7) : '';
      if (own) own.href = u;
      box.classList.add('is-loading'); hush(); $('[data-shop-wait]', box).hidden = false; $('[data-shop-slow]', box).hidden = true;
      clearTimeout(slow); slow = setTimeout(function () { $('[data-shop-wait]', box).hidden = true; $('[data-shop-slow]', box).hidden = false; }, 15000);
      now = u; // replace() keeps one Back step per aisle
      if (first) { first = false; f.src = u; } else { try { f.contentWindow.location.replace(u); } catch (e) { f.src = u; } }
    }
    // The menu starts with a banner of its own; #main-content moves it below that. The jump also takes the cursor out of whatever
    // box the visitor is typing in, so it waits for a pause and hands the cursor straight back (on a phone that would close the
    // keyboard, so there the banner stays). Until then the frame is pinned behind the cover (site.css): Chrome scrolls this page
    // to the anchor too, and a pinned frame gives it nothing to scroll to.
    var now = MENU, typed = 0;
    D.addEventListener('keydown', function () { typed = Date.now(); }, true);
    function reveal(u) { if (u !== now) return; box.classList.remove('is-loading'); hush(); }
    function land(u) {
      var el = D.activeElement, typing = el && /^(INPUT|TEXTAREA)$/.test(el.tagName);
      if (u !== now || !box.classList.contains('is-loading')) return;
      if (typing && W.matchMedia('(pointer: coarse)').matches) { reveal(u); return; }
      if (typing && Date.now() - typed < 900) { setTimeout(land, 200, u); return; }
      function back() { if (D.activeElement === el && D.hasFocus()) return; if (el && el !== D.body && el !== f) el.focus({ preventScroll: true }); else { f.blur(); W.focus(); } }
      function lost() { back(); setTimeout(back, 0); }
      W.addEventListener('blur', lost);
      try { f.contentWindow.location.replace(u + '#main-content'); } catch (e) { /* the banner stays */ }
      setTimeout(function () { W.removeEventListener('blur', lost); reveal(u); }, 260);
    }
    f.addEventListener('load', function () { if (first) return; clearTimeout(slow); land(now); });
    D.addEventListener('dl-gate', hush);
    fit(); W.addEventListener('resize', fit); W.addEventListener('load', fit); if (D.fonts && D.fonts.ready) D.fonts.ready.then(fit);
    function to(h) { if (place() === h) show(); else if (h) location.hash = h; else { history.pushState(null, '', location.pathname + location.search); show(); } view(); }
    // aisle links outside the shop's own bar: header menus, phone menu, footer, search results, the product guides below
    D.addEventListener('click', function (e) {
      var a = e.target.closest('a[href*="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.origin !== location.origin || a.pathname !== location.pathname || a.hash.length < 2 || onPage(a.hash.slice(1))) return;
      $$('.has-mega.is-open').forEach(function (li) { li.classList.remove('is-open'); $('.nav__btn', li).setAttribute('aria-expanded', 'false'); });
      if (drawerOpen()) closeDrawer();
      if (a.hash === location.hash) show(); // the same aisle again: the visitor may have moved on inside the menu
      view();
    });
    s.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-aisle], .shopin__cart');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); to(a.hasAttribute('data-aisle') ? a.getAttribute('data-aisle') : 'cart');
    });
    pick.addEventListener('change', function () { to(pick.value); });
    $('[data-shop-search]', s).addEventListener('submit', function (e) { e.preventDefault(); var q = $('#shop-q', s); to(q.value.trim() ? 'search=' + q.value.trim() : ''); q.blur(); });
    W.addEventListener('hashchange', show); W.addEventListener('popstate', function () { if (!location.hash) show(); });
    show();
  }

  /* ---------------------------------------------------------------- site search (the index is made at build time, find.mjs) */
  function find() {
    var box = $('[data-find]'), me = $('script[src*="assets/site.js"]');
    if (!box || !me) return;
    var root = me.getAttribute('src').replace(/assets\/site\.js.*$/, ''), q = $('input', box), list = $('[data-find-list]', box), start = $('[data-find-start]', box), count = $('[data-find-count]', box);
    var rows = null, words = [], asked = null, back = null, STOP = ' a accept an and any are at be by can daylite do does find for from get have how i in is it me much my near need of on or the there they take to use we what when where which with you your ';
    function norm(s) { return String(s).toLowerCase().replace(/[\u2019']/g, '').replace(/[^a-z0-9%]+/g, ' ').trim(); }
    function load() {
      return asked || (asked = fetch(root + 'assets/search.json').then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (j) {
        var seen = {}; rows = j.map(function (r) { var o = { t: r[0], u: r[1], k: r[2], d: r[3], a: ' ' + norm(r[0]), w: ' ' + norm(r[4]), x: ' ' + norm(r[3]), p: ' ' + norm(r[5]) }; (o.a + o.w + (o.k === 'Answer' ? '' : o.p)).split(' ').forEach(function (w) { if (w.length > 3) seen[w] = 1; }); return o; }); words = Object.keys(seen); draw();
      }).catch(function () { asked = null; rows = []; draw(); }));
    }
    // one typing slip is forgiven (two in a long word): letters added, missing, wrong or swapped
    function off(a, b) { var d = [], i, j; for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = !i ? j : Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? d[i - 2][j - 2] + 1 : 99); } return d[a.length][b.length]; }
    function mend(w) { if (w.length < 4) return w; var best = w, n = w.length > 7 ? 3 : 2; words.forEach(function (v) { if (Math.abs(v.length - w.length) < n) { var o = off(w, v); if (o < n) { n = o; best = v; } } }); return best; }
    function score(r, ts, all) { var s = 0, hit = 0; ts.forEach(function (t) { var k = ' ' + t, n = (r.a + ' ').indexOf(k + ' ') > -1 ? 14 : r.a.indexOf(k) > -1 ? 10 : r.p.indexOf(k) > -1 ? (r.k === 'Answer' ? 8 : 12) : r.w.indexOf(k) > -1 ? 6 : r.x.indexOf(k) > -1 ? 2 : 0; if (n) hit++; s += n; }); if (!hit || (all && hit < ts.length)) return 0; return s + { Menu: 7, Page: 4, Answer: 3, Town: 3, Guide: 0 }[r.k] - Math.min(3, r.a.length / 40); }
    function look(v) {
      var ts = norm(v).split(' ').filter(Boolean), keep = ts.filter(function (t) { return STOP.indexOf(' ' + t + ' ') < 0; }); if (keep.length) ts = keep;
      function run(x, all) { return rows.map(function (r) { return { r: r, s: score(r, x, all) }; }).filter(function (o) { return o.s > 0; }).sort(function (a, b) { return b.s - a.s; }); }
      var res = run(ts, true); if (!res.length) res = run(ts.map(mend), true); if (!res.length) res = run(ts.map(mend), false);
      return res.slice(0, 8);
    }
    function item(href, kind, title, text) { var li = D.createElement('li'), a = D.createElement('a'), k = D.createElement('span'), t = D.createElement('strong'), d = D.createElement('small'); a.href = href; a.className = 'hit hit--' + kind.toLowerCase(); k.className = 'hit__k hand'; k.textContent = kind; t.textContent = title; d.textContent = text; a.appendChild(k); a.appendChild(t); a.appendChild(d); li.appendChild(a); return li; }
    function draw() {
      var v = q.value.trim(); start.hidden = !!v; list.hidden = !v; list.textContent = ''; if (!v) { count.textContent = ''; return; }
      var res = rows ? look(v) : [], menu = item(root + 'shop/#search=' + encodeURIComponent(v), 'Menu', 'Search the live menu for \u201C' + v + '\u201D', 'Today\u2019s products and prices'), top = res[0], sure = top && top.s >= ({ Menu: 17, Answer: 10 }[top.r.k] || 11);
      if (!sure) list.appendChild(menu);
      res.forEach(function (o) { list.appendChild(item(root + o.r.u, o.r.k, o.r.t, o.r.d)); });
      if (sure) list.insertBefore(menu, list.children[1] || null);
      if (rows && rows.length && !res.length) { var none = D.createElement('li'); none.className = 'find__none'; none.textContent = 'No page on the site matches \u201C' + v + '\u201D. The live menu may still have it.'; list.appendChild(none); }
      count.textContent = rows ? (res.length ? res.length + (res.length === 1 ? ' result' : ' results') + ' on the site' : 'Nothing on the site. Try the live menu.') : '';
    }
    function open() {
      if (gateOpen() || !box.hidden) return;
      back = D.activeElement; if (drawerOpen()) { closeDrawer(); back = $('[data-drawer-open]'); }
      box.hidden = false; requestAnimationFrame(function () { box.classList.add('is-open'); }); D.body.style.overflow = 'hidden'; evalBar(); load(); draw(); q.focus(); q.select();
      setTimeout(function () { if (!box.hidden) D.body.style.overflow = 'hidden'; }, 340); // the phone menu lets go of the page a moment after it closes
    }
    function close(keep) { if (box.hidden) return; box.classList.remove('is-open'); box.hidden = true; D.body.style.overflow = ''; if (!keep && back && back.focus) back.focus(); evalBar(); }
    $$('[data-find-open]').forEach(function (b) { b.addEventListener('click', open); });
    $('[data-find-close]', box).addEventListener('click', function () { close(); });
    q.addEventListener('input', draw);
    $('[data-find-form]', box).addEventListener('submit', function (e) { e.preventDefault(); var a = $('a', list); if (q.value.trim() && a) a.click(); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); else if (e.target.closest('a')) close(true); });
    D.addEventListener('keydown', function (e) {
      if (box.hidden) { if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || ''))) { e.preventDefault(); open(); } return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      var links = $$('a[href], button, input', box).filter(function (x) { return x.offsetParent !== null; }), i = links.indexOf(D.activeElement);
      if (e.key === 'Tab') { if (e.shiftKey && i <= 0) { e.preventDefault(); links[links.length - 1].focus(); } else if (!e.shiftKey && i === links.length - 1) { e.preventDefault(); links[0].focus(); } }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { var as = $$('a', list.hidden ? start : list), n = as.indexOf(D.activeElement) + (e.key === 'ArrowDown' ? 1 : -1); e.preventDefault(); if (n < 0) q.focus(); else if (as[n]) as[n].focus(); }
    }, true);
  }

  /* ---------------------------------------------------------------- opening: the sun lands in the logo (dawn.mjs; home page, once per visit) */
  function dawn() {
    var d = $('[data-dawn]');
    if (!d) return;
    if (!H.classList.contains('dawn-on')) { d.remove(); return; }
    store.set('sessionStorage', 'dl-dawn', '1');
    var done = false, EV = ['pointerdown', 'wheel', 'touchmove'];
    function gone() { d.remove(); H.classList.remove('dawn-on'); D.removeEventListener('keydown', key, true); EV.forEach(function (n) { W.removeEventListener(n, skip); }); }
    function skip() { if (!done) { done = true; d.classList.add('is-skipped'); setTimeout(gone, 200); } }
    // the age check waits underneath with its button in focus: the key that ends the opening must not press it
    function key(e) { e.preventDefault(); e.stopPropagation(); skip(); }
    D.addEventListener('keydown', key, true);
    EV.forEach(function (n) { W.addEventListener(n, skip, { passive: true }); });
    setTimeout(function () { if (!done) { done = true; gone(); } }, 2200);
  }

  /* a link to a question opens its answer */
  function answer() { var t = null; try { t = location.hash && D.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { /* not an id */ } if (t && t.tagName === 'DETAILS') t.open = true; }

  function boot() {
    dawn();
    gate();
    paintStatus();
    setInterval(paintStatus, 30000);
    $$('[data-arc]').forEach(bindArc);
    header();
    pickbar();
    hero();
    scenes();
    $$('[data-look]').forEach(look);
    tilt();
    reveals();
    shop();
    find();
    answer(); W.addEventListener('hashchange', answer);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
