/* Read-only view of saved progress for the V2 screens. Writes only its own two keys. */
(function () {
  'use strict';
  var PROFILE = 'sukapha_ui_v2_profile', AWARDS = 'sukapha_ui_v2_awards', R = window.ParishramV2Rules;
  var read = function (key) { try { var raw = SukaphaStore.getItem(key); return raw ? SukaphaStore.parseBackup(raw) : null; } catch (e) { return null; } };
  var list = function (x) { return Array.isArray(x) ? x : []; };

  function profile() { var p = read(PROFILE); return p && p.v === 1 ? p : { v: 1, name: '', goals: [], offline: [], hideRing: false }; }
  function saveProfile(change) { var p = profile(); change(p); try { localStorage.setItem(PROFILE, JSON.stringify(p)); return true; } catch (e) { return false; } }

  var dayAdd = function (day, n) { return new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10); };
  /** Qualifying events from the records the app already keeps. Saved Mains answers and typed recall responses are not stored by 8.1.0. */
  function meterEvents() {
    var out = [];
    var set = function (id, at, attempted) { if (Number.isFinite(at)) out.push({ id: id, type: 'set', submitted: true, attempted: attempted, at: at }); };
    var dq = read('apsc_daily_quiz_history_v1') || {};
    ['upsc', 'apsc'].forEach(function (m) { list(dq[m]).forEach(function (r) { set(r.id, Date.parse(r.completedAt), (r.correct || 0) + (r.wrong || 0)); }); });
    list(read('apsc_mock_full_history_v1')).forEach(function (h) { set(h.id, Number(h.timestamp) || Date.parse(h.timestamp), (h.correct || 0) + (h.wrong || 0)); });
    list(read('sukapha_exam_attempts_v1')).forEach(function (a) { if (a && a.summary) set(a.id, a.submittedAt, (a.summary.correct || 0) + (a.summary.incorrect || 0)); });
    ['apsc', 'adre'].forEach(function (t) {
      var a = read('sukapha_diag_last_attempt_v1_' + t) || (t === 'adre' ? read('sukapha_diag_last_attempt_v1') : null);
      var at = a && (Number(a.submittedAt) || Date.parse(a.submittedAt || a.completedAt || a.ts));
      if (at) set('diag-' + t + '-' + at, at, Object.keys(a.answers || {}).length);
    });
    // Sets answered on Next Step (checks, placement, practice) are rows in the shared history; count them by source and day.
    var history = (read('apsc_upsc_tracker_meta_v1') || {}).attemptHistory || {}, groups = {};
    Object.keys(history).forEach(function (q) { list(history[q]).forEach(function (row) {
      var at = Date.parse(row.ts); if (!at || !/^engine_/.test(row.source || '')) return;
      var k = R.istDate(at) + '|' + row.source.replace(/_help$/, ''); (groups[k] = groups[k] || { at: at, ids: {} }).ids[q] = true;
      groups[k].at = Math.max(groups[k].at, at);
    }); });
    Object.keys(groups).forEach(function (k) { set('engine-' + k, groups[k].at, Object.keys(groups[k].ids).length); });
    // A card counts when it was due: its first review, or one on or after the date the schedule had set.
    var cards = (read('sukapha_flashcards_v1') || {}).cards || {};
    Object.keys(cards).forEach(function (id) {
      var h = list(cards[id].history);
      h.forEach(function (x, i) {
        var due = i === 0 || x.date >= dayAdd(h[i - 1].date, h[i - 1].interval || 0);
        if (x.date && x.rating) out.push({ type: 'card', cardId: id, due: due, ratedAfterReveal: true, at: Date.parse(x.date + 'T12:00:00+05:30') });
      });
    });
    var events = (read('sukapha_recall_events_v1') || {}).events || {};
    Object.keys(events).forEach(function (k) { var e = events[k]; if (e && e.rating) { var due = !e.before || !e.before.nextReviewDate || R.istDate(Date.parse(e.reviewedAt)) >= e.before.nextReviewDate;
      out.push({ type: 'card', cardId: e.flashcardId, due: due, ratedAfterReveal: true, at: Date.parse(e.reviewedAt) }); } });
    profile().offline.forEach(function (o) { out.push({ id: o.id, type: 'offline', selfReported: true, completed: true, at: o.at }); });
    return out;
  }
  var meter = function (now) { return R.weeklyMeter(meterEvents(), profile().goals, now || Date.now()); };

  /** Unfinished work, most time-critical first. Never starts anything. */
  function resume(now) {
    now = now || Date.now();
    var mock = read('sukapha_active_mock_v1');
    if (mock && mock.version === 1 && list(mock.questionIds).length && Number.isFinite(mock.startedAt)) {
      var done = Object.keys(mock.answers || {}).length, over = now >= mock.startedAt + (mock.durationSec || 0) * 1000;
      return { kind: 'Mock test', title: over ? 'Time is up: submit your test' : 'A mock test is running', detail: done + ' of ' + mock.questionIds.length + ' answered · the clock ' + (over ? 'has ended' : 'keeps running'), button: 'Return to the test', href: 'app/index.html#/solve?open=1' };
    }
    var exams = read('sukapha_exam_active_v1') || {};
    var running = Object.keys(exams).map(function (k) { return exams[k]; }).filter(function (x) { return x && x.packId && x.paperId && !(x.state && x.state.submittedAt) && !list(x.events).some(function (e) { return e.kind === 'submitted'; }); })[0];
    if (running) return { kind: 'Exam paper', title: 'An exam paper is open', detail: 'Its clock and your answers are saved.', button: 'Return to the paper', href: 'app/index.html#/exam/' + encodeURIComponent(running.packId) + '/' + encodeURIComponent(running.paperId) };
    var practice = read('sukapha_solver_practice_v1');
    if (practice && list(practice.events).length && !practice.events.some(function (e) { return e.kind === 'submitted'; }))
      return { kind: 'Practice', title: practice.title || 'Practice set', detail: 'Your answers are saved.', button: 'Resume practice', href: 'app/index.html#/solve' };
    var state = read('apsc_daily_quiz_state_v1') || {}, today = typeof getTodayDateKey === 'function' ? getTodayDateKey() : null;
    var modes = ['upsc', 'apsc'];
    for (var i = 0; i < 2; i++) {
      var q = state[modes[i]] && state[modes[i]][today];
      var n = q && !q.submitted ? Object.keys(q.answers || {}).length : 0;
      if (n) return { kind: 'Daily Quiz · ' + modes[i].toUpperCase(), title: 'Today’s quiz', detail: n + ' of ' + q.questionIds.length + ' answered · your answers are saved', button: 'Resume the quiz', view: 'daily-quiz', mode: modes[i] };
    }
    return null;
  }

  /** Passes recorded by the existing engine, for one exam track. */
  function journeyFor(snap, engine, map, exams, exam) {
    var mine = exams[exam][1], plans = engine.plansIn(snap.state).filter(function (p) { return mine.indexOf(p.examId) >= 0; });
    var results = [];
    plans.forEach(function (p) {
      var topic = map.topics.get(p.topicId);
      (p.checks || []).forEach(function (c) { if (c.outcome) results.push({ exam: exam, topicId: p.topicId, subjectId: topic && topic.subjectId, title: topic && topic.title, planId: p.id, check: c.n,
        outcome: c.outcome.verdict === 'pass' ? 'pass' : c.outcome.verdict, at: Date.parse(c.outcome.at) }); });
    });
    var answered = snap.attempts.some(function (a) { var q = map.byId.get(a.questionId); return q && mine.indexOf(q.examId) >= 0; });
    var guided = plans.some(function (p) { return (p.steps || []).some(function (s) { return s.name === 'practise' && s.doneAt; }); });
    var j = R.journey({ answered: answered, guidedSetDone: guided, results: results }, exam);
    j.passes = results.filter(function (r) { return r.outcome === 'pass'; }).sort(function (a, b) { return b.at - a.at; });
    return j;
  }
  /** Each award is written once per track, with its date, and stays when current results change. */
  function awards(exam, level, evidence) {
    var all = read(AWARDS); if (!all || all.v !== 1) all = { v: 1, tracks: {} };
    var track = all.tracks[exam] = all.tracks[exam] || {}, changed = false;
    for (var n = 1; n <= level; n++) if (!track[n]) { track[n] = { at: new Date().toISOString(), rule: 1, topics: evidence.firstPasses, held: evidence.held }; changed = true; }
    if (changed) try { localStorage.setItem(AWARDS, JSON.stringify(all)); } catch (e) { console.warn('Award not saved', e.message); }
    return track;
  }

  /* The engine scripts that next-step.html uses, loaded on demand so the dashboard starts as fast as before. */
  var loading;
  function engine(root) {
    var files = ['flashcard-scheduler', 'parishram-engine', 'question-picker', 'skills-model', 'practice-linker', 'test-planner', 'progress-model', 'engine-page'];
    var globals = { 'flashcard-scheduler': 'FlashcardScheduler', 'parishram-engine': 'ParishramEngine', 'question-picker': 'ParishramPicker', 'skills-model': 'ParishramSkills', 'practice-linker': 'ParishramLinker', 'test-planner': 'ParishramTests', 'progress-model': 'ParishramProgress', 'engine-page': 'ParishramPage' };
    var version = window.SukaphaDataLoader ? SukaphaDataLoader.DATA_VERSION : 'dev';
    loading = loading || files.reduce(function (p, f) {
      return p.then(function () {
        if (window[globals[f]]) return;
        return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = (root || '') + 'js/' + f + '.js?v=' + version; s.onload = ok; s.onerror = function () { bad(new Error('Could not load ' + f)); }; document.head.appendChild(s); });
      });
    }, Promise.resolve()).then(function () { return window.ParishramPage.load(); }).catch(function (e) { loading = null; throw e; });
    return loading;
  }

  /** The same plan next-step.html shows: same snapshot, settings and daily plan. Reads only. */
  function todayPlan() {
    var P = window.ParishramPage, E = window.ParishramEngine, L = window.ParishramLinker, prefs = P.prefs();
    var snap = P.snapshot(prefs.exam, true), map = P.map(), subject = prefs.subject || '';
    var exists = snap.subjects.some(function (s) { return s.id === subject; });
    var focus = exists ? snap.subjects.filter(function (s) { return s.id === subject; })[0].topics.map(function (t) { return t.id; }) : null;
    var result = E.recommend({ questions: snap.questions, topics: snap.topics, examIds: snap.examIds, attempts: snap.attempts, asOf: snap.asOf, state: snap.state, focus: focus });
    var seen = new Set(result.seen), held = E.heldIds(snap.state), mine = new Set(snap.examIds);
    var skills = snap.subjects.filter(function (s) { return !exists || s.id === subject; }).map(function (s) { return { subjectId: s.id, title: s.title || s.name, profile: P.skills(snap, s.id) }; })
      .filter(function (x) {
        var type = x.profile.finding.code === 'NOT_ENOUGH' ? 'skill_check' : 'skill';
        var questions = snap.questions.filter(function (q) { return q.subject === x.subjectId && E.canAsk(q, mine) && !q.reserved && !seen.has(q.id) && !held.has(q.id); });
        var input = { questions: questions, topics: result.topics.filter(function (t) { var i = map.topics.get(t.id); return i && i.subjectId === x.subjectId; }), finding: x.profile.finding, profile: x.profile, seed: x.subjectId + ':' + P.today() };
        return (type === 'skill' ? L.skillPractice(input) : L.skillCheck(input)).length;
      });
    var booked = snap.state.booked && snap.state.booked.exam === prefs.exam && snap.state.booked.on <= P.today() ? snap.state.booked : null;
    var cardsDue = 0; try { cardsDue = window.FlashcardScheduler.getStats().dueToday; } catch (e) { /* no deck */ }
    var plan = E.dailyPlan(result, { minutes: Number(prefs.minutes) || 30, booked: booked, cardsDue: cardsDue, skills: skills });
    return { snap: snap, map: map, result: result, tasks: plan.tasks, cardsDue: cardsDue, exam: prefs.exam, examName: P.EXAMS[prefs.exam][0] };
  }

  window.ParishramV2Data = { profile: profile, saveProfile: saveProfile, meterEvents: meterEvents, meter: meter, resume: resume, journeyFor: journeyFor, awards: awards, engine: engine, todayPlan: todayPlan };
})();
