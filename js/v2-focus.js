/* Focus: a count-up timer for study away from the screen. It records time only and never touches any score.
   Times are UTC milliseconds under one key of its own, shared by every tab. */
(function () {
  'use strict';
  if (!window.PV2 || !PV2.focus) return;
  var KEY = 'sukapha_ui_v2_focus', GAP = 3 * 60000, BEAT = 15000, overlay, clock, note, actions, opener, ticker, asking = false;
  var empty = function () { return { v: 1, active: null, sessions: [] }; };
  function read() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && s.v === 1 && Array.isArray(s.sessions) ? s : empty(); } catch (e) { return empty(); } }
  function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { if (note) note.textContent = 'This time could not be saved. Check browser storage.'; return false; } }
  function change(f) { var s = read(); f(s); write(s); draw(); }
  var intervals = function (a, now) { return a.intervals.concat(a.since ? [{ start: a.since, end: now }] : []); };
  var elapsed = function (a, now) { return intervals(a, now).reduce(function (n, i) { return n + Math.max(0, i.end - i.start); }, 0); };
  var two = function (n) { return String(n).padStart(2, '0'); };
  var shown = function (ms) { var s = Math.floor(ms / 1000); return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(s % 60); };

  var assessing = function () { var t = document.getElementById('paTrigger'); return !!(t && t.classList.contains('is-paused')) || !!(window.ParishramAssistantLock && window.ParishramAssistantLock()); };

  function start() { change(function (s) { if (!s.active) { var now = Date.now(); s.active = { id: 'f-' + now.toString(36) + Math.random().toString(36).slice(2, 6), intervals: [], since: now, seen: now }; } }); }
  function pause(at) { change(function (s) { var a = s.active; if (a && a.since) { var end = at || Date.now(); if (end > a.since) a.intervals.push({ start: a.since, end: end }); a.since = null; } }); }
  function resume() { change(function (s) { var a = s.active; if (a && !a.since) a.since = a.seen = Date.now(); }); }
  function finish() {
    pause();
    change(function (s) { var a = s.active; if (a && a.intervals.length) s.sessions.push({ id: a.id, intervals: a.intervals }); s.active = null; });
    close();
  }
  function discard() { if (confirm('Discard this session? Its time will not be recorded.')) { change(function (s) { s.active = null; }); close(); } }

  /** A running session that has not been heard from for a while: the learner says whether that time counts. */
  function gap() {
    var a = read().active;
    return a && a.since && Date.now() - a.seen > GAP ? a : null;
  }
  function beat() {
    if (gap()) { asking = true; return draw(); }
    var s = read(), a = s.active;
    if (a && a.since && Date.now() - a.seen >= BEAT) { a.seen = Date.now(); write(s); }
    draw();
  }

  function btn(text, run, main) { var b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (main) b.className = 'main'; b.addEventListener('click', run); return b; }
  var signature = '';
  function draw() {
    if (!overlay) return;
    var a = read().active;
    asking = !!gap();
    clock.textContent = shown(a ? elapsed(a, asking ? a.seen : Date.now()) : 0);
    var state = !a ? 'none' : asking ? 'gap' : a.since ? 'run' : 'pause';
    if (state === signature) return;
    signature = state;
    note.textContent = state === 'gap' ? 'The app was closed or asleep from ' + new Date(a.seen).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + '. Were you still studying?' : state === 'pause' ? 'Paused' : '';
    var list = [];
    if (state === 'gap') list = [btn('Yes, count it', function () { var s = read(); s.active.seen = Date.now(); write(s); signature = ''; draw(); }, true),
      btn('No, stop at that time', function () { var at = read().active.seen; pause(at); })];
    else if (a) list = [btn(a.since ? 'Pause' : 'Resume', function () { a.since ? pause() : resume(); }, true), btn('Finish', finish), btn('Discard', discard)];
    list.push(btn('Ask Dhoop Singh', function () { var t = document.getElementById('paTrigger'); if (t) t.click(); }));
    list.push(btn('Back', close));
    actions.replaceChildren.apply(actions, list);
    reveal();
  }
  var fade;
  function reveal() {
    if (!overlay) return;
    overlay.classList.add('show'); clearTimeout(fade);
    fade = setTimeout(function () { if (overlay && !asking && !overlay.matches(':focus-within:has(:focus-visible)')) overlay.classList.remove('show'); }, 3500);
  }
  function keys(e) {
    if (!overlay) return;
    var panel = document.getElementById('paPanel'), chat = panel && !panel.hidden;
    if (e.key === 'Escape' && !chat) { e.preventDefault(); return close(); }      // the assistant takes Escape first while it is open
    reveal();
    if (e.key === 'Tab' && !chat) {
      var items = Array.prototype.slice.call(actions.querySelectorAll('button')), i = items.indexOf(document.activeElement);
      e.preventDefault(); items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    }
  }
  function open(from) {
    if (assessing()) { alert('Focus is not available while a test is running.'); return; }
    if (overlay) return;
    opener = from || document.activeElement;
    overlay = document.createElement('div'); overlay.className = 'pv2-timer'; overlay.id = 'pv2FocusScreen';
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-label', 'Focus timer');
    clock = document.createElement('div'); clock.className = 'pv2-clock'; clock.setAttribute('role', 'timer');
    note = document.createElement('p'); note.setAttribute('role', 'status');
    actions = document.createElement('div'); actions.className = 'pv2-focus-actions';
    overlay.append(clock, note, actions);
    ['pointermove', 'pointerdown'].forEach(function (n) { overlay.addEventListener(n, reveal); });
    document.body.appendChild(overlay);
    document.documentElement.classList.add('pv2-focusing');
    window.addEventListener('keydown', keys, true);
    signature = '';
    if (!read().active) start(); else draw();
    ticker = setInterval(beat, 1000);
    var first = actions.querySelector('button'); if (first) first.focus({ preventScroll: true });
  }
  function close() {
    if (!overlay) return;
    clearInterval(ticker); overlay.remove(); overlay = null; signature = '';
    document.documentElement.classList.remove('pv2-focusing');
    window.removeEventListener('keydown', keys, true);
    if (opener && opener.focus) opener.focus();
    window.dispatchEvent(new Event('parishram:focus-changed'));
  }
  // The clock keeps counting while Focus is closed; keep its checkpoint fresh so that is not read as a gap.
  setInterval(function () { if (overlay) return; var s = read(), a = s.active; if (a && a.since && Date.now() - a.seen >= BEAT && Date.now() - a.seen <= GAP) { a.seen = Date.now(); write(s); } }, BEAT);
  window.addEventListener('storage', function (e) { if (e.key === KEY) draw(); });
  window.ParishramFocus = { open: open, close: close, read: read, write: write, KEY: KEY };
})();
