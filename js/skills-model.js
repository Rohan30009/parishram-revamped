/* Skills Profile for one subject. Answers in, findings out. It changes no topic, bar or Preparation Level.
 * No storage, network, clock or screen code.
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ParishramSkills = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const CONFIG = Object.freeze({ window: 120, minAnswers: 10, minDays: 2, firmAnswers: 30, minGap: 0.10, sure: 2.24, value: 40, fullGap: 0.30, checkValue: 20 });
  const smooth = (right, n) => (right + 1) / (n + 2), clip = x => Math.min(1, Math.max(0, x)), tidy = x => Math.round(x * 1e9) / 1e9;
  const strengthOf = p => 100 * clip(tidy((p - 0.30) / 0.55));                      // the engine's own credit scale
  const wordOf = s => (Math.round(s) < 40 ? 'Weak' : Math.round(s) < 70 ? 'Shaky' : 'Strong');

  /** rows: [{ at, day, correct, skill, type }] for one subject, already chosen by the engine's evidence rules, oldest first. */
  function profile(rows, config = CONFIG) {
    const list = rows.slice(-config.window);
    const tally = r => { const n = r.length, right = r.filter(x => x.correct).length, days = new Set(r.map(x => x.day)).size, enough = n >= config.minAnswers && days >= config.minDays, p = smooth(right, n);
      return { n, right, days, enough, firm: enough && n >= config.firmAnswers, p, strength: enough ? strengthOf(p) : null, word: !n ? 'Not tested' : enough ? wordOf(strengthOf(p)) : 'Not enough yet', left: Math.max(0, config.minAnswers - n) }; };
    const names = key => [...new Set(list.map(r => r[key]).filter(Boolean))].sort();
    const skills = Object.fromEntries(names('skill').map(k => [k, tally(list.filter(r => r.skill === k))]));
    const types = Object.fromEntries(names('type').map(k => [k, tally(list.filter(r => r.type === k))]));
    const cells = {}; for (const s of Object.keys(skills)) for (const t of Object.keys(types)) cells[s + '|' + t] = tally(list.filter(r => r.skill === s && r.type === t));

    /** Like for like: is `name` lower than everything else, compared only inside the same question type (or skill)? */
    function lower(key, name, within) {
      let top = 0, bottom = 0, spread = 0, mine = 0, rest = 0;
      for (const g of names(within)) {
        const a = tally(list.filter(r => r[key] === name && r[within] === g)), b = tally(list.filter(r => r[key] && r[key] !== name && r[within] === g));
        if (!a.n || !b.n) continue;
        const w = a.n * b.n / (a.n + b.n); mine += a.n; rest += b.n; bottom += w;
        top += w * (b.right / b.n - a.right / a.n); spread += w * w * (a.p * (1 - a.p) / a.n + b.p * (1 - b.p) / b.n);
      }
      if (mine < config.minAnswers || rest < config.minAnswers) return { comparable: false, gap: null, z: null, lower: false };
      const gap = top / bottom, z = gap / (Math.sqrt(spread) / bottom);
      return { comparable: true, gap, z, lower: tidy(gap) >= config.minGap && z >= config.sure };
    }
    for (const k of Object.keys(skills)) Object.assign(skills[k], lower('skill', k, 'type'));
    for (const k of Object.keys(types)) Object.assign(types[k], lower('type', k, 'skill'));
    const all = tally(list), worst = o => Object.entries(o).filter(([, x]) => x.enough && x.lower).sort((a, b) => b[1].z - a[1].z || (a[0] < b[0] ? -1 : 1))[0] || null;
    const s = worst(skills), t = worst(types); let finding = { code: 'NOT_ENOUGH', skill: null, type: null, gap: null };
    const comparable = Object.values(skills).some(x => x.comparable) || Object.values(types).some(x => x.comparable);
    if (s && t && meetOnly(s[0], t[0])) finding = { code: 'SKILL_IN_TYPE', skill: s[0], type: t[0], gap: Math.max(s[1].gap, t[1].gap) };
    else if (s && (!t || s[1].z >= t[1].z)) finding = { code: 'SKILL', skill: s[0], type: null, gap: s[1].gap };
    else if (t) finding = { code: 'TYPE', skill: null, type: t[0], gap: t[1].gap };
    else if (all.enough && all.word === 'Weak') finding = { code: 'ALL_LOW', skill: null, type: null, gap: null };
    else if (comparable) finding = { code: 'BALANCED', skill: null, type: null, gap: null };
    /** Weak only where the two meet: that box is low, and the other boxes agree with one another. Needs 10 answers in all four. */
    function meetOnly(sk, ty) {
      const box = (a, b) => tally(list.filter(r => (a ? r.skill === sk : r.skill && r.skill !== sk) && (b ? r.type === ty : r.type && r.type !== ty)));
      const low = box(1, 1), c = [box(1, 0), box(0, 1), box(0, 0)]; if ([low, ...c].some(x => x.n < config.minAnswers)) return false;
      const n = c.reduce((q, x) => q + x.n, 0), right = c.reduce((q, x) => q + x.right, 0), p = smooth(right, n), gap = right / n - low.right / low.n, z = gap / Math.sqrt(p * (1 - p) / n + low.p * (1 - low.p) / low.n), shares = c.map(x => x.right / x.n);
      return gap >= config.minGap && z >= config.sure && Math.max(...shares) - Math.min(...shares) < 0.15;
    }
    const value = finding.gap === null ? 0 : config.value * clip(finding.gap / config.fullGap);
    return { answers: list.length, all, skills, types, cells, finding, value };
  }
  /** Rows for one subject from the engine's own evidence(), oldest first, so one answer is chosen once by one set of rules.
   *  labelOf(questionId) gives { skill, type }, either of which may be missing. */
  function rowsFor(evidence, subjectId, labelOf, dayOf) {
    return [...evidence.byTopic.values()].flat().filter(r => r.subject === subjectId)
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || (a.questionId < b.questionId ? -1 : a.questionId > b.questionId ? 1 : 0))
      .map(r => { const l = labelOf(r.questionId) || {}; return { at: r.at, day: dayOf(r.at), correct: r.correct, skill: l.skill || null, type: l.type || null, questionId: r.questionId, topicId: r.topicId }; });
  }
  return Object.freeze({ CONFIG, profile, rowsFor, strengthOf, wordOf });
});
