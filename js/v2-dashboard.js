/* The decision area of the dashboard. The 8.1.0 cards and progress panel stay on the page, folded below it. */
(function () {
  'use strict';
  if (!window.PV2 || !PV2.dashboard) return;
  var view = document.getElementById('view-dashboard'), el = window.pv2el, D = window.ParishramV2Data;
  if (!view || !D) return;

  var older = Array.prototype.slice.call(view.children), root = el('div', { id: 'pv2Home' });
  var fold = el('details', { class: 'pv2-fold', id: 'pv2More' }, el('summary', {}, 'All shortcuts, Prelims progress and scores'), el('div', { class: 'space-y-4' }, older));
  view.replaceChildren(root, fold);

  var go = function (v) { return function () { switchView(v); }; };
  var tile = function (title, sub, run) { return el('button', { type: 'button', class: 'pv2-tile', onclick: run }, el('strong', {}, title + ' ↗'), el('span', {}, sub)); };
  var card = function (n, title, lines, label, run) {
    return el('article', { class: 'pv2-card', 'data-step': title }, el('span', { class: 'pv2-num', 'aria-hidden': 'true' }, n), el('h3', {}, title),
      lines.map(function (l) { return el('p', {}, l); }), el('button', { type: 'button', class: 'pv2-link', onclick: run }, label + ' →'));
  };
  var toPlan = function () { switchView('next-step'); };

  function greeting() {
    var h = Number(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false })), name = D.profile().name;
    return 'Good ' + (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening') + (name ? ', ' + name.split(' ')[0] : '') + '.';
  }
  function resumeBox() {
    var r = D.resume();
    if (!r) return null;
    return el('section', { class: 'pv2-hero', id: 'pv2Resume' }, el('p', { class: 'pv2-kicker' }, 'Continue / ' + r.kind), el('h2', {}, r.title), el('p', {}, r.detail),
      el('button', { type: 'button', class: 'pv2-btn', onclick: function () {
        if (r.href) { location.href = r.href; return; }
        switchView(r.view);
        var mode = document.querySelector('#view-daily-quiz [data-dq-mode="' + r.mode + '"]'); if (mode) mode.click();
      } }, r.button + ' →'));
  }
  var heading = { due_check: 'Due check', continue: 'Continue your plan', revise: 'Revise', try: 'New topic', settle: 'A few more on', timed: 'Timed practice', skill: 'Skill practice', skill_check: 'Skill Check', test: 'Planned test' };
  function describe(plan, a) {
    var t = a.topicId && plan.map.topics.get(a.topicId);
    return heading[a.type] + (t ? ' · ' + t.subject + ' · ' + t.title : a.title ? ' · ' + a.title : '');
  }
  function steps(plan) {
    var cards = plan.cardsDue, checks = plan.tasks.filter(function (a) { return a.type === 'due_check'; });
    var revise = plan.tasks.filter(function (a) { return a.type === 'revise' || a.type === 'continue'; });
    var practise = checks.concat(plan.tasks.filter(function (a) { return ['try', 'settle', 'timed', 'skill', 'skill_check', 'test'].indexOf(a.type) >= 0; }));
    var held = window.ParishramEngine.heldIds(plan.snap.state);
    var tracker = {}; try { tracker = JSON.parse(SukaphaStore.getItem('apsc_upsc_tracker_meta_v1') || '{}').collections || {}; } catch (e) { tracker = {}; }
    var wrong = Object.keys(tracker).filter(function (id) { return tracker[id].wrong && !held.has(id); }).length;
    return [
      cards ? card('01', 'Recall', [cards + (cards === 1 ? ' card due' : ' cards due')], 'Recall now', go('flashcards'))
        : card('01', 'Recall', ['No cards are due.', 'Pick a topic to recall before you read it.'], 'Choose a topic', go('flashcards')),
      revise.length ? card('02', 'Revise', [describe(plan, revise[0]), revise.length > 1 ? 'and ' + (revise.length - 1) + ' more in your plan' : ''], 'Open in plan', toPlan)
        : wrong ? card('02', 'Revise', [wrong + (wrong === 1 ? ' saved mistake' : ' saved mistakes')], 'Revise now', go('revision-bank'))
          : card('02', 'Revise', ['Nothing is marked for revision yet.'], 'Open Revision', go('revision-bank')),
      // A due check is named by topic only; its questions are never shown here.
      practise.length ? card('03', 'Practise', [describe(plan, practise[0]), 'About ' + practise[0].minutes + ' minutes'], 'Open in plan', toPlan)
        : card('03', 'Practise', ['Nothing is waiting today.', plan.examName], 'Question Bank', go('prelims'))
    ];
  }

  var area = el('div', { class: 'pv2-cards', id: 'pv2Steps', 'aria-live': 'polite' }, el('p', { class: 'pv2-wait' }, 'Reading your plan…'));
  var note = el('p', { class: 'pv2-kicker', id: 'pv2Exam' });
  var fallback = function () {
    area.replaceChildren(card('01', 'Recall', ['Flashcard Centre'], 'Open flashcards', go('flashcards')), card('02', 'Revise', ['Your saved questions'], 'Open Revision', go('revision-bank')), card('03', 'Practise', ['Question Bank'], 'Open', go('prelims')));
  };
  var run = 0;
  function fill() {
    var mine = ++run;
    D.engine('').then(function () {
      if (mine !== run) return;
      var plan = D.todayPlan();
      note.textContent = plan.examName + ' / today';
      var cold = !plan.snap.attempts.length;
      area.replaceChildren.apply(area, cold ? [
        card('01', 'Find your start', ['A short placement in one subject gives a first estimate.'], 'Choose a subject', toPlan),
        card('02', 'Practise on your own', ['Pick any exam, subject or topic.'], 'Question Bank', go('prelims')),
        card('03', 'Take a baseline', ['A diagnostic test across subjects.'], 'Diagnostics', go('diagnostics'))] : steps(plan));
    }).catch(function (e) { console.warn('Dashboard plan unavailable', e.message); fallback(); });
  }
  function render() {
    root.replaceChildren(
      el('div', { class: 'pv2-title' }, el('div', {}, note, el('h1', {}, greeting())), PV2.profile ? el('button', { type: 'button', class: 'pv2-btn pv2-quiet', onclick: go('journey') }, 'My Journey →') : null),
      resumeBox() || el('div', { class: 'pv2-hero', id: 'pv2Banner' }, el('p', { class: 'pv2-kicker' }, 'Sukapha’s Parishram'), el('h2', {}, 'Ready when you are'), el('p', {}, 'Nothing is half-finished. Choose a next step below.')),
      el('div', { class: 'pv2-row' }, el('h2', {}, 'Next Steps'), el('button', { type: 'button', class: 'pv2-link', onclick: toPlan }, 'View full plan →')),
      area,
      el('div', { class: 'pv2-tiles' }, tile('Question Bank', 'Choose a topic', go('prelims')), tile('Daily Quiz', '25 questions', go('daily-quiz')), tile('Mocks', 'Test centre', go('mock')), tile('Diagnostics', 'Take a baseline', go('diagnostics'))));
    fill();
  }
  // app.js calls renderDashboard() each time the dashboard is shown; follow it.
  // That function arrives with the question files, after this script, so it is wrapped once the site is ready.
  var started = setInterval(function () {
    if (!window.__siteReady) return;
    clearInterval(started);
    var original = window.renderDashboard;
    window.renderDashboard = function () { if (original) original.apply(this, arguments); render(); };
    render();
  }, 100);
  window.addEventListener('pageshow', function (e) { if (e.persisted && window.__siteReady) render(); });
})();
