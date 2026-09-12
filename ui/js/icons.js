/* ==========================================================================
   Icon registry — inline SVG, stroke-based, inherits currentColor.
   Usage:  icon('arrow-right')            -> markup string
           iconEl('arrow-right')          -> DOM node
   ========================================================================== */
(function (global) {
  "use strict";

  var PATHS = {
    /* Navigation & arrows */
    "arrow-right": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "arrow-left": '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    "arrow-up": '<path d="M12 19V5M6 11l6-6 6 6"/>',
    "arrow-up-right": '<path d="M7 17 17 7M8 7h9v9"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-right": '<path d="m9 6 6 6-6 6"/>',
    "chevron-left": '<path d="m15 6-6 6 6 6"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    play: '<path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" stroke="none"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    filter: '<path d="M3 5h18M6.5 12h11M10 19h4"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h9M17 18h3"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    external: '<path d="M14 5h5v5M19 5l-8 8M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',

    /* Brand & sector */
    leaf: '<path d="M4 20C3 14 6 5 20 4c1 8-2 15-10 15-3 0-4.5-1-6-1Z"/><path d="M4 20c3-5 6-8 11-10"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z"/>',
    building: '<path d="M4 20V7l6-3v16M14 20V9l6 2.5V20"/><path d="M3 20h18M7 8.5h.01M7 12h.01M7 15.5h.01M17 14h.01M17 17h.01"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5.5-5.5 2 2-5.5Z"/>',
    drafting: '<path d="M12 4v6M12 10 6 20M12 10l6 10"/><circle cx="12" cy="4" r="1.6"/><path d="M8.5 16h7"/>',
    layers: '<path d="m12 3 8 4.5-8 4.5-8-4.5Z"/><path d="m4 12 8 4.5 8-4.5M4 16.5 12 21l8-4.5"/>',
    ruler: '<path d="m4.5 15 10.5-10.5 4.5 4.5L9 19.5Z"/><path d="m8 11 1.8 1.8M11 8l1.8 1.8M12.5 14.5l1.8 1.8"/>',
    helmet: '<path d="M3 16a9 9 0 0 1 18 0"/><path d="M3 16h18v1.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z"/><path d="M9.5 7.5V4.8A.8.8 0 0 1 10.3 4h3.4a.8.8 0 0 1 .8.8v2.7"/>',
    crane: '<path d="M4 20h16M6 20V6h12"/><path d="M6 6 2.5 10M12 6v5M12 11l-2.2 2.2M12 11l2.2 2.2"/>',
    "shield-check": '<path d="M12 3.5 5 6v6c0 4.2 3 7.4 7 8.5 4-1.1 7-4.3 7-8.5V6Z"/><path d="m9 12 2 2 4-4"/>',
    award: '<circle cx="12" cy="9" r="5.2"/><path d="m8.5 13.5-1.2 6L12 17.5l4.7 2-1.2-6"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    lightbulb: '<path d="M9 17h6M10 20.5h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.5.4.8 1 .9 1.7h5.4c.1-.7.4-1.3.9-1.7A6 6 0 0 0 12 3Z"/>',
    sparkle: '<path d="m12 3 1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4Z"/><path d="M18.5 16.5 19 18l1.5.5L19 19l-.5 1.5-.5-1.5L16.5 18l1.5-.5Z"/>',
    recycle: '<path d="M8.5 4.5 7 7l-3-.5"/><path d="m4 9 2.6-4.6a1.6 1.6 0 0 1 2.8 0L11 7"/><path d="m20 15-2.6 4.6a1.6 1.6 0 0 1-1.4.8H12"/><path d="M13.5 22 11 19.4 13.5 17"/><path d="M15.4 6.5 18 11"/><path d="M8 20.4H5.5a1.6 1.6 0 0 1-1.4-2.4L6 14.5"/>',

    /* Meta */
    "map-pin": '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v3.5M16 3v3.5"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>',
    briefcase: '<rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5M3 13h18"/>',
    users: '<circle cx="9" cy="8.5" r="3.4"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.5a3.4 3.4 0 0 1 0 6.6M17.5 20a5.6 5.6 0 0 0-1.2-3.5"/>',
    user: '<circle cx="12" cy="8.5" r="3.7"/><path d="M5 20.5a7 7 0 0 1 14 0"/>',
    phone: '<path d="M6.5 3.5h3l1.5 4-2 1.4a12 12 0 0 0 5.6 5.6l1.4-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 8 8 5 8-5"/>',
    chat: '<path d="M20.5 12.5c0 4-3.8 7-8.5 7a10 10 0 0 1-2.7-.4L4 21l1.3-3.6A6.7 6.7 0 0 1 3.5 12.5c0-4 3.8-7 8.5-7s8.5 3 8.5 7Z"/>',
    tag: '<path d="M11 3.5H4.5A1.5 1.5 0 0 0 3 5v6.2c0 .4.2.8.4 1l8 8a1.5 1.5 0 0 0 2.1 0l6.7-6.7a1.5 1.5 0 0 0 0-2.1l-8-8a1.5 1.5 0 0 0-1.1-.4Z"/><circle cx="7.5" cy="7.5" r="1.3" fill="currentColor"/>',
    book: '<path d="M4 4.5h6a3 3 0 0 1 3 3V20a2.5 2.5 0 0 0-2.5-2.5H4Z"/><path d="M20 4.5h-6a3 3 0 0 0-3 3V20a2.5 2.5 0 0 1 2.5-2.5H20Z"/>',
    quote: '<path d="M9.5 6.5C6.5 8 5 10.4 5 13.4c0 2.4 1.4 4.1 3.4 4.1 1.8 0 3.1-1.3 3.1-3.1 0-1.7-1.2-3-2.8-3-.3 0-.6 0-.8.1.4-1.6 1.6-2.9 3.3-3.8Zm9 0c-3 1.5-4.5 3.9-4.5 6.9 0 2.4 1.4 4.1 3.4 4.1 1.8 0 3.1-1.3 3.1-3.1 0-1.7-1.2-3-2.8-3-.3 0-.6 0-.8.1.4-1.6 1.6-2.9 3.3-3.8Z" fill="currentColor" stroke="none"/>',
    share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4M8.2 13.2l7.6 4"/>',
    download: '<path d="M12 3.5v11M8 11l4 4 4-4M4.5 19.5h15"/>',
    upload: '<path d="M12 15.5v-11M8 8l4-4 4 4M4.5 19.5h15"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.3h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16.5V11M12 7.8h.01"/>',
    eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="3"/>',
    star: '<path d="m12 4 2.4 5.1 5.6.7-4.1 3.9 1.1 5.5L12 16.6 7 19.2l1.1-5.5L4 9.8l5.6-.7Z"/>',
    trending: '<path d="M3.5 16.5 9 11l3.5 3.5L20.5 6"/><path d="M15.5 6h5v5"/>',
    zoom: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8.5 11h5M11 8.5v5"/>',

    /* Amenities */
    pool: '<path d="M3 17.5c1.5 0 1.5 1.2 3 1.2s1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2"/><path d="M7 15V6a2 2 0 0 1 4 0M13 15V6a2 2 0 0 1 4 0M7 9h4M13 12h4"/>',
    gym: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',
    park: '<path d="M12 21v-4"/><path d="M12 3 7 11h3l-3 4.5h10L14 11h3Z"/>',
    parking: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M10 16V8.5h2.8a2.6 2.6 0 0 1 0 5.2H10"/>',
    security: '<path d="M12 3.5 5 6v6c0 4.2 3 7.4 7 8.5 4-1.1 7-4.3 7-8.5V6Z"/><circle cx="12" cy="11" r="2"/><path d="M12 13v2.5"/>',
    solar: '<circle cx="12" cy="8" r="3"/><path d="M12 2.5v1.5M12 12v1.5M17.5 8H19M5 8h1.5M15.9 4.1l1-1M7.1 12.9l-1 1M15.9 11.9l1 1M7.1 3.1l-1-1"/><path d="m5 20 1.5-4h11L19 20Z"/>',
    elevator: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M12 3.5v17"/><path d="m8.5 9 1-1.5 1 1.5M14.5 15l1 1.5 1-1.5"/>',
    clubhouse: '<path d="M3 11 12 4.5 21 11"/><path d="M5.5 11v9h13v-9"/><path d="M9.5 20v-5h5v5"/>',
    wifi: '<path d="M4 9a13 13 0 0 1 16 0M7 12.5a8.5 8.5 0 0 1 10 0M10 16a4 4 0 0 1 4 0"/><path d="M12 19.5h.01"/>',
    water: '<path d="M12 3.5s6 6.4 6 10.2A6 6 0 0 1 6 13.7C6 9.9 12 3.5 12 3.5Z"/>',
    cctv: '<path d="m3 8 12-3.5 1.6 5.5L4.6 13.5Z"/><path d="M6 13v3.5a2.5 2.5 0 0 0 5 0V14"/><path d="m16.6 10 3.4-1"/>',

    /* Social */
    linkedin: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 10.5V16M8 7.6h.01M12 16v-3.2a1.8 1.8 0 0 1 3.6 0V16M12 10.5V16"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><path d="M17 7h.01"/>',
    facebook: '<path d="M14.5 8.5V7a1.5 1.5 0 0 1 1.5-1.5h1.5V3H15A4 4 0 0 0 11 7v1.5H8.5v3H11V21h3.5v-9.5H17l.5-3Z"/>',
    twitter: '<path d="m4 4 7 9.2L4.5 20M20 4l-7.2 8M9.5 4H4l10.5 16H20L9.5 4Z"/>',
    youtube: '<rect x="3" y="6" width="18" height="12" rx="4"/><path d="m10.5 9.5 4.5 2.5-4.5 2.5Z"/>'
  };

  var VIEWBOX = "0 0 24 24";

  function icon(name, cls, size) {
    var path = PATHS[name];
    if (!path) path = PATHS.info;
    return (
      '<svg viewBox="' + VIEWBOX + '" fill="none" stroke="currentColor" stroke-width="1.6" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"' +
      (cls ? ' class="' + cls + '"' : "") +
      (size ? ' width="' + size + '" height="' + size + '"' : "") +
      ">" + path + "</svg>"
    );
  }

  function iconEl(name, cls, size) {
    var wrap = document.createElement("span");
    wrap.innerHTML = icon(name, cls, size);
    return wrap.firstChild;
  }

  global.icon = icon;
  global.iconEl = iconEl;
  global.ICON_NAMES = Object.keys(PATHS);
})(window);
