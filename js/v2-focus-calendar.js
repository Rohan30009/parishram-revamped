/* Performance → Focus calendar: recorded time per IST day, with corrections. */
(function () {
  'use strict';
  if (!window.PV2 || !PV2.focus) return;
  var el = window.pv2el, R = window.ParishramV2Rules, F = window.ParishramFocus, main = document.getElementById('main');
  if (!F || !main) return;
  var box = el('section', { class: 'pv2-panel', id: 'focus-calendar' }), month = R.istDate(Date.now()).slice(0, 7), chosen = null;
  main.appendChild(box);
  var time = function (ms) { return new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }); };
  var span = function (m) { return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; };
  var all = function (s) { return s.sessions.concat(s.active ? [s.active] : []).reduce(function (a, x) { return a.concat(x.intervals); }, []); };
  function shift(n) { var d = new Date(month + '-15T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); month = d.toISOString().slice(0, 7); chosen = null; draw(); }

  function day(state, date) {
    var start = Date.parse(date + 'T00:00:00+05:30'), end = start + 86400000;
    var rows = state.sessions.filter(function (s) { return s.intervals.some(function (i) { return i.start < end && i.end > start; }); });
    return el('div', { class: 'pv2-day' }, el('h3', {}, date), rows.length ? el('ul', { class: 'pv2-list' }, rows.map(function (s) {
      var first = s.intervals[0], last = s.intervals[s.intervals.length - 1], total = Math.round(s.intervals.reduce(function (n, i) { return n + i.end - i.start; }, 0) / 60000);
      var input = el('input', { type: 'number', min: '0', max: String(total), value: String(total), 'aria-label': 'Minutes to keep' });
      return el('li', {}, el('span', {}, time(first.start) + ' to ' + time(last.end) + ' · ' + span(total)),
        el('span', { class: 'acts' }, input,
          el('button', { type: 'button', class: 'btn', onclick: function () { trim(s.id, Number(input.value)); } }, 'Shorten'),
          el('button', { type: 'button', class: 'btn', onclick: function () { if (confirm('Delete this session?')) { var x = F.read(); x.sessions = x.sessions.filter(function (y) { return y.id !== s.id; }); F.write(x); draw(); } } }, 'Delete')));
    })) : el('p', { class: 'mute' }, 'No finished sessions on this day.'));
  }
  function trim(id, minutes) {
    var x = F.read(), s = x.sessions.filter(function (y) { return y.id === id; })[0];
    if (!s || !Number.isFinite(minutes) || minutes < 0) return;
    var left = minutes * 60000, kept = [];
    s.intervals.forEach(function (i) { var len = Math.min(i.end - i.start, left); if (len > 0) kept.push({ start: i.start, end: i.start + len }); left -= len; });
    s.intervals = kept;
    if (!kept.length) x.sessions = x.sessions.filter(function (y) { return y.id !== id; });
    F.write(x); draw();
  }
  function draw() {
    var state = F.read(), minutes = R.focusMinutes(all(state));
    var first = new Date(month + '-01T00:00:00Z'), pad = (first.getUTCDay() + 6) % 7, count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    var cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) { return el('b', {}, d); });
    for (var p = 0; p < pad; p++) cells.push(el('span', {}));
    var sum = 0;
    for (var n = 1; n <= count; n++) {
      var date = month + '-' + String(n).padStart(2, '0'), m = minutes[date] || 0; sum += m;
      cells.push(el('button', { type: 'button', 'data-date': date, class: (m ? 'on ' : '') + (date === chosen ? 'sel' : ''), 'aria-label': date + ', ' + span(m),
        onclick: (function (d) { return function () { chosen = d; draw(); }; })(date) }, el('span', {}, String(n)), m ? el('small', {}, span(m)) : null));
    }
    box.replaceChildren(el('h2', {}, 'Focus calendar'), el('p', { class: 'mute' }, 'Time you recorded with Focus. It is not a measure of attention and changes no score. It is kept in this browser and is not part of Backup.'),
      el('div', { class: 'pv2-row' }, el('button', { type: 'button', class: 'btn', onclick: function () { shift(-1); } }, '← Earlier'),
        el('strong', {}, first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) + ' · ' + span(sum)),
        el('button', { type: 'button', class: 'btn', onclick: function () { shift(1); } }, 'Later →')),
      el('div', { class: 'pv2-cal' }, cells), chosen ? day(state, chosen) : null);
  }
  window.addEventListener('storage', function (e) { if (e.key === F.KEY) draw(); });
  window.addEventListener('parishram:focus-changed', draw);
  draw();
})();
