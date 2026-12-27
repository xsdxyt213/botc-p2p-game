/* 绯月钟楼 · 原创装饰纹样 —— window.BOTC_ORNAMENTS
   Every value is a complete inline <svg> string. All geometry is original and drawn for this project.
   Colour comes from currentColor (set CSS `color` on the host); no ids, defs, scripts or external assets. */
(function () {
  'use strict';

  var BASE = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
  function svg(vb, body, attrs) {
    return '<svg viewBox="' + vb + '" class="ornament-svg" aria-hidden="true" focusable="false" ' + BASE + ' ' +
      (attrs || 'stroke-width="1.25"') + '>' + body + '</svg>';
  }
  function mirrorX(w, inner) {
    return '<g>' + inner + '</g><g transform="translate(' + w + ' 0) scale(-1 1)">' + inner + '</g>';
  }

  /* ------------------------------------------------------------------ *
   *  divider — 320 x 24 : lozenge star, bilateral acanthus vine
   * ------------------------------------------------------------------ */
  var dividerCore =
    '<path d="M160 2.6 166.8 12 160 21.4 153.2 12Z" stroke-width="1.3" stroke-linejoin="miter" fill="currentColor" fill-opacity=".06"/>' +
    '<path d="M160 7.2 163.2 12 160 16.8 156.8 12Z" fill="currentColor" stroke="none"/>';
  var dividerSide =
    '<circle cx="172.5" cy="12" r="1.1" fill="currentColor" stroke="none"/>' +
    '<path d="M176 12C185 12 185 8.2 194 8.2C211 8.2 211 15.4 228 15.4C240 15.4 240 11.4 252 11.4C266.5 11.4 266.5 14.1 281 14.1C291 14.1 292 12 300 12" stroke-width="1.25"/>' +
    '<path d="M180.4 11.9C182.8 14.8 185.4 16.5 188.2 16.2C191.2 15.9 192.4 12.7 190.4 10.9C188.6 9.3 185.6 10.5 185.8 12.8C186 14.4 188.2 14.8 189.4 13.6C190 13 189.8 12.1 189.2 11.6" stroke-width="1.15"/>' +
    '<path d="M190.8 8.5C195.4 6.5 200.6 5 207.8 4.2C204.6 6.9 200.4 8.5 194 9.4Z" fill="currentColor" stroke="none"/>' +
    '<path d="M224.4 15C229.2 16.2 234.4 17.8 240.6 19.6C235.6 19.8 230.6 18.7 225.6 16.8Z" fill="currentColor" stroke="none"/>' +
    '<path d="M249.2 11.3C253.4 9.5 258 8.2 264 7.4C261 9.8 256.6 11.6 250.8 12.6Z" fill="currentColor" stroke="none"/>' +
    '<path d="M277.6 13.6C282 14.8 286.4 16.3 291.4 18.2C286.8 18 282.4 16.8 279 15.2Z" fill="currentColor" stroke="none"/>' +
    '<path d="M292.6 12.2C300 12 308 11.8 316 12C308.6 12.5 300.6 13.2 293.6 13.6Z" fill="currentColor" stroke="none"/>';
  var divider = svg('0 0 320 24', dividerCore + mirrorX(320, dividerSide));

  /* ------------------------------------------------------------------ *
   *  dividerShort — 160 x 20 : four-petal rosette, paired wing swashes
   * ------------------------------------------------------------------ */
  var shortCore =
    '<g fill="currentColor" fill-opacity=".13" stroke-width="1.15">' +
      '<path d="M80 3.4C77 5.8 77.2 8.6 80 9.7C82.8 8.6 83 5.8 80 3.4Z"/>' +
      '<path d="M86.6 10C84.2 7 81.4 7.2 80.3 10C81.4 12.8 84.2 13 86.6 10Z"/>' +
      '<path d="M80 16.6C77 14.2 77.2 11.4 80 10.3C82.8 11.4 83 14.2 80 16.6Z"/>' +
      '<path d="M73.4 10C75.8 7 78.6 7.2 79.7 10C78.6 12.8 75.8 13 73.4 10Z"/>' +
    '</g>' +
    '<circle cx="80" cy="10" r="1.5" fill="currentColor" stroke="none"/>';
  var shortSide =
    '<path d="M85 8.9C89 6.1 93.2 4.3 98 4.3C106 4.3 111.2 8.2 118 8.2C123.6 8.2 128.2 5.9 136 5.9C141.4 5.9 145.8 8.1 149.4 9" stroke-width="1.15"/>' +
    '<path d="M85 11.1C89 13.9 93.2 15.7 98 15.7C106 15.7 111.2 11.8 118 11.8C123.6 11.8 128.2 14.1 136 14.1C141.4 14.1 145.8 11.9 149.4 11" stroke-width="1.15"/>' +
    '<circle cx="153" cy="10" r="1.25" fill="currentColor" stroke="none"/>' +
    '<circle cx="118" cy="10" r="1.05" fill="currentColor" stroke="none"/>';
  var dividerShort = svg('0 0 160 20', shortCore + mirrorX(160, shortSide), 'stroke-width="1.2"');

  /* ------------------------------------------------------------------ *
   *  corner — 72 x 72, top-left. Rotate 90/180/270 for the other corners.
   * ------------------------------------------------------------------ */
  var corner = svg('0 0 72 72',
    '<path d="M6 67V17C6 9.5 9.5 6 17 6H67" stroke-width="1.3"/>' +
    '<path d="M11.5 51V20C11.5 14.7 14.7 11.5 20 11.5H51" stroke-width="1.05"/>' +
    '<path d="M16.6 16.6C20.6 14.7 26.6 14.2 32 15.8C38.6 17.8 43 22.8 43.2 28.8C43.4 34 39.4 37.8 34.8 36.6C30.8 35.5 29.2 31 31.2 28.2C33 25.8 36.9 26.2 38.2 29C39 31 37.6 32.8 35.8 32.4" stroke-width="1.2"/>' +
    '<path d="M16.6 16.6C14.7 20.6 14.2 26.6 15.8 32C17.8 38.6 22.8 43 28.8 43.2C34 43.4 37.8 39.4 36.6 34.8C35.5 30.8 31 29.2 28.2 31.2C25.8 33 26.2 36.9 29 38.2C31 39 32.8 37.6 32.4 35.8" stroke-width="1.2"/>' +
    '<path d="M39.4 39.4 49.2 49.2" stroke-width="1.1"/>' +
    '<path d="M55.6 50.8 60 55.2 55.6 59.6 51.2 55.2Z" stroke-width="1.3" stroke-linejoin="miter" fill="currentColor" fill-opacity=".14"/>' +
    '<circle cx="55.6" cy="55.2" r="1.05" fill="currentColor" stroke="none"/>'
  );

  /* ------------------------------------------------------------------ *
   *  flourish — 120 x 28 : closing star with calligraphic arcs and dots
   * ------------------------------------------------------------------ */
  var flourishCore =
    '<path d="M60 3.2C60.38 8 61.8 10.2 65.4 10.8C61.8 11.4 60.38 13.6 60 18.4C59.62 13.6 58.2 11.4 54.6 10.8C58.2 10.2 59.62 8 60 3.2Z" fill="currentColor" stroke="none"/>';
  var flourishSide =
    '<path d="M63.4 15C67.2 19.2 70.8 22.2 76.2 22.2C88.2 22.2 98.4 15.6 112.4 8.2" stroke-width="1.25"/>' +
    '<path d="M65.4 13.2C72.6 17.6 81.2 18.6 91.2 15.4" stroke-width="1.05"/>' +
    '<circle cx="94.2" cy="14.3" r=".95" fill="currentColor" stroke="none"/>' +
    '<circle cx="115.4" cy="6.7" r="1.3" fill="currentColor" stroke="none"/>' +
    '<circle cx="117.8" cy="5.4" r=".62" fill="currentColor" stroke="none"/>';
  var flourish = svg('0 0 120 28', '<g transform="translate(0 1.3)">' + flourishCore + mirrorX(120, flourishSide) + '</g>', 'stroke-width="1.2"');

  /* ------------------------------------------------------------------ *
   *  rose — 240 x 240 : original gothic rose window, 24 / 12-fold
   * ------------------------------------------------------------------ */
  var rose = (function () {
    var f = function (v) { return Math.round(v * 100) / 100; };
    function polar(r, deg) {
      var a = deg * Math.PI / 180;
      return [120 + r * Math.sin(a), 120 - r * Math.cos(a)];
    }
    function xy(p) { return f(p[0]) + ' ' + f(p[1]); }
    function rot(x, y, deg) {
      var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      return [120 + x * c - y * s, 120 + x * s + y * c];
    }
    /* pointed arch bay: base on radius rb (+-half deg), apex on ra, centred on deg */
    function arch(count, step, offset, rb, half, ra, close) {
      var a = half * Math.PI / 180;
      var c = rb * Math.sin(a), h = ra - rb * Math.cos(a);
      var rad = f((h * h + c * c) / (2 * c));
      var d = '';
      for (var i = 0; i < count; i++) {
        var t = offset + i * step;
        d += 'M' + xy(polar(rb, t - half)) + 'A' + rad + ' ' + rad + ' 0 0 1 ' + xy(polar(ra, t)) +
          'A' + rad + ' ' + rad + ' 0 0 1 ' + xy(polar(rb, t + half)) + (close ? 'Z' : '');
      }
      return d;
    }
    /* small circular beads / pearls on a ring */
    function pearls(count, offset, dist, r) {
      var d = '';
      for (var i = 0; i < count; i++) {
        var p = polar(dist, offset + i * 360 / count);
        d += 'M' + f(p[0] - r) + ' ' + f(p[1]) + 'a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) +
          ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0';
      }
      return d;
    }
    /* twelve open circles for the small quatrefoil roundels */
    var roundelRings = pearls(12, 15, 68.6, 6.3);
    /* cusped quatrefoil (four overlapping lobes), rotated into each roundel */
    function quatrefoil() {
      var s = 2.626, rl = 2.7;
      var loc = [[s, -s], [s, s], [-s, s], [-s, -s]];
      var d = '';
      for (var k = 0; k < 12; k++) {
        var t = 15 + k * 30;
        d += 'M';
        for (var j = 0; j < 4; j++) {
          var q = rot(loc[j][0], loc[j][1] - 68.6, t);
          d += xy(q) + 'A' + rl + ' ' + rl + ' 0 0 1 ';
        }
        var q0 = rot(loc[0][0], loc[0][1] - 68.6, t);
        d += xy(q0) + 'Z';
      }
      return d;
    }
    /* central {12/5} star polygon */
    function star() {
      var d = 'M' + xy(polar(20.2, 0));
      for (var i = 1; i <= 12; i++) {
        d += 'L' + xy(polar(20.2, ((i * 5) % 12) * 30));
      }
      return d + 'Z';
    }
    return svg('0 0 240 240',
      '<circle cx="120" cy="120" r="114.2" stroke-width="1.8"/>' +
      '<circle cx="120" cy="120" r="110.8" stroke-width="1.05"/>' +
      '<path d="' + arch(24, 15, 0, 95.2, 6.2, 108.5, true) + '" stroke-width="1.35" fill="currentColor" fill-opacity=".055"/>' +
      '<path d="' + pearls(24, 7.5, 101.8, 1.05) + '" fill="currentColor" stroke="none" opacity=".82"/>' +
      '<circle cx="120" cy="120" r="95.2" stroke-width="1.4"/>' +
      '<path d="' + arch(12, 30, 0, 58.3, 9.6, 93.4, true) + '" stroke-width="1.45" fill="currentColor" fill-opacity=".065"/>' +
      '<path d="' + arch(12, 30, 0, 63.6, 6.4, 88.3, false) + '" stroke-width="1.1"/>' +
      '<path d="' + roundelRings + '" stroke-width="1.15"/>' +
      '<path d="' + quatrefoil() + '" stroke-width="1.05" fill="currentColor" fill-opacity=".08"/>' +
      '<circle cx="120" cy="120" r="57.7" stroke-width="1.4"/>' +
      '<circle cx="120" cy="120" r="54.2" stroke-width="1"/>' +
      '<path d="' + arch(12, 30, 0, 27.6, 9, 52, true) + '" stroke-width="1.35" fill="currentColor" fill-opacity=".07"/>' +
      '<path d="' + pearls(12, 15, 39.8, 1.45) + '" fill="currentColor" stroke="none" opacity=".82"/>' +
      '<circle cx="120" cy="120" r="25.4" stroke-width="1.6"/>' +
      '<circle cx="120" cy="120" r="22.2" stroke-width="1"/>' +
      '<path d="' + star() + '" stroke-width="1.35" fill="currentColor" fill-opacity=".09"/>' +
      '<circle cx="120" cy="120" r="5.4" stroke-width="1.4" fill="currentColor" fill-opacity=".22"/>' +
      '<circle cx="120" cy="120" r="1.55" fill="currentColor" stroke="none"/>',
      'stroke-width="1.5"');
  })();

  /* ------------------------------------------------------------------ *
   *  sealStar — 24 x 24 : solid four-point sparkle
   * ------------------------------------------------------------------ */
  var sealStar = svg('0 0 24 24',
    '<path d="M12 1.5C12.42 7 17 11.58 22.5 12C17 12.42 12.42 17 12 22.5C11.58 17 7 12.42 1.5 12C7 11.58 11.58 7 12 1.5Z" fill="currentColor" stroke="none"/>'
  );

  /* ------------------------------------------------------------------ *
   *  ui_player — 64 x 64, 2.8 stroke : Venetian colombina mask
   * ------------------------------------------------------------------ */
  var uiPlayer = svg('0 0 64 64', '<g transform="translate(0 -2.9)">' +
    '<path d="M32 23.2C27.8 19.4 21.6 15.6 14.8 16.2C10.4 16.6 7.2 18.6 6.6 22.2C6 29.8 11.6 39.6 20.2 46.8C24.2 50.2 28.6 52.6 32 53.6C35.4 52.6 39.8 50.2 43.8 46.8C52.4 39.6 58 29.8 57.4 22.2C56.8 18.6 53.6 16.6 49.2 16.2C42.4 15.6 36.2 19.4 32 23.2Z"/>' +
    '<path d="M12.8 28.4C16 24.6 22.4 24.4 26.8 28.4C22.8 32.3 16.2 32.1 12.8 28.4ZM51.2 28.4C48 24.6 41.6 24.4 37.2 28.4C41.2 32.3 47.8 32.1 51.2 28.4Z" stroke-width="2.6"/>' +
    '<path d="M13.4 21.4C17.4 19.2 22.8 19.3 26.8 21.8M50.6 21.4C46.6 19.2 41.2 19.3 37.2 21.8" stroke-width="2.2"/>' +
    '<path d="M32 17.6 34.2 20.6 32 23.6 29.8 20.6Z" fill="currentColor" stroke="none"/>' +
    '<path d="M32 26.6V36.8M14.8 36.4C18.2 39 22 40.6 26 41.2M49.2 36.4C45.8 39 42 40.6 38 41.2" stroke-width="2.2"/></g>',
    'stroke-width="2.8"');

  /* ------------------------------------------------------------------ *
   *  ui_storyteller — 64 x 64, 2.8 stroke : gothic night lantern
   * ------------------------------------------------------------------ */
  var uiStoryteller = svg('0 0 64 64', '<g transform="translate(0 -1.1)">' +
    '<circle cx="32" cy="8.6" r="3.4"/>' +
    '<path d="M32 12.6 21.6 20M32 12.6 42.4 20M19.2 20H44.8"/>' +
    '<path d="M23.8 20.2V44.8C23.8 46.3 25 47.5 26.5 47.5H37.5C39 47.5 40.2 46.3 40.2 44.8V20.2M24 24.2H40"/>' +
    '<path d="M26.6 42.8V32.2C26.6 29.6 29.5 27.4 32 24.8C34.5 27.4 37.4 29.6 37.4 32.2V42.8Z" stroke-width="2.1"/>' +
    '<path d="M32 30.5C34.2 33.3 35.3 35.1 35.3 37.2C35.3 39.2 33.8 40.8 32 40.8C30.2 40.8 28.7 39.2 28.7 37.2C28.7 35.1 29.8 33.3 32 30.5Z" fill="currentColor" fill-opacity=".24" stroke-width="2.1"/>' +
    '<path d="M26.6 47.5 21.4 53.4H42.6L37.4 47.5M32 53.4V56.2"/>' +
    '<path d="M32 56.2 34.2 58.6 32 61 29.8 58.6Z" fill="currentColor" stroke="none"/></g>',
    'stroke-width="2.8"');

  /* ------------------------------------------------------------------ *
   *  moon — 48 x 48 : crescent emblem with companion star
   * ------------------------------------------------------------------ */
  var moon = svg('0 0 48 48',
    '<circle cx="24" cy="24" r="22" stroke-width="1.05" opacity=".85"/>' +
    '<path d="M23.86 8.22A15.8 15.8 0 1 0 37.16 31.02A13.2 13.2 0 1 1 23.86 8.22Z" stroke-width="1.5" fill="currentColor" fill-opacity=".13"/>' +
    '<path d="M20.92 12.18A12 12 0 1 0 26.71 35.41" stroke-width=".95" opacity=".8"/>' +
    '<path d="M36.1 10.2C36.4 13.3 37.5 15.2 40.7 16C37.5 16.8 36.4 18.7 36.1 21.8C35.8 18.7 34.7 16.8 31.5 16C34.7 15.2 35.8 13.3 36.1 10.2Z" fill="currentColor" stroke="none"/>' +
    '<circle cx="38.4" cy="24.2" r="1.05" fill="currentColor" stroke="none"/>',
    'stroke-width="1.3"');

  /* ------------------------------------------------------------------ *
   *  sun — 48 x 48 : eight flame rays, eight short ticks, double hub
   * ------------------------------------------------------------------ */
  var sun = (function () {
    var b = '<circle cx="24" cy="24" r="22" stroke-width="1.05" opacity=".85"/>';
    for (var i = 0; i < 8; i++) {
      var r1 = ' transform="rotate(' + (i * 45) + ' 24 24)"';
      var r2 = ' transform="rotate(' + (i * 45 + 22.5) + ' 24 24)"';
      b += '<path d="M22.29 14.76C22.58 11.6 23.2 8.4 24 4.2C24.8 8.4 25.42 11.6 25.71 14.76Z" fill="currentColor" fill-opacity=".14" stroke-width="1.25"' + r1 + '/>';
      b += '<path d="M24 12.9V8.6" stroke-width="1.15"' + r2 + '/>';
    }
    b += '<circle cx="24" cy="24" r="6.8" stroke-width="1.5" fill="currentColor" fill-opacity=".1"/>' +
      '<circle cx="24" cy="24" r="3.6" stroke-width="1"/>' +
      '<circle cx="24" cy="24" r="1.4" fill="currentColor" stroke="none"/>';
    return svg('0 0 48 48', b, 'stroke-width="1.3"');
  })();

  window.BOTC_ORNAMENTS = {
    divider: divider,
    dividerShort: dividerShort,
    corner: corner,
    flourish: flourish,
    rose: rose,
    sealStar: sealStar,
    ui_player: uiPlayer,
    ui_storyteller: uiStoryteller,
    moon: moon,
    sun: sun
  };
})();
