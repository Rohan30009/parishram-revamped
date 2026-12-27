// Ordered feature initialization (classic scripts; shared lexical state).
try {
      if (typeof smRenderHub === "function") smRenderHub();
    } catch (e) { console.error("Study Material init error:", e); }

window.smOpenSubject = smOpenSubject;

window.smShowSubView = smShowSubView;

try {
      if (typeof initSharedNavigation === "function") initSharedNavigation();
      if (typeof updateDashboardPerfCards === "function") updateDashboardPerfCards();
      window.__siteReady = true;
      const known = ["dashboard", "prelims", "question-analytics", "daily-quiz", "mock", "pyqs", "apsc-mains", "gs1", "gs2", "gs3", "gs5", "upsc-mains", "themes", "performance", "revision-bank", "study-material"];
      const inAddress = () => new URLSearchParams((location.hash || "").slice(1)).get("view");
      const open = view => switchView(known.includes(view) ? view : "dashboard", true);
      open(window.__pendingView);
      if (inAddress() === "flashcards" || window.__pendingView === "flashcards") switchView("flashcards");
      // Back, Forward, and a link here from another page.
      window.addEventListener("popstate", () => { if (inAddress() !== "flashcards") open(inAddress()); else switchView("flashcards"); });
      // Another page asks for one tool here, for example index.html#tool=triggerCsv (js/shell.js).
      const tool = new URLSearchParams((location.hash || "").slice(1)).get("tool");
      if (tool === "triggerRestore") { if (window.innerWidth < 1024) toggleMobileMenu(true); else toggleToolsMenu(true); }
      else if (tool) document.getElementById({ triggerBackup: "btnExportJson", triggerCsv: "btnExportCsv", triggerPrint: "btnPrint", toggleNotepad: "btnToggleNotepad" }[tool])?.click();
    } catch (e) { console.error("Initial dashboard render error:", e); }
