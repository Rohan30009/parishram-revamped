// The frame every page shares: top bar, sidebar, phone menus, Notepad and Tools.
// The menus themselves are drawn by router-functions.js from NAV_CONFIG in router.js, and their markup is partials/chrome-*.html.
// Most screens are views of index.html. The rest are pages of their own, listed here.
var SITE_ROOT = document.body.dataset.root || "";
var SITE_PAGE = document.body.dataset.page || "main";
var VIEW_PAGES = { performance: "progress.html", "next-step": "next-step.html", diagnostics: "diagnostic.html", journey: "journey.html", achievements: "journey.html#achievements" };
/** The address of a screen, from whichever page we are on. */
function addressOfView(view) {
  return SITE_ROOT + (VIEW_PAGES[view] || (view === "dashboard" ? "index.html" : "index.html#view=" + encodeURIComponent(view)));
}

(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var viewInHash = function () { return new URLSearchParams(location.hash.slice(1)).get("view"); };

  // ---------- index.html ----------
  if (SITE_PAGE === "main") {
    // The menus work before the questions have arrived: the choice is remembered and app.js opens it.
    var first = viewInHash();
    window.__pendingView = !first || first === "flashcards" ? "dashboard" : first;
    initSharedNavigation(window.__pendingView);
    return;
  }

  // ---------- every other page ----------
  // Which menu item the new app's addresses belong to.
  function appView() {
    var path = location.hash.replace(/^#/, "").split("?")[0];
    if (/^\/(mocks|results|exam)/.test(path)) return "mock";
    if (path === "/solve") return SukaphaStore.getItem("sukapha_active_mock_v1") ? "mock" : "prelims";
    return { "/bank": "prelims", "/revision": "revision-bank", "/flashcards": "flashcards", "/performance": "performance", "/account": "account" }[path.replace(/\/+$/, "")] || "dashboard";
  }
  window.currentView = SITE_PAGE === "app" ? appView() : SITE_PAGE === "journey" && location.hash === "#achievements" ? "achievements" : SITE_PAGE;

  window.switchView = function (view) {
    closeToolsMenu();
    closeMobileMenu();
    if (view === "flashcards" && window.FlashcardUI) { FlashcardUI.openCentre(); return; }
    if (view === SITE_PAGE && !(SITE_PAGE === "journey" && location.hash === "#achievements")) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    location.href = addressOfView(view);
  };

  var toastTimer;
  function toast(text) {
    var el = $("toast");
    el.textContent = text;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add("hidden"); }, 2800);
  }
  var stored = function (key, empty) { try { var raw = SukaphaStore.getItem(key); return raw ? SukaphaStore.parseBackup(raw) : empty; } catch (e) { return empty; } };

  /** The same file index.html makes: the snapshot is what Restore reads, the other fields are for older versions. */
  function backup() {
    var mains = stored("apsc_mains_master_tracker_v1", {}), data;
    try {
      data = Object.assign({}, mains, { __backupVersion: 4, __storageSnapshot: SukaphaStore.exportSnapshot(), __exportedAt: new Date().toISOString(), __trackerState: mains,
        __prelimsQuizAttempts: stored("apsc_pre_quiz_attempts_v2", {}), __dailyQuizState: stored("apsc_daily_quiz_state_v1", null), __dailyQuizHistory: stored("apsc_daily_quiz_history_v1", null),
        __mockHistoryLegacy: stored("apsc_mock_history_v1", []), __mockFullHistory: stored("apsc_mock_full_history_v1", []), __trackerMeta: stored("apsc_upsc_tracker_meta_v1", null) });
    } catch (e) { toast("Storage backup failed. Check browser permissions."); return; }
    var a = document.createElement("a"), url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.href = url; a.download = "APSC_UPSC_Master_Tracker_Backup.json";
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    toast("Complete backup JSON downloaded.");
  }
  $("inputImportJson").addEventListener("change", function (e) {
    var file = e.target.files[0];
    e.target.value = "";
    if (file) file.text().then(function (text) {
      var data = SukaphaStore.parseBackup(text);
      if (!data || data.__backupVersion !== 4) { toast("This backup is from an older version. Restore it from the Dashboard."); return; }
      SukaphaStore.restoreSnapshot(data.__storageSnapshot);
      location.reload();
    }).catch(function () { toast("Invalid backup JSON file."); });
  });
  /** The sheet is made from the mains topics, which only index.html holds, so it is made there, out of sight. */
  function exportSheet() {
    var frame = document.createElement("iframe");
    frame.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
    frame.setAttribute("aria-hidden", "true");
    frame.src = SITE_ROOT + "index.html#tool=triggerCsv";
    document.body.appendChild(frame);
    toast("Preparing the sheet…");
    setTimeout(function () { frame.remove(); }, 60000);
  }
  window.executeNavAction = function (action) {
    closeToolsMenu();
    closeMobileMenu();
    if (action === "triggerBackup") backup();
    else if (action === "triggerRestore") $("inputImportJson").click();
    else if (action === "triggerCsv") exportSheet();
    else if (action === "triggerPrint") window.print();
  };

  // ---------- Notepad ----------
  // Reads and writes the same notes as index.html, one save at a time, so nothing else on the page is overwritten.
  var TRACKER = "apsc_upsc_tracker_meta_v1", box = $("npEditorTextarea"), mode = "quick";
  function draw() {
    var quick = mode === "quick", text = quick ? stored(TRACKER, {}).quickNotes || "" : "";
    $("btnNpModeQuick").classList.toggle("is-active", quick);
    $("btnNpModeQuestion").classList.toggle("is-active", !quick);
    $("npLinkedQuestionBar").classList.toggle("hidden", quick);
    $("npLinkedQuestionLabel").textContent = "No question selected";
    $("npLinkedQuestionHint").classList.remove("hidden");
    $("npLinkedQuestionHint").textContent = "Question notes are written beside each question in GS Prelims.";
    box.disabled = !quick;
    box.value = text;
    $("npSaveStatus").textContent = "Saved automatically";
    $("npCharCount").textContent = text.length + " chars";
  }
  function saveNote() {
    try {
      var raw = SukaphaStore.getItem(TRACKER);
      var t = raw ? JSON.parse(raw) : { version: 1, migratedPreQuiz: false, collections: {}, attemptHistory: {}, lastAttempted: {}, revisionHistory: {}, questionNotes: {} };
      t.quickNotes = box.value;
      t.quickNotesUpdatedAt = new Date().toISOString();
      SukaphaStore.setItem(TRACKER, JSON.stringify(t));
      $("npSaveStatus").textContent = "Saved automatically";
    } catch (e) { $("npSaveStatus").textContent = "Not saved"; }
    $("npCharCount").textContent = box.value.length + " chars";
  }
  function openNotepad(open) {
    ["globalNotepadDrawer", "notepadBackdrop"].forEach(function (id) { $(id).classList.toggle("is-open", open); });
    $("btnToggleNotepad").classList.toggle("is-active", open);
    if (open) draw();
  }
  window.closeNotepadDrawer = function () { openNotepad(false); };
  $("btnToggleNotepad").addEventListener("click", function () { openNotepad(!$("globalNotepadDrawer").classList.contains("is-open")); });
  $("btnCloseNotepad").addEventListener("click", closeNotepadDrawer);
  $("btnNpModeQuick").addEventListener("click", function () { mode = "quick"; draw(); });
  $("btnNpModeQuestion").addEventListener("click", function () { mode = "question"; draw(); });
  box.addEventListener("input", saveNote);
  $("btnNpClear").addEventListener("click", function () { if (mode === "quick" && box.value && confirm("Clear this note?")) { box.value = ""; saveNote(); } });
  $("btnNpCopy").addEventListener("click", function () { navigator.clipboard.writeText(box.value).then(function () { toast("Note copied."); }, function () { toast("The note could not be copied."); }); });

  // ---------- start ----------
  initSharedNavigation(window.currentView);
  if (SITE_PAGE === "app" || SITE_PAGE === "journey") window.addEventListener("hashchange", function () {
    window.currentView = SITE_PAGE === "app" ? appView() : location.hash === "#achievements" ? "achievements" : "journey";
    closeMobileMenu();
    renderSharedNavigation(window.currentView);
  });
  // Links to the flashcards open them here, over the page.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href$="index.html#view=flashcards"]');
    if (a && window.FlashcardUI && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); FlashcardUI.openCentre(); }
  });
  // Fetch the question files while the page is idle, so that going to the dashboard does not wait for them.
  if (window.parent === window && !(navigator.connection && navigator.connection.saveData)) window.addEventListener("load", function () {
    setTimeout(function () { SukaphaDataLoader.warm(SITE_ROOT); }, 1500);
  });
})();
