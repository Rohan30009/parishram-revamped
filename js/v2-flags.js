/* Parishram V2 switches. Each new surface can be turned off on its own; off means the 8.1.0 screen.
   ?pv2=off or ?pv2=on changes all of them; ?pv2=-focus,-dashboard turns single ones off. Remembered in this browser. */
(function (w) {
  'use strict';
  var KEY = 'sukapha_ui_v2_flags', NAMES = ['nav', 'dashboard', 'profile', 'focus', 'copilot'], flags = {};
  NAMES.forEach(function (n) { flags[n] = true; });
  try {
    var saved = JSON.parse(w.localStorage.getItem(KEY) || '{}');
    var asked = new URLSearchParams(w.location.search).get('pv2');
    if (asked) {
      asked.split(',').forEach(function (part) {
        if (part === 'off' || part === 'on') NAMES.forEach(function (n) { saved[n] = part === 'on'; });
        else if (NAMES.indexOf(part.replace(/^-/, '')) >= 0) saved[part.replace(/^-/, '')] = part[0] !== '-';
      });
      w.localStorage.setItem(KEY, JSON.stringify(saved));
    }
    NAMES.forEach(function (n) { if (saved[n] === false) flags[n] = false; });
  } catch (e) { NAMES.forEach(function (n) { flags[n] = false; }); }   // storage unreadable: keep the 8.1.0 screens
  if (!flags.nav) flags.profile = flags.focus = false;                 // both live in the new header
  w.PV2 = Object.freeze(flags);
  NAMES.forEach(function (n) { if (flags[n]) w.document.documentElement.classList.add('pv2-' + n); });
})(window);
