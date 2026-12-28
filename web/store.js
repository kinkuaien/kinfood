// shike.v1 is deliberately unchanged so installs can upgrade in place.
(function (root) {
  const E = root.MealEngine;
  const key = "shike.v1",
    previousKey = "kinfood.before-import.v1",
    poemKey = "kinfood.poem.v1",
    limit = 5 * 1024 * 1024;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const fruit = () => ({
    id: "fruit",
    name: "水果",
    price: 10,
    forms: ["qiu"],
    enabled: true,
    mode: "random",
    probability: 30,
    tags: ["fruit"],
  });
  function empty() {
    return {
      records: [],
      prices: { ...E.preset.base },
      formPrices: { ...E.preset.formPrices },
      storePrices: {},
      items: {},
      extraForms: [],
      extraStores: [],
      extraCats: {},
      storeEdits: {},
      hiddenStores: [],
      hiddenForms: [],
      formNames: {},
      catNames: {},
      weights: { forms: {}, cats: {}, stores: {}, items: {} },
      addons: [fruit()],
      nutritionBoost: true,
      rules: clone(E.defaultRules),
      favorites: [],
      theme: "auto",
    };
  }
  const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  const text = (x) => typeof x === "string" && !!x.trim() && x.length <= 2048;
  const isMoney = (x) => Number.isFinite(x) && x > 0 && x <= 9999;
  const percentage = (x) => Number.isFinite(x) && x >= 0 && x <= 100;
  const isId = (x) =>
    typeof x === "string" &&
    /^[A-Za-z0-9_-]{1,100}$/.test(x) &&
    !(x in Object.prototype) &&
    x !== "prototype";
  const isKey = (x) =>
    typeof x === "string" && x.split(":").every(isId) && x.split(":").length <= 3;
  const list = (x, fn) => Array.isArray(x) && x.every(fn);
  const map = (x, fn) => object(x) && Object.entries(x).every(([k, v]) => isKey(k) && fn(v, k));
  const unique = (xs, fn) => new Set(xs.map(fn)).size === xs.length;
  const tags = (x) =>
    x === undefined || list(x, (t) => typeof t === "string" && Object.hasOwn(E.nutritionTags, t));
  const ok = (cond, msg) => {
    if (!cond) throw new Error(msg || "备份内容不完整");
  };
  const meal = (x) => x === "lunch" || x === "dinner";
  const dayList = (xs) =>
    list(xs, (x) => Number.isInteger(x) && x >= 0 && x <= 6) && new Set(xs).size === xs.length;
  function checkRules(x) {
    return (
      object(x) &&
      E.isDate(x.anchor) &&
      ["odd", "even"].every((w) => object(x[w]) && dayList(x[w].lunch) && dayList(x[w].dinner)) &&
      percentage(x.crowdPercent) &&
      x.crowdPercent > 0 &&
      object(x.limits) &&
      ["delivery", "instant"].every(
        (f) => Number.isInteger(x.limits[f]) && x.limits[f] >= 0 && x.limits[f] <= 14,
      )
    );
  }
  function checkRecord(r) {
    return (
      object(r) &&
      E.isDate(r.date) &&
      meal(r.meal) &&
      isId(r.form) &&
      text(r.name) &&
      typeof r.detail === "string" &&
      Number.isFinite(r.price) &&
      r.price >= 0 &&
      r.price <= 1000000 &&
      (r.basePrice == null ||
        (Number.isFinite(r.basePrice) && r.basePrice >= 0 && r.basePrice <= 1000000)) &&
      (r.fruit === undefined || typeof r.fruit === "boolean") &&
      (r.actual == null || (Number.isFinite(r.actual) && r.actual >= 0 && r.actual <= 9999)) &&
      (r.storeId == null || isId(r.storeId)) &&
      (r.cat == null || isId(r.cat)) &&
      (r.id == null || isKey(r.id)) &&
      (r.itemKey == null || isKey(r.itemKey)) &&
      (r.baseName == null || text(r.baseName)) &&
      tags(r.tags) &&
      tags(r.baseTags) &&
      (r.addons === undefined ||
        list(
          r.addons,
          (a) => object(a) && isId(a.id) && text(a.name) && isMoney(a.price) && tags(a.tags),
        ))
    );
  }
  function validate(d) {
    ok(object(d));
    const row = (x) => object(x) && isId(x.id) && text(x.name);
    ok(
      list(d.extraForms, row) &&
        list(d.extraStores, (x) => row(x) && !x.id.startsWith("form_") && isId(x.cat)) &&
        map(d.extraCats, (name, id) => isId(id) && text(name)),
      "食库格式有误",
    );
    const formIds = [...Object.keys(E.preset.forms), ...d.extraForms.map((x) => x.id)];
    const storeIds = [...E.preset.stores, ...d.extraStores].map((x) => x.id);
    const catIds = [...Object.keys(E.preset.categories), ...Object.keys(d.extraCats)];
    const forms = new Set(formIds),
      stores = new Set(storeIds),
      cats = new Set(catIds);
    const validForm = (id) => forms.has(id),
      validStore = (id) => stores.has(id),
      validCat = (id) => cats.has(id);
    ok(
      [formIds, storeIds, catIds].every((ids) => new Set(ids).size === ids.length) &&
        !validForm("other_manual"),
      "食库编号重复",
    );
    ok(
      map(d.formNames, (v, k) => text(v) && validForm(k)) &&
        map(d.catNames, (v, k) => text(v) && validCat(k)) &&
        map(
          d.storeEdits,
          (x, k) =>
            validStore(k) &&
            object(x) &&
            text(x.name) &&
            validCat(x.cat) &&
            (x.id === undefined || x.id === k),
        ) &&
        d.extraStores.every((x) => validCat(x.cat)),
      "名称或分类无效",
    );
    ok(
      map(d.prices, isMoney) &&
        map(d.formPrices, isMoney) &&
        map(d.storePrices, isMoney) &&
        catIds.every((id) => isMoney(d.prices[id])) &&
        formIds.every((id) => id === "delivery" || isMoney(d.formPrices[id])),
      "估价无效",
    );
    ok(list(d.hiddenForms, validForm) && list(d.hiddenStores, validStore), "暂停列表有误");
    ok(
      map(
        d.items,
        (items, k) =>
          (validStore(k) || (k.startsWith("form_") && validForm(k.slice(5)))) &&
          list(
            items,
            (x) =>
              row(x) &&
              isMoney(x.price) &&
              tags(x.tags) &&
              (x.disabled === undefined || typeof x.disabled === "boolean"),
          ) &&
          unique(items, (x) => x.id),
      ),
      "菜品或金额无效",
    );
    ok(
      object(d.weights) &&
        ["forms", "cats", "stores", "items"].every((k) => map(d.weights[k], percentage)),
      "权重无效",
    );
    ok(
      list(
        d.addons,
        (a) =>
          row(a) &&
          isMoney(a.price) &&
          tags(a.tags) &&
          list(a.forms, validForm) &&
          a.forms.length > 0 &&
          ["random", "manual"].includes(a.mode) &&
          percentage(a.probability) &&
          typeof a.enabled === "boolean",
      ) && unique(d.addons, (x) => x.id),
      "加餐设置无效",
    );
    ok(
      list(d.records, checkRecord) && unique(d.records, (r) => r.date + r.meal),
      "用餐记录无效或同一餐重复",
    );
    const favoriteIds = new Set([
      ...formIds.map((id) => "form:" + id),
      ...storeIds.map((id) => "store:" + id),
    ]);
    for (const [key, items] of Object.entries(d.items)) {
      const owner = key.startsWith("form_") ? key.slice(5) : key;
      for (const item of items) favoriteIds.add("item:" + owner + ":" + item.id);
    }
    ok(
      list(d.favorites, (id) => isKey(id) && favoriteIds.has(id)) &&
        unique(d.favorites, (id) => id) &&
        typeof d.nutritionBoost === "boolean" &&
        ["auto", "light", "dark"].includes(d.theme) &&
        checkRules(d.rules),
      "选餐设置无效",
    );
    return d;
  }
  function migrate(raw) {
    ok(object(raw), "本地数据格式有误");
    const seed = empty();
    const d = { ...seed };
    for (const k of Object.keys(seed)) if (Object.hasOwn(raw, k)) d[k] = raw[k];
    d.prices = { ...seed.prices, ...d.prices };
    d.formPrices = { ...seed.formPrices, ...d.formPrices };
    d.weights = { ...seed.weights, ...d.weights };
    return validate(d);
  }
  function applyCatalog(d) {
    for (const k of Object.keys(E.forms)) delete E.forms[k];
    for (const k of Object.keys(E.categories)) delete E.categories[k];
    Object.assign(E.forms, E.preset.forms);
    d.extraForms.forEach((x) => (E.forms[x.id] = x.name));
    Object.assign(E.forms, d.formNames);
    Object.assign(E.categories, E.preset.categories, d.extraCats, d.catNames);
    E.stores.length = 0;
    for (const t of [...E.preset.stores, ...d.extraStores])
      E.stores.push({ ...t, ...d.storeEdits[t.id] });
  }
  function reset(d) {
    const fresh = empty();
    for (const f of ["weights", "hiddenForms", "hiddenStores", "rules", "nutritionBoost"])
      d[f] = fresh[f];
    const keepOwn = (names, ids) =>
      Object.fromEntries(Object.entries(names).filter(([id]) => ids.includes(id)));
    d.formNames = keepOwn(
      d.formNames,
      d.extraForms.map((x) => x.id),
    );
    d.catNames = keepOwn(d.catNames, Object.keys(d.extraCats));
    d.storeEdits = keepOwn(
      d.storeEdits,
      d.extraStores.map((x) => x.id),
    );
    d.storePrices = keepOwn(
      d.storePrices,
      d.extraStores.map((x) => x.id),
    );
    Object.assign(d.prices, fresh.prices);
    Object.assign(d.formPrices, fresh.formPrices);
    d.addons = [fruit(), ...d.addons.filter((x) => x.id !== "fruit")];
  }
  function parse(raw) {
    ok(typeof raw === "string" && raw.length <= limit, "文件超过 5 MB");
    return JSON.parse(raw.replace(/^\uFEFF/, ""), (k, v) => {
      ok(!["__proto__", "constructor", "prototype"].includes(k), "文件包含无效字段");
      return v;
    });
  }
  function encode(data) {
    const json = JSON.stringify({
      app: "kinfood",
      schema: 1,
      exportedAt: new Date().toISOString(),
      data,
    });
    if (typeof TextEncoder !== "undefined")
      ok(new TextEncoder().encode(json).length <= limit, "备份超过 5 MB");
    return json;
  }
  const backup = (d) => encode(validate(d));
  function readBackup(raw) {
    if (typeof raw === "string" && typeof TextEncoder !== "undefined")
      ok(raw.length <= limit && new TextEncoder().encode(raw).length <= limit, "文件超过 5 MB");
    const pack = parse(raw);
    ok(
      pack?.app === "kinfood" && pack.schema === 1 && object(pack.data),
      "请选用 kinfood 导出的 JSON 备份",
    );
    validate(pack.data);
    return migrate(pack.data);
  }
  function load(storage) {
    let raw = null;
    try {
      raw = storage.getItem(key);
      return { data: raw == null ? empty() : migrate(parse(raw)) };
    } catch {
      return { data: empty(), raw, error: true };
    }
  }
  // Android WebView can acknowledge localStorage writes before they reach disk.
  // Read the old keys on the first launch. Keep the previous import and current
  // data in a single atomic snapshot, independent from the daily poem.
  function appStorage(bridge, legacy) {
    if (typeof bridge?.readState !== "function" || typeof bridge?.writeState !== "function")
      return legacy;
    let snapshot;
    function read(slot) {
      const value = bridge.readState(slot);
      ok(typeof value === "string", "无法读取本机文件，请检查储存空间");
      return value;
    }
    function persist(slot, raw) {
      ok(bridge.writeState(slot, raw) === true, "保存失败，请检查储存空间");
    }
    function save(current, previous) {
      const next = { version: 1, current, previous };
      persist("meals", JSON.stringify(next));
      snapshot = next;
    }
    function meals() {
      if (snapshot) return snapshot;
      const raw = read("meals");
      if (raw) {
        const saved = JSON.parse(raw);
        ok(
          saved?.version === 1 &&
            typeof saved.current === "string" &&
            (saved.previous === null || typeof saved.previous === "string"),
          "本机文件格式异常",
        );
        snapshot = saved;
      } else {
        const current = legacy.getItem(key);
        const previous = legacy.getItem(previousKey);
        snapshot = { version: 1, current, previous };
        // A full disk must not make a readable legacy library disappear. Keep
        // it available for export and try saving again on the next edit.
        if (current !== null) {
          try {
            migrate(parse(current));
            save(current, previous);
          } catch {}
        }
      }
      return snapshot;
    }
    return {
      getItem(k) {
        if (k === key) return meals().current;
        if (k === previousKey) return meals().previous;
        if (k !== poemKey) return null;
        const raw = read("poem");
        if (raw) return raw;
        const old = legacy.getItem(poemKey);
        if (old) {
          try {
            persist("poem", old);
          } catch {}
        }
        return old;
      },
      setItem(k, value) {
        if (k === key) save(value, meals().previous);
        else if (k === poemKey) persist("poem", value);
        else throw new Error("未知的本机数据");
      },
      replaceMeals(next, previous) {
        save(next, previous);
      },
    };
  }
  // Commit one candidate snapshot. An unsuccessful write must never mutate
  // either the live lookup tables or the in-memory record list.
  function serialized(d) {
    validate(d);
    const json = JSON.stringify(d);
    // Keep the saved state small enough to export even for UTF-8 dish names.
    if (json.length > limit / 3 - 128) encode(d);
    return json;
  }
  function write(storage, d) {
    storage.setItem(key, serialized(d));
  }
  function replace(storage, d) {
    const next = serialized(d);
    const before = storage.getItem(key) ?? JSON.stringify(empty());
    if (typeof storage.replaceMeals === "function") return storage.replaceMeals(next, before);
    const previous = storage.getItem(previousKey);
    storage.setItem(previousKey, before);
    try {
      storage.setItem(key, next);
    } catch (err) {
      // A quota error must preserve both the current data and the earlier undo point.
      if (previous == null) storage.removeItem(previousKey);
      else storage.setItem(previousKey, previous);
      throw err;
    }
  }
  function splitBatch(raw, existing = []) {
    const canonical = (name) => name.normalize("NFKC").toLowerCase().replace(/\s/g, "");
    const names = new Set(existing.map((t) => canonical(t.name)));
    const items = [],
      invalid = [];
    raw.split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      const match = line.trim().match(/^(.+?)[,，\s]+[¥￥]?(\d+(?:\.\d{1,2})?)\s*元?$/);
      const name = match?.[1]?.trim(),
        price = E.money(match?.[2]);
      if (!name || name.length > 100 || price === null || names.has(canonical(name)))
        invalid.push(i + 1);
      else {
        items.push({ name, price, tags: [] });
        names.add(canonical(name));
      }
    });
    return { items, invalid };
  }
  const api = {
    key,
    previousKey,
    poemKey,
    appStorage,
    limit,
    clone,
    fruit,
    empty,
    validate,
    migrate,
    applyCatalog,
    reset,
    parse,
    backup,
    readBackup,
    load,
    write,
    replace,
    splitBatch,
  };
  root.KinStore = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
