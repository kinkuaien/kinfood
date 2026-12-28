"use strict";
document.addEventListener("click", (event) => {
  if (event.target === $("#overlay")) {
    closeSheet();
    return;
  }
  const target = event.target.closest("button[data-act]");
  if (!target || target.disabled) return;
  $("#toast").hidden = true;
  const [act, ...args] = target.dataset.act.split(" ");
  if (s.sessionDate !== E.dayKey()) {
    syncDailyContent();
    if (
      [
        "confirm",
        "saveDraw",
        "veto",
        "vetoSheet",
        "pref",
        "undoVeto",
        "override",
        "avoid",
        "raise",
      ].includes(act)
    )
      return;
  }
  actions[act]?.(...args);
});
document.addEventListener("input", (event) => {
  $("#toast").hidden = true;
  const { id, value } = event.target;
  if (id === "budget") updateBudget(value);
  else if (id === "ledgerQuery") {
    s.ledgerSearch = value;
    refreshLogs();
  } else if (id === "catalogQuery") {
    s.catalogSearch = value;
    $("#catalogList").innerHTML = catalogList();
  } else if (id === "pickQuery") $("#placeList").innerHTML = pickPlaceList(value);
  else if (
    ["manualFood", "manualName", "manualCost", "logPrice", "alsoAdd"].includes(id) ||
    event.target.hasAttribute("data-log-side")
  ) {
    if (id === "manualName" || id === "manualFood") {
      const select = $("#manualPick");
      if (select) select.value = "";
    }
    updateLogHint();
  }
});
document.addEventListener("change", (event) => {
  const input = event.target;
  switch (input.id) {
    case "manualForm":
      manualFormChanged();
      break;
    case "manualPick":
      chooseManualKnown();
      break;
    case "period":
      s.ledgerFilter = input.value;
      refreshLogs();
      break;
    case "mealFilter":
      s.ledgerMeal = input.value;
      refreshLogs();
      break;
    case "backup-file":
      readBackupFile(input.files[0]);
      break;
    case "nutritionBoost":
      if (!commitSettings((d) => (d.nutritionBoost = input.checked)))
        input.checked = data.nutritionBoost;
      break;
  }
});
document.addEventListener("keydown", (event) => {
  const open = !$("#overlay").hidden;
  if (event.key === "Escape" && open) {
    event.preventDefault();
    sheetBack();
  }
  if (event.key === "Enter" && !event.isComposing && event.target.id === "budget") {
    event.preventDefault();
    event.target.blur();
    start();
  }
  if (event.key === "Tab" && open) {
    const controls = $$("#overlay button,#overlay input,#overlay select,#overlay textarea").filter(
      (el) => !el.disabled && el.getClientRects().length,
    );
    const last = controls[controls.length - 1];
    if (
      event.shiftKey &&
      (document.activeElement === controls[0] || document.activeElement === $(".sheet"))
    ) {
      last?.focus();
      event.preventDefault();
    } else if (!event.shiftKey && document.activeElement === last) {
      controls[0]?.focus();
      event.preventDefault();
    }
  }
});
window.kinfoodBack = function () {
  if (!$("#overlay").hidden) {
    sheetBack();
    return true;
  }
  if (s.page !== "home") {
    changePage("home");
    return true;
  }
  if (s.result || s.empty) {
    newRound();
    render();
    return true;
  }
  if (window.scrollY > 20) {
    window.scrollTo(0, 0);
    return true;
  }
  return false;
};
for (const name of ["gesturestart", "gesturechange", "gestureend", "dblclick"])
  document.addEventListener(name, (event) => event.preventDefault(), { passive: false });
for (const name of ["touchstart", "touchmove"])
  document.addEventListener(
    name,
    (event) => {
      if (event.touches.length > 1) event.preventDefault();
    },
    { passive: false },
  );
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncDailyContent();
});
window.addEventListener?.("pageshow", syncDailyContent);
window.addEventListener?.("focus", syncDailyContent);
window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", syncTheme);
setInterval(syncDailyContent, 30000);
render();
window.kinfoodNight = (dark) => {
  androidNight = dark;
  syncTheme();
};
