/* ==========================================================================
   ECLIPSE RITE · art/eclipse.js
   Atmosphere runtime for the Crimson Vigil web table (血染钟楼).
   - Zero dependencies, ES5 syntax, no network, no external assets.
   - Load AFTER art/art.js and BEFORE online.js (or on any page that already
     contains the cover markup). Safe to load twice: the second copy exits.
   --------------------------------------------------------------------------
   What it does
   1. Builds the `.abyss` backdrop as <body>'s first element, in canonical
      order: stars, aurora, glow, moon, mist, rose A, rose B, verses (light
      shafts), embers <canvas>, grain. Existing layer nodes are reused.
   2. Adds the cover FX inside `.cover-hero`: .hero-aura, .hero-mist,
      canvas.hero-embers, .hero-grain (canvas embers/ash/cold dust).
   3. Finishes small ornaments: crest inside .brand-mark, .k-line around
      .cover-kicker, .sig-mark stars inside .cover-sigil, and a
      .cover-rule[data-ornament="divider"] after .cover-copy.
   4. One requestAnimationFrame loop drives the two canvases. Only the canvas
      that belongs to the visible view is simulated and drawn; nothing runs
      while the tab is hidden or when prefers-reduced-motion: reduce is set.
   ========================================================================== */
(function () {
  "use strict";

  if (window.BOTC_ECLIPSE && window.BOTC_ECLIPSE.installed) return;

  var TAU = Math.PI * 2;
  var DPR_CAP = 1.5;
  var HERO_MAX_DESKTOP = 40;
  var HERO_MAX_SMALL = 20;
  var ABYSS_MAX_DESKTOP = 26;
  var ABYSS_MAX_SMALL = 14;

  function rnd() { return Math.random(); }
  function rand(a, b) { return a + rnd() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function attr(node, name, value) { node.setAttribute(name, value); }

  /* ------------------------------------------------------------------ */
  /* media queries                                                       */
  /* ------------------------------------------------------------------ */
  var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var mqSmall = window.matchMedia ? window.matchMedia("(max-width: 720px)") : null;

  function prefersReduced() { return !!(mqReduce && mqReduce.matches); }
  function isSmallViewport() { return !!(mqSmall && mqSmall.matches); }

  var raf = (typeof window.requestAnimationFrame === "function")
    ? function (fn) { return window.requestAnimationFrame(fn); }
    : null;
  var caf = (typeof window.cancelAnimationFrame === "function")
    ? function (id) { window.cancelAnimationFrame(id); }
    : function () {};

  /* ------------------------------------------------------------------ */
  /* state                                                               */
  /* ------------------------------------------------------------------ */
  var state = {
    running: false,
    rafId: 0,
    lastTs: 0,
    activeHero: false,
    activeAbyss: false,
    view: null
  };
  var stateReduced = prefersReduced();

  function blankSystem(kind) {
    return {
      kind: kind, canvas: null, ctx: null, items: [], sprites: null,
      w: 0, h: 0, dpr: 1, visible: false
    };
  }
  var systems = { hero: blankSystem("hero"), abyss: blankSystem("abyss") };
  var heroBox = null;
  var abyssBox = null;
  var emitters = [];
  var observerRO = null;
  var observerMO = null;
  var initialized = false;
  var disposed = false;

  /* ------------------------------------------------------------------ */
  /* tiny DOM helpers                                                    */
  /* ------------------------------------------------------------------ */
  function el(tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    attr(node, "aria-hidden", "true");
    return node;
  }

  function span(cls, text) {
    var node = el("span", cls);
    if (text) node.appendChild(document.createTextNode(text));
    return node;
  }

  /* First direct element child carrying every class in `cls`. */
  function own(parent, cls) {
    var want = cls.split(" ");
    var kids = parent.children || [];
    var i, j;
    for (i = 0; i < kids.length; i++) {
      var ok = true;
      for (j = 0; j < want.length; j++) {
        if (!kids[i].classList || !kids[i].classList.contains(want[j])) { ok = false; break; }
      }
      if (ok) return kids[i];
    }
    return null;
  }

  function ornament(name) {
    var map = window.BOTC_ORNAMENTS;
    if (!map) return "";
    var svg = map[name];
    return typeof svg === "string" ? svg : "";
  }

  /* ------------------------------------------------------------------ */
  /* 1. .abyss backdrop                                                  */
  /* ------------------------------------------------------------------ */
  var ABYSS_LAYERS = [
    ["div", "abyss-stars"],
    ["div", "abyss-aurora"],
    ["div", "abyss-glow"],
    ["div", "abyss-moon"],
    ["div", "abyss-mist"],
    ["div", "abyss-rose abyss-rose-a"],
    ["div", "abyss-rose abyss-rose-b"],
    ["div", "abyss-verses"],
    ["canvas", "abyss-embers"],
    ["div", "abyss-grain"]
  ];

  function ensureAbyss() {
    if (!document.body) return null;
    var abyss = document.querySelector(".abyss");
    if (!abyss) abyss = el("div", "abyss");
    attr(abyss, "aria-hidden", "true");

    var nodes = [];
    var i, spec, node;
    for (i = 0; i < ABYSS_LAYERS.length; i++) {
      spec = ABYSS_LAYERS[i];
      node = own(abyss, spec[1]);
      if (!node) node = el(spec[0], spec[1]);
      nodes.push(node);
    }
    /* Re-append in canonical paint order (appendChild moves existing nodes). */
    for (i = 0; i < nodes.length; i++) abyss.appendChild(nodes[i]);

    /* Rose-window watermarks. Graceful no-op when ornaments are unavailable. */
    var roseSvg = ornament("rose");
    var roses = [nodes[5], nodes[6]];
    for (i = 0; i < roses.length; i++) {
      var rose = roses[i];
      if (!roseSvg) { rose.classList.add("is-empty"); continue; }
      rose.classList.remove("is-empty");
      if (!rose.querySelector("svg")) rose.innerHTML = roseSvg;
    }

    /* body's first element: ahead of any legacy .atmosphere and .app-shell. */
    if (abyss.parentNode !== document.body || document.body.firstElementChild !== abyss) {
      document.body.insertBefore(abyss, document.body.firstChild);
    }
    return abyss;
  }

  /* ------------------------------------------------------------------ */
  /* 2. cover-hero FX                                                    */
  /* ------------------------------------------------------------------ */
  var HERO_FX = [
    ["div", "hero-aura"],
    ["div", "hero-mist"],
    ["canvas", "hero-embers"],
    ["div", "hero-grain"]
  ];

  function ensureHeroFx(hero) {
    var i, spec, node;
    for (i = 0; i < HERO_FX.length; i++) {
      spec = HERO_FX[i];
      node = own(hero, spec[1]);
      if (!node) { node = el(spec[0], spec[1]); hero.appendChild(node); }
    }
    /* Canonical order, always after the inline hero svg. */
    for (i = 0; i < HERO_FX.length; i++) {
      node = own(hero, HERO_FX[i][1]);
      if (node) hero.appendChild(node);
    }
  }

  /* ------------------------------------------------------------------ */
  /* 3. small ornaments (idempotent)                                     */
  /* ------------------------------------------------------------------ */
  function decorate() {
    if (!document.body) return;
    var nodes, i, j, node, parent;

    /* Brand crest: crest.svg sits next to the page (or inside art/). */
    nodes = document.querySelectorAll(".brand-mark");
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i];
      if (node.querySelector(".brand-crest") || node.querySelector("img")) continue;
      var img = document.createElement("img");
      img.className = "brand-crest";
      attr(img, "src", "crest.svg");
      attr(img, "alt", "");
      attr(img, "aria-hidden", "true");
      img.draggable = false;
      if ("decoding" in img) img.decoding = "async";
      node.appendChild(img);
    }

    /* Kicker rules on both sides of the small caps line. */
    nodes = document.querySelectorAll(".cover-kicker");
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i];
      if (node.querySelector(".k-line")) continue;
      node.insertBefore(span("k-line"), node.firstChild);
      node.appendChild(span("k-line"));
    }

    /* Sigil stars. */
    var starSvg = ornament("sealStar");
    nodes = document.querySelectorAll(".cover-sigil");
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i];
      if (node.querySelector(".sig-mark")) continue;
      for (j = 0; j < 2; j++) {
        var mark = span("sig-mark");
        if (starSvg) mark.innerHTML = starSvg;
        else mark.appendChild(document.createTextNode("✦"));
        if (j === 0) node.insertBefore(mark, node.firstChild);
        else node.appendChild(mark);
      }
    }

    /* Divider rule right below the cover copy. */
    nodes = document.querySelectorAll(".cover-copy");
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i];
      parent = node.parentNode;
      if (!parent) continue;
      if (parent.querySelector(".cover-rule") || node.querySelector(".cover-rule")) continue;
      var rule = el("div", "cover-rule");
      attr(rule, "data-ornament", "divider");
      parent.insertBefore(rule, node.nextSibling);
    }

    /* Paint ornaments: art.js when available, local fallback otherwise. */
    if (window.BOTC_ART && typeof window.BOTC_ART.paint === "function") {
      try { window.BOTC_ART.paint(document); } catch (e) { /* decorative only */ }
      return;
    }
    var divider = ornament("divider");
    nodes = document.querySelectorAll('.cover-rule[data-ornament="divider"]');
    for (i = 0; i < nodes.length; i++) {
      node = nodes[i];
      if (node.getAttribute("data-ornament-painted") === "1") continue;
      if (divider) {
        node.innerHTML = divider;
        attr(node, "data-ornament-painted", "1");
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* 4. canvases + glow sprites                                          */
  /* ------------------------------------------------------------------ */
  function safeContext(canvas) {
    if (!canvas) return null;
    try { return canvas.getContext("2d"); } catch (e) { return null; }
  }

  /* 64px radial glow sprites, rendered once into small offscreen canvases. */
  var SPRITE_DEFS = {
    red:  ["rgba(255, 148, 118, 0.95)", "rgba(226, 74, 72, 0.52)", "rgba(132, 26, 42, 0.15)"],
    deep: ["rgba(250, 110, 104, 0.88)", "rgba(164, 34, 48, 0.46)", "rgba(92, 18, 32, 0.13)"],
    gold: ["rgba(255, 234, 186, 0.95)", "rgba(226, 172, 96, 0.50)", "rgba(152, 104, 56, 0.13)"],
    blue: ["rgba(212, 228, 255, 0.90)", "rgba(128, 162, 222, 0.42)", "rgba(68, 98, 168, 0.13)"],
    ash:  ["rgba(214, 204, 194, 0.62)", "rgba(160, 150, 146, 0.30)", "rgba(100, 96, 104, 0.07)"]
  };

  function makeSprite(def) {
    var cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 64;
    var x = safeContext(cv);
    if (!x) return null;
    var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, def[0]);
    g.addColorStop(0.16, def[1]);
    g.addColorStop(0.5, def[2]);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    x.fillStyle = g;
    x.beginPath();
    x.arc(32, 32, 32, 0, TAU);
    x.fill();
    return cv;
  }

  function spritesFor(sys) {
    if (sys.sprites) return sys.sprites;
    var out = {};
    for (var k in SPRITE_DEFS) {
      if (Object.prototype.hasOwnProperty.call(SPRITE_DEFS, k)) out[k] = makeSprite(SPRITE_DEFS[k]);
    }
    sys.sprites = out;
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* 5. particle model                                                   */
  /* ------------------------------------------------------------------ */
  function makeParticle(kind, prewarm) {
    var p = {
      sprite: "red", role: "ember",
      x: 0.5, y: 0.8, vx: 0, vy: -0.02,
      size: 8, alpha: 0.4, sway: 0.008, swaySpeed: 0.5, phase: rand(0, TAU),
      tw: 0.15, twSpeed: 0.9, life: 0, maxLife: 24
    };
    spawnParticle(kind, p);
    if (prewarm) p.life = rand(1.8, Math.max(2.2, p.maxLife - 6));
    return p;
  }

  function spawnParticle(kind, p) {
    var r = rnd();
    p.life = 0;
    p.phase = rand(0, TAU);

    if (kind === "hero") {
      if (r < 0.62) {
        /* Rising ember: partly from the hearth / tower windows, otherwise
           from the low mist along the bottom edge. */
        p.role = "ember";
        var sr = rnd();
        p.sprite = sr < 0.5 ? "red" : (sr < 0.8 ? "gold" : "deep");
        if (emitters.length && rnd() < 0.38) {
          var e = emitters[(rnd() * emitters.length) | 0];
          p.x = clamp(e.x + rand(-e.spread, e.spread), 0.01, 0.99);
          p.y = clamp(e.y + rand(-e.spread * 0.5, e.spread * 0.15), 0.02, 0.99);
          p.size = rand(4.6, 10.5);
          p.alpha = rand(0.34, 0.62);
          p.maxLife = rand(14, 26);
        } else {
          p.x = rand(0.02, 0.98);
          p.y = rand(0.72, 1.05);
          p.size = rand(5.5, 13.5);
          p.alpha = rand(0.3, 0.6);
          p.maxLife = rand(18, 36);
        }
        p.vx = rand(-0.004, 0.004);
        p.vy = -rand(0.012, 0.034);
        p.sway = rand(0.004, 0.015);
        p.swaySpeed = rand(0.25, 0.75);
        p.tw = rand(0.1, 0.28);
        p.twSpeed = rand(0.5, 1.5);
      } else if (r < 0.83) {
        /* Cold falling light dust. */
        p.role = "mote";
        p.sprite = "blue";
        p.x = rand(0.02, 0.98);
        p.y = rand(-0.06, 0.55);
        p.size = rand(3.6, 8);
        p.alpha = rand(0.26, 0.52);
        p.vx = rand(-0.006, 0.002);
        p.vy = rand(0.006, 0.015);
        p.sway = rand(0.008, 0.022);
        p.swaySpeed = rand(0.18, 0.5);
        p.tw = rand(0.12, 0.32);
        p.twSpeed = rand(0.35, 0.9);
        p.maxLife = rand(26, 48);
      } else {
        /* Ash flake carried by the wind. */
        p.role = "ash";
        p.sprite = "ash";
        p.x = rand(0, 1.05);
        p.y = rand(-0.08, 0.18);
        p.size = rand(2.4, 4.8);
        p.alpha = rand(0.3, 0.55);
        p.vx = rand(-0.013, -0.002);
        p.vy = rand(0.013, 0.03);
        p.sway = rand(0.004, 0.012);
        p.swaySpeed = rand(0.35, 0.9);
        p.tw = rand(0.08, 0.22);
        p.twSpeed = rand(0.6, 1.4);
        p.maxLife = rand(18, 34);
      }
      return;
    }

    /* Interior pages: restrained rising embers + a few cold motes. */
    if (r < 0.82) {
      p.role = "ember";
      var s2 = rnd();
      p.sprite = s2 < 0.55 ? "deep" : (s2 < 0.83 ? "gold" : "red");
      p.x = rand(0.01, 0.99);
      p.y = rand(0.74, 1.04);
      p.size = rand(4.4, 10.5);
      p.alpha = rand(0.28, 0.56);
      p.vx = rand(-0.003, 0.003);
      p.vy = -rand(0.010, 0.024);
      p.sway = rand(0.004, 0.013);
      p.swaySpeed = rand(0.22, 0.65);
      p.tw = rand(0.1, 0.26);
      p.twSpeed = rand(0.45, 1.3);
      p.maxLife = rand(22, 40);
    } else {
      p.role = "mote";
      p.sprite = "blue";
      p.x = rand(0.01, 0.99);
      p.y = rand(-0.04, 0.6);
      p.size = rand(3.2, 7);
      p.alpha = rand(0.22, 0.44);
      p.vx = rand(-0.005, 0.002);
      p.vy = rand(0.005, 0.011);
      p.sway = rand(0.008, 0.02);
      p.swaySpeed = rand(0.15, 0.4);
      p.tw = rand(0.12, 0.3);
      p.twSpeed = rand(0.3, 0.8);
      p.maxLife = rand(28, 50);
    }
  }

  function targetCount(kind) {
    var small = isSmallViewport();
    if (kind === "hero") return small ? HERO_MAX_SMALL : HERO_MAX_DESKTOP;
    return small ? ABYSS_MAX_SMALL : ABYSS_MAX_DESKTOP;
  }

  function syncCount(sys) {
    var want = targetCount(sys.kind);
    var items = sys.items;
    while (items.length < want) items.push(makeParticle(sys.kind, true));
    if (items.length > want) items.length = want;
  }

  function updateSystem(sys, dt) {
    var items = sys.items;
    for (var i = 0; i < items.length; i++) {
      var p = items[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife || p.y < -0.09 || p.y > 1.09 || p.x < -0.12 || p.x > 1.12) {
        spawnParticle(sys.kind, p);
      }
    }
  }

  function drawSystem(sys, t) {
    var ctx = sys.ctx;
    if (!ctx || !sys.w || !sys.h) return;
    ctx.setTransform(sys.dpr, 0, 0, sys.dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, sys.w, sys.h);

    var sprites = spritesFor(sys);
    var items = sys.items;
    var w = sys.w, h = sys.h;
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < items.length; i++) {
      var p = items[i];
      var sp = sprites[p.sprite];
      if (!sp) continue;
      var env = Math.min(1, p.life / 2.2);
      var rem = p.maxLife - p.life;
      if (rem < 4) env *= Math.max(0, rem / 4);
      if (env <= 0) continue;
      var tw = 1 - p.tw * (0.5 + 0.5 * Math.sin(t * p.twSpeed + p.phase * 0.61));
      var a = p.alpha * env * tw;
      if (a <= 0.004) continue;
      var s = p.size * (0.88 + 0.12 * Math.sin(t * p.twSpeed * 0.63 + p.phase));
      var x = p.x * w + Math.sin(t * p.swaySpeed + p.phase) * p.sway * w;
      var y = p.y * h;
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(sp, x - s * 0.5, y - s * 0.5, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /* ------------------------------------------------------------------ */
  /* 6. sizing / hero projection                                         */
  /* ------------------------------------------------------------------ */
  function updateHeroLayout(sys) {
    emitters.length = 0;
    if (!heroBox || !sys.w || !sys.h) return;
    var VW = 1440, VH = 1080;
    /* hero.svg uses preserveAspectRatio="xMidYMid slice". */
    var sc = Math.max(sys.w / VW, sys.h / VH);
    var ox = (sys.w - VW * sc) / 2;
    var oy = (sys.h - VH * sc) / 2;
    var points = [
      [154, 646, 26], [301, 640, 30], [610, 286, 22], [1098, 664, 32], [1185, 676, 26]
    ];
    for (var i = 0; i < points.length; i++) {
      var px = (points[i][0] * sc + ox) / sys.w;
      var py = (points[i][1] * sc + oy) / sys.h;
      if (px < 0.02 || px > 0.98 || py < 0.04 || py > 0.98) continue;
      emitters.push({ x: px, y: py, spread: points[i][2] * sc / sys.w + 0.004 });
    }
    /* Glow centre for the CSS .hero-aura (viewBox 818,256). */
    var mx = (818 * sc + ox) / sys.w * 100;
    var my = (256 * sc + oy) / sys.h * 100;
    heroBox.style.setProperty("--hero-moon-x", mx.toFixed(2) + "%");
    heroBox.style.setProperty("--hero-moon-y", my.toFixed(2) + "%");
  }

  function sizeSystem(sys) {
    var c = sys.canvas;
    var wasVisible = sys.visible;
    sys.visible = false;
    if (!c) return;
    var rect = c.getBoundingClientRect();
    var w = Math.round(rect.width);
    var h = Math.round(rect.height);
    if (w < 2 || h < 2) return;
    var dpr = clamp(window.devicePixelRatio || 1, 1, DPR_CAP);
    var pw = Math.max(1, Math.round(w * dpr));
    var ph = Math.max(1, Math.round(h * dpr));
    var changed = !wasVisible || sys.w !== w || sys.h !== h || sys.dpr !== dpr ||
      c.width !== pw || c.height !== ph;
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    sys.w = w;
    sys.h = h;
    sys.dpr = dpr;
    sys.visible = true;
    if (changed && sys.kind === "hero") updateHeroLayout(sys);
  }

  function clearSystem(sys) {
    var ctx = sys.ctx;
    var c = sys.canvas;
    if (!ctx || !c) return;
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, c.width, c.height);
    } catch (e) { /* ignore */ }
  }

  function clearAll() {
    clearSystem(systems.hero);
    clearSystem(systems.abyss);
  }

  /* ------------------------------------------------------------------ */
  /* 7. loop                                                             */
  /* ------------------------------------------------------------------ */
  function frameStep() {
    var s = state.activeHero ? systems.hero : systems.abyss;
    if (s && s.canvas && s.canvas.width * s.canvas.height > 3200000) return 50;
    return isSmallViewport() ? 40 : 33;
  }

  function start() {
    if (state.running || disposed || !raf) return;
    if (document.hidden || prefersReduced()) return;
    state.running = true;
    state.lastTs = 0;
    if (!state.rafId) state.rafId = raf(frame);
  }

  function stop() {
    if (state.rafId) { caf(state.rafId); state.rafId = 0; }
    state.running = false;
    state.lastTs = 0;
    state.activeHero = false;
    state.activeAbyss = false;
  }

  function frame(ts) {
    state.rafId = 0;
    if (!state.running) return;
    if (document.hidden || prefersReduced()) { stop(); clearAll(); return; }
    if (!state.lastTs) state.lastTs = ts;
    var step = frameStep();
    var dt = ts - state.lastTs;
    if (dt < step) { state.rafId = raf(frame); return; }
    state.lastTs = ts - (dt % step);
    dt = Math.min(dt, 120);
    var dts = dt / 1000;
    var t = ts / 1000;
    if (state.activeHero) {
      updateSystem(systems.hero, dts);
      drawSystem(systems.hero, t);
    }
    if (state.activeAbyss) {
      updateSystem(systems.abyss, dts);
      drawSystem(systems.abyss, t);
    }
    state.rafId = raf(frame);
  }

  /* ------------------------------------------------------------------ */
  /* 8. view sync                                                        */
  /* ------------------------------------------------------------------ */
  function sync() {
    if (disposed || !document.body) return;
    var view = document.body.getAttribute("data-view");
    state.view = view;
    stateReduced = prefersReduced();
    var temps = prefersReduced();

    var coverMode = view === "cover";
    var hasView = view !== null && view !== "";
    var heroVis, abyssVis;

    /* On the cover only the hero canvas runs; on every other view only the
       .abyss canvas runs (it is display:none on the cover). */
    sizeSystem(systems.hero);
    heroVis = !!(systems.hero.visible && systems.hero.ctx && (!hasView || coverMode));

    sizeSystem(systems.abyss);
    abyssVis = !!(systems.abyss.visible && systems.abyss.ctx && !coverMode);

    if (!heroVis && !abyssVis) { stop(); return; }
    if (temps || document.hidden) { stop(); clearAll(); return; }

    state.activeHero = heroVis;
    state.activeAbyss = abyssVis;
    if (heroVis) syncCount(systems.hero);
    if (abyssVis) syncCount(systems.abyss);
    start();
  }

  /* ------------------------------------------------------------------ */
  /* 9. observers & lifecycle                                            */
  /* ------------------------------------------------------------------ */
  function onWindowResize() { sync(); }

  function onVisibilityChange() {
    if (document.hidden) {
      stop();
      clearAll();
    } else {
      sync();
    }
  }

  function onPageHide() {
    stop();
  }

  function onPageShow() {
    sync();
  }

  function onMediaChange() {
    sync();
  }

  function listen(mq, fn) {
    if (!mq) return;
    if (typeof mq.addEventListener === "function") mq.addEventListener("change", fn);
    else if (typeof mq.addListener === "function") mq.addListener(fn);
  }

  function unlisten(mq, fn) {
    if (!mq) return;
    if (typeof mq.removeEventListener === "function") mq.removeEventListener("change", fn);
    else if (typeof mq.removeListener === "function") mq.removeListener(fn);
  }

  function attach() {
    if (typeof window.ResizeObserver === "function") {
      observerRO = new window.ResizeObserver(function () { sync(); });
      if (systems.hero.canvas) observerRO.observe(systems.hero.canvas);
      if (systems.abyss.canvas) observerRO.observe(systems.abyss.canvas);
    }
    if (typeof window.MutationObserver === "function" && document.body) {
      observerMO = new window.MutationObserver(function () { sync(); });
      observerMO.observe(document.body, { attributes: true, attributeFilter: ["data-view", "class"] });
    }
    window.addEventListener("resize", onWindowResize);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    listen(mqReduce, onMediaChange);
    listen(mqSmall, onMediaChange);
  }

  function setupSystems() {
    abyssBox = document.querySelector(".abyss");
    heroBox = document.querySelector(".cover-hero");

    systems.abyss.canvas = abyssBox ? abyssBox.querySelector(".abyss-embers") : null;
    systems.abyss.ctx = safeContext(systems.abyss.canvas);

    systems.hero.canvas = heroBox ? heroBox.querySelector(".hero-embers") : null;
    systems.hero.ctx = safeContext(systems.hero.canvas);
  }

  function init() {
    if (disposed || !document.body) return;
    if (initialized) { sync(); return; }
    initialized = true;

    ensureAbyss();
    var hero = document.querySelector(".cover-hero");
    if (hero) ensureHeroFx(hero);
    decorate();
    setupSystems();
    attach();
    sync();
  }

  function boot() {
    if (document.body) init();
    else {
      document.addEventListener("DOMContentLoaded", function onReady() {
        document.removeEventListener("DOMContentLoaded", onReady);
        init();
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* 10. public API                                                      */
  /* ------------------------------------------------------------------ */
  var api = {
    installed: true,
    version: "1.0.0",
    refresh: function () { sync(); },
    destroy: function () {
      if (disposed) return;
      disposed = true;
      stop();
      clearAll();
      if (observerRO) observerRO.disconnect();
      if (observerMO) observerMO.disconnect();
      window.removeEventListener("resize", onWindowResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      unlisten(mqReduce, onMediaChange);
      unlisten(mqSmall, onMediaChange);
    },
    state: function () {
      function snap(sys) {
        var c = sys.canvas;
        return {
          present: !!c,
          cssW: sys.w, cssH: sys.h, dpr: sys.dpr, visible: sys.visible,
          width: c ? c.width : 0, height: c ? c.height : 0,
          particles: sys.items.length
        };
      }
      return {
        installed: true,
        running: state.running,
        rafPending: !!state.rafId,
        view: state.view,
        reducedMotion: prefersReduced(),
        smallViewport: isSmallViewport(),
        hidden: !!document.hidden,
        activeHero: state.activeHero,
        activeAbyss: state.activeAbyss,
        dprCap: DPR_CAP,
        hero: snap(systems.hero),
        abyss: snap(systems.abyss),
        emitters: emitters.length
      };
    }
  };

  window.BOTC_ECLIPSE = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
