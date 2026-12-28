"use strict";
function tagsField(selected = []) {
  return (
    '<fieldset><legend>食物标签（选填）</legend><div class="checks">' +
    Object.entries(E.nutritionTags)
      .map(
        ([id, t]) =>
          '<label><input type="checkbox" data-nutrition-tag="' +
          id +
          '"' +
          checked(selected.includes(id)) +
          ">" +
          t +
          "</label>",
      )
      .join("") +
    "</div></fieldset>"
  );
}
function readTags() {
  return $$("[data-nutrition-tag]:checked").map((x) => x.dataset.nutritionTag);
}
function recordName(r) {
  if (r.baseName) return r.baseName;
  const suffix = (r.addons || []).map((a) => "＋" + a.name).join("");
  return suffix && r.name.endsWith(suffix) ? r.name.slice(0, -suffix.length) : r.name;
}
function recordTitle(r) {
  const name = recordName(r);
  return [name, ...(r.addons || []).map((a) => a.name)].join("＋");
}
function ledger() {
  return (
    '<div class="title"><h1>用餐记录</h1>' +
    button("manual", icon("plus", 17) + "记一餐", "compact") +
    "</div>" +
    ledgerSummary() +
    '<div class="tools">' +
    searchBox("ledgerQuery", "搜菜名、店铺或日期", s.ledgerSearch) +
    '<div class="filters"><select id="period" aria-label="记录范围">' +
    [
      ["all", "全部日期"],
      ["7", "近 7 天"],
      ["30", "近 30 天"],
      ["month", "本月"],
    ]
      .map(([v, n]) => option(v, n, s.ledgerFilter === v))
      .join("") +
    "</select>" +
    '<select id="mealFilter" aria-label="筛选餐次">' +
    [
      ["", "全部餐次"],
      ["lunch", "午餐"],
      ["dinner", "晚餐"],
    ]
      .map(([v, n]) => option(v, n, s.ledgerMeal === v))
      .join("") +
    "</select></div></div>" +
    '<div id="ledgerList">' +
    logRows() +
    "</div>"
  );
}
function ledgerSummary() {
  const week = E.inDays(data.records, new Date()),
    stats = E.summarize(week);
  const spent = money(stats.total);
  let strip = "";
  const today = new Date();
  for (let n = -6; n <= 0; n++) {
    const d = E.shiftDay(today, n),
      date = E.dayKey(d);
    const slots = ["lunch", "dinner"].map((m) => week.find((r) => r.date === date && r.meal === m));
    strip += button(
      "day " + date,
      "<span>" +
        (n === 0 ? "今" : weekChars[d.getDay()]) +
        "</span><b>" +
        d.getDate() +
        "</b><div>" +
        slots.map((x) => '<i class="' + (x ? "filled" : "") + '"></i>').join("") +
        "</div>",
      n === 0 ? "today" : "",
      'aria-label="' + fullDate(d) + "，" + slots.filter(Boolean).length + ' 餐"',
    );
  }
  return (
    '<section class="weekly"><div class="split"><b>近 7 天 · ' +
    stats.count +
    " 餐</b><strong>" +
    spent +
    "</strong></div>" +
    '<div class="split small"><span>实付 ' +
    money(stats.actual) +
    "</span><span>估价 " +
    money(stats.estimate) +
    "（" +
    stats.estimatedCount +
    ' 餐）</span></div><div class="week">' +
    strip +
    "</div>" +
    '<div class="coverage">' +
    Object.entries(E.nutritionTags)
      .map(([id, t]) => "<span>" + t + " " + stats.tags[id] + " 餐</span>")
      .join("") +
    button("insight", icon("right", 17), "", 'aria-label="查看用餐统计"') +
    "</div></section>"
  );
}
function ledgerDay(date) {
  const slots = ["lunch", "dinner"]
    .map((m) => {
      const r = data.records.find((x) => x.date === date && x.meal === m);
      return line(
        (r ? "editLog " : "manual ") + date + " " + m,
        mealName(m),
        r ? recordTitle(r) + " · " + r.detail : "补记",
        r ? icon("pen", 18) : icon("plus"),
      );
    })
    .join("");
  sheet(fullDate(E.dateFor(date)), '<div class="list">' + slots + "</div>");
}
function statsDetail() {
  const logs = E.inDays(data.records, new Date(), 30),
    sum = E.summarize(logs);
  const counts = new Map();
  for (const r of logs) counts.set(r.form, (counts.get(r.form) || 0) + 1);
  const rows = [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => {
      const x = E.summarize(logs.filter((r) => r.form === id));
      return (
        '<div class="odd-line"><div class="split"><b>' +
        esc(nameOf(id)) +
        " · " +
        n +
        " 餐</b><span>" +
        money(x.total) +
        '</span></div><div class="meter"><i style="width:' +
        (n / logs.length) * 100 +
        '%"></i></div></div>'
      );
    })
    .join("");
  sheet(
    "近 30 天用餐统计",
    '<div class="split"><b>共 ' +
      sum.count +
      " 餐</b><strong>" +
      money(sum.total) +
      "</strong></div>" +
      note(
        "实付 " +
          money(sum.actual) +
          "，另有 " +
          sum.estimatedCount +
          " 餐按估价合计 " +
          money(sum.estimate),
      ) +
      (rows ? '<div class="list">' + rows + "</div>" : "") +
      group(
        "有标签的餐次",
        Object.entries(E.nutritionTags)
          .map(
            ([id, t]) => '<div class="row"><b>' + t + "</b><span>" + sum.tags[id] + " 餐</span></div>",
          )
          .join(""),
      ) +
      note("只统计已登记的餐食和标签。同一餐的同类标签只计一次。"),
  );
}
function filteredLogs() {
  const now = new Date(),
    date = E.dayKey(now),
    q = normalize(s.ledgerSearch);
  let rows = data.records;
  if (s.ledgerFilter === "month") rows = rows.filter((r) => r.date.startsWith(date.slice(0, 7)));
  else if (s.ledgerFilter !== "all") rows = E.inDays(rows, now, Number(s.ledgerFilter));
  return rows
    .filter(
      (r) =>
        (!s.ledgerMeal || s.ledgerMeal === r.meal) &&
        (!q ||
          normalize(
            [
              r.date,
              r.detail,
              recordTitle(r),
              nameOf(r.form),
              ...E.recordTags(r).map((t) => E.nutritionTags[t]),
            ].join(" "),
          ).includes(q)),
    )
    .sort(E.byLatest);
}
function logRows() {
  const rows = filteredLogs();
  if (!rows.length)
    return (
      '<div class="empty">' +
      icon("book", 30) +
      "<h2>" +
      (data.records.length ? "没有符合条件的记录" : "还没有用餐记录") +
      "</h2>" +
      button(
        data.records.length ? "clearLogs" : "manual",
        data.records.length ? "清除筛选" : "手动记一餐",
        "secondary",
      ) +
      "</div>"
    );
  const summary = E.summarize(rows);
  const caption =
    summary.count +
    " 餐 · 实付 " +
    money(summary.actual) +
    (summary.estimatedCount ? " · 估价 " + money(summary.estimate) : "");
  let body = '<div class="split count"><span>' + esc(caption) + "</span></div>";
  let last = "";
  for (const r of rows.slice(0, s.historyLimit)) {
    const date = E.dateFor(r.date);
    if (last !== r.date) {
      if (last) body += "</div>";
      body +=
        '<h2 class="day-heading">' +
        (date.getFullYear() !== new Date().getFullYear() ? date.getFullYear() + "年" : "") +
        fullDate(date) +
        '</h2><div class="list">';
      last = r.date;
    }
    const detail = [nameOf(r.form), r.detail]
      .filter((v, i, xs) => v && v !== recordName(r) && xs.indexOf(v) === i)
      .join(" · ");
    body += button(
      "log " + r.date + " " + r.meal,
      '<div class="log-time">' +
        icon(r.meal === "lunch" ? "sun" : "moon", 17) +
        mealName(r.meal) +
        "</div><span><b>" +
        esc(recordTitle(r)) +
        "</b><small>" +
        esc(detail) +
        '</small></span><div class="amount">' +
        money(r.actual ?? r.price) +
        (r.actual == null ? "<small>预计</small>" : "") +
        "</div>",
      "row log",
    );
  }
  return (
    body +
    "</div>" +
    (rows.length > s.historyLimit ? button("moreLogs", "更多记录", "secondary wide") : "")
  );
}
function logFor(date, meal) {
  return data.records.find((r) => r.date === date && r.meal === meal);
}
function logDetails(date, meal) {
  const r = logFor(date, meal);
  if (!r) return;
  const tags = E.recordTags(r)
    .map((t) => E.nutritionTags[t])
    .join("、");
  sheet(
    fullDate(E.dateFor(date)) + " · " + mealName(meal),
    "<h3>" +
      esc(recordTitle(r)) +
      "</h3>" +
      note(r.detail || nameOf(r.form)) +
      (tags ? note(tags) : "") +
      '<div class="split divider"><span>' +
      (r.actual == null ? "预计金额" : "实际花费") +
      "</span><b>" +
      money(r.actual ?? r.price) +
      "</b></div>" +
      button("repeat " + date + " " + meal, "再记一份", "primary wide") +
      button("editLog " + date + " " + meal, "修改记录", "secondary wide") +
      button("deleteLog " + date + " " + meal, "删除记录", "text-btn red wide"),
  );
}
function deleteLog(date, meal) {
  confirmSheet(
    "删除这餐记录？",
    recordTitle(logFor(date, meal)) + " · " + date + " " + mealName(meal),
    "deleteNow " + date + " " + meal,
    "确认删除",
    true,
  );
}
function deleteNow(date, meal) {
  if (commit((d) => (d.records = d.records.filter((r) => r.date !== date || r.meal !== meal)))) {
    newRound();
    closeSheet();
    render();
    toast("已删除记录");
  }
}
function confirmMeal() {
  const r = s.result;
  if (!r || s.locked) return;
  const old = currentLog();
  sheet(
    old ? "替换这餐记录？" : "确认记录",
    "<div data-draw><h3>" +
      esc(r.name) +
      "</h3>" +
      note([mealName(s.meal), r.detail, "预计 " + money(r.price)].join(" · ")) +
      (old ? note("已记录「" + recordTitle(old) + "」，确认后替换。") : "") +
      costField("actual", "实际花费（选填）", "", "留空保留估价") +
      tagsField(r.baseTags ?? r.tags) +
      (r.addons.some((a) => a.tags?.length) ? note("加餐标签已自动计入。") : "") +
      button("saveDraw", old ? "确认替换" : "确认记录", "primary wide") +
      "</div>",
  );
}
function costValue(id) {
  const value = $(id).value.trim();
  if (!value) return null;
  const n = E.money(value, true);
  if (n === null) {
    toast("请填写 0 至 9999 元，最多两位小数");
    $(id).focus();
    return undefined;
  }
  return n;
}
function saveMeal() {
  if (!s.result || s.locked || s.sessionDate !== E.dayKey()) {
    syncDailyContent();
    closeSheet();
    return;
  }
  const actual = costValue("#actual");
  if (actual === undefined) return;
  const r = {
    ...s.result,
    date: s.sessionDate,
    meal: s.meal,
    tags: readTags(),
    baseTags: readTags(),
    actual,
    source: "draw",
  };
  if (!putRecord(r)) return;
  s.result = r;
  s.locked = true;
  s.vetoes = [];
  s.overrides = [];
  closeSheet();
  render();
  toast("已记录" + mealName(s.meal));
}
function putRecord(r, previous, addition) {
  return commit((d) => {
    if (addition) {
      if (addition.store) d.extraStores.push(addition.store);
      (d.items[addition.key] ??= []).push(addition.item);
    }
    d.records = d.records.filter(
      (x) =>
        !(x.date === r.date && x.meal === r.meal) &&
        !(x.date === previous?.date && x.meal === previous?.meal),
    );
    d.records.push(r);
  });
}
let logDraft = null,
  manualCandidates = [];
