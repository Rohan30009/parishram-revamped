// Shared by the Next step and Performance pages: reads the question map and saved progress, and builds the inputs the
// engine needs. Rules live in parishram-engine.js, question-picker.js, test-planner.js and progress-model.js.
window.ParishramPage = (function () {
  "use strict";
  const E = window.ParishramEngine, T = window.ParishramTests, L = window.ParishramLinker, HISTORY = "apsc_upsc_tracker_meta_v1", STATE = "sukapha_engine_v1", RUNNING = "sukapha_active_mock_v1";
  // One choice can cover several papers of the same exam.
  const EXAMS = [["APSC CCE", ["apsc-cce-prelims"]], ["APSC allied exams", ["apsc-allied"]], ["UPSC CSE", ["upsc-cse-prelims-gs1"]], ["CDS (GK and Maths)", ["upsc-cds-gk", "upsc-cds-maths"]],
    ["NDA (GAT and Maths)", ["upsc-nda-gat", "upsc-nda-maths"]], ["CAPF", ["upsc-capf"]], ["SBI PO", ["sbi-po-prelims"]]];
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false && k !== "")); return n; };
  const count = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
  const now = () => new Date().toISOString(), today = () => E.dayOf(now());
  const day = d => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
  const btn = (text, onclick, main) => el("button", { type: "button", className: "btn" + (main ? " main" : ""), onclick }, text);
  const link = (text, href, main) => el("a", { className: "btn" + (main ? " main" : ""), href }, text);

  // ---------- saved progress ----------
  const read = key => { const raw = SukaphaStore.getItem(key); return raw ? SukaphaStore.parseBackup(raw) : null; };
  const readState = () => read(STATE) || E.emptyState();
  const saveState = s => SukaphaStore.setItem(STATE, JSON.stringify(s));
  const change = f => { const s = f(Object.assign({}, readState())); saveState(s); return s; };
  const prefs = () => Object.assign({ exam: 0, subject: "", minutes: 30, dates: {} }, readState().prefs);
  const setPrefs = p => change(s => Object.assign(s, { prefs: Object.assign(prefs(), p) }));
  let map, labels;
  function readAttempts() {
    const list = E.fromTracker((read(HISTORY) || {}).attemptHistory);
    for (const test of ["apsc", "adre"]) list.push(...E.fromDiagnostic(test, read("sukapha_diag_last_attempt_v1_" + test) || (test === "adre" ? read("sukapha_diag_last_attempt_v1") : null), map.diagnostics));
    return list;
  }
  /** Save an answer exactly as practice does, so the bank, Revision and Performance all see it once. */
  function saveAnswer(id, picked, correct, source, seconds) {
    const t = read(HISTORY) || { version: 1, migratedPreQuiz: false, collections: {}, attemptHistory: {}, lastAttempted: {}, revisionHistory: {}, questionNotes: {}, quickNotes: "", quickNotesUpdatedAt: null };
    for (const k of ["collections", "attemptHistory", "lastAttempted"]) t[k] = t[k] || {};
    const row = { ts: now(), picked, correct, source }; if (seconds > 0) row.sec = seconds;
    (t.attemptHistory[id] = t.attemptHistory[id] || []).push(row); t.lastAttempted[id] = { ...row };
    if (!correct) (t.collections[id] = t.collections[id] || { revise: false, critical: false, wrong: false }).wrong = true;
    SukaphaStore.setItem(HISTORY, JSON.stringify(t));
  }

  // ---------- the question map ----------
  const files = new Map();
  const get = path => { if (!files.has(path)) files.set(path, SukaphaStore.fetchJSON((window.SITE_ROOT || "") + path + "?v=" + SukaphaDataLoader.DATA_VERSION).catch(e => { files.delete(path); throw e; })); return files.get(path); };
  async function load() {
    // A browser that kept files from an earlier version would hand over the old question map. Ask the server again if so.
    const newest = async () => { const path = "content/engine/skill-map.json", ok = m => m && m.version === 2 && Array.isArray(m.papers); let m = await get(path); if (!ok(m)) m = await SukaphaStore.fetchJSON((window.SITE_ROOT || "") + path + "?v=engine2", { cache: "reload" }); if (!ok(m)) throw new Error("The question map is from an older version of the site"); return m; };
    const skillLabels = () => get("content/engine/question-skills.json");
    const [m, skills, packs] = await Promise.all([newest(), skillLabels(), get("content/packs/index.json").then(x => Promise.all(x.packs.map(p => get("content/packs/" + p + "/pack.json"))))]);
    const asked = new Map();
    map = { ...m, packTitles: new Map(packs.map(p => [p.id, p.title])), questions: m.questions.map(r => {
      const subject = m.subjects[r[1]].id, examId = m.exams[r[4]], k = examId + "|" + subject; asked.set(k, (asked.get(k) || 0) + 1);
      return { id: r[0], subject, module: r[2], eligible: !!(r[3] & 1), scored: !!(r[3] & 1), verification: r[3] & 2 ? "official" : "other", official: !!(r[3] & 2), needsPicture: !!(r[3] & 4), assam: !!(r[3] & 8), examId, competency: r[5],
        survivor: r[6] || r[0], file: m.files[r[7]], options: r[8], difficulty: r[9], stimulus: r[10] || null, reserved: r[11] ? m.papers[r[11] - 1].id : null }; }) };
    labels = id => { const r = skills.rows[id]; return r ? { type: skills.types[r[0]], skill: r[1] === null ? null : skills.skills[r[1]], by: skills.by[r[2]] } : null; };
    for (const q of map.questions) { const l = labels(q.id); if (l) { q.type = l.type; q.skill = l.skill; } }
    map.byId = new Map(map.questions.map(q => [q.id, q]));
    map.asks = (subject, papers) => papers.reduce((n, p) => n + (asked.get(p + "|" + subject) || 0), 0) >= 5;       // a stray question or two does not make a subject
    map.topics = new Map(m.subjects.flatMap(s => s.topics.map(t => [t.id, { title: t.title, subject: s.name, subjectId: s.id }])));
    return map;
  }
  const papersOf = exam => EXAMS[exam][1], nameOf = exam => EXAMS[exam][0].replace(/ \(.*/, "");
  /** Subjects in the chosen exam, and the questions on them. A reserved paper is released once the learner has sat it. */
  function scope(exam, sat) {
    const examIds = papersOf(exam), subjects = map.subjects.filter(s => map.asks(s.id, examIds)), ids = new Set(subjects.map(s => s.id));
    return { examIds, subjects, topics: subjects.flatMap(s => s.topics.map(t => ({ id: t.id, title: t.title, pre: t.pre, note: !!t.note }))),
      questions: map.questions.filter(q => ids.has(q.subject)).map(q => (q.reserved && sat.has(q.reserved) ? { ...q, reserved: null } : q)) };
  }

  // ---------- tests taken in the app ----------
  const running = () => { const t = read(RUNNING); return t && t.version === 1 && Array.isArray(t.questionIds) && t.questionIds.length && t.answers && Number.isFinite(t.startedAt) ? t : null; };
  const finishedTests = state => T.finished({ state, history: read("apsc_mock_full_history_v1"), attempts: read("sukapha_exam_attempts_v1"), papers: map.papers });
  /** Match tests started from Next step with their results. Answers are already in the shared history, saved once by the app. */
  function settleTests() {
    const s = readState(); if (!s.tests) return s;
    const live = running(), open = read("sukapha_exam_active_v1") || {}, results = new Map(finishedTests(s).filter(t => t.kind !== "mixed").map(t => [t.own || t.startedAt, t])); let changed = false, predictions = [];
    const tests = { ...s.tests };
    for (const t of Object.values(tests)) {
      if (t.finishedAt || t.dropped || t.kind === "mixed") continue;
      const r = results.get(t.id) || results.get(t.startedAt);
      if (r) {
        const { expected, ...kept } = t; tests[t.id] = { ...kept, finishedAt: new Date(r.at).toISOString(), right: r.right, total: r.total }; changed = true;
        if (expected && r.answers) t.ids.forEach((id, i) => { const a = r.answers[i]; if (a && r.key2[i] && expected[i]) predictions.push({ q: id, at: tests[t.id].finishedAt, topic: map.byId.get(id).module, statistics: expected[i][0], bkt: expected[i][1], correct: a === r.key2[i] }); });
      } else if (t.pack ? !open[t.paperId] && Date.now() - t.startedAt > 864e5 : !live || live.startedAt !== t.startedAt) { const { expected, ...kept } = t; tests[t.id] = { ...kept, dropped: true }; changed = true; }   // deleted in the app
    }
    if (!changed) return s;
    const next = E.addPredictions({ ...s, tests }, predictions); saveState(next); return next;
  }
  /** Everything a page needs, read fresh. */
  function snapshot(exam, readOnly) {
    const state = readOnly ? readState() : settleTests(), done = finishedTests(state), sat = new Set(done.map(t => t.paperId).filter(Boolean)), s = scope(exam, sat);
    return { ...s, state, done, sat, attempts: readAttempts(), asOf: now(), exam: nameOf(exam) };
  }
  const progress = snap => window.ParishramProgress.create({ engine: E, subjects: snap.subjects, questions: snap.questions, attempts: snap.attempts, asOf: snap.asOf, examIds: snap.examIds, state: snap.state,
    sectionals: snap.done.filter(t => t.kind === "sectional" && t.total).map(t => ({ subject: t.subject, share: t.right / t.total, at: t.at })) });

  // ---------- skills, question types and what goes with a finding ----------
  const SHOWN_FROM = 40;                       // a skill or type is shown when the bank has this many such questions in the subject
  const SKILL_NAMES = { recall: "Recall", understanding: "Understanding", application: "Application", analysis: "Analysis" };
  const typeName = (type, subjectId) => ({ direct: "Direct", statement: "Statement-based", match: "Match the following", sequence: subjectId === "english" ? "Rearrangement" : "Chronological order", assertion: "Assertion–reason", sufficiency: "Data sufficiency", set: "Passage and data set" })[type];
  function shown(snap, subjectId) {
    const n = {}; for (const q of snap.questions) if (q.subject === subjectId && q.eligible) for (const k of [q.skill && "s:" + q.skill, q.type && "t:" + q.type]) if (k) n[k] = (n[k] || 0) + 1;
    return { skills: Object.keys(SKILL_NAMES).filter(k => n["s:" + k] >= SHOWN_FROM), types: ["direct", "statement", "match", "sequence", "assertion", "sufficiency", "set"].filter(k => n["t:" + k] >= SHOWN_FROM) };
  }
  /** The Skills Profile of one subject, from the same answers the engine judges. show: the skills and types the bank has enough of. */
  function skills(snap, subjectId) {
    const S = window.ParishramSkills, p = S.profile(S.rowsFor(E.evidence({ questions: snap.questions, attempts: snap.attempts, asOf: snap.asOf }), subjectId, labels, E.dayOf)), show = shown(snap, subjectId), f = p.finding;
    const hidden = (f.skill && !show.skills.includes(f.skill)) || (f.type && !show.types.includes(f.type));
    return { ...p, show, ...(hidden ? { finding: { code: "BALANCED", skill: null, type: null, gap: null }, value: 0 } : {}) };
  }
  function findingText(finding, subjectId) {
    const s = SKILL_NAMES[finding.skill], t = finding.type && typeName(finding.type, subjectId);
    return { SKILL: s + " is your weak area", TYPE: t + " questions are costing you marks", SKILL_IN_TYPE: s + " is weaker in " + String(t).toLowerCase() + " questions",
      ALL_LOW: "Work on your weak topics first", BALANCED: "No skill stands out. Keep going with your topics.", NOT_ENOUGH: "Not enough yet to compare" }[finding.code];
  }
  /** A topic's flashcards with this learner's ratings. A rating helps choose steps and cards; it is never an answer. */
  async function cardsFor(subjectId, topicId) {
    let list = []; try { list = await get("content/flashcards/" + subjectId + ".json"); } catch (e) { /* this subject has no cards */ }
    const deck = (window.FlashcardScheduler && window.FlashcardScheduler.loadStore().cards) || {};
    return list.filter(c => c.recallModuleId === topicId).map(c => { const s = deck[c.id], last = s && s.history && s.history[s.history.length - 1];
      return { id: c.id, questionIds: c.questionIds || [], rating: last && last.rating, reviewed: !!(s && s.reviewCount), due: !!(s && s.reviewCount && s.nextReviewDate <= today()) }; });
  }
  /** What a new plan needs from the Skills Profile and the cards: its steps, and which questions to prefer. */
  async function planInput(snap, topic, subjectId) {
    const cards = await cardsFor(subjectId, topic.id), profile = skills(snap, subjectId);
    return { steps: L.bundle(topic, profile, cards, topic.note).steps, prefer: L.matcher(profile.finding) || undefined };
  }
  /** Topic questions whose latest answer was wrong. */
  function mistakes(snap, topicId) {
    const latest = new Map(); for (const a of [...snap.attempts].sort((x, y) => Date.parse(x.at) - Date.parse(y.at))) latest.set(a.questionId, a.correct);
    return [...latest].filter(([id, ok]) => ok === false && map.byId.has(id) && map.byId.get(id).module === topicId).map(x => x[0]);
  }
  async function cardsLink(snap, topicId, subjectId) {
    const ids = L.chooseCards(await cardsFor(subjectId, topicId), mistakes(snap, topicId));
    return "app/index.html#/flashcards?" + (ids.length ? "cards=" + ids.map(encodeURIComponent).join(",") : "module=" + topicId);
  }
  const noteLink = topicId => "app/index.html#/revision?module=" + topicId;

  const theMap = () => map;
  return Object.freeze({ EXAMS, RUNNING, el, count, now, today, day, btn, link, read, readState, saveState, change, prefs, setPrefs, saveAnswer, get, load, map: theMap, nameOf, running, snapshot, progress, skills, SKILL_NAMES, typeName, findingText, planInput, mistakes, cardsLink, noteLink });
})();
