"use strict";
function preferencesMenu() {
  sheet(
    "设置",
    group(
      "选餐",
      line("rules", "课表与频率", "单双周、食堂人流、次数上限") +
        line("odds", "查看本轮概率") +
        line("library sides", "加餐与食物标签"),
    ) +
      group(
        "数据",
        line("backup", "备份与恢复", "导入、导出食库和用餐记录") + line("resetMenu", "恢复默认设置"),
      ) +
      '<h3 class="section-title">外观</h3>' +
      segments(
        [
          ["auto", "跟随系统"],
          ["light", "浅色"],
          ["dark", "深色"],
        ],
        data.theme,
        "theme",
      ) +
      '<div class="about">kinfood v' +
      VERSION +
      " · 仅保存在本机</div>",
  );
}
function rulesSheet() {
  const r = data.rules;
  let grid = "";
  for (const key of ["odd", "even"]) {
    grid +=
      '<fieldset class="schedule"><legend>' + (key === "odd" ? "单" : "双") + "周拥挤餐次</legend>";
    for (const meal of ["lunch", "dinner"]) {
      grid +=
        "<div><span>" +
        mealName(meal) +
        "</span>" +
        [1, 2, 3, 4, 5, 6, 0]
          .map(
            (d) =>
              '<label><input type="checkbox" data-day="' +
              key +
              "-" +
              meal +
              '" value="' +
              d +
              '" aria-label="' +
              (key === "odd" ? "单" : "双") +
              "周星期" +
              weekChars[d] +
              mealName(meal) +
              '拥挤"' +
              checked(r[key][meal].includes(d)) +
              "><span>" +
              weekChars[d] +
              "</span></label>",
          )
          .join("") +
        "</div>";
    }
    grid += "</fieldset>";
  }
  const current = E.oddWeek(new Date(), r) ? "odd" : "even";
  const limits = ["delivery", "instant"]
    .map(
      (f) =>
        "<div>" +
        selectField(
          "limit-" + f,
          nameOf(f),
          Array.from({ length: 15 }, (_, i) =>
            option(i, i ? i + " 次" : "不限", r.limits[f] === i),
          ).join(""),
        ) +
        "</div>",
    )
    .join("");
  sheet(
    "课表与频率",
    "<h3>本周按哪一周算</h3>" +
      segments(
        [
          ["odd", "单周"],
          ["even", "双周"],
        ],
        current,
        "parity",
        "parity",
      ) +
      grid +
      field(
        "crowdPercent",
        "拥挤时食堂保留的权重（1–100%）",
        r.crowdPercent,
        "text",
        'inputmode="numeric" maxlength="3"',
      ) +
      note("只影响" + nameOf("qiu") + "和" + nameOf("nan") + "，不影响两家快餐店。") +
      '<h3 class="section-title">近 7 天次数上限</h3><div class="two">' +
      limits +
      "</div>" +
      note("达到上限时默认避开。主动勾选后，仍可为这顿放行。") +
      button("saveRules", "保存规则", "primary wide") +
      button("defaultRules", "恢复原课表和上限", "text-btn wide"),
    !$("#overlay").hidden,
  );
}
function setParity(value) {
  $$(".parity button").forEach((b) => {
    const on = b.dataset.act === "parity " + value;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("selected", on);
  });
}
function saveRules() {
  const percent = readWeight("#crowdPercent");
  if (percent < 1 || !Number.isInteger(percent)) return toast("请填写 1 至 100 的整数");
  const odd = $('[data-act="parity odd"]').getAttribute("aria-pressed") === "true";
  const r = K.clone(data.rules);
  if (odd !== E.oddWeek(new Date(), r))
    r.anchor = E.dayKey(E.shiftDay(E.monday(new Date()), odd ? 0 : -7));
  for (const k of ["odd", "even"])
    for (const meal of ["lunch", "dinner"])
      r[k][meal] = $$('[data-day="' + k + "-" + meal + '"]:checked').map((x) => Number(x.value));
  r.crowdPercent = percent;
  for (const f of ["delivery", "instant"]) r.limits[f] = Number($("#limit-" + f).value);
  commitSettings(
    (d) => (d.rules = r),
    () => {
      s.crowd = null;
      render();
      toast("选餐规则已保存");
    },
  );
}
function resetMenu() {
  sheet(
    "恢复设置",
    '<div class="list">' +
      line("resetWeights", "只重置权重", "各级权重恢复为 10") +
      line("defaultRules", "恢复课表和次数上限") +
      line("resetSettings", "恢复全部预设", "保留自建内容、收藏和历史") +
      "</div>",
    true,
  );
}
function restoreDefaults() {
  commitSettings(
    (d) => K.reset(d),
    () => {
      s.addonChoices = {};
      s.forms = activeForms();
      s.explicit = false;
      s.crowd = null;
      s.onlyFavorites = false;
      render();
      toast("已恢复预设，保留自建内容和记录");
    },
  );
}
function backupSummary(d) {
  const last = d.records.slice().sort(E.byLatest)[0];
  return (
    d.records.length +
    " 餐 · " +
    Object.values(d.items).reduce((n, arr) => n + arr.length, 0) +
    " 道菜 · " +
    (E.preset.stores.length + d.extraStores.length) +
    " 家店 · " +
    d.favorites.length +
    " 项收藏" +
    (last
      ? "。最近一餐为 " +
        last.date +
        " " +
        mealName(last.meal) +
        "，" +
        recordTitle(last) +
        " " +
        money(last.actual ?? last.price) +
        "。"
      : "")
  );
}
let pendingImport = null;
function backupSheet() {
  pendingImport = null;
  let undo = false;
  try {
    undo = !!storage.getItem(K.previousKey);
  } catch {}
  sheet(
    "数据备份",
    note(backupSummary(data)) +
      (s.protected
        ? note("本地数据暂时无法读取，已停止覆盖保存。请先导出原始数据或选择有效备份。")
        : "") +
      '<div class="list">' +
      (!s.protected
        ? line("export", "导出备份", "保存为 JSON 文件", icon("file"))
        : initial.raw
          ? line("rawBackup", "导出原始数据")
          : "") +
      line("import", "从文件恢复", "导入前可预览内容") +
      (undo ? line("undoImport", "恢复上次导入前的数据") : "") +
      "</div>" +
      note("文件包含用餐记录、食库、收藏和设置。换机或卸载前请导出，文件仅保存在你选择的位置。") +
      '<input type="file" accept=".json,application/json" id="backup-file" hidden>' +
      '<div class="manual-import">' +
      button("pasteSheet", "使用备份文本", "text-btn") +
      "</div>",
    !$("#overlay").hidden,
  );
}
function backupError(err) {
  const msg =
    err instanceof SyntaxError
      ? "文件格式无效，请使用 kinfood 导出的 JSON 文件"
      : err.message || "文件读取失败";
  toast(msg);
}
function exportRaw(raw = false) {
  try {
    const text = raw ? initial.raw : K.backup(data);
    if (window.webkit?.messageHandlers?.kinfoodFiles)
      return window.webkit.messageHandlers.kinfoodFiles.postMessage({ action: "save", text });
    if (window.KinfoodFiles) return window.KinfoodFiles.save(text);
    const blob = new Blob([text], { type: "application/json" }),
      link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "kinfood-" + E.dayKey() + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  } catch (err) {
    backupError(err);
  }
}
function importBackup() {
  if (window.webkit?.messageHandlers?.kinfoodFiles)
    return window.webkit.messageHandlers.kinfoodFiles.postMessage({ action: "open" });
  if (window.KinfoodFiles) return window.KinfoodFiles.open();
  const input = $("#backup-file");
  input.value = "";
  input.click();
}
async function readBackupFile(file) {
  if (!file) return;
  if (file.size > K.limit) return toast("备份不能超过 5 MB");
  try {
    previewImport(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
  } catch {
    toast("读取失败，请选择 UTF-8 编码的 JSON 文件");
  }
}
function previewImport(text, undo = false) {
  pendingImport = null;
  try {
    const d = undo ? K.migrate(K.parse(text)) : K.readBackup(text);
    pendingImport = d;
    sheet(
      undo ? "恢复导入前的数据？" : "确认导入备份？",
      "<h3>备份内容</h3>" +
        note(backupSummary(d)) +
        '<h3 class="section-title">当前设备</h3>' +
        note(backupSummary(data)) +
        note("确认后，设备上的食库、记录和设置会整体替换。保留本次替换前的一份副本。") +
        button("applyImport", "确认替换", "primary wide") +
        button("back", "取消", "secondary wide"),
      true,
    );
  } catch (err) {
    backupError(err);
  }
}
function applyImport() {
  if (!pendingImport) return;
  try {
    K.replace(storage, pendingImport);
  } catch {
    toast("未能保存备份，请检查储存空间。当前数据未替换。");
    return;
  }
  data = pendingImport;
  pendingImport = null;
  s.protected = false;
  initial.raw = null;
  s.explicit = false;
  s.catalogSearch = "";
  s.library = "places";
  s.ledgerSearch = "";
  s.ledgerFilter = "all";
  s.ledgerMeal = "";
  s.crowd = null;
  s.budget = "";
  s.onlyFavorites = false;
  s.addonChoices = {};
  syncCatalog();
  newRound();
  changePage("settings");
  toast("已恢复备份");
}
function textBackup() {
  let text = "";
  try {
    text = s.protected ? initial.raw || "" : K.backup(data);
  } catch (err) {
    return backupError(err);
  }
  sheet(
    "使用备份文本",
    note("可以全选复制保存。恢复时粘贴完整的 JSON 文本，再点预览。") +
      '<textarea id="backupText" class="field" aria-label="备份文本" spellcheck="false" rows="8">' +
      esc(text) +
      "</textarea>" +
      button("selectText", "全选文本", "secondary wide") +
      button("previewText", "预览导入", "primary wide"),
    true,
  );
}
window.kinfoodFileResult = function (kind, text) {
  if (kind === "opened") previewImport(text);
  else if (kind === "saved") toast("已保存备份");
  else if (kind === "error") toast("文件操作失败，请检查文件大小、格式或储存空间");
};
Object.assign(actions, {
  preferencesMenu,
  rules: rulesSheet,
  parity: setParity,
  saveRules,
  resetMenu,
  defaultRules: () =>
    confirmSheet(
      "恢复原课表和上限？",
      "恢复 2026 年 10 月 12 日为单周的课表，以及" +
        nameOf("delivery") +
        " 3 次、" +
        nameOf("instant") +
        " 2 次的默认上限。",
      "resetRulesNow",
      "确认恢复",
    ),
  resetRulesNow: () =>
    commitSettings(
      (d) => (d.rules = K.clone(E.defaultRules)),
      () => {
        s.crowd = null;
        render();
        toast("已恢复原课表和上限");
      },
    ),
  theme: (v) => {
    if (commit((d) => (d.theme = v))) {
      render();
      preferencesMenu();
    }
  },
  resetWeights: () =>
    confirmSheet(
      "重置全部权重？",
      "保留名称、估价、课表、加餐概率和暂停状态。",
      "doWeights",
      "确认重置",
    ),
  doWeights: () =>
    commitSettings(
      (d) => (d.weights = K.empty().weights),
      () => toast("权重已重置"),
    ),
  resetSettings: () =>
    confirmSheet(
      "恢复全部预设？",
      "恢复内置名称、价格、权重、课表、频率、参与状态和水果设置。保留菜品、自建内容、收藏与历史。",
      "restoreDefaults",
      "确认恢复",
    ),
  restoreDefaults,
  backup: backupSheet,
  export: () => exportRaw(),
  rawBackup: () => exportRaw(true),
  import: importBackup,
  undoImport: () => {
    try {
      previewImport(storage.getItem(K.previousKey), true);
    } catch (err) {
      backupError(err);
    }
  },
  pasteSheet: textBackup,
  selectText: () => {
    $("#backupText").focus();
    $("#backupText").select();
  },
  previewText: () => previewImport($("#backupText").value),
  applyImport,
});
