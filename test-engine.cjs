const assert = require("node:assert/strict");
const E = require("./web/engine.js");
let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("PASS", name);
}
const o = {
  date: new Date("2026-10-16T12:00:00"),
  meal: "lunch",
  budget: 30,
  forms: Object.keys(E.forms),
  records: [],
  prices: E.base,
  items: {},
  fruit: false,
  pref: "",
  banForms: [],
  banCats: [],
  banItems: [],
  overrides: [],
};
check("单双周跨年和负日期", () => {
  assert(E.oddWeek(new Date("2026-10-12T12:00:00")));
  assert(!E.oddWeek(new Date("2026-10-19T12:00:00")));
  assert(!E.oddWeek(new Date("2026-10-05T12:00:00")));
  assert(E.oddWeek(new Date("2027-01-04T12:00:00")));
});
check("拥挤餐次", () => {
  assert(E.crowded(o.date, "lunch"));
  assert(!E.crowded(o.date, "dinner"));
  assert(E.crowded(new Date("2026-10-14T12:00:00"), "dinner"));
  assert(!E.crowded(new Date("2026-10-21T12:00:00"), "dinner"));
});
check("预算不会超支", () => {
  for (let b = 1; b < 40; b++) {
    let p = E.pool({ ...o, budget: b });
    assert(p.every((x) => x.price <= b));
  }
});
check("七天窗口含当天，不含第八天与未来", () => {
  let records = ["2026-10-09", "2026-10-10", "2026-10-16", "2026-10-17"].map((date) => ({
    date,
    form: "delivery",
  }));
  assert.equal(E.count(records, "delivery", o.date), 2);
});
check("频率限制及手动放行", () => {
  const records = Array.from({ length: 3 }, (_, i) => ({
    form: "delivery",
    date: "2026-10-" + (14 + i),
    meal: "lunch",
  }));
  assert(!E.pool({ ...o, records }).some((x) => x.form === "delivery"));
  assert(E.pool({ ...o, records, overrides: ["delivery"] }).some((x) => x.form === "delivery"));
});
check("方式与类型与单品否决", () => {
  assert(!E.pool({ ...o, banForms: ["delivery"] }).some((x) => x.form === "delivery"));
  assert(!E.pool({ ...o, banCats: ["rice"] }).some((x) => x.cat === "rice"));
  const p = E.pool({ ...o, lockForm: "delivery", lockCat: "rice", banItems: ["s0:default"] });
  assert(p.length && p.every((x) => x.form === "delivery" && x.cat === "rice" && x.id !== "s0:default"));
});
check("单品价格和最近店铺实际花费", () => {
  let p = E.pool({ ...o, items: { s0: [{ id: "a", name: "大份", price: 29 }] } });
  assert.equal(p.find((x) => x.id === "s0:a").price, 29);
  p = E.pool({ ...o, records: [{ date: "2026-10-15", meal: "lunch", storeId: "s0", actual: 18 }] });
  assert.equal(p.find((x) => x.id === "s0:default").price, 18);
});
check("食堂水果计入预算", () => {
  assert(!E.pool({ ...o, budget: 20, fruit: true }).some((x) => x.form === "qiu"));
  assert.equal(E.pool({ ...o, fruit: true }).find((x) => x.form === "qiu").price, 30);
});
check("方式均衡而非按店数抽取", () => {
  const counts = {};
  let seed = 1;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 7000; i++) {
    const r = E.pick({ ...o, crowd: false }, rand);
    counts[r.form] = (counts[r.form] || 0) + 1;
  }
  Object.values(counts).forEach((n) => assert(n > 800 && n < 1200));
});
check("没有候选时明确返回空", () => assert.equal(E.pick({ ...o, budget: 1 }), null));

check("食堂自定义菜品和金额参与抽取", () => {
  const p = E.pool({
    ...o,
    forms: ["qiu"],
    items: {
      form_qiu: [
        { id: "a", name: "番茄炒蛋饭", price: 12 },
        { id: "b", name: "牛肉饭", price: 24 },
      ],
    },
    budget: 15,
  });
  assert.equal(p.length, 1);
  assert.equal(p[0].detail, "番茄炒蛋饭");
  assert.equal(p[0].price, 12);
});
check("暂停菜品后不参与，全部暂停不回退", () => {
  assert.equal(
    E.pool({
      ...o,
      forms: ["qiu"],
      items: { form_qiu: [{ id: "a", name: "饭", price: 12, disabled: true }] },
    }).length,
    0,
  );
});
check("新增就餐方式与外卖分类", () => {
  E.forms.custom = "便利店";
  E.categories.custom = "轻食";
  E.stores.push({ id: "snew", name: "轻食店", cat: "custom" });
  assert.equal(E.pool({ ...o, forms: ["custom"], formPrices: { custom: 12 } })[0].price, 12);
  assert(
    E.pool({ ...o, forms: ["delivery"], pref: "custom", prices: { custom: 18 } }).some(
      (x) => x.name === "轻食店" && x.price === 18,
    ),
  );
  E.stores.pop();
  delete E.forms.custom;
  delete E.categories.custom;
});
check("暂停店铺和方式不参与", () => {
  assert(!E.pool({ ...o, hiddenStores: ["s0"] }).some((x) => x.storeId === "s0"));
  assert.equal(E.pool({ ...o, forms: ["qiu"], hiddenForms: ["qiu"] }).length, 0);
});

