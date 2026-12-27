/* Recommended Practice: which note, flashcards and questions go with a finding (PRD 8.0.0, section 13).
 * It never chooses Progress Check, placement, sectional or full test questions.
 * No storage, network, clock or screen code: the same input gives the same output.
 *
 *   bundle(topic, profile, cards, note)      the steps for a weak topic
 *   chooseCards(cards, wrongQuestionIds)     the fewest cards that cover the mistakes, then due ones, then new ones
 *   matcher(finding)                         is this question of the weak skill or type?
 *   skillPractice(request)                   5 questions of the weak kind from topics already known
 *   skillCheck(request)                      5 questions of the kinds with the fewest answers
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ParishramLinker = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const CONFIG = Object.freeze({ cardLimit: 12, cardsFrom: 3, cardsBelow: 0.7, size: 5, stepMinutes: 6, restDays: 14, stopAfterFails: 2 });
  const RATING = Object.freeze({ again: 0, hard: 1, good: 3, easy: 4 }), SCORE = Object.freeze({ again: 0, hard: 0.5, good: 1, easy: 1 });
  const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

  /** The share of this topic's rated cards the learner recalled. Ratings only help choose steps; they are never answers. */
  function cardScore(cards) {
    const rated = cards.filter(c => c.rating in SCORE);
    return { rated: rated.length, share: rated.length ? rated.reduce((n, c) => n + SCORE[c.rating], 0) / rated.length : null };
  }

  /** topic: from the engine (unseen, fails). profile: the subject's Skills Profile, or null. cards: this topic's cards. note: is there one? */
  function bundle(topic, profile, cards, note) {
    const has = cards.length > 0, score = cardScore(cards);
    const recall = (profile && profile.finding.skill === "recall") || (score.rated >= CONFIG.cardsFrom && score.share < CONFIG.cardsBelow);
    const make = (code, steps) => ({ code, steps, minutes: steps.length * CONFIG.stepMinutes });
    const read = note ? ["read"] : [], flip = has ? ["cards"] : [];
    if (!topic.unseen) return make("NO_NEW_QUESTIONS", [...read, "review"]);                  // then rest: the engine holds it back
    if (topic.fails >= CONFIG.stopAfterFails) return make("CHANGE_METHOD", [...read, "practise"]);
    if (topic.fails === 1) return make("AFTER_ONE_FAIL", [...read, ...flip, "practise"]);
    if (recall && has) return make("RECALL", ["cards", "practise"]);
    if (note) return make("NOTE", ["read", "practise"]);
    return make("NO_NOTE", [...(has ? ["cards"] : ["review"]), "practise"]);
  }

  /** cards: [{ id, questionIds, rating, due, reviewed }]. Returns ids. */
  function chooseCards(cards, wrongQuestionIds, limit = CONFIG.cardLimit) {
    const dark = new Set(wrongQuestionIds), chosen = [], left = new Set(cards);
    const rating = c => (c.rating in RATING ? RATING[c.rating] : 2);
    const order = (a, b) => rating(a) - rating(b) || !!b.due - !!a.due || byText(a.id, b.id);
    const covers = c => (c.questionIds || []).filter(q => dark.has(q)).length;
    while (chosen.length < limit && dark.size) {
      const best = [...left].filter(covers).sort((a, b) => covers(b) - covers(a) || order(a, b))[0];
      if (!best) break;
      chosen.push(best); left.delete(best); for (const q of best.questionIds) dark.delete(q);
    }
    for (const group of [c => c.due && c.reviewed, c => !c.reviewed]) for (const c of [...left].filter(group).sort(order)) if (chosen.length < limit) { chosen.push(c); left.delete(c); }
    return chosen.map(c => c.id);
  }

  /** null when the finding names no skill or type, so nothing is tilted. */
  function matcher(finding) {
    if (!finding || !(finding.skill || finding.type)) return null;
    return q => (!finding.skill || q.skill === finding.skill) && (!finding.type || q.type === finding.type);
  }

  /** One question a topic in turn, so that several topics are used. topics: in the order to take them. */
  function spread(questions, topics, size, seed) {
    const lists = topics.map(id => questions.filter(q => q.module === id).sort((a, b) => hash(seed + a.id) - hash(seed + b.id) || byText(a.id, b.id))), out = [];
    for (let i = 0; out.length < size && lists.some(l => l[i]); i++) for (const l of lists) if (l[i] && out.length < size) out.push(l[i]);
    return out;
  }
  /** Secure topics first, then ones judged and not weak, then ones not yet judged. Weak topics are left out. */
  function knownTopics(topics, seed) {
    const group = t => (t.rule === 2 ? null : t.secure >= 0.5 && t.learnt >= 0.5 && t.enough ? 0 : t.enough ? 1 : 2);
    return topics.filter(t => group(t) !== null).sort((a, b) => group(a) - group(b) || hash(seed + a.id) - hash(seed + b.id) || byText(a.id, b.id)).map(t => t.id);
  }

  /** request: { questions: those that may be given (unseen, not held, one subject), topics: the engine's topics of that subject, finding, seed } */
  function skillPractice({ questions, topics, finding, seed, size = CONFIG.size }) {
    const match = matcher(finding);
    return match ? spread(questions.filter(q => !q.stimulus && match(q)), knownTopics(topics, seed), size, seed).map(q => q.id) : [];
  }
  /** Fill the boxes with the fewest answers first: the four that compare Recall and Understanding, or whatever the subject has. */
  function skillCheck({ questions, topics, profile, seed, size = CONFIG.size }) {
    const known = knownTopics(topics, seed), boxes = new Map();
    for (const q of questions) if (!q.stimulus && q.skill && q.type && known.includes(q.module)) { const k = q.skill + "|" + q.type; (boxes.get(k) || boxes.set(k, []).get(k)).push(q); }
    const answered = k => (profile.cells[k] ? profile.cells[k].n : 0);
    const thin = [...boxes].filter(([, list]) => list.length >= size).sort((a, b) => answered(a[0]) - answered(b[0]) || b[1].length - a[1].length || byText(a[0], b[0])).slice(0, 3);
    const lists = thin.map(([k, list]) => spread(list, known, size, seed + k)), out = [];
    for (let i = 0; out.length < size && lists.some(l => l[i]); i++) for (const l of lists) if (l[i] && out.length < size) out.push(l[i]);
    return out.map(q => q.id);
  }

  return Object.freeze({ CONFIG, bundle, cardScore, chooseCards, matcher, skillPractice, skillCheck });
});