function candidateList(f) {
  const ctx = E.context(options()),
    out = [];
  if (f === "delivery") {
    for (const store of E.stores) {
      const price = E.storeEstimate(store, data, ctx).price;
      const items = data.items[store.id] || [];
      for (const i of items.length ? items : [null])
        out.push({
          name: store.name,
          detail: i?.name ?? E.categories[store.cat],
          storeId: store.id,
          cat: store.cat,
          price: i?.price ?? price,
          tags: i?.tags || [],
          itemKey: store.id + ":" + (i?.id || "default"),
        });
    }
  } else
    for (const i of data.items["form_" + f] || [])
      out.push({
        name: nameOf(f),
        detail: i.name,
        price: i.price,
        tags: i.tags || [],
        itemKey: f + ":" + i.id,
      });
  return out;
}
function manualMeal(date = E.dayKey(), meal = s.meal, mode = "new") {
  const existing = mode !== "new" ? logFor(date, meal) : null;
  if (mode === "repeat") {
    date = E.dayKey();
    meal = s.meal;
    if (logFor(date, meal) && !logFor(date, meal === "lunch" ? "dinner" : "lunch"))
      meal = meal === "lunch" ? "dinner" : "lunch";
  }
  const form = existing?.form ?? (s.explicit && s.forms.length === 1 ? s.forms[0] : "qiu");
  logDraft = { existing, mode, form, pending: null };
  const formChoices = { ...E.forms, other_manual: "其他（仅登记）" };
  if (existing && !Object.hasOwn(formChoices, form)) formChoices[form] = "原方式（已移除）";
  const sel = Object.entries(formChoices)
    .map(([k, n]) => option(k, n, k === form))
    .join("");
  const tags =
    existing?.baseTags ??
    (existing
      ? E.recordTags(existing).filter((t) => !existing.addons?.some((a) => a.tags?.includes(t)))
      : []);
  sheet(
    { edit: "修改记录", new: "手动记一餐", repeat: "再记一份" }[mode],
    '<div class="two"><div>' +
      field("manualDate", "日期", date, "date", 'max="' + E.dayKey() + '"') +
      "</div><div>" +
      selectField(
        "manualMeal",
        "餐次",
        option("lunch", "午餐", meal === "lunch") + option("dinner", "晚餐", meal === "dinner"),
      ) +
      "</div></div>" +
      selectField("manualForm", "就餐方式", sel) +
      '<div id="known"></div>' +
      field(
        "manualName",
        "店铺或地点",
        existing ? recordName(existing) : form === "delivery" ? "" : nameOf(form),
        "text",
        'maxlength="120" placeholder="输入店铺或从食库选择"',
      ) +
      field(
        "manualFood",
        "吃了什么",
        existing?.detail || "",
        "text",
        'maxlength="180" placeholder="输入菜品，或从食库选择"',
      ) +
      '<div id="logSides"></div>' +
      costField(
        "manualCost",
        "实际总花费（选填）",
        mode === "edit" ? (existing.actual ?? "") : "",
        "留空使用估价",
      ) +
      '<p id="logHint" class="note"></p>' +
      tagsField(tags) +
      '<div id="logAdd"><div id="logAddSwitch">' +
      switchField("alsoAdd", "同时将新菜存入食库", false) +
      '</div><div id="logAddFields" hidden><div id="logNewStore">' +
      selectField(
        "logCategory",
        "新店分类",
        Object.entries(E.categories)
          .map(([k, n]) => option(k, n, false))
          .join(""),
      ) +
      "</div>" +
      costField("logPrice", "菜品估价（不含加餐）") +
      note("这道菜会参与下次抽取。已有同名菜品时保留原价。") +
      "</div></div>" +
      button("saveManual", mode === "edit" ? "保存修改" : "登记这一餐", "primary wide"),
    !$("#overlay").hidden,
  );
  updateManualChoices(form, existing);
  updateLogHint();
}
function updateManualChoices(form, r) {
  manualCandidates = candidateList(form);
  $("#known").innerHTML = manualCandidates.length
    ? selectField(
        "manualPick",
        "从食库选",
        option("", "自己输入", true) +
          manualCandidates
            .map((c, i) => option(i, c.name + " · " + c.detail + "　" + money(c.price), false))
            .join(""),
      )
    : "";
  const extras = (r?.addons || []).map((a) => ({ ...a }));
  for (const a of data.addons)
    if (a.enabled && a.forms.includes(form) && !extras.some((x) => x.id === a.id)) extras.push(a);
  logDraft.sides = extras;
  $("#logSides").innerHTML = extras.length
    ? '<fieldset><legend>随餐加餐</legend><div class="checks">' +
      extras
        .map(
          (a, i) =>
            '<label><input type="checkbox" data-log-side="' +
            i +
            '"' +
            checked(!!r?.addons?.find((x) => x.id === a.id)) +
            ">" +
            esc(a.name) +
            " " +
            money(a.price) +
            "</label>",
        )
        .join("") +
      "</div></fieldset>"
    : "";
}
function manualFormChanged() {
  const f = $("#manualForm").value;
  logDraft.form = f;
  updateManualChoices(f, null);
  $("#manualName").value = f === "delivery" ? "" : nameOf(f);
  $("#manualFood").value = "";
  $("#manualCost").value = "";
  $("#alsoAdd").checked = false;
  $("#logPrice").value = "";
  updateLogHint();
  $$("[data-nutrition-tag]").forEach((x) => (x.checked = false));
}
function chooseManualKnown() {
  const value = $("#manualPick").value;
  if (value === "") return;
  const c = manualCandidates[Number(value)];
  $("#manualName").value = c.name;
  $("#manualFood").value = c.detail;
  // Estimates must not become actual transactions merely by choosing a dish.
  $("#alsoAdd").checked = false;
  $("#logPrice").value = "";
  updateLogHint();
  $$("[data-nutrition-tag]").forEach((x) => (x.checked = c.tags.includes(x.dataset.nutritionTag)));
}
function logQuote() {
  const form = $("#manualForm").value,
    name = $("#manualName").value.trim(),
    detail = $("#manualFood").value.trim();
  const existing = logDraft.existing;
  const unchanged =
    existing && existing.form === form && recordName(existing) === name && existing.detail === detail;
  const store = form === "delivery" && E.stores.find((t) => normalize(t.name) === normalize(name));
  const known = manualCandidates.find(
    (c) => normalize(c.name) === normalize(name) && normalize(c.detail) === normalize(detail),
  );
  const addons = $$("[data-log-side]:checked").map((el) => {
    const a = logDraft.sides[el.dataset.logSide];
    return { id: a.id, name: a.name, price: a.price, tags: a.tags || [] };
  });
  const sideCost = addons.reduce((p, a) => E.plus(p, a.price), 0);
  const key = form === "delivery" ? store?.id : "form_" + form;
  const duplicate = (data.items[key] || []).find((x) => normalize(x.name) === normalize(detail));
  const mayAdd = !!E.forms[form] && !duplicate && !known;
  const adding = mayAdd && $("#alsoAdd").checked;
  const paid = E.money($("#manualCost").value, true);
  const suggested = paid > sideCost ? (E.cents(paid) - E.cents(sideCost)) / 100 : null;
  const raw = $("#logPrice").value.trim(),
    price = raw ? E.money(raw) : suggested;
  let base =
    known?.price ??
    duplicate?.price ??
    (store
      ? E.storeEstimate(store, options()).price
      : (data.formPrices[form] ?? (form === "delivery" ? 22 : 20)));
  if (unchanged && logDraft.mode === "edit")
    base =
      existing.basePrice ??
      Math.max(
        0,
        (E.cents(existing.price) - (existing.addons || []).reduce((v, a) => v + E.cents(a.price), 0)) /
          100,
      );
  if (adding && price !== null) base = price;
  return {
    form,
    name,
    detail,
    existing,
    unchanged,
    store,
    known,
    addons,
    key,
    mayAdd,
    adding,
    suggested,
    price,
    base,
    total: E.plus(base, sideCost),
  };
}
function updateLogHint() {
  const q = logQuote();
  $("#logAdd").hidden = !q.mayAdd;
  $("#logAddFields").hidden = !q.adding;
  $("#logNewStore").hidden = q.form !== "delivery" || !!q.store;
  $("#logPrice").placeholder = q.suggested
    ? "留空按 " + money(q.suggested) + " 保存"
    : "输入本次菜品的价格";
  const destination = q.form === "delivery" ? q.store?.name || q.name || "新店" : nameOf(q.form);
  $("#logAddSwitch span").textContent = "将新菜存入「" + destination + "」";
  $("#logHint").textContent = $("#manualCost").value.trim()
    ? ""
    : "未填实付，按 " + money(q.total) + " 计入估价。";
}
function saveManualMeal() {
  const date = $("#manualDate").value,
    meal = $("#manualMeal").value;
  const {
    form,
    name,
    detail,
    existing,
    unchanged,
    store,
    known,
    addons,
    key,
    adding,
    price,
    base,
    total,
  } = logQuote();
  const actual = costValue("#manualCost");
  if (actual === undefined) return;
  if (!E.isDate(date) || date > E.dayKey() || !name || !detail) {
    toast("请检查日期、地点和菜品");
    return;
  }
  if (adding && (!price || detail.length > 100 || (form === "delivery" && name.length > 100))) {
    toast(!price ? "请填写菜品估价，或填入高于加餐金额的实付" : "存入食库的名称最多 100 字");
    return;
  }
  const r = {
    id: unchanged ? existing.id || idFor("manual_") : idFor("manual_"),
    date,
    meal,
    form,
    baseName: name,
    name: name + addons.map((a) => "＋" + a.name).join(""),
    detail,
    price: total,
    basePrice: base,
    actual,
    addons,
    tags: readTags(),
    baseTags: readTags(),
    source: "manual",
  };
  if (store) Object.assign(r, { storeId: store.id, cat: store.cat });
  else if (unchanged && existing.storeId)
    Object.assign(r, { storeId: existing.storeId, cat: existing.cat });
  if (known) r.itemKey = known.itemKey;
  else if (unchanged && existing.itemKey) r.itemKey = existing.itemKey;
  let addition = null;
  if (adding) {
    const fresh =
      form === "delivery" && !store
        ? { id: idFor("customstore_"), name, cat: $("#logCategory").value }
        : null;
    if (fresh) Object.assign(r, { storeId: fresh.id, cat: fresh.cat });
    const item = { id: idFor("dish_"), name: detail, price, tags: [...r.tags] };
    addition = { store: fresh, key: fresh?.id || key, item };
    r.itemKey = itemKey(addition.key, item.id);
  }
  logDraft.pending = { r, addition };
  const other = logFor(date, meal);
  if (other && !(logDraft.mode === "edit" && other === existing)) {
    confirmSheet(
      "替换已有的这一餐？",
      date +
        " " +
        mealName(meal) +
        " 已记「" +
        recordTitle(other) +
        "」，确认后换成「" +
        recordTitle(r) +
        "」。",
      "commitPending",
      "确认替换",
    );
  } else commitManualMeal();
}
function commitManualMeal() {
  const pending = logDraft?.pending;
  if (!pending) return;
  const { r: record, addition } = pending;
  if (!putRecord(record, logDraft.mode === "edit" ? logDraft.existing : null, addition)) return;
  logDraft = null;
  newRound();
  s.ledgerSearch = "";
  s.ledgerFilter = "all";
  s.ledgerMeal = "";
  s.historyLimit = 30;
  changePage("history");
  toast(addition ? "已记餐并存入食库" : "已记录 " + record.date + " " + mealName(record.meal));
}
function refreshLogs() {
  s.historyLimit = 30;
  $("#ledgerList").innerHTML = logRows();
}
Object.assign(actions, {
  manual: manualMeal,
  editLog: (date, m) => manualMeal(date, m, "edit"),
  repeat: (date, m) => manualMeal(date, m, "repeat"),
  day: ledgerDay,
  insight: statsDetail,
  confirm: confirmMeal,
  saveDraw: saveMeal,
  saveManual: saveManualMeal,
  commitPending: commitManualMeal,
  log: logDetails,
  deleteLog,
  deleteNow,
  moreLogs: () => {
    s.historyLimit += 30;
    $("#ledgerList").innerHTML = logRows();
  },
  clearLogs: () => {
    s.ledgerSearch = "";
    s.ledgerFilter = "all";
    s.ledgerMeal = "";
    s.historyLimit = 30;
    render();
  },
});
