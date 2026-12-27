/* My Journey and Achievements. Reads the engine's records; never changes them. */
(function () {
  'use strict';
  var el = window.pv2el, D = window.ParishramV2Data, R = window.ParishramV2Rules, out = document.getElementById('out'), title = document.getElementById('title');
  if (!window.PV2 || !PV2.profile) { location.replace('progress.html'); return; }
  var LEVELS = [['Started', 'Answer your first question.'], ['Practising', 'Finish the practice step of one plan.'], ['Verified', 'Pass the first delayed check in five topics.'],
    ['Retained', 'Pass the second check in five of those topics.'], ['Breadth', 'Pass the second check in ten topics across three subjects.']];
  var day = function (ms) { return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }); };
  var bar = function (value, label) { return el('div', { class: 'pv2-bar', role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(value * 100)) }, el('i', { style: 'width:' + Math.round(value * 100) + '%' })); };
  var box = function (head) { return el('section', { class: 'pv2-panel' }, el('h2', {}, head), Array.prototype.slice.call(arguments, 1)); };

  function meterBox() {
    var p = D.profile(), m = D.meter(), week = R.weekStart(Date.now()), today = R.istDate(Date.now());
    var goal = el('select', { id: 'pv2Goal', 'aria-label': 'Study days each week' }, el('option', { value: '' }, 'Choose days'), [1, 2, 3, 4, 5, 6, 7].map(function (n) { return el('option', { value: String(n) }, n + (n === 1 ? ' day' : ' days')); }));
    var latest = p.goals.length ? p.goals[p.goals.length - 1].days : '';
    goal.value = String(latest);
    goal.addEventListener('change', function () { var n = Number(goal.value); if (n) D.saveProfile(function (x) { x.goals.push({ setAt: Date.now(), days: n }); }); draw(); });
    var offline = p.offline.some(function (o) { return R.istDate(o.at) === today; });
    var ring = !p.hideRing && m.meter !== null ? el('div', { class: 'pv2-ring', style: '--p:' + m.meter, role: 'img', 'aria-label': 'Parishram Meter ' + m.meter + ' of 100' }, el('span', {}, String(m.meter))) : null;
    return box('Parishram Meter', el('div', { class: 'pv2-meter' }, ring, el('div', {},
      el('p', { class: 'pv2-big', id: 'pv2Days' }, m.goal === null ? m.days + (m.days === 1 ? ' study day' : ' study days') + ' so far. No weekly goal set.' : m.days + ' of ' + m.goal + ' study days'),
      el('p', { class: 'mute' }, 'Week from ' + day(Date.parse(week + 'T12:00:00+05:30')) + ', Monday to Sunday'),
      el('label', { class: 'pv2-field' }, 'Weekly goal ', goal),
      latest && m.goal !== latest ? el('p', { class: 'mute' }, 'Your new goal starts next Monday.') : null)),
      el('div', { class: 'acts' },
        el('button', { type: 'button', class: 'btn', id: 'pv2Offline', onclick: function () { D.saveProfile(function (x) { if (!offline) x.offline.push({ id: 'off-' + today, at: Date.now() }); else x.offline = x.offline.filter(function (o) { return R.istDate(o.at) !== today; }); }); draw(); } }, offline ? 'Undo today’s offline study' : 'I finished an offline study task today'),
        m.goal !== null ? el('button', { type: 'button', class: 'btn', onclick: function () { D.saveProfile(function (x) { x.hideRing = !x.hideRing; }); draw(); } }, p.hideRing ? 'Show the ring' : 'Hide the ring') : null),
      el('details', {}, el('summary', {}, 'How it works'), el('p', {}, 'A day counts once when you submit a set with at least three answers, rate three due flashcards, or record an offline task yourself (marked self-reported). Opening pages and timer time do not count.')));
  }

  function levelBox(j) {
    var next = LEVELS[j.level];
    var rows = [];
    if (j.level === 2) rows.push(el('p', {}, el('strong', {}, Math.min(j.firstPasses, 5) + ' of 5 topics checked')), bar(j.progress.verified, 'Towards Verified'));
    if (j.level === 3) rows.push(el('p', {}, el('strong', {}, Math.min(j.held, 5) + ' of 5 topics retained')), bar(j.progress.retained, 'Towards Retained'));
    if (j.level === 4) rows.push(el('p', {}, el('strong', {}, Math.min(j.held, 10) + ' of 10 topics retained · ' + Math.min(j.subjects, 3) + ' of 3 subjects')), bar(j.progress.breadth, 'Towards Breadth'));
    return box(j.level ? 'Level 0' + j.level + ' · ' + j.name : 'Start your journey', rows, next ? el('p', { class: 'mute' }, 'Next: ' + next[0] + '. ' + next[1]) : el('p', {}, 'You hold every level.'));
  }

  function preparation(snap) {
    var model = window.ParishramPage.progress(snap), rows = snap.subjects.map(function (s) {
      var l = model.levelOf(s.id);
      return el('li', {}, el('span', {}, el('strong', {}, s.name), el('small', {}, l.level ? (l.provisional ? 'Provisional' : 'Current estimate') : 'Not placed yet')), el('span', { class: 'pv2-tag' }, l.level || '—'));
    });
    return box('Preparation Levels', el('p', { class: 'mute' }, 'Current subject estimates. They can change; awards do not.'), el('ul', { class: 'pv2-list' }, rows), el('a', { class: 'btn', href: 'progress.html' }, 'Open Performance'));
  }

  function achievements(j, track) {
    var rows = LEVELS.map(function (l, i) {
      var award = track[i + 1];
      return el('li', { 'data-level': String(i + 1) }, el('span', {}, el('strong', {}, '0' + (i + 1) + ' ' + l[0]), el('small', {}, l[1])), el('span', { class: 'pv2-tag' }, award ? 'Recorded ' + day(Date.parse(award.at)) : 'Not yet'));
    });
    var passes = j.passes.map(function (p) { return el('li', {}, el('span', {}, el('strong', {}, p.title || p.topicId), el('small', {}, (p.check === 1 ? 'First' : 'Second') + ' delayed check passed')), el('span', {}, day(p.at))); });
    return [box('Achievements', el('p', { class: 'mute' }, 'Private to this browser. A level stays recorded even if later answers change your current strength.'), el('ul', { class: 'pv2-list' }, rows)),
      box('Checks passed', passes.length ? el('ul', { class: 'pv2-list' }, passes) : el('p', {}, 'No delayed checks passed yet. They open a week after you finish a plan on Next Steps.'), el('a', { class: 'btn', href: 'next-step.html' }, 'Open Next Steps'))];
  }

  var cache;
  function draw() {
    if (!cache) return;
    var P = window.ParishramPage, E = window.ParishramEngine, exam = P.prefs().exam, snap = P.snapshot(exam, true), p = D.profile();
    var j = D.journeyFor(snap, E, P.map(), P.EXAMS, exam), track = D.awards(exam, j.level, j), page = location.hash === '#achievements' ? 'achievements' : 'journey';
    title.textContent = page === 'achievements' ? 'Achievements' : p.name || 'My Journey';
    var exams = el('select', { 'aria-label': 'Exam' }, P.EXAMS.map(function (e, i) { return el('option', { value: String(i) }, e[0]); }));
    exams.value = String(exam);
    exams.addEventListener('change', function () { P.setPrefs({ exam: Number(exams.value) }); draw(); });
    var name = el('input', { id: 'pv2Name', type: 'text', maxlength: '60', value: p.name, autocomplete: 'name' });
    var edit = el('details', { class: 'pv2-edit' }, el('summary', {}, 'Edit profile'),
      el('label', { class: 'pv2-field' }, 'Name ', name), el('label', { class: 'pv2-field' }, 'Exam ', exams),
      el('button', { type: 'button', class: 'btn main', onclick: function () { D.saveProfile(function (x) { x.name = name.value.trim(); }); draw(); } }, 'Save'),
      el('p', {}, el('a', { href: 'app/index.html#/account' }, 'Account and sign-in')));
    var head = el('div', { class: 'pv2-row' }, el('p', { class: 'pv2-kicker' }, 'Learning profile / ' + P.EXAMS[exam][0]), edit);
    out.replaceChildren.apply(out, [head].concat(page === 'achievements' ? achievements(j, track) : [el('div', { class: 'pv2-two' }, meterBox(), levelBox(j)), preparation(snap),
      box('Next', el('div', { class: 'acts' }, el('a', { class: 'btn main', href: 'next-step.html' }, 'Open Next Steps'), el('a', { class: 'btn', href: '#achievements' }, 'View achievements')))]));
  }
  window.addEventListener('hashchange', draw);
  D.engine('').then(function () { cache = true; draw(); }).catch(function (e) {
    console.warn(e);
    out.replaceChildren(el('p', { role: 'alert' }, 'Your record could not be read just now. Nothing has been changed.'), el('a', { class: 'btn', href: 'progress.html' }, 'Open Performance'));
  });
})();
