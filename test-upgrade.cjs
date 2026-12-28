const assert = require("node:assert/strict");
const E = require("./web/engine");
const P = require("./web/poetry");
const K = require("./web/store");
let checks = 0;
function check(title, fn) {
  try {
    fn();
    checks++;
    console.log("PASS", title);
  } finally {
    K.applyCatalog(K.empty());
  }
}
const day = E.dateFor("2026-12-28");
const options = (overrides) => ({ ...K.empty(), date: day, meal: "lunch", budget: 30, ...overrides });
const rec = (i, values = {}) => ({
  date: E.dayKey(E.shiftDay(day, -Math.floor(i / 2))),
  meal: i % 2 ? "lunch" : "dinner",
  form: "qiu",
  name: "楸苑",
  detail: "鸡饭",
  price: 17,
  actual: null,
  ...values,
});
const memory = (d, old) => {
  const rows = new Map();
  if (d) rows.set(K.key, JSON.stringify(d));
  if (old) rows.set(K.previousKey, JSON.stringify(old));
  return {
    getItem: (k) => rows.get(k) ?? null,
    setItem(k, v) {
      if (k === this.fail) throw new Error("full");
      rows.set(k, v);
    },
    removeItem: (k) => rows.delete(k),
  };
};
check("金额按分运算，预算与实付分别校验", () => {
  for (const v of ["0", "-1", "1.234", "12e2", "¥5", "Infinity", "10000", "0x12", "", " "])
    assert.equal(E.money(v), null);
  assert.equal(E.money("0", true), 0);
  assert.equal(E.money(" .05 "), 0.05);
  assert.equal(E.plus(0.1, 0.2), 0.3);
  const withSides = options({
    forms: ["qiu"],
    formPrices: { qiu: 10.1 },
    addons: [{ ...K.fruit(), price: 0.2, probability: 100 }],
    budget: 10.3,
  });
  assert.equal(E.pick(withSides).price, 10.3);
  assert.equal(E.pick({ ...withSides, budget: 10.29 }).price, 10.1);
  assert.equal(E.pick({ ...withSides, budget: 10.29, addonChoices: { fruit: "on" } }), null);
});
check("跨年、闰日、夏令时的单周周一锚点", () => {
  const rules = { ...E.defaultRules, anchor: "2026-12-31" };
  assert.equal(E.oddWeek(day, rules), true);
  assert.equal(E.oddWeek(E.shiftDay(day, 6), rules), true);
  assert.equal(E.oddWeek(E.shiftDay(day, 7), rules), false);
  assert.equal(E.oddWeek(E.shiftDay(day, -14), rules), true);
  assert(E.isDate("2028-02-29"));
  assert(!E.isDate("2026-02-29"));
  for (let i = -420; i < 425; i++)
    assert.equal(E.oddWeek(E.shiftDay(day, i), rules), Math.floor(i / 7) % 2 === 0);
});
check("自定课表、人流和固定快餐权重", () => {
  const o = options({ forms: ["qiu", "nan", "kfc", "bk"] });
  const w = E.oddWeek(day, o.rules) ? "odd" : "even";
  o.rules[w].lunch = [1];
  o.rules[w].dinner = [];
  o.rules.crowdPercent = 15;
  const a = E.inspect(o);
  assert.equal(a.forms.nan.score, 1.5);
  assert.equal(a.forms.bk.score, 10);
  assert.equal(E.inspect({ ...o, crowd: false }).forms.qiu.score, 10);
  assert.equal(E.inspect({ ...o, meal: "dinner" }).forms.nan.score, 10);
});
check("滚动 7 天含今天，忽略旧记录和未来日期，单餐放行不修改规则", () => {
  const o = options({
    records: [0, 12, 14, -2].map((i) => rec(i, { form: "instant" })),
    forms: ["instant"],
  });
  assert.equal(E.count(o.records, "instant", day), 2);
  assert.equal(E.pick(o), null);
  assert.equal(E.pick({ ...o, overrides: ["instant"] }).form, "instant");
  assert.equal(E.pick(o), null);
  o.rules.limits.instant = 0;
  assert.equal(E.pick(o).form, "instant");
});
check("同日按晚餐优先，实付扣除加餐，店铺估价及菜品价格优先", () => {
  const store = E.stores[2],
    r = { form: "delivery", storeId: store.id, cat: store.cat };
  const o = options({
    forms: ["delivery"],
    lockStore: store.id,
    records: [
      rec(1, { ...r, actual: 21 }),
      rec(0, { ...r, actual: 25.6, addons: [K.fruit()] }),
      rec(-2, { ...r, actual: 8 }),
    ],
  });
  assert.equal(E.pick(o).price, 15.6);
  o.storePrices[store.id] = 19;
  assert.equal(E.pick(o).price, 19);
  o.items[store.id] = [{ id: "a", name: "焖饭", price: 11 }];
  assert.equal(E.pick(o).price, 11);
});
check("15 元外卖为明确标注的估价，自设分类价格立即生效", () => {
  const o = options({ forms: ["delivery"], budget: 15 });
  assert.deepEqual(
    E.pool(o).map((x) => x.storeId),
    ["s19", "s35"],
  );
  assert(E.pick(o).priceSource.includes("未核实"));
  o.prices.rice = 19;
  o.prices.noodle = 17;
  assert.equal(E.pick(o), null);
  assert.equal(E.inspect(o).forms.delivery.min, 17);
});
check("只抽收藏遵守价格、暂停和零权重，删除后不会换成其他菜", () => {
  const o = options({
    onlyFavorites: true,
    favorites: ["item:qiu:d1"],
    items: {
      form_qiu: [
        { id: "d1", name: "盖饭", price: 18 },
        { id: "d2", name: "青菜", price: 7 },
      ],
    },
  });
  assert.equal(E.pick(o).detail, "盖饭");
  assert.equal(E.pick({ ...o, budget: 17 }), null);
  o.items.form_qiu[0].disabled = true;
  assert.equal(E.pick(o), null);
  o.items.form_qiu[0].disabled = false;
  o.weights.items["qiu:d1"] = 0;
  assert.equal(E.pick(o), null);
  o.favorites = ["form:qiu"];
  assert.equal(E.pick(o).detail, "青菜");
});
check("单品否决留在当前店，换店保持原分类，换类与换方式逐层扩大", () => {
  const o = options({
    forms: ["delivery"],
    lockCat: "rice",
    lockStore: "s0",
    items: {
      s0: [
        { id: "a", name: "饭 A", price: 14 },
        { id: "b", name: "饭 B", price: 16 },
      ],
    },
    banItems: ["s0:a"],
  });
  assert.equal(E.pick(o).id, "s0:b");
  o.banItems.push("s0:b");
  assert.equal(E.pick(o), null);
  delete o.lockStore;
  o.banStores = ["s0"];
  o.banItems = [];
  assert(E.pool(o).every((x) => x.cat === "rice" && x.storeId !== "s0"));
  delete o.lockCat;
  o.banCats = ["rice"];
  assert(E.pool(o).every((x) => x.cat !== "rice"));
  o.banForms = ["delivery"];
  assert.equal(E.pick(o), null);
});
check("估算次数、实付零元、标签和旧版水果标记不重复计数", () => {
  const rows = [
    rec(0, { actual: 0 }),
    rec(1, { actual: 12.5, fruit: true, tags: ["fruit"], addons: [K.fruit()] }),
    rec(2, { price: 12.8, tags: ["protein"] }),
  ];
  assert.deepEqual(E.summarize(rows), {
    actual: 12.5,
    estimate: 12.8,
    total: 25.3,
    estimatedCount: 1,
    count: 3,
    tags: { fruit: 1, protein: 1, vegetable: 0 },
  });
  assert.deepEqual(E.inDays(rows, day).sort(E.byLatest), rows);
});
check("标签调整只在满足条件时生效，手动、零概率和高概率保持原值", () => {
  const o = options({ records: [0, 1, 2, 3].map((i) => rec(i)) });
  assert.equal(E.addonChance(K.fruit(), o).probability, 55);
  for (const n of [0, 90, 99, 100])
    assert.equal(E.addonChance({ ...K.fruit(), probability: n }, o).probability, n);
  assert.equal(E.addonChance({ ...K.fruit(), mode: "manual" }, o).probability, 30);
  o.records[0].fruit = true;
  assert.equal(E.addonChance(K.fruit(), o).probability, 30);
});
check("紧预算下多个随机加餐不固定偏向首项", () => {
  const o = options({
    forms: ["qiu"],
    addons: ["a", "b"].map((id) => ({ ...K.fruit(), id, probability: 100 })),
  });
  assert.deepEqual(new Set([0, 0.95].map((v) => E.pick(o, () => v).addons[0].id)), new Set(["a", "b"]));
});
check("权重概率归一且外卖店铺多不提高方式的命中率", () => {
  const o = options({ forms: ["delivery", "nan"], crowd: false });
  assert.deepEqual(E.chances(o), { nan: 0.5, delivery: 0.5 });
  o.weights.forms.delivery = 30;
  assert.equal(E.chances(o).delivery, 0.75);
  o.weights.forms.nan = 0;
  assert.equal(E.chances(o).delivery, 1);
  o.weights.forms.delivery = 0;
  assert.deepEqual(E.chances(o), {});
});
check("旧版名称、价格、单品、记录与自建店升级后可原样备份恢复", () => {
  const d = K.migrate({
    records: [rec(0, { name: "秋苑＋水果", addons: [K.fruit()] })],
    formNames: { qiu: "秋苑" },
    weights: { forms: { qiu: 31 } },
    extraForms: [{ id: "c1", name: "面包房" }],
    formPrices: { c1: 15 },
    extraStores: [{ id: "st1", name: "测试店", cat: "rice" }],
    items: { st1: [{ id: "d1", name: "青菜饭", price: 14 }] },
  });
  K.applyCatalog(d);
  assert.equal(E.forms.qiu, "秋苑");
  assert.equal(E.forms.c1, "面包房");
  assert.equal(E.stores.length, 42);
  assert.deepEqual(K.readBackup("\uFEFF" + K.backup(d)), d);
  K.reset(d);
  K.applyCatalog(d);
  assert.equal(E.forms.qiu, "楸苑");
  assert.equal(E.forms.c1, "面包房");
  assert.equal(d.records.length, 1);
  assert.equal(d.items.st1.length, 1);
  assert.doesNotThrow(() => K.validate(d));
});
check("导入前拦截错误结构、重复记录、不合法金额、危险字段和超大文件", () => {
  const changes = [
    (d) => (d.records = [rec(1), rec(1)]),
    (d) => (d.records = [rec(1, { date: "2026-02-30" })]),
    (d) => (d.storePrices.s0 = -1),
    (d) => (d.extraCats["abc:0"] = "坏编号"),
    (d) => d.extraForms.push({ id: "qiu", name: "重复" }),
    (d) => (d.addons[0].forms = ["absent"]),
    (d) => (d.weights.forms.nan = 101),
    (d) => (d.rules.odd.lunch = [7]),
    (d) => delete d.prices.rice,
    (d) => (d.records = [rec(1, { tags: [["fruit"]] })]),
  ];
  for (const f of changes) {
    const d = K.empty();
    f(d);
    assert.throws(() => K.readBackup(JSON.stringify({ app: "kinfood", schema: 1, data: d })));
  }
  for (const bad of ["{}", "[1]", '{"__proto__":{}}', '{"constructor":0}', " ".repeat(K.limit + 1)])
    assert.throws(() => K.readBackup(bad));
  const corrupt = { getItem: () => "{" };
  assert.deepEqual(K.load(corrupt), { data: K.empty(), raw: "{", error: true });
});
check("导入失败时保住当前内容和上次可恢复副本，成功后允许撤销", () => {
  const original = K.empty(),
    old = { ...K.empty(), theme: "dark" },
    d = { ...K.empty(), records: [rec(0)] };
  for (const previous of [old, undefined]) {
    const storage = memory(original, previous);
    for (const fail of [K.key, K.previousKey]) {
      storage.fail = fail;
      assert.throws(() => K.replace(storage, d));
      assert.deepEqual(K.load(storage).data, original);
      assert.equal(storage.getItem(K.previousKey), previous ? JSON.stringify(previous) : null);
    }
    storage.fail = null;
    K.replace(storage, d);
    assert.deepEqual(K.load(storage).data, d);
    K.replace(storage, K.migrate(K.parse(storage.getItem(K.previousKey))));
    assert.deepEqual(K.load(storage).data, original);
  }
});
check("批量菜品支持中文标点和金额，逐行指出重名、无效、超限", () => {
  const r = K.splitBatch("饭 A，￥14.80元\r\n\n饺子 6\n饭Ａ 10\n汤,0\n鱼 10000\n鸡 ¥20", [
    { name: "饺子" },
  ]);
  assert.deepEqual(r.invalid, [3, 4, 5, 6]);
  assert.deepEqual(
    r.items.map((x) => x.price),
    [14.8, 20],
  );
});
check("48 则诗词每轮均不重复，下一轮首句不同，状态保存后稳定", () => {
  assert.equal(P.poems.length, 48);
  let state = null,
    prev;
  for (let round = 0; round < 4; round++) {
    const ids = new Set();
    for (let i = 0; i < 48; i++) {
      state = P.current(state, "2026-12-28", true, () => (i % 2 ? 0.111 : 0.989));
      assert.notEqual(prev, state.id);
      ids.add(state.id);
      prev = state.id;
      assert.equal(P.current(state, "2026-12-28"), state);
    }
    assert.equal(ids.size, 48);
  }
  assert.notEqual(P.current(state, "2026-12-29").id, state.id);
});
check("中文以 UTF-8 字节计入 5 MB 限额，超限写入不破坏原始数据", () => {
  const data = K.empty(),
    storage = memory(data);
  const overflow = {
    ...K.empty(),
    records: [rec(0, { detail: "菜".repeat(Math.floor(K.limit / 3) + 1) })],
  };
  assert.throws(() => K.write(storage, overflow), /5 MB/);
  assert.deepEqual(K.load(storage).data, data);
  assert.throws(
    () => K.readBackup(JSON.stringify({ app: "kinfood", schema: 1, data: overflow })),
    /5 MB/,
  );
});
check("收藏指向实际存在的方式、商店或菜品，禁止重复及失效关联", () => {
  const d = K.empty();
  d.items.form_nan = [{ id: "i", name: "小炒", price: 15 }];
  d.favorites = ["store:s0", "form:qiu", "item:nan:i"];
  assert.deepEqual(K.readBackup(K.backup(d)), d);
  d.favorites.push("item:nan:i");
  assert.throws(() => K.validate(d));
  d.favorites.pop();
  delete d.items.form_nan;
  assert.throws(() => K.validate(d));
});
check("随机组合批量校验预算、暂停、否决和权重边界", () => {
  let seed = 87654;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  for (let round = 0; round < 1200; round++) {
    const o = options({
      budget: Math.round(random() * 4900 + 1) / 100,
      forms: Object.keys(E.forms).filter(() => random() > 0.2),
      hiddenForms: random() < 0.3 ? ["qiu"] : [],
      hiddenStores: ["s8"],
      banForms: ["bk"],
      banCats: ["japanese"],
      banStores: ["s4"],
      banItems: ["s13:default"],
      crowd: random() < 0.4,
    });
    o.weights.forms.street = 0;
    o.weights.stores.s1 = 0;
    o.addons.push({ ...K.fruit(), id: "soup", name: "汤", price: 5.2, forms: o.forms, probability: 96 });
    if (random() < 0.25) o.addonChoices = { soup: "on" };
    const report = E.inspect(o),
      r = E.pick(o, random);
    assert.equal(!!r, report.choices.length > 0);
    if (!r) continue;
    assert(Math.abs(Object.values(report.probabilities).reduce((a, b) => a + b, 0) - 1) < 1e-12);
    assert(r.price <= o.budget && r.price > 0);
    assert(
      o.forms.includes(r.form) && !o.hiddenForms.includes(r.form) && !["bk", "street"].includes(r.form),
    );
    assert(!["s1", "s4", "s8"].includes(r.storeId) && r.cat !== "japanese" && r.id !== "s13:default");
    if (o.addonChoices?.soup === "on") assert(r.addons.some((a) => a.id === "soup"));
  }
});
console.log(checks + " upgrade tests passed");
