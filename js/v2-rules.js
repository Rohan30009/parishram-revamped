/* Parishram V2 UI rules: pure functions, no storage or DOM access.
   Sources: brief Batch 4; design PDF pages 4, 5 and 12. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ParishramV2Rules = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var IST = 330 * 60000, DAY = 86400000;

  function istDate(ms) { return new Date(ms + IST).toISOString().slice(0, 10); }

  /* Monday of the IST week containing ms. */
  function weekStart(ms) {
    var d = new Date(ms + IST);
    return new Date(ms + IST - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
  }

  function qualifies(e) {
    switch (e.type) {
      case 'set': return e.submitted === true && e.attempted >= 3;
      case 'mains': return e.saved === true;
      case 'recall': return e.completed === true && e.responded === true;
      case 'offline': return e.selfReported === true && e.completed === true;
      default: return false; /* page views and timer time earn nothing */
    }
  }

  /* Distinct IST dates this week with a qualifying event. Cards qualify at
     three distinct due cards rated after reveal on one date. */
  function qualifyingDates(events, now) {
    var week = weekStart(now), dates = {}, cards = {}, seen = {};
    events.forEach(function (e) {
      if (!Number.isFinite(e.at) || e.at > now || weekStart(e.at) !== week) return;
      var day = istDate(e.at);
      if (e.type === 'card') {
        if (e.due !== true || e.ratedAfterReveal !== true || !e.cardId) return;
        (cards[day] = cards[day] || new Set()).add(e.cardId);
        if (cards[day].size >= 3) dates[day] = true;
        return;
      }
      if (e.id) { if (seen[e.id]) return; seen[e.id] = true; }
      if (qualifies(e)) dates[day] = true;
    });
    return Object.keys(dates).sort();
  }

  /* goals: [{setAt: ms, days: 1..7}]. The first goal applies at once;
     later changes apply from the following week. */
  function goalFor(goals, now) {
    var valid = (goals || []).filter(function (g) {
      return Number.isInteger(g.days) && g.days >= 1 && g.days <= 7 && g.setAt <= now;
    }).sort(function (a, b) { return a.setAt - b.setAt; });
    if (!valid.length) return null;
    var week = weekStart(now);
    var earlier = valid.filter(function (g) { return weekStart(g.setAt) < week; });
    return (earlier.length ? earlier[earlier.length - 1] : valid[0]).days;
  }

  function weeklyMeter(events, goals, now) {
    var goal = goalFor(goals, now), done = qualifyingDates(events, now).length;
    return { goal: goal, days: done,
      meter: goal === null ? null : Math.round(100 * Math.min(1, done / goal)) };
  }

  /* results: outcomes already decided by the existing engine.
     {exam, topicId, subjectId, planId, check: 1|2, outcome, at} */
  function journey(input, exam) {
    var mine = (input.results || []).filter(function (r) {
      return r.exam === exam && r.outcome === 'pass' && r.topicId && r.planId;
    }).slice().sort(function (a, b) { return a.at - b.at; });
    var first = new Map(), firstOnPlan = new Map(), held = new Map();
    mine.forEach(function (r) {
      var key = JSON.stringify([r.topicId, r.planId]);
      if (r.check === 1) {
        if (!first.has(r.topicId)) first.set(r.topicId, r);
        if (!firstOnPlan.has(key)) firstOnPlan.set(key, r.at);
      } else if (r.check === 2 && firstOnPlan.has(key) && r.at > firstOnPlan.get(key)
                 && !held.has(r.topicId)) {
        held.set(r.topicId, r);
      }
    });
    var F = first.size, H = held.size;
    var B = new Set(Array.from(held.values(), function (r) { return r.subjectId; })
      .filter(Boolean)).size;
    var met = [input.answered === true, input.guidedSetDone === true,
      F >= 5, H >= 5, H >= 10 && B >= 3];
    var level = 0;
    while (level < met.length && met[level]) level++;
    return { level: level,
      name: ['Start your journey', 'Started', 'Practising', 'Verified', 'Retained', 'Breadth'][level],
      firstPasses: F, held: H, subjects: B,
      progress: { verified: Math.min(1, F / 5), retained: Math.min(1, H / 5),
        breadth: Math.min(1, H / 10, B / 3) } };
  }

  /* intervals: [{start: ms, end: ms}] active time only (pauses excluded).
     Returns { 'YYYY-MM-DD' (IST): minutes }, merged before rounding. */
  function focusMinutes(intervals) {
    var sorted = intervals.filter(function (i) {
      return Number.isFinite(i.start) && Number.isFinite(i.end) && i.end > i.start;
    }).slice().sort(function (a, b) { return a.start - b.start; });
    var merged = [];
    sorted.forEach(function (i) {
      var last = merged[merged.length - 1];
      if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
      else merged.push({ start: i.start, end: i.end });
    });
    var ms = {};
    merged.forEach(function (i) {
      var t = i.start;
      while (t < i.end) {
        var midnight = (Math.floor((t + IST) / DAY) + 1) * DAY - IST;
        var end = Math.min(i.end, midnight), day = istDate(t);
        ms[day] = (ms[day] || 0) + (end - t);
        t = end;
      }
    });
    Object.keys(ms).forEach(function (d) { ms[d] = Math.round(ms[d] / 60000); });
    return ms;
  }

  return { istDate: istDate, weekStart: weekStart, qualifyingDates: qualifyingDates,
    goalFor: goalFor, weeklyMeter: weeklyMeter, journey: journey, focusMinutes: focusMinutes };
});
