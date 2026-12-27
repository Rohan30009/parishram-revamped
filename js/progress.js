// The Performance page: progress bars, problem topics, levels and the two heat maps. Figures come from progress-model.js.
(function () {
  "use strict";
  const E = window.ParishramEngine, M = window.ParishramProgress, P = window.ParishramPage, { el, count, btn, link } = P;
  const $ = id => document.getElementById(id), out = $("out"), pct = x => Math.round(x * 100) + "%";
  let snap, model, chosen = "";
  const problem = e => { console.error(e); out.replaceChildren(el("p", { role: "alert" }, "This could not be loaded. Your saved answers are not affected. Check your connection and try again."), el("div", { className: "acts" }, btn("Try again", draw, true))); };
  const guard = f => (...a) => { try { return f(...a); } catch (e) { problem(e); } };
  const bar = (x, name) => { const b = el("div", { className: "bar" }, el("i")); b.firstChild.style.width = Math.max(0, Math.min(100, x * 100)) + "%"; b.setAttribute("role", "img"); b.setAttribute("aria-label", name + ": " + pct(x) + " proved"); return b; };
  const row = (name, x, ...extra) => el("div", { className: "row" }, el("span", {}, name, extra), el("span", { className: "n" }, pct(x)), bar(x, name.textContent || name));
  const busy = t => ["active", "waiting", "check_due", "check_late"].includes(t.planStatus);

  const startPlan = guard(async id => {
    const now = P.snapshot(Number($("exam").value)), base = { questions: now.questions, topics: now.topics, examIds: now.examIds, attempts: now.attempts, asOf: now.asOf, state: now.state };
    const topic = E.recommend(base).topics.find(t => t.id === id);
    const extra = await P.planInput(now, topic, now.subjects.find(s => s.topics.some(t => t.id === id)).id).catch(() => ({}));
    P.saveState(E.startPlan({ ...base, topicId: id, ...extra }).state);
    P.setPrefs({ subject: "" }); location.href = "next-step.html";
  });

  // ---------- bars ----------
  function microtopics(c) {
    const weak = model.problems(c), others = c.items.filter(t => !weak.some(w => w.id === t.id)), plan = new Map(c.items.map(t => [t.id, t.planStatus]));
    const tag = t => t.label && el("span", { className: "tag" + (t.rule === 5 ? " due" : "") }, t.label);
    const line = t => el("li", { className: "step" }, el("span", {}, t.title, el("span", { className: "mute" }, t.answered ? " · " + t.correct + " of " + t.answered + " right" : "")), tag(t));
    return el("div", { className: "in" },
      weak.length > 0 && [el("p", {}, el("strong", {}, "Problem topics")), el("ol", {}, weak.map(t => el("li", { className: "step" }, el("span", {}, t.title, el("span", { className: "mute" }, " · " + t.correct + " of " + t.answered + " right "), el("span", { className: "tag weak" }, E.label(t))),
        busy({ planStatus: plan.get(t.id) }) ? link("Plan started", "next-step.html") : btn("Start a plan", () => startPlan(t.id)))))],
      others.length > 0 && el("ol", {}, others.map(line)), details(c));
  }
  /** Maths, English and Reasoning are judged by topic. Their microtopics are listed only as detail. */
  function details(c) {
    if (!c.single) return null; const names = P.map().details, by = new Map();
    for (const e of E.evidence({ questions: snap.questions, attempts: snap.attempts, asOf: snap.asOf }).byTopic.get(c.id) || []) { const q = P.map().byId.get(e.questionId), n = q && names[q.competency]; if (!n) continue; const x = by.get(n) || [0, 0]; x[1]++; if (e.correct) x[0]++; by.set(n, x); }
    return by.size > 0 && el("div", {}, el("p", { className: "mute" }, "By microtopic, for information only"), el("ol", {}, [...by].map(([n, x]) => el("li", { className: "step" }, el("span", {}, n), el("span", { className: "mute" }, x[0] + " of " + x[1] + " right")))));
  }
  function levelLine(s, l) {
    if (!l.level) return el("p", {}, el("strong", {}, "Not placed yet. "), "Answer " + M.CONFIG.placementSize + " questions spread across the subject to find your starting level.", el("span", { className: "acts" }, link("Find my level", "next-step.html#placement=" + s.id)));
    const share = Object.entries(l.shares).filter(x => x[1] >= 0.005).map(([n, x]) => pct(x) + " " + n).join(", ");
    return el("p", {}, el("strong", {}, "Preparation Level: " + l.level), l.provisional ? " (provisional until you have answered " + M.CONFIG.firmAnswers + " questions). " : ". ", "Your answers now sit at " + share + ". Best test for you: " + l.mainTest.toLowerCase() + ".");
  }
  // ---------- Skills Profile ----------
  const right = x => x.right + " of " + x.n + " right";
  function skillRow(name, x, provisional) {
    const said = !x || !x.n ? "Not tested" : !x.enough ? "Not enough yet (" + (x.left ? x.n + " of " + window.ParishramSkills.CONFIG.minAnswers + " answers" : "all on one day") + ")" : right(x);
    const word = x && x.enough ? el("span", { className: "tag" + (x.word === "Weak" ? " weak" : x.word === "Shaky" ? " due" : "") }, x.word + (x.firm ? "" : ", early sign")) : "";
    return el("li", { className: "step" }, el("span", {}, name, provisional && el("span", { className: "mute" }, " · Provisional"), el("span", { className: "mute" }, " · " + said)), word);
  }
  function breakdown(p, subjectId) {
    const rows = p.show.skills, cols = p.show.types.filter(t => p.types[t] && p.types[t].n); if (!rows.length || !cols.length) return null;
    const cell = (s, t) => { const x = p.cells[s + "|" + t]; return x && x.n ? x.right + " of " + x.n : "–"; };
    return el("details", { className: "chapter" }, el("summary", {}, el("span", {}, "Skills Breakdown")), el("div", { className: "in" }, el("p", { className: "mute" }, "Right answers out of answers given, where each skill and question type meet."),
      el("div", { className: "scroll", tabIndex: 0, role: "group", "ariaLabel": "Skills Breakdown" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", {}, "Skill"), cols.map(t => el("th", { className: "n" }, P.typeName(t, subjectId))))),
        el("tbody", {}, rows.map(s => el("tr", {}, el("th", { scope: "row" }, P.SKILL_NAMES[s]), cols.map(t => el("td", { className: "n" }, cell(s, t))))))))));
  }
  function skillsBlock(s) {
    const p = P.skills(snap, s.id);
    if (!p.answers) return el("section", {}, el("h3", {}, "Skills Profile"), el("p", { className: "mute" }, "Not tested. Answer questions in " + s.name + " to see which skills and question types need work."));
    const message = p.finding.code === "NOT_ENOUGH" ? (p.answers >= E.CONFIG.skillCheckFrom ? [el("p", {}, el("strong", {}, "Not enough yet to compare. "), "Do a Skill Check of 5 questions."), el("div", { className: "acts" }, link("Go to Next step", "next-step.html"))] : el("p", {}, el("strong", {}, "Not enough yet to compare. "), "Keep answering questions in this subject."))
      : el("p", {}, el("strong", {}, P.findingText(p.finding, s.id)));
    return el("section", { className: "skills" }, el("h3", {}, "Skills Profile"), message, el("p", { className: "mute" }, "From your latest " + count(p.answers, "first answer") + ". It does not change your bars or Preparation Level."),
      p.show.skills.length > 0 && [el("h4", {}, "Skills"), el("ol", {}, p.show.skills.map(k => skillRow(P.SKILL_NAMES[k], p.skills[k], true)))],
      p.show.types.length > 0 && [el("h4", {}, "Question types"), el("ol", {}, p.show.types.map(k => skillRow(P.typeName(k, s.id), p.types[k])))], breakdown(p, s.id));
  }

  // ---------- the first 7 days: what has opened up and what comes next, in words rather than empty charts ----------
  function firstWeek(days) {
    const r = E.recommend({ questions: snap.questions, topics: snap.topics, examIds: snap.examIds, attempts: snap.attempts, asOf: snap.asOf, state: snap.state }), today = E.dayOf(snap.asOf);
    const waiting = r.topics.filter(t => !t.enough && t.answered && t.days < E.CONFIG.minDays), full = t => t.answered >= E.CONFIG.minQuestions;
    const tomorrow = waiting.filter(t => full(t) && E.dayOf(t.lastAnswered) === today).length, more = waiting.filter(t => E.dayOf(t.lastAnswered) !== today).length;
    const subject = model.subjects.map(s => ({ s, p: P.skills(snap, s.id) })).filter(x => x.p.answers).sort((a, b) => b.p.answers - a.p.answers)[0];
    let next = "";
    if (subject) {
      const { s, p } = subject, need = window.ParishramSkills.CONFIG.minAnswers;
      const short = ["statement", ...p.show.types].find(k => { const n = (p.types[k] || {}).n || 0; return p.show.types.includes(k) && n > 0 && n < need; });
      if (short) next = s.name + " Skills Profile, " + P.typeName(short, s.id).toLowerCase() + " questions: " + p.types[short].n + " of " + need + " answers so far.";
    }
    return el("section", { className: "next" }, el("h2", {}, days.size < 2 ? "You have made a start" : "Your first week"), el("p", {}, count(r.judged, "topic") + " tested." + (more ? " " + more + " more today." : "")),
      next && el("p", {}, next), tomorrow > 0 && el("p", {}, "Come back tomorrow: " + count(tomorrow, "topic needs", "topics need") + " one more day."),
      el("p", { className: "mute" }, "A topic is tested after " + E.CONFIG.minQuestions + " questions on " + E.CONFIG.minDays + " different days."), el("div", { className: "acts" }, link("Go to Next step", "next-step.html", true)));
  }

  function subjectBlock(s, plain) {
    const l = model.levelOf(s.id), due = s.chapters.some(c => c.refresh), weak = s.chapters.reduce((n, c) => n + model.problems(c).length, 0);
    const extra = ["  ", el("span", { className: "tag" }, l.level ? l.level + (l.provisional ? " (provisional)" : "") : "Not placed yet"), s.covered === 0 && l.answers > 0 && el("span", { className: "mute" }, " " + count(l.answers, "answer") + " so far"), weak > 0 && [" ", el("span", { className: "tag weak" }, count(weak, "problem topic"))], due && [" ", el("span", { className: "tag due" }, "Refresh due")]];
    const d = el("details", { className: "subject" }, el("summary", {}, plain ? el("span", {}, el("b", {}, s.name), extra) : row(el("b", {}, s.name), s.proved, ...extra)));
    d.addEventListener("toggle", guard(() => {                     // chapters are drawn when first opened
      if (!d.open || d.children.length > 1) return;
      const off = s.chapters.filter(c => !c.asked);
      const chapter = c => { const x = el("details", { className: "chapter" }, el("summary", {}, row(c.title, c.proved, c.refresh && [" ", el("span", { className: "tag due" }, "Refresh due")]))); x.addEventListener("toggle", guard(() => { if (x.open && x.children.length < 2) x.append(microtopics(c)); })); return x; };
      d.append(el("div", { className: "in" }, levelLine(s, l), skillsBlock(s), el("p", { className: "mute" }, pct(s.covered) + " of what " + snap.exam + " asks here has been tested."), s.chapters.filter(c => c.asked).map(chapter),
        off.length > 0 && el("details", { className: "chapter" }, el("summary", {}, el("span", {}, "Not asked in the " + snap.exam + " papers we hold (" + off.length + ")")), el("div", { className: "in" }, off.map(chapter)))));
    }));
    return d;
  }

  // ---------- heat maps ----------
  const words = (c, by) => c.word === "Not tested" ? "Not tested" + (c.covered > 0 ? ": " + pct(c.covered) + " of the exam weight judged so far" : "") : Math.round(c.value) + " of 100, " + c.word.toLowerCase();
  function heat(m, { rowName, onPick, limit = Infinity, caption }) {
    const box = el("div"), info = el("div", { className: "picked", role: "status", hidden: true }), scroller = el("div", { className: "map" }); let open = false, at = null;
    function paint() {
      const rows = open ? m.rows : m.rows.slice(0, limit), last = m.columns.length - 1; at = at && at[0] < rows.length ? at : [0, last];
      const cell = (r, i, c, j) => { const b = el("button", { type: "button", className: "cell " + (c.shade === null ? "none" : "s" + c.shade), tabIndex: i === at[0] && j === at[1] ? 0 : -1, onclick: () => select(i, j) }); b.dataset.at = i + "," + j;
        b.setAttribute("aria-label", r.name + ", " + m.columns[j].long + ": " + words(c, m.by)); b.setAttribute("aria-pressed", "false"); b.title = r.name + ", " + m.columns[j].long + ": " + words(c, m.by); return b; };
      const table = el("table", {}, el("tbody", {}, rows.map((r, i) => { const th = el("th", { className: "name", scope: "row" }, rowName(r)); return el("tr", {}, th, r.cells.map((c, j) => el("td", {}, cell(r, i, c, j)))); })),
        el("tfoot", {}, el("tr", {}, el("td", { className: "name" }), m.columns.map((c, j) => el("td", {}, c.label, c.year && (j === 0 || m.columns[j - 1].year !== c.year) && m.columns[0].year !== m.columns[last].year ? el("div", {}, c.year) : "")))));
      table.setAttribute("aria-label", caption);
      table.addEventListener("keydown", e => { const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key], p = e.target.dataset && e.target.dataset.at; if (!step || !p) return;
        const [i, j] = p.split(",").map(Number), to = scroller.querySelector('[data-at="' + (i + step[0]) + "," + (j + step[1]) + '"]'); if (to) { e.preventDefault(); e.target.tabIndex = -1; to.tabIndex = 0; to.focus(); } });
      scroller.replaceChildren(table); requestAnimationFrame(() => (scroller.scrollLeft = scroller.scrollWidth));        // newest first in view
    }
    function select(i, j) {
      at = [i, j]; scroller.querySelectorAll(".cell").forEach(b => { const on = b.dataset.at === i + "," + j; b.setAttribute("aria-pressed", String(on)); b.tabIndex = on ? 0 : -1; });
      const r = m.rows[i], c = r.cells[j], d = c.change === null ? null : Math.round(c.value) - Math.round(r.cells[j - 1].value), period = m.by === "week" ? "week" : "month";
      info.hidden = false; info.replaceChildren(el("p", {}, el("strong", {}, r.name + ", " + m.columns[j].long)), el("p", {}, c.value === null ? words(c) + "." : "Strength " + Math.round(c.value) + " of 100: " + c.word + "."),
        el("p", { className: "mute" }, [d === null ? null : d === 0 ? "No change since the " + period + " before." : (d > 0 ? "Up " : "Down ") + Math.abs(d) + " since the " + period + " before.", c.newAnswers ? count(c.newAnswers, "new answer") + "." : "No new answers."].filter(Boolean).join(" ")), onPick ? onPick(i, j) : "");
    }
    paint(); box.append(scroller);
    if (m.rows.length > limit) { const more = btn("Show all " + m.rows.length + " topics", () => { open = !open; info.hidden = true; paint(); more.textContent = open ? "Show the first " + limit : "Show all " + m.rows.length + " topics"; }); more.className += " small"; box.append(el("div", { className: "acts" }, more)); }
    box.append(info); return box;
  }
  const key = () => el("ul", { className: "key" }, [["s0", "Under 20"], ["s1", "20–39"], ["s2", "40–69"], ["s3", "70–84"], ["s4", "85–100"], ["none", "Not tested"]].map(([c, t]) => el("li", {}, el("i", { className: c }), t)));
  function maps() {
    const first = model.subjectMap(), box = el("section", {}), shown = m => m.rows.some(r => r.cells.some(c => c.value !== null)); if (!first.columns.length) return null;
    const ready = model.subjects.find(s => shown(model.topicMap(s.id)));          // the first subject with something to show
    if (!ready && !shown(first)) return el("section", {}, el("h2", {}, "Heat maps"), el("p", {}, "Your two heat maps will appear here once a topic has been tested. That takes 3 questions on a topic, answered over 2 different days."));
    const second = el("section", {}), names = new Map();
    function openSubject(id, move) {
      chosen = id; for (const [k, b] of names) b.setAttribute("aria-pressed", String(k === id));
      const s = model.subjects.find(x => x.id === id), m = model.topicMap(id);
      const h = el("h2", { tabIndex: -1 }, "2. " + s.name + ", by topic");
      second.replaceChildren(h, heat(m, { limit: 10, caption: s.name + " strength by topic and " + m.by, rowName: r => r.name, onPick: (i, j) => { const list = m.problemsAt(i, j); return list.length ? el("div", {}, el("p", {}, "Problem topics:"), el("ol", {}, list.map(t => el("li", {}, t.title, el("span", { className: "mute" }, " · " + t.correct + " of " + t.answered + " right"))))) : ""; } }), key());
      if (move) { h.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); h.focus({ preventScroll: true }); }
    }
    box.append(el("h2", {}, "1. All subjects"), el("p", { className: "mute" }, "How strong you were at the end of each " + first.by + ". Darker means stronger. Select a square for the figure, or a subject to open its topics."),
      heat(first, { caption: "Strength by subject and " + first.by, rowName: r => { const b = el("button", { type: "button", onclick: guard(() => openSubject(r.id, true)) }, r.name); names.set(r.id, b); return b; } }), key(), second);
    openSubject(model.subjects.some(s => s.id === chosen) ? chosen : (ready || first.rows[0]).id, false);
    return box;
  }

  const draw = guard(() => {
    snap = P.snapshot(Number($("exam").value)); model = P.progress(snap);
    if (!model.counted) return out.replaceChildren(el("section", { className: "next" }, el("h2", {}, "Nothing to show yet"), el("p", {}, "Answer a few questions on two different days, and your progress in each subject will appear here."), el("div", { className: "acts" }, link("Go to Next step", "next-step.html", true), link("Open the question bank", "index.html#view=prelims"))));
    const o = model.overall, b = E.brier(snap.state.predictions), early = o.covered === 0;
    const days = new Set([...E.evidence({ questions: snap.questions, attempts: snap.attempts, asOf: snap.asOf }).byTopic.values()].flat().map(r => E.dayOf(r.at))), firstDay = [...days].sort()[0] || E.dayOf(snap.asOf);
    const first = Math.round((Date.parse(E.dayOf(snap.asOf)) - Date.parse(firstDay)) / 864e5) < 7, plain = first && early;      // no empty charts
    const summary = el("section", { className: "next" }, el("div", { className: "big" }, el("strong", {}, pct(o.proved)), el("span", {}, "of the " + snap.exam + " syllabus proved")), el("div", { style: "margin-top:12px" }, bar(o.proved, snap.exam)),
        el("p", { className: "mute" }, "You have been tested on " + pct(o.covered) + " of what the exam asks. Topics not tested yet count as zero, and time passing never lowers this bar."));
    out.replaceChildren(...[first && firstWeek(days), !plain && summary].filter(Boolean),
      el("h2", {}, "Subjects"), el("p", { className: "mute" }, "Largest share of the exam first. Open a subject for its topics, and a topic for what to fix."), ...model.subjects.map(s => subjectBlock(s, plain)), plain ? "" : maps() || "",
      el("details", {}, el("summary", {}, "How this is worked out"),
        el("p", {}, "Each topic earns credit from your first answers: none at 30% right, full at 85%. It needs 3 questions on 2 different days before it counts. If a second method thinks you have not learnt it yet, the credit stops at half."),
        el("p", {}, "Bars add these up by how often the exam asks each topic. The heat maps use the same credit, but only for topics already tested, so they show how strong you are rather than how much you have covered. A square stays striped until half of that row has been tested."),
        el("p", {}, "A level changes after two days at the new level, and only wrong answers can lower it."),
        b.count > 0 && el("p", {}, "Prediction check over " + count(b.count, "answer") + " (Brier score, lower is better): your score so far " + b.statistics.toFixed(3) + ", model estimate " + b.bkt.toFixed(3) + "."),
        el("p", { className: "mute" }, "The links between questions and topics have not been fully reviewed, so treat this as a guide. Engine " + E.VERSION + ".")));
  });

  P.load().then(() => {
    $("exam").replaceChildren(...P.EXAMS.map(([n], i) => el("option", { value: String(i) }, n))); $("exam").value = String(P.prefs().exam);
    $("exam").addEventListener("change", guard(() => { P.setPrefs({ exam: Number($("exam").value), subject: "" }); chosen = ""; draw(); }));
    window.addEventListener("pageshow", e => { if (e.persisted) draw(); });
    draw();
  }).catch(problem);
})();
