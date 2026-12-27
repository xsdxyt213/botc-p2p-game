(function () {
  'use strict';

  var A = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" class="emblem-svg" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';

  var unknownMark = '<svg ' + A + '>'
    + '<path d="M32 10.5c8.6 0 14.8 6.6 14.8 16.8 0 7.4-2.2 13.8-6.2 19.4-2.4 3.4-5 5.3-8.6 6.8-3.6-1.5-6.2-3.4-8.6-6.8-4-5.6-6.2-12-6.2-19.4C17.2 17.1 23.4 10.5 32 10.5z" fill="currentColor" fill-opacity=".06"/>'
    + '<path d="M32 16.6v31.8" stroke-width="1.8" opacity=".75"/>'
    + '<path d="M28.7 17.5l6.6 4.2M35.3 17.5l-6.6 4.2M28.7 33.1l6.6 4.2M35.3 33.1l-6.6 4.2M28.7 40.5l6.6 4.2M35.3 40.5l-6.6 4.2" stroke-width="2.2"/>'
    + '<path d="M22.8 28.2c2-2.6 5.6-2.9 7.8-.6-1.8 2.6-5.5 3.1-7.8.6zM41.2 28.2c-2-2.6-5.6-2.9-7.8-.6 1.8 2.6 5.5 3.1 7.8.6z" fill="currentColor" stroke="none" opacity=".55"/>'
    + '</svg>';

  window.BOTC_ART_EMBLEMS = {
    // ── 镇民 Townsfolk ──────────────────────────────────────────────
    "washerwoman": '<svg ' + A + '>'
      + '<path d="M20 40l2-23c.3-2.1 2-3.5 4.1-3.5h9.8c2.1 0 3.8 1.4 4.1 3.5l2 23z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M23.6 20h14.8M24.6 25.8h12.8M25.5 31.3h11M26.3 36.4h9.4"/>'
      + '<path d="M9 38.5h46"/>'
      + '<path d="M12.2 38.5c1.5 8.1 6.6 13 14 13h11.6c7.4 0 12.5-4.9 14-13"/>'
      + '<path d="M21.2 51.5l-1.8 2.8M42.8 51.5l1.8 2.8"/>'
      + '<path d="M22.5 45.2c2.6-1.8 4.6 1.8 7.3 0s4.7 1.8 7.4 0 4.7 1.8 7.3 0" stroke-width="2"/>'
      + '<circle cx="43.8" cy="22.4" r="4"/>'
      + '<circle cx="47.8" cy="16.2" r="2"/>'
      + '<circle cx="39.8" cy="13.6" r="1.6"/>'
      + '<path d="M42.5 20.7c.5-.8 1.3-1.4 2.2-1.6" stroke-width="1.3"/>'
      + '</svg>',

    "librarian": '<svg ' + A + '>'
      + '<path d="M17 15.7l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor" stroke="none"/>'
      + '<path d="M46.8 13l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor" stroke="none"/>'
      + '<path d="M32 11c3.8 4.4 6.4 6.6 6.4 10.3a6.4 6.4 0 0 1-12.8 0c0-2.5 1.4-4.4 3.1-6.3.3 1.2.8 2.1 1.7 2.8-.1-2.6.6-4.7 1.6-6.8z" fill="currentColor" fill-opacity=".14"/>'
      + '<path d="M32 20.6c1.3 1.6 2.1 2.6 2.1 3.8a2.1 2.1 0 0 1-4.2 0c0-1.1.7-2 1.3-2.7.1.6.3.9.6 1.1-.1-.9.1-1.6.2-2.2z" fill="currentColor" stroke="none"/>'
      + '<path d="M32 29.3c-4.8-3-11.2-3.6-17-1.8v20c5.8-1.8 12.2-1.2 17 1.8 4.8-3 11.2-3.6 17-1.8v-20c-5.8-1.8-12.2-1.2-17 1.8z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M32 29.3v20"/>'
      + '<path d="M18.8 31.9c3.2-.6 6.2-.2 8.6 1.2M18.8 36.7c3.2-.6 6.2-.2 8.6 1.2M36.6 33.1c2.4-1.4 5.4-1.8 8.6-1.2M36.6 37.9c2.4-1.4 5.4-1.8 8.6-1.2" stroke-width="1.8" opacity=".65"/>'
      + '</svg>',

    "investigator": '<svg ' + A + '>'
      + '<circle cx="32" cy="26.5" r="14.5" stroke-width="3"/>'
      + '<path d="M43 37.5l7.5 7.5" stroke-width="4.2"/>'
      + '<path d="M23.4 19.6c2.2-2.7 5.2-4.5 8.3-5.2" stroke-width="1.7" opacity=".6"/>'
      + '<path d="M22.5 26.5c3-4.6 6.3-6.6 9.5-6.6s6.5 2 9.5 6.6c-3 4.6-6.5 6.6-9.5 6.6s-6.5-2-9.5-6.6z" stroke-width="2.2"/>'
      + '<circle cx="32" cy="26.5" r="3.2" fill="currentColor" stroke="none"/>'
      + '<g transform="rotate(-30 16 48)" stroke-width="2.2">'
      + '<ellipse cx="16" cy="44.6" rx="2.5" ry="3.5"/>'
      + '<ellipse cx="16" cy="50.2" rx="2" ry="1.9"/>'
      + '</g>'
      + '<g transform="rotate(-24 10.5 36.2)" stroke-width="1.8">'
      + '<ellipse cx="10.5" cy="33.2" rx="1.7" ry="2.3"/>'
      + '<ellipse cx="10.5" cy="38" rx="1.5" ry="1.5"/>'
      + '</g>'
      + '</svg>',

    "chef": '<svg ' + A + '>'
      + '<path d="M23 29C17.2 29.2 13 25.4 13 21 13 16.7 16.2 13.7 20 13.6 20.6 10.2 24.4 8.4 28 9.6 29.4 8 34.6 8 36 9.6 39.6 8.4 43.4 10.2 44 13.6 47.8 13.7 51 16.7 51 21 51 25.4 46.8 29.2 41 29"/>'
      + '<path d="M23 29v7.5c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V29"/>'
      + '<path d="M10.5 42.5H38v8.8c0 1.8-1.4 3.2-3.2 3.2H13.7c-1.8 0-3.2-1.4-3.2-3.2z" fill="currentColor" fill-opacity=".08"/>'
      + '<path d="M38 46.9h13.8c1.4 0 2.4 1 2.4 2.4s-1 2.4-2.4 2.4H38"/>'
      + '<circle cx="18.2" cy="47.4" r="1.9" fill="currentColor" stroke="none"/>'
      + '<circle cx="45.4" cy="49.3" r=".8" fill="currentColor" stroke="none"/>'
      + '<circle cx="50.4" cy="49.3" r="1" fill="currentColor" stroke="none"/>'
      + '</svg>',

    "empath": '<svg ' + A + '>'
      + '<g transform="translate(0 2)">'
      + '<path d="M21.5 39.5C17.5 36.3 9.5 30.2 9.5 23 9.5 18.6 12.8 15.2 17 15.2c1.9 0 3.5.9 4.5 2.5 1-1.6 2.6-2.5 4.5-2.5 5.2 0 7.5 3.4 7.5 7.8 0 7.2-8 13.3-12 16.5z" fill="currentColor" fill-opacity=".07"/>'
      + '<path d="M43.5 44.5C40 41.5 32.5 36 32.5 29.5 32.5 25.4 35.5 22.4 39.2 22.4c1.6 0 3 .7 4.3 1.9 1.3-1.2 2.7-1.9 4.3-1.9 3.7 0 6.7 3 6.7 7.1 0 6.5-7.5 12-11 15z" fill="currentColor" fill-opacity=".07"/>'
      + '<path d="M14.5 24.4h3.4l1.9-4.6 3.2 9 2.1-6 1.4 1.8h3.1" stroke-width="1.8"/>'
      + '</g>'
      + '</svg>',

    "fortune_teller": '<svg ' + A + '>'
      + '<circle cx="32" cy="26.5" r="15"/>'
      + '<path d="M34.3 23.3A8 8 0 1 0 34.3 33.7 6.6 6.6 0 1 1 34.3 23.3z" fill="currentColor" fill-opacity=".2"/>'
      + '<path d="M38 18.1l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="currentColor" stroke="none"/>'
      + '<circle cx="39.4" cy="29.6" r="1" fill="currentColor" stroke="none"/>'
      + '<circle cx="26.8" cy="18.3" r=".9" fill="currentColor" stroke="none"/>'
      + '<path d="M21.5 47.3c2-4 5.8-6.2 10.5-6.2s8.5 2.2 10.5 6.2z"/>'
      + '<path d="M26.8 47.3l1.6 5.7M37.2 47.3l-1.6 5.7"/>'
      + '<path d="M21.5 53h21"/>'
      + '<path d="M32 48.8l1.6 1.7-1.6 1.7-1.6-1.7z" fill="currentColor" stroke="none"/>'
      + '<path d="M11.8 16.6l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9zM53.2 34.8l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" fill="currentColor" stroke="none" opacity=".75"/>'
      + '</svg>',

    "undertaker": '<svg ' + A + '>'
      + '<path d="M9.5 52V28.5a11 11 0 0 1 22 0V52z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M7 52h27"/>'
      + '<path d="M20.5 25.5v13M15.5 30.5h10" stroke-width="2"/>'
      + '<g transform="translate(50.2 10.2) rotate(17) scale(.76)">'
      + '<rect x="-5" y="0" width="10" height="11" rx="4"/>'
      + '<path d="M0 11v22.5"/>'
      + '<path d="M-3.2 33.3h6.4" stroke-width="3.2"/>'
      + '<path d="M-5.5 36h11v10.5c0 4.2-3.6 8-5.5 10.5-1.9-2.5-5.5-6.3-5.5-10.5z" fill="currentColor" fill-opacity=".1"/>'
      + '</g>'
      + '</svg>',

    "monk": '<svg ' + A + '>'
      + '<path d="M32 10.5C25.5 16.5 19.5 23.5 19.5 32c0 4.2 2 7.9 5.3 11l1.3 3h11.8l1.3-3c3.3-3.1 5.3-6.8 5.3-11 0-8.5-6-15.5-12.5-21.5z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M32 11v31"/>'
      + '<path d="M32 28.5c-1.8 2.5-4.1 4-6.8 5M32 28.5c1.8 2.5 4.1 4 6.8 5" stroke-width="2"/>'
      + '<path d="M23.4 39.3c5.4 2.3 11.8 2.3 17.2 0" stroke-width="2.2"/>'
      + '<g fill="currentColor" stroke="none">'
      + '<circle cx="22.6" cy="44.8" r="1.35"/><circle cx="21.6" cy="48" r="1.35"/><circle cx="22.5" cy="51.2" r="1.35"/><circle cx="24.9" cy="53.7" r="1.35"/><circle cx="28.2" cy="55.1" r="1.35"/>'
      + '<circle cx="41.4" cy="44.8" r="1.35"/><circle cx="42.4" cy="48" r="1.35"/><circle cx="41.5" cy="51.2" r="1.35"/><circle cx="39.1" cy="53.7" r="1.35"/><circle cx="35.8" cy="55.1" r="1.35"/>'
      + '</g>'
      + '<path d="M32 51.8v4.1M30.2 53.6h3.6" stroke-width="1.6"/>'
      + '</svg>',

    "ravenkeeper": '<svg ' + A + '>'
      + '<path d="M52.2 19.8L44.3 14.8C42.5 12.4 38.6 12.1 36 14.2C34.5 15.5 33.6 17.5 32.7 19.7C31.2 23.2 28.4 25.8 25 28.6L10.2 39.2L21 35.7C22.8 35.1 24.2 34.7 25.2 34.2C26.8 36.4 29.2 37.6 32.2 37.6C37.8 37.6 42.6 34.8 44.1 30.5C44.9 28.4 45 25.7 45.8 23.6L45.7 21.9Z" fill="currentColor" fill-opacity=".06"/>'
      + '<circle cx="40.1" cy="17.4" r="1.15" fill="currentColor" stroke="none"/>'
      + '<path d="M33.6 22.7c4.7 1.9 7.5 5 8.2 9.5-5.6 1.5-10.8-.4-14.7-5.3 2.4.5 4.4 1.5 6.2 2.8-.5-2.4-.5-4.8.3-7z" fill="currentColor" fill-opacity=".13"/>'
      + '<path d="M33.2 25.8c2.5 1.2 4.5 2.9 6.1 5" stroke-width="1.3" opacity=".65"/>'
      + '<path d="M31.2 37.4v4.1M34.6 37.4v4.1" stroke-width="2.2"/>'
      + '<path d="M19.5 55V41.5h6V45.5h4V41.5h6V45.5h4V41.5h6V55z" fill="currentColor" fill-opacity=".05"/>'
      + '<path d="M30.8 52v-2.2a1.7 1.7 0 0 1 3.4 0V52z" fill="currentColor" fill-opacity=".1"/>'
      + '<path d="M22 51.5h3.2M39.8 51.5H43" stroke-width="1.6" opacity=".6"/>'
      + '</svg>',

    "virgin": '<svg ' + A + '>'
      + '<g transform="translate(0 6.4)">'
      + '<circle cx="23.4" cy="13" r="4.2" stroke-width="1.9" opacity=".8"/>'
      + '<path d="M11.8 26.5L17.6 23.7C19.8 19.2 25.4 19.3 27.5 23.7C31.5 25.2 35.2 28 39 31.2L52.2 29.4L45.6 33.4L50.2 36L43 35.4L46.2 39.5L36.8 34.2C34.8 36.8 30.8 37.6 27 36.2C22.8 34.8 19.4 31.6 17.4 27.9L11.8 26.5Z" fill="currentColor" fill-opacity=".06"/>'
      + '<circle cx="21.9" cy="23.3" r="1.05" fill="currentColor" stroke="none"/>'
      + '<path d="M29.4 26.2C31.8 20 36.8 14.6 44.6 11.4C45.4 16.2 43.8 22 40.4 26.3C38.6 28.6 36.2 30.2 33.6 30.8C32.2 29.2 30.8 27.6 29.4 26.2Z" fill="currentColor" fill-opacity=".09"/>'
      + '<path d="M31.6 26.3c3.6-4.6 7.5-8.2 11.7-11.1" stroke-width="1.4" opacity=".6"/>'
      + '<path d="M48.8 14.6l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" fill="currentColor" stroke="none"/>'
      + '</g>'
      + '</svg>',

    "slayer": '<svg ' + A + '>'
      + '<path d="M24 11.5C13.4 16.8 10.5 25 10.5 32s2.9 15.2 13.5 20.5" stroke-width="3.6"/>'
      + '<path d="M24 11.5L17.6 32 24 52.5" stroke-width="1.8" opacity=".85"/>'
      + '<path d="M9.5 32H46.5" stroke-width="2.4"/>'
      + '<path d="M9.5 32l6.6-3.8v3.8zM9.5 32l6.6 3.8v-3.8z" fill="currentColor" fill-opacity=".24"/>'
      + '<path d="M12.2 32l4-2.3M12.2 32l4 2.3" stroke-width="1.3" opacity=".65"/>'
      + '<path d="M27 32c-3.2-.3-6-1.6-8.2-4.2 3.3.1 6.2 1.5 8.2 4.2zM27 32c-3.2.3-6 1.6-8.2 4.2 3.3-.1 6.2-1.5 8.2-4.2z" fill="currentColor" fill-opacity=".24"/>'
      + '<path d="M54 32l-8.8-5v10z" fill="currentColor" fill-opacity=".24"/>'
      + '<circle cx="24" cy="11.5" r="1.5" fill="currentColor" stroke="none"/><circle cx="24" cy="52.5" r="1.5" fill="currentColor" stroke="none"/>'
      + '</svg>',

    "soldier": '<svg ' + A + '>'
      + '<path d="M10.8 14h26v20c0 9-8 15.5-13 19-5-3.5-13-10-13-19z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M15.2 18.5h17.2v15c0 6.3-5.4 11-8.6 13.3-3.2-2.3-8.6-7-8.6-13.3z" stroke-width="1.4" opacity=".55"/>'
      + '<path d="M48 9.8l2.7 4.7v26h-5.4v-26z" fill="currentColor" fill-opacity=".1"/>'
      + '<path d="M48 15.5v19" stroke-width="1.2" opacity=".55"/>'
      + '<path d="M42.4 40.5h11.2" stroke-width="3.4"/>'
      + '<path d="M48 40.5v9.6" stroke-width="2.8"/>'
      + '<circle cx="48" cy="52.2" r="2.3" fill="currentColor" fill-opacity=".12"/>'
      + '</svg>',

    "mayor": '<svg ' + A + '>'
      + '<path d="M22 28.5V15c0-2 1.6-3.7 3.7-3.7h12.6c2.1 0 3.7 1.7 3.7 3.7v13.5z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M22.3 23.3h19.4"/>'
      + '<path d="M32 20.9l2.4 2.4-2.4 2.4-2.4-2.4z" fill="currentColor" stroke="none" opacity=".8"/>'
      + '<path d="M12.5 26c-2.3 2.4-.8 5 2.4 5.9 5.2 1.6 11.1 2.3 17.1 2.3s11.9-.7 17.1-2.3c3.2-.9 4.7-3.5 2.4-5.9"/>'
      + '<g stroke-width="1.9">'
      + '<circle cx="16.2" cy="37.2" r="2"/><circle cx="18.7" cy="40" r="2"/><circle cx="21.8" cy="42.4" r="2"/><circle cx="25.4" cy="44.2" r="2"/>'
      + '<circle cx="47.8" cy="37.2" r="2"/><circle cx="45.3" cy="40" r="2"/><circle cx="42.2" cy="42.4" r="2"/><circle cx="38.6" cy="44.2" r="2"/>'
      + '</g>'
      + '<circle cx="32" cy="47.3" r="5.4" fill="currentColor" fill-opacity=".1"/>'
      + '<path d="M32 43.7l1.2 2.4 2.4 1.2-2.4 1.2-1.2 2.4-1.2-2.4-2.4-1.2 2.4-1.2z" fill="currentColor" stroke="none"/>'
      + '</svg>',

    // ── 外来者 Outsiders ────────────────────────────────────────────
    "butler": '<svg ' + A + '>'
      + '<path d="M31 15.3L17.8 10.2c-1.8-.6-3.2.7-3.2 2.4v5.2c0 1.7 1.4 3 3.2 2.4L31 15.3z" fill="currentColor" fill-opacity=".08"/>'
      + '<path d="M33 15.3l13.2-5.1c1.8-.6 3.2.7 3.2 2.4v5.2c0 1.7-1.4 3-3.2 2.4L33 15.3z" fill="currentColor" fill-opacity=".08"/>'
      + '<rect x="29.3" y="11.4" width="5.4" height="7.8" rx="2" fill="currentColor" fill-opacity=".14"/>'
      + '<rect x="29.3" y="22.8" width="5.4" height="2.8" rx="1.2"/>'
      + '<path d="M30.2 25.4h3.6v2.4c0 1.8.8 3 2.6 4.4 1.5 1.2 1.8 2.6 1.8 4.6v6.2c0 .7-.5 1.2-1.2 1.2H27c-.7 0-1.2-.5-1.2-1.2v-6.2c0-2 .3-3.4 1.8-4.6 1.8-1.4 2.6-2.6 2.6-4.4z" fill="currentColor" fill-opacity=".07"/>'
      + '<rect x="28.3" y="35.6" width="7.4" height="5.4" rx="1.2"/>'
      + '<path d="M32 37.2l1.4 1.1-1.4 1.1-1.4-1.1z" fill="currentColor" stroke="none"/>'
      + '<path d="M42.8 32h7.4c0 4.4-1.6 7.2-3.7 7.7-2.1-.5-3.7-3.3-3.7-7.7z"/>'
      + '<path d="M46.5 39.7v5.4M43.5 45.1h6"/>'
      + '<ellipse cx="32" cy="48.2" rx="21" ry="3.8" fill="currentColor" fill-opacity=".06"/>'
      + '</svg>',

    "drunk": '<svg ' + A + '>'
      + '<g transform="translate(0 -3.8)">'
      + '<g transform="translate(39 22) rotate(60) scale(.88)">'
      + '<path d="M-9 0h18c0 7-3 12.5-7.2 14.8V20h-3.6v-5.2C-6 12.5-9 7-9 0z" fill="currentColor" fill-opacity=".07"/>'
      + '<path d="M-7.7 5.4c5 1.7 10.4 1.7 15.4 0" stroke-width="1.6"/>'
      + '<path d="M0 20v11.5M-8.5 31.5h17"/>'
      + '</g>'
      + '<circle cx="44.6" cy="34.8" r="1.5" fill="currentColor" stroke="none"/>'
      + '<path d="M46.4 36.8c1.9 2.5 2.8 4 2.8 5.5a2.8 2.8 0 0 1-5.6 0c0-1.5.9-3 2.8-5.5z" fill="currentColor" fill-opacity=".18"/>'
      + '<circle cx="47.6" cy="48.2" r="1.3" fill="currentColor" stroke="none"/>'
      + '<g transform="rotate(-28 24 50)" fill="currentColor" fill-opacity=".08"><ellipse cx="24" cy="48" rx="2.5" ry="3.8"/><ellipse cx="24" cy="53.4" rx="2.1" ry="1.9"/></g>'
      + '<g transform="rotate(-8 35 50.4)" fill="currentColor" fill-opacity=".08"><ellipse cx="35" cy="48.4" rx="2.5" ry="3.8"/><ellipse cx="35" cy="53.8" rx="2.1" ry="1.9"/></g>'
      + '<ellipse cx="47" cy="52.6" rx="7.2" ry="2.4" fill="currentColor" fill-opacity=".12"/>'
      + '<path d="M42.6 52.6c2 1.2 5.2 1.4 8.2.2M45.2 51.2c1.3.3 2.7.2 4-.1" stroke-width="1.3" opacity=".65"/>'
      + '</g>'
      + '</svg>',

    "recluse": '<svg ' + A + '>'
      + '<path d="M32 9.3C26.2 10.7 21.4 17.4 19.7 27.2 18 35.8 15.6 45.5 13.5 54.5L19.8 52.2 23.6 54.2 27.2 52.5 32 55 36.8 52.5 40.4 54.2 44.2 52.2 50.5 54.5C48.4 45.5 46 35.8 44.3 27.2 42.6 17.4 37.8 10.7 32 9.3Z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M32 15.8c-4.2 0-7.4 3.7-7.4 8.2 0 4.1 3.1 7 7.4 7s7.4-2.9 7.4-7c0-4.5-3.2-8.2-7.4-8.2z" fill="currentColor" fill-opacity=".16"/>'
      + '<path d="M23.8 36.2c-.8 4.2-2 8.2-3.6 12M40.2 36.2c.8 4.2 2 8.2 3.6 12" stroke-width="1.7" opacity=".55"/>'
      + '<path d="M24.8 29.8L32 34.4M39.2 29.8L32 34.4" stroke-width="1.6"/>'
      + '<circle cx="32" cy="36" r="1.6"/>'
      + '<path d="M27.2 40.3l2-3.1h5.6l2 3.1z" fill="currentColor" fill-opacity=".1"/>'
      + '<path d="M28 40.3h8l-.9 8.2h-6.2z" fill="currentColor" fill-opacity=".1"/>'
      + '<path d="M32 42.9c1.7 1.9 2.5 3 2.5 4.3a2.5 2.5 0 0 1-5 0c0-1.3.8-2.4 2.5-4.3z" fill="currentColor" stroke="none"/>'
      + '<path d="M28.4 49h7.2" stroke-width="2.4"/>'
      + '<circle cx="32" cy="51" r="1.1" fill="currentColor" stroke="none"/>'
      + '</svg>',

    "saint": '<svg ' + A + '>'
      + '<g transform="translate(0 2.2)">'
      + '<circle cx="32" cy="15.2" r="5.2" stroke-width="2.2"/>'
      + '<g transform="translate(32 32) scale(.94) translate(-32 -32)">'
      + '<path d="M29 38C26.2 30.2 19.8 22.8 10.4 18.1 9.7 17.9 9.2 18.4 9.5 19.1 11.4 25 14.6 30.2 18.8 34.5 17.2 34 15.8 33.9 14.4 34.1 15.4 37.7 18.5 41.1 23 43.5 21.8 43.5 20.7 43.8 19.8 44.3 22.1 47.2 25.4 48.9 28.5 49.1 29.2 45.4 29.2 41.8 29 38Z" fill="currentColor" fill-opacity=".08"/>'
      + '<path d="M26.6 35.6C22.2 30.3 17.3 25.7 12.6 22.5M25.6 39.9C22.1 36.6 19 33.9 16.5 31.1M26.8 43.6C24.3 41.8 22.2 39.8 20.6 37.6" stroke-width="1.7" opacity=".6"/>'
      + '</g>'
      + '<g transform="translate(64 0) scale(-1 1)">'
      + '<g transform="translate(32 32) scale(.94) translate(-32 -32)">'
      + '<path d="M29 38C26.2 30.2 19.8 22.8 10.4 18.1 9.7 17.9 9.2 18.4 9.5 19.1 11.4 25 14.6 30.2 18.8 34.5 17.2 34 15.8 33.9 14.4 34.1 15.4 37.7 18.5 41.1 23 43.5 21.8 43.5 20.7 43.8 19.8 44.3 22.1 47.2 25.4 48.9 28.5 49.1 29.2 45.4 29.2 41.8 29 38Z" fill="currentColor" fill-opacity=".08"/>'
      + '<path d="M26.6 35.6C22.2 30.3 17.3 25.7 12.6 22.5M25.6 39.9C22.1 36.6 19 33.9 16.5 31.1M26.8 43.6C24.3 41.8 22.2 39.8 20.6 37.6" stroke-width="1.7" opacity=".6"/>'
      + '</g>'
      + '</g>'
      + '<path d="M32 27.5l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="currentColor" fill-opacity=".16"/>'
      + '</g>'
      + '</svg>',

    // ── 爪牙 Minions ────────────────────────────────────────────────
    "poisoner": '<svg ' + A + '>'
      + '<path d="M28.7 15.2V11.5c0-.9.7-1.6 1.6-1.6h3.4c.9 0 1.6.7 1.6 1.6v3.7z" fill="currentColor" fill-opacity=".15"/>'
      + '<path d="M26.5 15.3h11M28.5 15.3v5.3M35.5 15.3v5.3"/>'
      + '<circle cx="32" cy="36" r="15.5" fill="currentColor" fill-opacity=".05"/>'
      + '<circle cx="26.4" cy="25.4" r="1.4" fill="currentColor" stroke="none" opacity=".55"/>'
      + '<circle cx="38.2" cy="24.2" r="1.8" fill="currentColor" stroke="none" opacity=".55"/>'
      + '<path d="M32 28.2c-4 0-7.2 2.8-7.2 6.5 0 2.3 1.1 3.9 2.8 5v2.3c0 1 .8 1.8 1.8 1.8h5.2c1 0 1.8-.8 1.8-1.8v-2.3c1.7-1.1 2.8-2.7 2.8-5 0-3.7-3.2-6.5-7.2-6.5z" fill="currentColor" fill-opacity=".09"/>'
      + '<circle cx="29.1" cy="34.5" r="1.7" fill="currentColor" stroke="none"/>'
      + '<circle cx="34.9" cy="34.5" r="1.7" fill="currentColor" stroke="none"/>'
      + '<path d="M32 36.7l1.1 1.9h-2.2z" fill="currentColor" stroke="none"/>'
      + '<path d="M29.9 42.3v1.8M32 42.3v1.8M34.1 42.3v1.8" stroke-width="1.2"/>'
      + '</svg>',

    "spy": '<svg ' + A + '>'
      + '<path d="M25.8 25.5C21 24.8 16 21.8 12.2 16.6c6.2.2 11.6 2.2 15.8 6.1z" fill="currentColor" fill-opacity=".07"/>'
      + '<path d="M38.2 25.5C43 24.8 48 21.8 51.8 16.6c-6.2.2-11.6 2.2-15.8 6.1z" fill="currentColor" fill-opacity=".07"/>'
      + '<path d="M16.6 19.6c3.6 2.8 6.7 4 10 4.4M47.4 19.6c-3.6 2.8-6.7 4-10 4.4" stroke-width="1.4" opacity=".55"/>'
      + '<path d="M32 13.4A10.6 10.6 0 0 0 25.7 32.6L23.5 49c-.3 1.9 1.2 3.4 3.1 3.4h10.8c1.9 0 3.4-1.5 3.1-3.4l-2.2-16.4A10.6 10.6 0 0 0 32 13.4z" fill="currentColor" fill-opacity=".07"/>'
      + '<circle cx="32" cy="18.1" r="2.2" fill="currentColor" fill-opacity=".16"/>'
      + '<path d="M32 20.3v6.8" stroke-width="3.2"/>'
      + '<path d="M25 27.1h14" stroke-width="2.8"/>'
      + '<path d="M28.8 28.8h6.4L32 53.5z" fill="currentColor" fill-opacity=".14"/>'
      + '<path d="M32 31v18.5" stroke-width="1.2" opacity=".7"/>'
      + '</svg>',

    "scarlet_woman": '<svg ' + A + '>'
      + '<path d="M32 38.2c-7.6 0-13.8-5-13.8-11.5 0-2.4.8-4.6 2.2-6.5 1.2-4.4 4.7-7.6 9.2-7.6h4.8c4.5 0 8 3.2 9.2 7.6 1.4 1.9 2.2 4.1 2.2 6.5 0 6.5-6.2 11.5-13.8 11.5z" fill="currentColor" fill-opacity=".07"/>'
      + '<path d="M32 32.8c-4.1 0-7-2.4-7-5.7 0-3.5 2.8-6 6.5-6 3.1 0 5.6 2.1 5.6 5 0 2.5-1.9 4.3-4.3 4.3-1.9 0-3.4-1.3-3.4-3 0-1.1.7-2 1.9-2.3" stroke-width="2.1"/>'
      + '<path d="M21.8 23.2c2.4 0 4.5-1.1 5.8-3M42.2 23.2c-2.4 0-4.5-1.1-5.8-3M24.6 33.5c2.6-.9 4.8-2.6 6.2-4.9M39.4 33.5c-2.6-.9-4.8-2.6-6.2-4.9" stroke-width="1.9" opacity=".7"/>'
      + '<path d="M32 38c-.9 5.6-.7 11.2 1.2 16.6"/>'
      + '<path d="M31.8 48.2c-4-1.2-6.5-3.8-7.4-7.3 4 .6 6.7 3.2 7.4 7.3z" fill="currentColor" fill-opacity=".12"/>'
      + '<path d="M41.2 40.6c2.2 3.2 3.3 5.1 3.3 7.1a3.3 3.3 0 0 1-6.6 0c0-2 1.1-3.9 3.3-7.1z" fill="currentColor" fill-opacity=".18"/>'
      + '</svg>',

    "baron": '<svg ' + A + '>'
      + '<path d="M19.2 24.2l-1.4-12 7.4 4.8L32 9.8l6.8 7.2 7.4-4.8-1.4 12z" fill="currentColor" fill-opacity=".08"/>'
      + '<path d="M19.6 20.2h24.8" stroke-width="1.8"/>'
      + '<circle cx="17.8" cy="12.2" r="1.7" fill="currentColor" stroke="none"/><circle cx="32" cy="9.8" r="1.9" fill="currentColor" stroke="none"/><circle cx="46.2" cy="12.2" r="1.7" fill="currentColor" stroke="none"/>'
      + '<path d="M15.8 27.2h32.4v10.6c0 7.2-9.2 12.2-16.2 16-7-3.8-16.2-8.8-16.2-16z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M20.8 37.2L32 43.6l11.2-6.4" stroke-width="2" opacity=".75"/>'
      + '<path d="M25.6 32.8l1.4 1.7-1.4 1.9-1.4-1.9zM38.4 32.8l1.4 1.7-1.4 1.9-1.4-1.9zM32 45.4l1.5 1.9-1.5 2-1.5-2z" fill="currentColor" stroke="none" opacity=".8"/>'
      + '</svg>',

    // ── 恶魔 Demon ──────────────────────────────────────────────────
    "imp": '<svg ' + A + '>'
      + '<path d="M32 18.4c5.8 0 10.6 2.6 13.2 6.9 1.4 4.6 1.3 9.8-.7 14.3-2.2 4.8-6.2 8.4-12.5 11.4-6.3-3-10.3-6.6-12.5-11.4-2-4.5-2.1-9.7-.7-14.3C21.4 21 26.2 18.4 32 18.4z" fill="currentColor" fill-opacity=".06"/>'
      + '<path d="M22.6 21.2C19 18.8 15.3 15.2 12.8 9.8 17.1 11.6 21.3 14.6 27.2 18.4 25.6 19.3 24 20.2 22.6 21.2z" fill="currentColor" fill-opacity=".12"/>'
      + '<path d="M22.6 21.2C19 18.8 15.3 15.2 12.8 9.8 17.1 11.6 21.3 14.6 27.2 18.4 25.6 19.3 24 20.2 22.6 21.2z" fill="currentColor" fill-opacity=".12" transform="translate(64 0) scale(-1 1)"/>'
      + '<path d="M23.6 30.2c2.1-1.9 5-2 7.4-.5-1.9 2.4-4.9 3.2-7.4.5zM40.4 30.2c-2.1-1.9-5-2-7.4-.5 1.9 2.4 4.9 3.2 7.4.5z" fill="currentColor" stroke="none" opacity=".26"/>'
      + '<path d="M32 31.8l-1.5 4 1.5 1.2 1.5-1.2z" stroke-width="2"/>'
      + '<path d="M25.4 40c2.3 2.8 4.7 4.1 6.6 4.1s4.3-1.3 6.6-4.1c-2.2.5-4.4.8-6.6.8s-4.4-.3-6.6-.8z" fill="currentColor" fill-opacity=".15"/>'
      + '<path d="M32 51v1.5"/>'
      + '<circle cx="32" cy="54.2" r="2.1" fill="currentColor" fill-opacity=".13"/>'
      + '</svg>',

    // ── 未知身份 Unknown ────────────────────────────────────────────
    "blank": unknownMark,

    // ── 界面图标 Interface ──────────────────────────────────────────
    "ui_player": '<svg ' + A + '>'
      + '<path d="M9.2 20.6C12.5 22.2 16.5 22.8 20.5 22.8 24.6 22.8 28.4 25.2 32 27.5 35.6 25.2 39.4 22.8 43.5 22.8 47.5 22.8 51.5 22.2 54.8 20.6 54 27 51.2 35.2 44.5 39.8 40 42.6 35 42.4 32 38.2 29 42.4 24 42.6 19.5 39.8 12.8 35.2 10 27 9.2 20.6z" fill="currentColor" fill-opacity=".07"/>'
      + '<path d="M17.4 31.8c2.5-3 7.5-3.8 11.2-.8-2.7 3.2-8 4.1-11.2.8zM46.6 31.8c-2.5-3-7.5-3.8-11.2-.8 2.7 3.2 8 4.1 11.2.8z" fill="currentColor" stroke="none" opacity=".62"/>'
      + '<path d="M44.4 23.1C43.5 18.2 46.1 13.7 51.6 11.2c.6 5-1.4 9.7-7.2 11.9z" fill="currentColor" fill-opacity=".1"/>'
      + '<path d="M45 22c1.2-3.4 3.1-6 5.5-7.9" stroke-width="1.5" opacity=".7"/>'
      + '<path d="M32 22.9l1.7 1.9-1.7 1.9-1.7-1.9z" fill="currentColor" stroke="none"/>'
      + '<path d="M32 39.2v3"/>'
      + '<path d="M32 43.2c1.7 2.3 2.5 3.7 2.5 5.1a2.5 2.5 0 0 1-5 0c0-1.4.8-2.8 2.5-5.1z" fill="currentColor" fill-opacity=".2"/>'
      + '</svg>',

    "ui_storyteller": '<svg ' + A + '>'
      + '<circle cx="32" cy="11.4" r="2.8"/>'
      + '<path d="M32 14.2v3M27.6 17.2h8.8"/>'
      + '<circle cx="32" cy="34.4" r="17.2"/>'
      + '<circle cx="32" cy="34.4" r="14.6" stroke-width="1.2" opacity=".45"/>'
      + '<path d="M22.9 25.2l-1.2-1.2M41.1 25.2l1.2-1.2M22.9 43.6l-1.2 1.2M41.1 43.6l1.2 1.2" stroke-width="1.8"/>'
      + '<path d="M21.2 34.4c3.2-5.2 7.2-7.8 10.8-7.8s7.6 2.6 10.8 7.8c-3.2 5.2-7.2 7.8-10.8 7.8s-7.6-2.6-10.8-7.8z" stroke-width="2.4"/>'
      + '<circle cx="32" cy="34.4" r="4.6" stroke-width="2.2"/>'
      + '<path d="M32 30.3l1.2 2.9 2.9 1.2-2.9 1.2-1.2 2.9-1.2-2.9-2.9-1.2 2.9-1.2z" fill="currentColor" stroke="none"/>'
      + '<path d="M46 23.1c3.1 1.3 5 3.2 6 6" stroke-width="1.6" opacity=".7"/>'
      + '<circle cx="53.2" cy="31.8" r="1.4" fill="currentColor" stroke="none"/><circle cx="55.1" cy="36.1" r="1.1" fill="currentColor" stroke="none"/>'
      + '</svg>',

    "ui_unknown": unknownMark
  };
})();
