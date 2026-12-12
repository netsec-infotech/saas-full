/* Evegah Ops v2 motion — GSAP + Lenis.
   Quiet by default: only hero pieces move (ring, counters, charge cells, routes, product, first cards).
   Everything is static when the user prefers reduced motion. */
(function () {
  var reduce = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static/.test(location.search);
  var hasGsap = !!window.gsap;
  if (hasGsap) {
    var plugins = [window.ScrollTrigger, window.DrawSVGPlugin, window.MotionPathPlugin].filter(Boolean);
    gsap.registerPlugin.apply(gsap, plugins);
  }

  /* ---------- Lenis: page + every phone scroll area ---------- */
  var lenises = [];
  function addLenis(opts) {
    if (!window.Lenis || reduce) return null;
    var l = new Lenis(opts); lenises.push(l); return l;
  }
  var page = addLenis({ lerp: 0.09, smoothWheel: true });
  if (page && window.ScrollTrigger) page.on('scroll', ScrollTrigger.update);
  document.querySelectorAll('.scr .ct').forEach(function (ct) {
    if (ct.scrollHeight <= ct.clientHeight + 2) return;
    var inner = document.createElement('div');
    inner.className = 'ct-in';
    var cs = getComputedStyle(ct);
    inner.style.cssText = 'display:flex;flex-direction:column;gap:' + cs.rowGap + ';align-items:' + cs.alignItems + ';justify-content:' + cs.justifyContent + ';min-height:100%';
    while (ct.firstChild) inner.appendChild(ct.firstChild);
    ct.appendChild(inner);
    ct.setAttribute('data-lenis-prevent', '');
    addLenis({ wrapper: ct, content: inner, lerp: 0.12, smoothWheel: true });
  });
  if (lenises.length) {
    if (hasGsap) { gsap.ticker.add(function (t) { lenises.forEach(function (l) { l.raf(t * 1000); }); }); gsap.ticker.lagSmoothing(0); }
    else { (function raf(t) { lenises.forEach(function (l) { l.raf(t); }); requestAnimationFrame(raf); })(); }
  }

  if (!hasGsap || reduce) return;

  /* ---------- helpers ---------- */
  var EASE = 'expo.out';
  function fmt(n, el) {
    var d = +(el.getAttribute('data-dec') || 0), pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '';
    var s = d ? n.toFixed(d) : Math.round(n).toString();
    if (el.hasAttribute('data-inr')) s = Number(s).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
    return pre + s + suf;
  }
  var running = new WeakMap();
  /* Start only on a real rendered frame: background tabs get no frames, so content is never left in its hidden start state. */
  function playScreen(scr) { requestAnimationFrame(function () { requestAnimationFrame(function () { playNow(scr); }); }); }
  function playNow(scr) {
    var prev = running.get(scr);
    if (prev) { prev.progress(1).kill(); }   // finish the earlier run so "from" tweens restart from the final state
    var tl = gsap.timeline({ defaults: { ease: EASE } });
    running.set(scr, tl);
    var cl = scr.querySelector('.cluster');
    if (cl) tl.fromTo(cl, { yPercent: -8, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9 }, 0);
    scr.querySelectorAll('.ring .va').forEach(function (p) {
      var v = p.getAttribute('data-v') || '0';
      tl.fromTo(p, { attr: { 'stroke-dasharray': '0 100' } }, { attr: { 'stroke-dasharray': v + ' 100' }, duration: 1.6, ease: 'power3.out' }, 0.15);
    });
    scr.querySelectorAll('[data-count]').forEach(function (el) {
      var end = parseFloat(el.getAttribute('data-count')), o = { v: 0 };
      tl.to(o, { v: end, duration: 1.4, ease: 'power3.out', onUpdate: function () { el.textContent = fmt(o.v, el); } }, 0.2);
    });
    scr.querySelectorAll('.cells').forEach(function (c) {
      tl.fromTo(c.querySelectorAll('i.f'), { scaleY: 0.2, opacity: 0, transformOrigin: '50% 100%' }, { scaleY: 1, opacity: 1, duration: 0.5, stagger: 0.035, ease: 'back.out(2)' }, 0.3);
    });
    scr.querySelectorAll('.map .rt').forEach(function (r) {
      if (window.DrawSVGPlugin) tl.fromTo(r, { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.4, ease: 'power2.inOut' }, 0.35);
    });
    scr.querySelectorAll('.map [data-ride]').forEach(function (dot) {
      var path = dot.ownerSVGElement && dot.ownerSVGElement.querySelector('.rt');
      if (path && window.MotionPathPlugin) gsap.to(dot, { motionPath: { path: path, align: path, alignOrigin: [0.5, 0.5] }, duration: 6, ease: 'none', repeat: -1, delay: 1.6 });
    });
    scr.querySelectorAll('.prod').forEach(function (img) {
      tl.fromTo(img, { y: 40, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, duration: 1.1 }, 0.1);
      gsap.to(img, { y: -8, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.2 });
    });
    var rise = scr.querySelectorAll('[data-rise]');
    if (rise.length) tl.fromTo(rise, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.07 }, 0.25);
    return tl;
  }

  /* play each phone when it scrolls into view (page of many phones) */
  document.querySelectorAll('.scr').forEach(function (scr) {
    if (window.ScrollTrigger) ScrollTrigger.create({ trigger: scr, start: 'top 85%', once: true, onEnter: function () { playScreen(scr); } });
    else playScreen(scr);
  });

  /* gallery / docs: gentle reveal of each block */
  if (window.ScrollTrigger) {
    gsap.utils.toArray('.pvall .pv, .doc .box2, .doc .tbl').forEach(function (el) {
      gsap.fromTo(el, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: EASE, scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
    });
  }

  /* button press feel */
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('.btn, .qa, .ctastrip, .ride, .chip');
    if (b) gsap.fromTo(b, { scale: 0.97 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
  });

  /* replay a screen when the prototype jumps to it */
  var origGo = window.go;
  window.go = function (id) {
    if (origGo) origGo(id);
    var el = document.getElementById(id);
    var scr = el && el.querySelector('.scr');
    if (scr) playScreen(scr);
  };
})();
