"use strict";
const VERSION = "1.3.1";
const E = MealEngine,
  K = KinStore,
  P = FoodPoetry,
  { icon, art } = KinArt;
const $ = (q) => document.querySelector(q),
  $$ = (q) => Array.from(document.querySelectorAll(q));
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const money = (v) => "¥" + v;
const mealName = (m) => (m === "lunch" ? "午餐" : "晚餐");
const weekChars = "日一二三四五六";
const nameOf = (f) => E.forms[f] || "其他";
const idFor = (prefix = "") =>
  prefix + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
const button = (action, label, cls = "link", attrs = "") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  esc(action) +
  '" ' +
  attrs +
  ">" +
  label +
  "</button>";
const press = (on) => 'aria-pressed="' + !!on + '"';
const checked = (on) => (on ? " checked" : "");
const option = (v, label, selected) =>
  '<option value="' + esc(v) + '"' + (selected ? " selected" : "") + ">" + esc(label) + "</option>";
const field = (id, label, value = "", type = "text", attrs = "") =>
  '<label class="field-label" for="' +
  id +
  '">' +
  esc(label) +
  '</label><input class="field" id="' +
  id +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  attrs +
  ">";
const costField = (id, label, value = "", placeholder = "") =>
  field(
    id,
    label,
    value,
    "text",
    'inputmode="decimal" maxlength="10" autocomplete="off" placeholder="' + esc(placeholder) + '"',
  );
const line = (action, label, sub = "", tail = icon("right", 17)) =>
  button(
    action,
    "<span><b>" +
      esc(label) +
      "</b>" +
      (sub ? "<small>" + esc(sub) + "</small>" : "") +
      "</span>" +
      tail,
    "row",
  );
const selectField = (id, label, opts, attrs = "") =>
  '<label class="field-label" for="' +
  id +
  '">' +
  esc(label) +
  '</label><select class="field" id="' +
  id +
  '" ' +
  attrs +
  ">" +
  opts +
  "</select>";
const switchField = (id, label, value, attrs = "") =>
  '<label class="check-row" for="' +
  id +
  '"><span>' +
  esc(label) +
  '</span><input type="checkbox" role="switch" id="' +
  id +
  '" ' +
  attrs +
  checked(value) +
  "></label>";
const group = (name, body) =>
  '<section class="section"><h2>' + esc(name) + '</h2><div class="list">' + body + "</div></section>";
const keys = (object) => Object.keys(object);
const fullDate = (d = new Date()) =>
  d.getMonth() + 1 + "月" + d.getDate() + "日 星期" + weekChars[d.getDay()];
