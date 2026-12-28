const vm = require("node:vm"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const base = __dirname + "/web/";
let stored;
const elements = new Map();
function el(key) {
  if (!elements.has(key))
    elements.set(key, {
      innerHTML: "",
      value: "",
      hidden: true,
      checked: false,
      style: {},
      classList: { add() {}, remove() {}, toggle() {} },
      querySelector() {
        return { focus() {} };
      },
    });
  return elements.get(key);
}
const original = {
  records: [
    {
      date: "2026-10-15",
      meal: "lunch",
      form: "instant",
      name: "泡面",
      detail: "泡面",
      price: 6,
      actual: 6,
    },
  ],
  items: { form_qiu: [{ id: "a", name: "饭", price: 12 }] },
  extraForms: [{ id: "my", name: "便利店" }],
  formPrices: { my: 9 },
};
const sandbox = {
  console,
  Date,
  Math,
  JSON,
  Number,
  String,
  Set,
  Object,
  Array,
  module: undefined,
  document: {
    querySelector: el,
    querySelectorAll() {
      return [];
    },
    addEventListener() {},
    body: { classList: { add() {}, remove() {} } },
  },
  localStorage: {
    getItem() {
      return JSON.stringify(original);
    },
    setItem(k, v) {
      stored = JSON.parse(v);
    },
  },
  window: {},
  setTimeout() {},
  clearTimeout() {},
  setInterval() {},
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const run = (s) => vm.runInContext(s, sandbox);
run(fs.readFileSync(base + "engine.js", "utf8"));
run(fs.readFileSync(base + "poetry.js", "utf8"));
for (const file of ["store", "art", "app", "ledger", "catalog", "preferences", "events"])
  run(fs.readFileSync(base + file + ".js", "utf8"));
assert.equal(run("data.records.length"), 1);
assert.equal(run("E.forms.my"), "便利店");
assert.equal(run("data.addons[0].name"), "水果");
console.log("PASS 1.0 数据升级迁移保留记录并补充新设置");
el("#formEditName").value = "秋苑";
el("#formEditPrice").value = "21";
el("#editWeight").value = "25";
run("saveFormEdit('qiu')");
assert.equal(stored.formNames.qiu, "秋苑");
assert.equal(stored.weights.forms.qiu, 25);
console.log("PASS 改名与权重持久保存");
run("restoreDefaults()");
assert.equal(run("E.forms.qiu"), "楸苑");
assert.equal(stored.records.length, 1);
assert.equal(stored.items.form_qiu.length, 1);
assert.equal(run("E.forms.my"), "便利店");
assert.equal(run("getWeight('forms','qiu')"), 10);
console.log("PASS 恢复默认保留自建内容和历史");

// Exercise the same catalog actions as the editor and validate the exported result.
sandbox.window.scrollTo = () => {};
function fields(o) {
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "boolean") el("#" + k).checked = v;
    else el("#" + k).value = v;
  }
}
function checkState() {
  assert.equal(run("JSON.stringify(data)"), JSON.stringify(stored));
  assert.deepEqual(JSON.parse(run("JSON.stringify(K.readBackup(K.backup(data)))")), stored);
}
fields({ categoryName: "甜品简餐", categoryPrice: "19.85", editWeight: "30" });
run("saveCategory()");
sandbox.cat = Object.keys(stored.extraCats)[0];
assert(sandbox.cat);
fields({ categoryName: "甜品与简餐", categoryPrice: "18.99", editWeight: "23" });
run("saveCategory(cat)");
assert.equal(run("E.categories[cat]"), "甜品与简餐");
assert.equal(stored.weights.cats[sandbox.cat], 23);
fields({ storeName: "小铺", storePrice: "16.8", storeCat: sandbox.cat, editWeight: "20" });
run("saveStore()");
sandbox.shop = stored.extraStores[0].id;
assert.equal(stored.storePrices[sandbox.shop], 16.8);
run("removePlace('cat',cat)");
assert.ok(el("#toast").textContent.includes("店铺移"));
checkState();
fields({ itemName: "莓果酸奶", itemPrice: "14.66", itemEnabled: true, editWeight: "25" });
run("saveItem(shop)");
sandbox.item = stored.items[sandbox.shop][0].id;
run("toggleFavorite('item:'+shop+':'+item)");
run("toggleFavorite('store:'+shop)");
assert.equal(stored.favorites.length, 2);
run("pausePlace(shop)");
assert.equal(stored.hiddenStores.length, 1);
assert.equal(
  run(
    "E.pool({...data,forms:['delivery'],meal:'lunch',date:new Date(),onlyFavorites:true}).length",
  ),
  0,
);
run("pausePlace(shop)");
assert.equal(
  run(
    "E.pool({...data,forms:['delivery'],meal:'lunch',date:new Date(),onlyFavorites:true})[0].price",
  ),
  14.66,
);
fields({ itemName: "蓝莓酸奶", itemPrice: "17", itemEnabled: false, editWeight: "3" });
run("saveItem(shop,item)");
assert.equal(
  run(
    "E.pool({...data,forms:['delivery'],meal:'lunch',date:new Date(),onlyFavorites:true}).length",
  ),
  0,
);
fields({ storeName: "牛奶铺", storePrice: "18", storeCat: "snack", editWeight: "0" });
run("saveStore(shop);removePlace('cat',cat);deleteCustom('cat',cat)");
assert.equal(Object.keys(stored.extraCats).length, 0);
assert.equal(stored.extraStores[0].cat, "snack");
assert.equal(stored.weights.stores[sandbox.shop], 0);
checkState();
run("deleteItem(shop,item);deleteCustom('store',shop)");
assert.equal(stored.favorites.length, 0);
assert.equal(stored.extraStores.length, 0);
assert.equal(stored.records[0].name, "泡面");
checkState();
console.log("PASS 自建分类改名、店铺移类、暂停、菜品编辑、收藏、删除和备份同步");
fields({ formEditName: "汤锅", formEditPrice: "18.59", editWeight: "66" });
run("saveFormEdit()");
sandbox.f = stored.extraForms.at(-1).id;
sandbox.document.querySelectorAll = (q) =>
  q === "[data-addon-form]:checked"
    ? [{ dataset: { addonForm: sandbox.f } }]
    : q === "[data-nutrition-tag]:checked"
      ? [{ dataset: { nutritionTag: "vegetable" } }]
      : [];
