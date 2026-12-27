/* Crimson Vigil art runtime: original SVG emblems + ornament injection.
   Loaded after art/emblems.js and art/ornaments.js, before online.js. */
(function () {
  "use strict";
  var A = (window.BOTC_ART = window.BOTC_ART || {});

  function emblem(id) {
    var map = window.BOTC_ART_EMBLEMS || {};
    return map[id] || map.blank || "";
  }
  function ornament(name) {
    var map = window.BOTC_ORNAMENTS || {};
    return map[name] || "";
  }

  /* Inline emblem for a role id (falls back to the anonymous mask). */
  A.icon = function (id) {
    var svg = emblem(id);
    return svg ? '<span class="em-icon">' + svg + "</span>" : "";
  };
  /* Inline ornament string, for markup built dynamically. */
  A.ornament = function (name, cls) {
    var svg = ornament(name);
    return svg ? '<span class="orn-inline' + (cls ? " " + cls : "") + '">' + svg + "</span>" : "";
  };
  /* Centre medallion symbol used by the round table. */
  A.centerIcon = function (symbol) {
    var map = { "☾": "moon", "☽": "moon", "☼": "sun", "✦": "sealStar", "❖": "sealStar" };
    var name = map[symbol] || "sealStar";
    var svg = ornament(name);
    return svg ? '<span class="center-orn center-orn-' + name + '">' + svg + "</span>" : symbol || "";
  };
  A.roleName = function (id) {
    var r = window.BOTC_DATA && window.BOTC_DATA.ROLES && window.BOTC_DATA.ROLES[id];
    return r ? r.name : "";
  };

  /* Paint [data-ornament] placeholders. Safe to call again on fresh DOM. */
  function paint(root) {
    root = root || document;
    var nodes = root.querySelectorAll ? root.querySelectorAll("[data-ornament]") : [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.getAttribute("data-ornament-painted")) continue;
      var svg = ornament(el.getAttribute("data-ornament"));
      if (!svg) continue;
      el.innerHTML = svg;
      el.setAttribute("data-ornament-painted", "1");
    }
  }
  A.paint = paint;

  function span(cls, html) {
    var s = document.createElement("span");
    s.className = cls;
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = html || "";
    return s;
  }

  function decorate() {
    paint(document);
    var choices = document.querySelectorAll(".role-choice");
    for (var i = 0; i < choices.length; i++) {
      if (choices[i].querySelector(".role-choice-watermark")) continue;
      var isSt = choices[i].classList.contains("role-choice-st");
      choices[i].appendChild(span("role-choice-watermark", ornament(isSt ? "ui_storyteller" : "ui_player")));
    }
    var forms = document.querySelectorAll(".role-form");
    for (var j = 0; j < forms.length; j++) {
      if (forms[j].querySelector(".form-rose")) continue;
      forms[j].appendChild(span("form-rose", ornament("rose")));
    }
    var board = document.querySelector(".online-board-card");
    if (board && !board.querySelector(".board-rose")) {
      board.insertBefore(span("board-rose", ornament("rose")), board.firstChild);
    }
    var side = document.querySelector(".online-sidebar");
    if (side && !side.querySelector(".side-orn")) side.appendChild(span("side-orn", ornament("flourish")));
    document.documentElement.classList.add("art-ready");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", decorate);
  else decorate();
})();