const note = (text) => '<p class="note">' + esc(text) + "</p>";
const getWeight = (level, id) => E.weight(data, level, id);
const actions = Object.create(null);
const storage = K.appStorage(window.KinfoodFiles, {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
});
const initial = K.load(storage);
let data = initial.data;
K.applyCatalog(data);
const activeForms = () => keys(E.forms).filter((k) => !data.hiddenForms.includes(k));
const nowMeal = () => (new Date().getHours() < 15 ? "lunch" : "dinner");
const s = {
  page: "home",
  meal: nowMeal(),
  budget: "",
  forms: activeForms(),
  explicit: false,
  onlyFavorites: false,
  addonChoices: {},
  pref: "",
  banForms: [],
  banCats: [],
  banStores: [],
  banItems: [],
  overrides: [],
  result: null,
  locked: false,
  empty: false,
  crowd: null,
  sessionDate: E.dayKey(),
  protected: !!initial.error,
  vetoes: [],
  scope: {},
  historyLimit: 30,
  ledgerSearch: "",
  ledgerFilter: "all",
  ledgerMeal: "",
  catalogSearch: "",
  library: "places",
};
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => (el.hidden = true), 2800);
}
function syncCatalog() {
  K.applyCatalog(data);
  const active = activeForms();
  s.forms = s.explicit ? s.forms.filter((f) => active.includes(f)) : active;
  if (!s.forms.length) {
    s.explicit = false;
    s.forms = active;
  }
  if (!data.favorites.length) s.onlyFavorites = false;
  for (const id of keys(s.addonChoices))
    if (!data.addons.some((a) => a.id === id && a.enabled)) delete s.addonChoices[id];
}
function commit(change) {
  if (s.protected) {
    toast("旧数据暂时无法读取，请先在设置中恢复备份");
    return false;
  }
  const candidate = K.clone(data);
  try {
    change(candidate);
    K.write(storage, candidate);
  } catch (e) {
    toast(
      e.name === "Error" && e.message && e.message !== "full" ? e.message : "保存失败，请检查储存空间",
    );
    return false;
  }
  data = candidate;
  syncCatalog();
  return true;
}
function commitSettings(change, done) {
  if (!commit(change)) return false;
  newRound();
  closeSheet();
  render();
  done?.();
  return true;
}
function currentLog() {
  return data.records.find((x) => x.date === E.dayKey() && x.meal === s.meal);
}
function newRound() {
  Object.assign(s, {
    banForms: [],
    banCats: [],
    banStores: [],
    banItems: [],
    overrides: [],
    pref: "",
    vetoes: [],
    result: null,
    empty: false,
    locked: false,
    scope: {},
  });
}
function resetAll() {
  Object.assign(s, {
    budget: "",
    forms: activeForms(),
    explicit: false,
    onlyFavorites: false,
    addonChoices: {},
    crowd: null,
  });
  newRound();
  render();
  toast("已重置本轮条件");
}
function changeMeal(m) {
  if (m === s.meal) return;
  s.meal = m;
  s.crowd = null;
  s.addonChoices = {};
  newRound();
  render();
}
function changePage(page) {
  closeSheet();
  s.page = page;
  render();
  window.scrollTo(0, 0);
}
function toggleForm(k) {
  if (!k) {
    s.forms = activeForms();
    s.explicit = false;
  } else if (!s.explicit) {
    s.forms = [k];
    s.explicit = true;
  } else {
    s.forms = s.forms.includes(k) ? s.forms.filter((f) => f !== k) : [...s.forms, k];
    if (!s.forms.length) {
      s.forms = activeForms();
      s.explicit = false;
    }
  }
  newRound();
  render();
}
function isCrowd() {
  return s.crowd ?? E.crowded(new Date(), s.meal, data.rules);
}
function options(extra = {}) {
  return {
    ...data,
    date: new Date(),
    meal: s.meal,
    budget: E.money(s.budget) ?? Infinity,
    forms: s.forms,
    pref: s.pref,
    onlyFavorites: s.onlyFavorites,
    banForms: s.banForms,
    banCats: s.banCats,
    banStores: s.banStores,
    banItems: s.banItems,
    overrides: s.overrides,
    addonChoices: s.addonChoices,
    crowd: isCrowd(),
    ...extra,
  };
}
// Navigation between nested sheets keeps the actual form nodes, selections and scroll position.
const sheets = [];
let returnFocus = null;
function sheet(title, content, stack = false) {
  const overlay = $("#overlay");
  if (!stack || overlay.hidden) {
    sheets.length = 0;
  }
  if (overlay.hidden) returnFocus = document.activeElement;
  const previous = overlay.firstElementChild;
  if (stack && previous)
    sheets.push({ node: previous, top: previous.scrollTop, focused: document.activeElement });
  overlay.hidden = false;
  document.body.classList.add("modal-open");
  $("#app").inert = true;
  $("nav").inert = true;
  overlay.innerHTML =
    '<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1"><div class="sheet-header">' +
    (sheets.length ? button("back", icon("back"), "icon-btn", 'aria-label="返回上一步"') : "") +
    '<h2 id="sheet-title">' +
    esc(title) +
    "</h2>" +
    button("close", icon("x"), "icon-btn", 'aria-label="关闭"') +
    '</div><div class="sheet-body">' +
    content +
    "</div></section>";
  overlay.firstElementChild?.focus({ preventScroll: true });
}
function closeSheet() {
  const overlay = $("#overlay");
  if (overlay.hidden) return;
  sheets.length = 0;
  overlay.hidden = true;
  overlay.innerHTML = "";
  document.body.classList.remove("modal-open");
  $("#app").inert = false;
  $("nav").inert = false;
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  returnFocus = null;
}
function sheetBack() {
  const prior = sheets.pop();
  if (!prior) return closeSheet();
  $("#overlay").replaceChildren(prior.node);
  prior.node.scrollTop = prior.top;
  (prior.focused?.isConnected ? prior.focused : prior.node).focus({ preventScroll: true });
}
function confirmSheet(title, text, action, label, destructive = false) {
  sheet(
    title,
    note(text) +
      button(action, esc(label), "primary wide" + (destructive ? " danger" : "")) +
      button("back", "取消", "secondary wide"),
    true,
  );
}
let poemState = null;
try {
  poemState = JSON.parse(storage.getItem(K.poemKey) || "null");
} catch {}
function todayPoem(manual = false) {
  const next = P.current(poemState, E.dayKey(), manual);
  if (next !== poemState) {
    poemState = next;
    try {
      storage.setItem(K.poemKey, JSON.stringify(next));
    } catch {}
  }
  return P.poems.find((p) => p.id === next.id);
}
function poemContent(p) {
  return (
    '<div class="verse"><p class="poem-text" aria-live="polite">' +
    esc(p.text).replace("，", "，<br>") +
    '</p><cite class="poem-source">' +
    p.dynasty +
    " · " +
    p.author +
    "《" +
    p.title +
    "》</cite></div>" +
    art(p.art)
  );
}
function poemCard() {
  return (
    '<section class="poem" aria-label="食物诗词"><div id="poetry">' +
    poemContent(todayPoem()) +
    "</div>" +
    button(
      "poem",
      icon("refresh", 17) + "<span>换一句</span>",
      "poem-refresh",
      'aria-label="刷新食物诗词"',
    ) +
    "</section>"
  );
}
function refreshPoem() {
  const poem = todayPoem(true);
  const el = $("#poetry");
  if (el) el.innerHTML = poemContent(poem);
}
function syncDailyContent() {
  if (s.sessionDate === E.dayKey()) return;
  s.sessionDate = E.dayKey();
  s.meal = nowMeal();
  s.crowd = null;
  s.addonChoices = {};
  newRound();
  todayPoem();
  // A stale confirm button must never save yesterday's result as today's meal.
  if (!$("#overlay").hidden && $("#overlay").querySelector("[data-draw]")) closeSheet();
  render();
}
function header() {
  const d = new Date();
  return (
    '<header><div class="brand">' +
    icon("bowl", 25) +
    "kinfood</div>" +
    button(
      "rules",
      '<span class="app-date">' +
        fullDate(d) +
        '</span><span class="week-badge">' +
        (E.oddWeek(d, data.rules) ? "单" : "双") +
        "周</span>",
      "date",
    ) +
    "</header>"
  );
}
let appliedTheme = "",
  androidNight = null;
