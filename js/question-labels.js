/* Question type and skill, by rule. Same input, same label. No label is better than a forced one.
 * The skill rule is only a first pass: it misses many Understanding questions, so those are also read (content/engine/question-skills.json).
 * No storage, network, clock or screen code.
 *
 *   q: { stem, options: [text], stimulus, subject, topicTitle }
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ParishramLabels = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  // Question type and skill labels, by rule. Same input, same label. No label is better than a forced one.
  const TYPES = ['direct', 'statement', 'match', 'sequence', 'assertion', 'sufficiency', 'set'];
  const SKILLS = ['recall', 'understanding', 'application', 'analysis'];
  const text = q => (q.stem || '').replace(/\s+/g, ' ').toLowerCase();
  const opts = q => (q.options || []).map(o => String(o).replace(/\s+/g, ' ').toLowerCase().trim());
  // Options such as "1 only", "I and III", "both 1 and 2", "(a), (b) and (d)", "only two", "neither"
  const combo = o => /^(only )?(\(?([1-6]|i{1,3}|iv|v|vi|[a-e])\)?(\s*(,|and|&)\s*)?)+( only| are correct| is correct)?\.?$/.test(o) || /^(both|neither|all|none|only (one|two|three|four)|any (one|two)|either)\b/.test(o);
  function questionType(q) {
    const s = text(q), o = opts(q), n = o.filter(combo).length;
    if (/data sufficiency/.test(s) || o.some(x => /statement.{0,12}(alone|together).{0,40}sufficient|sufficient to answer/.test(x))) return 'sufficiency';
    if (q.stimulus) return 'set';
    if (/assertion/.test(s) && /reason/.test(s)) return 'assertion';
    if (/statement[- ]?(i|1)\b/.test(s) && /statement[- ]?(ii|2)\b/.test(s) && o.some(x => /explanation|explains/.test(x))) return 'assertion';
    if (/list[- ]?(i|1)\b|^match\b|\bmatch (the|each|list|column|items)|correctly matched|consider the following pairs|which .{0,40}pairs?\b|column[- ]?(i|a)\b/.test(s)) return 'match';
    if (/chronolog|\barrange\b|(correct|proper|logical|ascending|descending|increasing|decreasing) (order|sequence|arrangement)|sequence of (the )?events|rearrange/.test(s)) return 'sequence';
    if (n >= 2 && /(\b1[.)]|\bi[.)]|\(i\)|\(a\)|\ba[.)]|statements?|following)/.test(s)) return 'statement';
    if (/consider the following statements?|which of the statements?/.test(s)) return 'statement';
    return 'direct';
  }
  const byTopic = {           // English, Reasoning and Aptitude: the topic decides the skill
    'English language and comprehension': null, 'Number patterns': 'application', 'Coding and decoding': 'application', 'Venn diagrams and sets': 'analysis', 'Seating arrangements': 'analysis', 'Ordering and ranking': 'analysis',
    'Clocks and calendars': 'application', 'Percentages and ratios': 'application', 'Blood relations': 'analysis', 'Linear equations': 'application', 'Cubes and spatial reasoning': 'analysis', 'Counting and probability': 'application', 'Emotional intelligence, behaviour and personality': 'recall',
    'Reading Comprehension': 'understanding', 'Cloze Test': 'understanding', 'Para Jumbles / Rearrangement': 'analysis', 'Error Detection': 'application', 'Sentence Improvement & Correction': 'application', 'Fill in the Blanks & Sentence Completion': 'application', 'Phrasal Verbs': 'recall', 'Match the Column': 'recall',
    'Analogies & Similarities/Differences': 'application', 'Alphabet Test & Word Building': 'application', 'Syllogism & Propositions': 'analysis', 'Numerical & Symbolic Operations': 'application', 'Seating & Data Arrangement': 'analysis', 'Puzzles': 'analysis', 'Ranking & Order': 'analysis', 'Blood Relations & Family Tree': 'analysis' };
  const WHY = /\b(because|why|reasons? (for|behind|of)|due to|leads? to|results? in|effects? of|impact of|consequences?|implies|implication|best describes?|significance|likely|would (be|become|happen|occur|result)|causes?\b|caused by|difference between|distinguish|explains?|objective of|purpose of|depends? (up)?on|rationale|basis of|if .{3,80}(then|,)|what happens|responsible for|helps? (in|to)|function of|principle (of|behind|on)|essential feature|true meaning|concept of|by definition|in order to|contribut)/;
  const NUMBER = o => /^[₹$]?\s*-?[\d.,/]+\s*(%|[a-zµω°²³\/ .·-]{0,14})?$/.test(o);
  function skill(q) {
    const s = text(q), o = opts(q), type = questionType(q);
    if (['aptitude', 'english', 'reasoning'].includes(q.subject)) {
      const t = byTopic[q.topicTitle]; if (t) return t;
      if (/synonym|antonym|opposite|idiom|one word|spel(t|ling)|meaning of|means/.test(s)) return 'recall';
      if (/passage|according to the/.test(s) || q.stimulus) return 'understanding';
      return type === 'sequence' ? 'analysis' : 'application';
    }
    if (q.subject === 'mathematics') return type === 'sufficiency' || type === 'set' || type === 'statement' ? 'analysis' : /\b(formula|is called|known as|defined as|definition)\b/.test(s) ? 'recall' : 'application';
    if (o.filter(NUMBER).length >= 3 && /\bif\b|calculate|find|what (is|will be) the (value|speed|distance|time|resistance|current|force|mass|power|energy|ratio|total)/.test(s) && /\d/.test(s) && ['science', 'economy', 'geography'].includes(q.subject)) return 'application';
    if (type === 'assertion') return 'understanding';
    if (type === 'match' || type === 'sequence') return 'recall';
    return WHY.test(s) ? 'understanding' : 'recall';
  }
  return Object.freeze({ TYPES, SKILLS, questionType, skill });
});