check("权重 0 不参与且全部为 0 时返回空", () => {
  const weights = { forms: Object.fromEntries(Object.keys(E.forms).map((f) => [f, 0])) };
  assert.equal(E.pick({ ...o, weights }), null);
  assert.equal(E.pick({ ...o, weights: { forms: { instant: 0 } }, forms: ["instant"] }), null);
});
check("不同权重按比例抽取", () => {
  let seed = 2;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  let n = 0;
  for (let i = 0; i < 10000; i++)
    if (
      E.pick(
        {
          ...o,
          crowd: false,
          forms: ["instant", "street"],
          weights: { forms: { instant: 10, street: 30 } },
        },
        rand,
      ).form === "street"
    )
      n++;
  assert(n > 7300 && n < 7700);
});
check("实时概率考虑预算、拥挤和权重", () => {
  const c = E.chances({
    ...o,
    forms: ["qiu", "nan"],
    crowd: false,
    weights: { forms: { qiu: 30, nan: 10 } },
  });
  assert.equal(c.qiu, 0.75);
  assert.equal(E.chances({ ...o, budget: 15, forms: ["qiu", "nan"] }).nan, 1);
});
check("分类、店铺和菜品的 0 权重生效", () => {
  const p = { ...o, forms: ["delivery"], pref: "rice" };
  assert.equal(E.pick({ ...p, weights: { cats: { rice: 0 } } }), null);
  assert(
    !Array.from({ length: 100 }, () => E.pick({ ...p, weights: { stores: { s0: 0 } } })).some(
      (x) => x.storeId === "s0",
    ),
  );
  assert.equal(
    E.pick({
      ...o,
      forms: ["qiu"],
      items: { form_qiu: [{ id: "a", name: "饭", price: 12 }] },
      weights: { items: { "qiu:a": 0 } },
    }),
    null,
  );
});
const fruit = {
  id: "fruit",
  name: "水果",
  price: 10,
  forms: ["qiu"],
  enabled: true,
  mode: "random",
  probability: 100,
  tags: ["fruit"],
};
check("随机附加项组成明确结果并计入总价", () => {
  const r = E.pick({ ...o, forms: ["qiu"], addons: [fruit], addonChoices: {} }, () => 0);
  assert.equal(r.name, "楸苑＋水果");
  assert.equal(r.price, 30);
  assert(r.tags.includes("fruit"));
});
check("附加项遵守预算、关闭随机和本顿不加", () => {
  assert.equal(E.pick({ ...o, budget: 20, forms: ["qiu"], addons: [fruit] }, () => 0).price, 20);
  assert.equal(
    E.pick({ ...o, forms: ["qiu"], addons: [{ ...fruit, mode: "manual" }] }, () => 0).price,
    20,
  );
  assert.equal(
    E.pick({ ...o, forms: ["qiu"], addons: [fruit], addonChoices: { fruit: "off" } }, () => 0).price,
    20,
  );
});
check("强制加入附加项时预算不足无候选", () => {
  assert.equal(
    E.pick({ ...o, budget: 20, forms: ["qiu"], addons: [fruit], addonChoices: { fruit: "on" } }),
    null,
  );
});
check("多附加项预算累加且不超支", () => {
  const r = E.pick(
    {
      ...o,
      budget: 35,
      forms: ["qiu"],
      addons: [fruit, { ...fruit, id: "yogurt", name: "酸奶", price: 8 }],
    },
    () => 0,
  );
  assert.equal(r.price, 30);
  assert.equal(r.addons.length, 1);
});
check("饮食标签概率调整只依据足量已登记记录", () => {
  const records = Array.from({ length: 4 }, (_, i) => ({
    date: "2026-10-" + (12 + i),
    meal: "lunch",
    form: "nan",
    tags: ["protein"],
  }));
  const a = { ...fruit, probability: 30 };
  assert.equal(E.addonChance(a, { ...o, records, nutritionBoost: true }).probability, 55);
  assert.equal(E.addonChance(a, { ...o, records: [], nutritionBoost: true }).probability, 30);
  assert.equal(
    E.addonChance(a, {
      ...o,
      records: [...records, { date: "2026-10-16", tags: ["fruit"] }],
      nutritionBoost: true,
    }).probability,
    30,
  );
  assert.equal(
    E.addonChance({ ...a, probability: 0 }, { ...o, records, nutritionBoost: true }).probability,
    0,
  );
  assert.equal(
    E.addonChance({ ...a, probability: 100 }, { ...o, records, nutritionBoost: true }).probability,
    100,
  );
});

check("手动登记同一菜品后降低重复抽取概率", () => {
  let seed = 8;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const opt = {
    ...o,
    forms: ["qiu"],
    items: {
      form_qiu: [
        { id: "a", name: "牛肉饭", price: 20 },
        { id: "b", name: "鸡肉饭", price: 20 },
      ],
    },
    records: [{ date: "2026-10-16", meal: "lunch", form: "qiu", detail: "牛肉饭", source: "manual" }],
  };
  let n = 0;
  for (let i = 0; i < 6000; i++) if (E.pick(opt, rand).detail === "牛肉饭") n++;
  assert(n > 1250 && n < 1800);
});

console.log(passed + " tests passed");