function syncTheme() {
  const dark =
    data.theme === "dark" ||
    (data.theme === "auto" &&
      (androidNight ?? window.matchMedia?.("(prefers-color-scheme: dark)").matches));
  const style = dark ? "dark" : "light";
  if (document.documentElement) document.documentElement.dataset.theme = style;
  if (appliedTheme === data.theme + style) return;
  appliedTheme = data.theme + style;
  $('meta[name="theme-color"]')?.setAttribute?.("content", dark ? "#11201c" : "#f5f8f4");
  window.webkit?.messageHandlers?.kinfoodFiles?.postMessage({ action: "theme", theme: data.theme });
  window.KinfoodFiles?.theme(data.theme);
}
function render() {
  const app = $("#app");
  syncTheme();
  $("nav").innerHTML = [
    ["home", "bowl", "这一餐"],
    ["history", "book", "用餐记录"],
    ["settings", "pantry", "我的食库"],
  ]
    .map(([k, i, t]) =>
      button(
        "page " + k,
        icon(i, 23) + "<span>" + t + "</span>",
        s.page === k ? "active" : "",
        s.page === k ? 'aria-current="page"' : "",
      ),
    )
    .join("");
  const alert = s.protected ? button("backup", "本地数据读取异常，点此恢复备份", "warning") : "";
  app.innerHTML =
    header() + alert + (s.page === "home" ? home() : s.page === "history" ? ledger() : catalog());
}
function segments(values, current, action, cls = "") {
  return (
    '<div class="seg ' +
    cls +
    '">' +
    values
      .map(([id, label]) =>
        button(action + " " + id, label, current === id ? "selected" : "", press(current === id)),
      )
      .join("") +
    "</div>"
  );
}
function home() {
  const dense = !s.result && !s.empty && (activeForms().length > 7 || !!currentLog());
  return (
    '<div class="' +
    (dense ? "dense-home" : "meal-home") +
    '"><h1 class="sr-only">选餐</h1>' +
    poemCard() +
    segments(
      [
        ["lunch", icon("sun", 18) + "午餐"],
        ["dinner", icon("moon", 18) + "晚餐"],
      ],
      s.meal,
      "meal",
      "meal",
    ) +
    '<div id="round">' +
    (s.result || s.empty ? resultHTML() : conditions()) +
    "</div></div>"
  );
}
function formChips(report) {
  return (
    '<div class="forms">' +
    button(
      "form",
      "<b>不限</b><small>全部方式</small>",
      "form-chip " + (!s.explicit ? "on" : ""),
      press(!s.explicit),
    ) +
    activeForms()
      .map((k) => {
        const selected = s.explicit && s.forms.includes(k),
          r = report.forms[k];
        const price = r.min,
          picked = s.forms.includes(k);
        let caption =
          price === null
            ? "暂不可选"
            : money(price) + (k === "delivery" || data.items["form_" + k]?.length > 1 ? " 起" : "");
        if (price === null && s.onlyFavorites) caption = "无可用收藏";
        if (r.reason.startsWith("近")) caption = "已达上限";
        if (r.reason === "权重为 0") caption = r.reason;
        return button(
          "form " + k,
          "<b>" + esc(E.forms[k]) + "</b><small>" + esc(caption) + "</small>",
          "form-chip " + (selected ? "on" : "") + (picked && r.reason && !selected ? " dim" : ""),
          press(selected),
        );
      })
      .join("") +
    "</div>"
  );
}
function conditions() {
  const report = E.inspect(options());
  const old = currentLog(),
    fav = data.favorites.length
      ? button(
          "favOnly",
          icon("heart", 16, s.onlyFavorites) + "只抽收藏",
          "text-btn " + (s.onlyFavorites ? "selected" : ""),
          press(s.onlyFavorites),
        )
      : "";
  const load = old
    ? button(
        "editLog " + old.date + " " + old.meal,
        icon("check", 16) +
          "<span>已记" +
          mealName(s.meal) +
          " · " +
          esc(old.name) +
          "</span>" +
          icon("right", 16),
        "logged",
      )
    : "";
  return (
    load +
    '<section class="chooser"><div class="budget-row"><label for="budget">本顿预算</label>' +
    button("reset", icon("undo", 15) + "重置", "text-btn", 'aria-label="重置本轮"') +
    "</div>" +
    '<div class="money-row"><div class="money-input"><span>¥</span><input id="budget" inputmode="decimal" maxlength="8" aria-label="本顿预算金额" placeholder="输入金额" autocomplete="off" enterkeyhint="done" value="' +
    esc(s.budget) +
    '"></div>' +
    '<div class="presets">' +
    [15, 20, 30]
      .map((n) =>
        button(
          "budget " + n,
          n,
          "preset",
          press(E.money(s.budget) === n) + ' aria-label="预算 ' + n + ' 元"',
        ),
      )
      .join("") +
    "</div></div>" +
    '<div class="form-label"><b>就餐方式</b><span class="muted">可多选</span>' +
    fav +
    '</div><div id="formChoices">' +
    formChips(report) +
    "</div>" +
    '<div class="options">' +
    button(
      "sides",
      icon("leaf", 17) + "<span>" + esc(addonSummary()) + "</span>" + icon("down", 14),
      "option",
    ) +
    button(
      "crowd",
      icon("clock", 17) + "食堂" + (isCrowd() ? "拥挤" : "正常") + icon("down", 14),
      "option",
    ) +
    "</div>" +
    button("start", icon("dice", 22) + "帮我决定", "primary draw wide") +
    '<div class="under-draw">' +
    button("manual", icon("pen", 16) + "手动记一餐", "text-btn") +
    button(
      "odds",
      icon("pie", 16) + '<span id="countText">' + candidateText(report) + "</span>",
      "text-btn",
    ) +
    "</div></section>" +
    '<div class="frequency">' +
    frequencyText() +
    "</div>"
  );
}
function candidateText(r) {
  return (E.money(s.budget) != null ? r.choices.length + " 个候选 · " : "") + "查看概率";
}
function frequencyText() {
  return (
    "近 7 天　" +
    ["delivery", "instant"]
      .map(
        (f) =>
          esc(nameOf(f)) +
          " " +
          E.count(data.records, f) +
          (data.rules.limits[f] ? "/" + data.rules.limits[f] : "") +
          " 次",
      )
      .join("　")
  );
}
function activeAddons() {
  return data.addons.filter((a) => a.enabled && a.forms.some((f) => s.forms.includes(f)));
}
function addonSummary() {
  const items = activeAddons();
  if (!items.length) return "加餐设置";
  if (items.length === 1) {
    const a = items[0],
      mode = s.addonChoices[a.id];
    return (
      a.name +
      " · " +
      (mode === "on" ? "一定加" : mode === "off" || a.mode === "manual" ? "不加" : "随机")
    );
  }
  const count = items.filter((a) => s.addonChoices[a.id] === "on").length;
  return count ? "必加 " + count + " 项" : "加餐 " + items.length + " 项";
}
function sideSheet() {
  const items = activeAddons(),
    ctx = E.context(options());
  const rows = items
    .map((a) => {
      const c = E.addonChance(a, options(), ctx);
      return (
        '<div class="side-row"><div class="split"><b>' +
        esc(a.name) +
        "　+" +
        money(a.price) +
        "</b><small>" +
        esc(a.forms.map(nameOf).join("、")) +
        "</small></div>" +
        segments(
          [
            ["auto", a.mode === "random" ? "随机 " + c.probability + "%" : "默认"],
            ["on", "一定加"],
            ["off", "不加"],
          ],
          s.addonChoices[a.id] || "auto",
          "side " + a.id,
        ) +
        (c.reason ? note(c.reason) : "") +
        "</div>"
      );
    })
    .join("");
  sheet(
    "随餐搭配",
    (rows || note("所选方式还没有可用的加餐。")) +
      (rows ? note("只在适用的就餐方式中加入，合计不超过预算。") : "") +
      button("doneSides", "完成", "primary wide") +
      button("manageSides", "管理加餐", "secondary wide"),
  );
}
function crowdSheet() {
  const auto = E.crowded(new Date(), s.meal, data.rules);
  sheet(
    "食堂人流",
    choiceButtons(
      [
        ["auto", "跟随课表", auto ? "这顿拥挤" : "这顿正常"],
        ["yes", "食堂拥挤", "食堂权重保留 " + data.rules.crowdPercent + "%"],
        ["no", "食堂正常", "按原权重参与"],
      ],
      s.crowd === null ? "auto" : s.crowd ? "yes" : "no",
      "setCrowd",
    ) + button("rules", "修改单双周课表", "secondary wide"),
  );
}
function choiceButtons(items, current, act) {
  return (
    '<div class="list">' +
    items.map(([k, t, m]) => line(act + " " + k, t, m, k === current ? icon("check") : "")).join("") +
    "</div>"
  );
}
function updateBudget(v) {
  s.budget = v;
  newRound();
  const report = E.inspect(options());
  $("#formChoices").innerHTML = formChips(report);
  $("#countText").textContent = candidateText(report);
  $$(".preset").forEach((b) =>
    b.setAttribute("aria-pressed", String(E.money(v) === Number(b.textContent))),
  );
}
function odds() {
  const report = E.inspect(options());
  sheet(
    "本轮抽取概率",
    note(
      mealName(s.meal) +
        " · " +
        (E.money(s.budget) ? "预算 " + money(s.budget) : "预览时不限预算") +
        " · 食堂" +
        (isCrowd() ? "拥挤" : "正常"),
    ) +
      '<div class="list">' +
      Object.entries(report.forms)
        .map(
          ([k, x]) =>
            '<div class="odd-line"><div class="split"><span>' +
            esc(nameOf(k)) +
            "</span><span>" +
            (x.reason ? esc(x.reason) : (100 * x.probability).toFixed(1) + "%") +
            '</span></div><div class="meter"><i style="width:' +
            x.probability * 100 +
            '%"></i></div></div>',
        )
        .join("") +
      "</div>" +
      note("先按方式抽取，外卖再抽分类、店铺和单品。最近吃过的选项会降低权重。") +
      button("rules", "调整选餐规则", "secondary wide"),
  );
}
function start() {
  if (E.money(s.budget) == null) {
    toast("请输入 0.01 至 9999 元，最多两位小数");
    $("#budget").focus();
    return;
  }
  if (!s.forms.length) {
    toast("请先在食库启用就餐方式");
    return;
  }
  newRound();
  const limits = s.explicit
    ? s.forms.filter((f) => data.rules.limits[f] > 0 && E.count(data.records, f) >= data.rules.limits[f])
    : [];
  if (limits.length) return limitSheet(limits);
  chooseForm();
}
function limitSheet(limits) {
  const why = limits.map((f) => nameOf(f) + " " + E.count(data.records, f) + " 次").join("、");
  sheet(
    "已达近期上限",
    note("近 7 天已记录" + why + "。只调整这顿。") +
      button("avoid", "这顿避开", "primary wide", "data-draw") +
      button("override " + limits.join(" "), "这顿仍然参与", "secondary wide"),
  );
}
function chooseForm() {
  const f = E.pickForm(E.inspect(options()));
  if (f === "delivery") {
    if (s.vetoes.length) draw({ lockForm: f });
    return prefSheet();
  }
  draw(f ? { lockForm: f } : {});
}
function showResult() {
  closeSheet();
  render();
  const area = $("#round");
  if (
    area?.getBoundingClientRect &&
    area.getBoundingClientRect().bottom > $("nav").getBoundingClientRect().top
  )
    area.scrollIntoView({ block: "start" });
}
function draw(scope = {}) {
  s.scope = scope;
  s.result = E.pick(options(scope));
  s.empty = !s.result;
  s.locked = false;
  showResult();
}
function prefSheet() {
  const report = E.inspect(options({ pref: "", lockForm: "delivery" }));
  const categories = Object.entries(E.categories).filter(([id]) => !s.banCats.includes(id));
  let body =
    button("pref", icon("dice") + "不限分类", "primary wide", "data-draw") +
    '<div class="category-choices">';
  for (const [k, name] of categories) {
    const c = report.cats[k],
      label = c?.count ? money(c.min) + " 起" : c ? "至少 " + money(c.min) : "暂无候选";
    body += button(
      "pref " + k,
      "<b>" + esc(name) + "</b><small>" + label + "</small>",
      "cat-btn " + (s.pref === k ? "on" : ""),
      c?.count ? "" : "disabled",
    );
  }
  sheet(nameOf("delivery") + "分类", body + "</div>");
}
function vetoSheet() {
  const r = s.result;
  if (!r) return;
  let list = r.hasItem ? line("veto item", "只换当前单品", "保留" + r.baseName) : "";
  if (r.storeId) list += line("veto store", "换一家店", "保留" + E.categories[r.cat] + "分类");
  if (r.cat)
    list += line("veto cat", "不吃" + E.categories[r.cat], "保留" + nameOf(r.form) + "，换一种分类");
  list += line("veto form", "不选" + nameOf(r.form), "这顿换种就餐方式");
  sheet("换一个", '<div data-draw class="list">' + list + "</div>" + note("仅本轮有效，可以撤销。"));
}
function veto(level) {
  const r = s.result || s.vetoes.at(-1)?.result;
  if (!r) return closeSheet();
  s.vetoes.push({
    result: s.result,
    empty: s.empty,
    pref: s.pref,
    scope: s.scope,
    banItems: [...s.banItems],
    banCats: [...s.banCats],
    banForms: [...s.banForms],
    banStores: [...s.banStores],
  });
  closeSheet();
  if (level === "item") {
    s.banItems.push(r.id);
    draw({ lockForm: r.form, lockCat: r.cat, lockStore: r.storeId });
  } else if (level === "store") {
    s.banStores.push(r.storeId);
    draw({ lockForm: r.form, lockCat: r.cat });
  } else if (level === "cat") {
    s.banCats.push(r.cat);
    s.pref = "";
    draw({ lockForm: r.form });
  } else {
    s.banForms.push(r.form);
    s.pref = "";
    s.result = null;
    chooseForm();
  }
}
function undoVeto() {
  const last = s.vetoes.pop();
  if (!last) return;
  Object.assign(s, last, { locked: false });
  showResult();
}
function resultHTML() {
  const r = s.result;
  const undo = s.vetoes.length ? button("undoVeto", icon("undo", 16) + "撤销上次否决", "text-btn") : "";
  const adjust = button("adjust", icon("gear", 16) + "调整条件", "text-btn");
  if (!r) {
    const report = E.inspect(options(s.scope));
    const list = s.scope.lockForm ? [s.scope.lockForm] : s.forms;
    const min = Math.min(
      ...list.filter((f) => report.forms[f]?.reason.startsWith("至少")).map((f) => report.forms[f].min),
    );
    const reached = list.filter((f) => report.forms[f]?.reason.startsWith("近"));
    const why = Number.isFinite(min)
      ? "当前最低需要 " + money(min) + "，预算为 " + money(s.budget) + "。"
      : s.scope.lockStore
        ? "这家店没有其他符合条件的菜品。"
        : s.vetoes.length
          ? "保留的方式或分类下已经没有其他选项。"
          : reached.length
            ? "近 7 天" + reached.map(nameOf).join("、") + "已达次数上限。"
            : s.onlyFavorites
              ? "没有符合条件的收藏。"
              : "请检查食库中的价格、权重和暂停状态。";
    return (
      '<section class="result empty"><h2>没有符合条件的餐食</h2>' +
      note(why) +
      (reached.length ? button("override " + reached.join(" "), "这顿仍然参与", "primary wide") : "") +
      (Number.isFinite(min) && min <= 9999
        ? button("raise " + min, "预算调至 " + money(min) + " 再抽", "primary wide")
        : "") +
      (s.onlyFavorites && !Number.isFinite(min)
        ? button("dropFav", "不限收藏，重新选择", "secondary wide")
        : "") +
      (s.scope.lockStore ? button("veto store", "同分类换一家店", "secondary wide") : "") +
      (s.scope.lockCat ? button("preferences", "换个分类", "secondary wide") : "") +
      '<div class="under-draw">' +
      adjust +
      undo +
      "</div></section>"
    );
  }
  const fav = resultFavorite(r);
  const campus = r.form === "kfc" ? nameOf("qiu") : r.form === "bk" ? nameOf("nan") : "";
  const details = [nameOf(r.form), campus, r.cat ? E.categories[r.cat] : "", r.detail].filter(
    (x, i, xs) => x && x !== r.baseName && xs.indexOf(x) === i,
  );
  const main = r.hasItem ? r.detail : r.baseName;
  const secondary = r.hasItem ? [r.baseName, ...details.filter((x) => x !== r.detail)] : details;
  return (
    '<section class="result"><div class="split"><span class="result-label">' +
    mealName(s.meal) +
    " · " +
    (s.locked ? "已记录" : "本次推荐") +
    "</span>" +
    starButton(fav) +
    "</div>" +
    "<h2>" +
    esc(main + (r.addons || []).map((a) => "＋" + a.name).join("")) +
    '</h2><p class="result-sub">' +
    esc([...new Set(secondary)].join(" · ")) +
    "</p>" +
    '<div class="total"><div><small>' +
    (s.locked && r.actual != null ? "实付" : "预计合计") +
    "</small><strong>" +
    money(s.locked ? (r.actual ?? r.price) : r.price) +
    "</strong></div><span>预算 " +
    money(s.budget) +
    "</span></div>" +
    (r.addons.length
      ? note(
          r.priceSource +
            " " +
            money(r.basePrice) +
            "　" +
            r.addons.map((a) => a.name + " " + money(a.price)).join("　"),
        )
      : note(r.priceSource + (r.form === "delivery" ? " · 含配送和包装，以下单金额为准" : ""))) +
    r.addons
      .filter((a) => a.reason)
      .map((a) => note(a.reason))
      .join("") +
    (s.overrides.includes(r.form) ? note("已为这顿放行次数限制") : "") +
    '<div class="result-actions">' +
    (s.locked
      ? button("page history", "查看记录", "primary")
      : button("vetoSheet", "换一个", "secondary") + button("confirm", "确定，就吃这个", "primary")) +
    "</div>" +
    '<div class="under-draw">' +
    adjust +
    (r.cat && !s.locked ? button("preferences", "调整外卖分类", "text-btn") : "") +
    (!s.locked ? undo : "") +
    "</div></section>"
  );
}
function starButton(key) {
  const on = data.favorites.includes(key);
  return button(
    "fav " + key,
    icon("heart", 21, on),
    "icon-btn fav " + (on ? "selected" : ""),
    press(on) + ' aria-label="' + (on ? "取消收藏" : "收藏") + '"',
  );
}
function resultFavorite(r) {
  return r.hasItem ? "item:" + r.id : r.storeId ? "store:" + r.storeId : "form:" + r.form;
}
function toggleFavorite(key) {
  const on = data.favorites.includes(key);
  if (
    !commit((d) => {
      d.favorites = on ? d.favorites.filter((x) => x !== key) : [...d.favorites, key];
    })
  )
    return;
  render();
  $$("#overlay .fav")
    .filter((el) => el.dataset.act === "fav " + key)
    .forEach((el) => (el.outerHTML = starButton(key)));
  toast(on ? "已取消收藏" : "已收藏，可在首页只抽收藏");
}
Object.assign(actions, {
  page: changePage,
  close: closeSheet,
  back: sheetBack,
  poem: refreshPoem,
  meal: changeMeal,
  form: toggleForm,
  reset: resetAll,
  budget: (v) => {
    $("#budget").value = v;
    updateBudget(v);
  },
  fav: toggleFavorite,
  favOnly: () => {
    s.onlyFavorites = !s.onlyFavorites;
    newRound();
    render();
  },
  crowd: crowdSheet,
  setCrowd: (key) => {
    s.crowd = key === "auto" ? null : key === "yes";
    newRound();
    closeSheet();
    render();
  },
  sides: sideSheet,
  side: (id, k) => {
    s.addonChoices[id] = k;
    newRound();
    render();
    sideSheet();
  },
  doneSides: closeSheet,
  manageSides: () => {
    s.library = "sides";
    s.catalogSearch = "";
    changePage("settings");
  },
  start,
  odds,
  avoid: () => {
    closeSheet();
    chooseForm();
  },
  override: (...ids) => {
    s.overrides = ids;
    closeSheet();
    chooseForm();
  },
  pref: (id = "") => {
    s.pref = id;
    draw({ lockForm: "delivery" });
  },
  preferences: prefSheet,
  vetoSheet,
  veto,
  undoVeto,
  adjust: () => {
    newRound();
    render();
  },
  dropFav: () => {
    s.onlyFavorites = false;
    newRound();
    render();
  },
  raise: (v) => {
    s.budget = v;
    if (s.vetoes.length) draw(s.scope);
    else chooseForm();
  },
});