fields({
  addonName: "生菜",
  addonPrice: "2",
  addonProbability: "75",
  addonRandom: true,
  addonEnabled: true,
});
run("saveAddon()");
sandbox.side = stored.addons.at(-1).id;
run("removePlace('form',f)");
assert.ok(el("#toast").textContent.includes("加餐"));
assert.equal(
  run(
    "E.pick({...data, date:new Date(),meal:'lunch', budget:20.59,forms:[f],addonChoices:{[side]:'on'}}).price",
  ),
  20.59,
);
run("actions.doWeights()");
assert.equal(stored.addons.at(-1).probability, 75);
assert.equal(run("getWeight('forms', f)"), 10);
fields({ addonName: "一份青菜", addonRandom: false, addonPrice: "3.5" });
run("saveAddon(side)");
assert.equal(stored.addons.at(-1).mode, "manual");
assert.equal(
  run("E.pick({...data,date:new Date(),meal:'lunch',budget:30,forms:[f]},()=>0).price"),
  18.59,
);
run("restoreDefaults()");
assert.equal(stored.addons.at(-1).name, "一份青菜");
assert.equal(stored.formPrices[sandbox.f], 18.59);
checkState();
run("actions.deleteAddon(side);deleteCustom('form',f)");
assert.equal(stored.extraForms.length, 1);
assert.equal(stored.addons.length, 1);
checkState();
console.log("PASS 自建方式、加餐、金额、调整权重、恢复预设、移除关联");

sandbox.document.querySelectorAll = () => [];

const before = run("JSON.stringify(data)");
run("localStorage.setItem=()=>{throw new Error('full')}");
el("#formEditName").value = "失败的修改";
el("#formEditPrice").value = "30";
el("#editWeight").value = "80";
run("saveFormEdit('qiu')");
assert.equal(run("JSON.stringify(data)"), before);
assert.equal(run("E.forms.qiu"), "楸苑");
console.log("PASS 存储失败时改名和权重原子回滚");
run("s.budget='30';s.result={id:'keep'}");
run("refreshPoem()");
assert.equal(run("s.budget"), "30");
assert.equal(run("s.result.id"), "keep");
console.log("PASS 手动刷新诗词不清空预算或推荐结果");
run("s.sessionDate='2000-01-01';s.budget='30';s.banForms=['qiu']");
run("syncDailyContent()");
assert.equal(run("s.budget"), "30");
assert.equal(run("s.banForms.length"), 0);
console.log("PASS 跨日更新诗词与餐次状态时保留预算");
