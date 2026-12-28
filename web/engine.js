(function (root) {
  const categories = {
    rice: "米饭",
    noodle: "粉面饺子",
    dish: "中式菜肴",
    spicy: "麻辣干锅",
    burger: "西式快餐",
    japanese: "日式饭",
    snack: "小吃",
  };
  const rows = [
    ["龙江秘制猪脚饭", "rice", 22],
    ["云小孃（实力锦城店）", "snack", 22],
    ["蜀道山·麻辣猪蹄排骨锅", "spicy", 25],
    ["麻辣猪蹄·老妈蹄花·排骨锅", "spicy", 25],
    ["擂饭（呈贡24度店）", "rice", 22],
    ["清真·伊漫小吃", "dish", 23],
    ["瓦老表·瓦香鸡米饭", "rice", 20],
    ["炸蕾·徐福烩饭", "rice", 22],
    ["BOSSMAN美式牛肉汉堡", "burger", 28],
    ["曼清边境小食堂", "dish", 25],
    ["老仓醋米线（天水嘉园店）", "noodle", 20],
    ["佤味鸡脚（仕林街店）", "snack", 22],
    ["傣小爪（呈贡大学城店）", "snack", 23],
    ["湘食记·正宗湘菜馆", "dish", 25],
    ["公瑾爆蛋拌饭·夯爆了", "rice", 22],
    ["浅奈日式咖喱蛋包饭", "japanese", 24],
    ["刘文祥麻辣烫", "spicy", 25],
    ["袁记云饺（仕林街店）", "noodle", 22],
    ["云里赣饭江西小炒·小碗菜", "dish", 23],
    ["卤智松·黑金卤肉饭", "rice", 15],
    ["新沅王婆大虾", "dish", 30],
    ["绝对想吃第二碗的炒饭", "rice", 20],
    ["青城山下腊排骨猪蹄汤", "dish", 25],
    ["瓦肴集瓦香鸡米饭", "rice", 20],
    ["贵州巧姑·牛肉蘸水菜", "dish", 25],
    ["杨国福麻辣烫·麻辣拌", "spicy", 25],
    ["烧丼烧·日式滑蛋饭", "japanese", 24],
    ["霸碗盖码饭", "rice", 20],
    ["外婆味道·云南菜大当家", "dish", 25],
    ["草芽乌鸡米线", "noodle", 20],
    ["老贵州酸汤", "dish", 25],
    ["盖饭邦·长沙菜馆", "rice", 22],
    ["老沈阳东北铁锅炖", "dish", 28],
    ["火巷罐罐米线", "noodle", 22],
    ["老成都·豆花牛肉", "dish", 25],
    ["文山酸汤米线", "noodle", 15],
    ["云小孃（仕林街店）", "noodle", 20],
    ["干锅兽·爆炒干锅才好吃", "spicy", 25],
    ["牛约堡·手作牛肉汉堡", "burger", 28],
    ["云中瓦香鸡米饭瓦香小酥肉", "rice", 20],
    ["滇肴·宣威农家菜", "dish", 25],
  ];
  const stores = rows.map((r, i) => ({ id: "s" + i, name: r[0], cat: r[1], price: r[2] }));
  const forms = {
    qiu: "楸苑",
    nan: "楠苑",
    kfc: "KFC",
    bk: "汉堡王",
    delivery: "外卖",
    instant: "泡面",
    street: "小吃街",
  };
  const base = { rice: 20, noodle: 20, dish: 25, spicy: 25, burger: 28, japanese: 24, snack: 22 };
  const formPrices = { qiu: 20, nan: 15, kfc: 30, bk: 30, instant: 6, street: 20 };
  const nutritionTags = { fruit: "水果", vegetable: "蔬菜", protein: "蛋白质" };
  const defaultRules = {
    anchor: "2026-10-12",
    odd: { lunch: [1, 2, 3, 5], dinner: [3] },
    even: { lunch: [2, 3], dinner: [] },
    crowdPercent: 30,
    limits: { delivery: 3, instant: 2 },
  };
  const preset = {
    forms: { ...forms },
    categories: { ...categories },
    stores: stores.map((x) => ({ ...x })),
    formPrices,
    base: { ...base },
  };
  const day = 86400000;
  function dayKey(d = new Date()) {
    return [
      String(d.getFullYear()).padStart(4, "0"),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  }
  function dateFor(key) {
    return new Date(key + "T12:00:00");
  }
  function isDate(key) {
    return typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key) && dayKey(dateFor(key)) === key;
  }
  function shiftDay(d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
  }
  function monday(d) {
    return shiftDay(d, 1 - (d.getDay() || 7));
  }
  function oddWeek(d, rules = defaultRules) {
    const anchor = isDate(rules.anchor) ? rules.anchor : defaultRules.anchor;
    // Compare calendar Mondays in UTC to avoid 23/25 hour local days.
    return (
      (Date.parse(dayKey(monday(d))) - Date.parse(dayKey(monday(dateFor(anchor))))) % (14 * day) === 0
    );
  }
  function crowded(d, meal, rules = defaultRules) {
    const week = oddWeek(d, rules) ? "odd" : "even";
    return (rules[week]?.[meal] ?? defaultRules[week][meal]).includes(d.getDay());
  }
  function inDays(records, d, n = 7) {
    const end = dayKey(d),
      start = dayKey(shiftDay(d, 1 - n));
    return records.filter((r) => r.date >= start && r.date <= end);
  }
  function count(records, form, d = new Date()) {
    return inDays(records, d).filter((r) => r.form === form).length;
  }
  function byLatest(a, b) {
    if (a.date !== b.date) return a.date > b.date ? -1 : 1;
    return Number(b.meal === "dinner") - Number(a.meal === "dinner");
  }
  function recordTags(r) {
    return [
      ...new Set([
        ...(r.tags || []),
        ...(r.addons || []).flatMap((a) => a.tags || []),
        ...(r.fruit ? ["fruit"] : []),
      ]),
    ];
  }
  function summarize(records) {
    const amounts = { actual: 0, estimate: 0, estimatedCount: 0, total: 0 };
    const tags = { fruit: 0, vegetable: 0, protein: 0 };
    for (const r of records) {
      if (r.actual != null) amounts.actual += cents(r.actual);
      else {
        amounts.estimate += cents(r.price);
        amounts.estimatedCount++;
      }
      for (const t of recordTags(r)) if (Object.hasOwn(tags, t)) tags[t]++;
    }
    amounts.actual /= 100;
    amounts.estimate /= 100;
    amounts.total = plus(amounts.actual, amounts.estimate);
    return { ...amounts, tags, count: records.length };
  }
  function context(o) {
    const date = o.date || new Date(),
      week = inDays(o.records || [], date).sort(byLatest);
    const summary = summarize(week);
    const latest = new Map(),
      end = dayKey(date);
    for (const r of o.records || []) {
      if (!r.storeId || r.actual == null || r.date > end || (r.form && r.form !== "delivery")) continue;
      // A paid total can include a side. Never bill the same side twice.
      const price = cents(r.actual) - (r.addons || []).reduce((v, a) => v + cents(a.price), 0);
      const existing = latest.get(r.storeId);
      if (price > 0 && (!existing || byLatest(r, existing.record) < 0))
        latest.set(r.storeId, { price: price / 100, record: r });
    }
    return {
      week,
      summary,
      latest,
      lastDelivery: week.filter((r) => r.form === "delivery").slice(0, 2),
      missing:
        o.nutritionBoost && week.length >= 4
          ? Object.keys(nutritionTags).filter((t) => !summary.tags[t])
          : [],
    };
  }
  function addonChance(a, o, ctx = context(o)) {
    const base = Math.max(0, Math.min(100, Number(a.probability ?? 30)));
    const tags = (a.tags || []).filter((t) => ctx.missing.includes(t));
    if (
      !tags.length ||
      !base ||
      base >= 90 ||
      a.mode === "manual" ||
      a.enabled === false ||
      o.addonChoices?.[a.id] === "off"
    )
      return { probability: base, reason: "" };
    const probability = Math.min(90, base + 25);
    return {
      probability,
      reason:
        "近 7 天的 " +
        ctx.week.length +
        " 餐未标注" +
        tags.map((t) => nutritionTags[t]).join("、") +
        "，" +
        a.name +
        "的加入概率从 " +
        base +
        "% 调至 " +
        probability +
        "%",
    };
  }
  function cents(v) {
    return Math.round(Number(v) * 100);
  }
  function plus(a, b) {
    return (cents(a) + cents(b)) / 100;
  }
  function money(value, allowZero = false) {
    const raw = String(value ?? "")
      .trim()
      .replace(/^[.]/, "0.");
    if (!/^\d{1,6}(?:\.\d{0,2})?$/.test(raw)) return null;
    const n = Number(raw);
    return n <= 9999 && (allowZero || n > 0) ? n : null;
  }
  function applicableAddons(form, o) {
    return (o.addons || []).filter((a) => a.enabled !== false && a.forms.includes(form));
  }
  function appendAddon(x, a, reason = "") {
    return {
      ...x,
      name: x.name + "＋" + a.name,
      price: plus(x.price, a.price),
      addons: [
        ...(x.addons || []),
        { id: a.id, name: a.name, price: a.price, tags: a.tags || [], reason },
      ],
      tags: [...new Set([...(x.tags || []), ...(a.tags || [])])],
    };
  }
  function withRandomAddons(x, o, rng, ctx) {
    let r = x;
    const random = applicableAddons(x.form, o).filter(
      (a) => (o.addonChoices?.[a.id] || "auto") === "auto" && a.mode === "random",
    );
    // With a tight budget, shuffle competing extras so a later addition has a fair chance.
    if (
      random.length > 1 &&
      random.reduce((p, a) => p + cents(a.price), cents(r.price)) > cents(o.budget)
    ) {
      for (let i = random.length - 1; i > 0; i--) {
        const j = i - Math.floor(rng() * (i + 1));
        [random[i], random[j]] = [random[j], random[i]];
      }
    }
    for (const a of random) {
      const c = addonChance(a, o, ctx);
      if (plus(r.price, a.price) <= o.budget && rng() * 100 < c.probability)
        r = appendAddon(r, a, c.reason);
    }
    return r;
  }
  function weight(o, level, id) {
    const v = o.weights?.[level]?.[id];
    return v === undefined
      ? 10
      : Number.isFinite(Number(v))
        ? Math.max(0, Math.min(100, Number(v)))
        : 10;
  }
  function formWeight(o, f, ctx) {
    let w = weight(o, "forms", f);
    const rules = o.rules || defaultRules;
    if ((o.crowd ?? crowded(o.date, o.meal, rules)) && ["qiu", "nan"].includes(f))
      w *= (rules.crowdPercent ?? 30) / 100;
    if (ctx.week.slice(0, 2).some((r) => r.form === f)) w *= 0.55;
    return w;
  }
  function itemScore(x, o, ctx) {
    let w = weight(o, "items", x.id);
    if (
      ctx.week
        .slice(0, 4)
        .some(
          (r) =>
            r.form === x.form &&
            (!x.storeId || r.storeId === x.storeId) &&
            (r.id === x.id || r.itemKey === x.id || r.detail === x.detail),
        )
    )
      w *= 0.35;
    if ((x.tags || []).some((t) => ctx.missing.includes(t))) w *= 1.5;
    return w;
  }
  function limitFor(o, f) {
    return (o.rules?.limits || defaultRules.limits)[f] || 0;
  }
  function storeEstimate(t, o, ctx = context(o)) {
    const manual = o.storePrices?.[t.id];
    if (manual != null) return { price: manual, source: "店铺估价" };
    const paid = ctx.latest.get(t.id)?.price;
    if (paid != null) return { price: paid, source: "上次实付（不含加餐）" };
    // The two budget estimates are starting points, never live menu prices.
    if (
      t.price === 15 &&
      t.cat === preset.stores.find((s) => s.id === t.id)?.cat &&
      (o.prices?.[t.cat] ?? base[t.cat]) === base[t.cat]
    )
      return { price: 15, source: "平价估算（未核实）" };
    return { price: o.prices?.[t.cat] ?? base[t.cat] ?? t.price ?? 22, source: "分类估价" };
  }
  function favorite(x, o) {
    const fav = o.favorites || [];
    return (
      fav.includes("item:" + x.id) ||
      fav.includes("form:" + x.form) ||
      !!(x.storeId && fav.includes("store:" + x.storeId))
    );
  }
  function inspect(o) {
    const ctx = context(o),
      formsInfo = {},
      cats = {},
      out = [];
    const budget = o.budget ?? Infinity,
      chosen = o.forms || Object.keys(forms);
    const groups = [...new Set([...Object.keys(forms), ...chosen])];
    const disabled = (list, k) => list?.includes(k);
    for (const form of groups) {
      const stat = (formsInfo[form] = {
        count: 0,
        min: null,
        reason: "",
        probability: 0,
        score: formWeight(o, form, ctx),
      });
      const limit = limitFor(o, form);
      const limited =
        limit > 0 &&
        ctx.week.filter((r) => r.form === form).length >= limit &&
        !disabled(o.overrides, form);
      if (disabled(o.hiddenForms, form)) stat.reason = "已暂停";
      else if (!weight(o, "forms", form)) stat.reason = "权重为 0";
      else if (!chosen.includes(form) || (o.lockForm && form !== o.lockForm)) stat.reason = "本轮未选";
      else if (disabled(o.banForms, form)) stat.reason = "本轮已否决";
      else if (limited) stat.reason = "近 7 天已达 " + limit + " 次";
      else if (!stat.score) stat.reason = "食堂拥挤";
      const blocked = !!stat.reason;
      const forced = applicableAddons(form, o).filter((a) => o.addonChoices?.[a.id] === "on");
      const sources = form === "delivery" ? stores : [null];
      for (const store of sources) {
        const cat = store?.cat;
        if (
          store &&
          (disabled(o.hiddenStores, store.id) ||
            disabled(o.banStores, store.id) ||
            !weight(o, "stores", store.id) ||
            !weight(o, "cats", cat) ||
            (o.lockStore && o.lockStore !== store.id) ||
            (o.pref && o.pref !== cat) ||
            (o.lockCat && o.lockCat !== cat) ||
            disabled(o.banCats, cat))
        )
          continue;
        const key = store?.id || "form_" + form;
        const items = o.items?.[key] || [];
        const options = items.length ? items : [null];
        for (const item of options) {
          const id = store
            ? store.id + ":" + (item?.id || "default")
            : item
              ? form + ":" + item.id
              : form;
          if (item?.disabled || disabled(o.banItems, id) || !weight(o, "items", id)) continue;
          const estimate =
            item?.price != null
              ? { price: item.price, source: "菜品价格" }
              : store
                ? storeEstimate(store, o, ctx)
                : { price: o.formPrices?.[form] ?? formPrices[form] ?? 20, source: "整餐估价" };
          const name = store?.name ?? forms[form] ?? "其他";
          const detail =
            item?.name ??
            (store
              ? categories[cat]
              : { qiu: "食堂主食", nan: "食堂主食", kfc: "到店用餐", bk: "到店用餐" }[form] || name);
          let x = {
            id,
            form,
            name,
            baseName: name,
            detail,
            price: estimate.price,
            priceSource: estimate.source,
            basePrice: estimate.price,
            tags: item?.tags || [],
            baseTags: item?.tags || [],
            addons: [],
            estimated: true,
            hasItem: !!item,
          };
          if (store) Object.assign(x, { storeId: store.id, cat });
          if (o.onlyFavorites && !favorite(x, o)) continue;
          for (const a of forced) x = appendAddon(x, a);
          if (form === "qiu" && o.fruit && !o.addons)
            x = appendAddon(x, { id: "fruit", name: "水果", price: 10, tags: ["fruit"] });
          if (!Number.isFinite(x.price) || x.price <= 0) continue;
          stat.min = Math.min(stat.min ?? Infinity, x.price);
          if (blocked) continue;
          if (store) {
            const c = (cats[cat] ??= { min: Infinity, count: 0 });
            c.min = Math.min(c.min, x.price);
            if (x.price <= budget) c.count++;
          }
          if (x.price > budget) continue;
          stat.count++;
          out.push(x);
        }
      }
      if (!blocked && !stat.count)
        stat.reason =
          stat.min != null
            ? "至少 ¥" + stat.min
            : o.onlyFavorites
              ? "没有可抽的收藏"
              : o.banItems?.length || o.banCats?.length || o.banStores?.length
                ? "没有其他候选"
                : "没有启用的候选";
    }
    const available = Object.keys(formsInfo).filter((f) => formsInfo[f].count);
    const total = available.reduce((sum, f) => sum + formsInfo[f].score, 0);
    const probabilities = {};
    for (const f of available) probabilities[f] = formsInfo[f].probability = formsInfo[f].score / total;
    return { ctx, forms: formsInfo, cats, choices: out, probabilities };
  }
  function pool(o) {
    return inspect(o).choices;
  }
  function chances(o) {
    return inspect(o).probabilities;
  }
  function weighted(values, score, rng) {
    const weights = values.map(score);
    let n = rng() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < values.length; i++) {
      n -= weights[i];
      if (n < 0) return values[i];
    }
    return values[values.length - 1];
  }
  function pickForm(report, rng = Math.random) {
    const groups = Object.keys(report.probabilities);
    return groups.length ? weighted(groups, (f) => report.forms[f].score, rng) : null;
  }
  function pick(o, rng = Math.random) {
    const report = inspect(o),
      ctx = report.ctx;
    const form = pickForm(report, rng);
    if (!form) return null;
    let p = report.choices.filter((x) => x.form === form);
    if (form === "delivery") {
      const last = ctx.lastDelivery;
      const cats = [...new Set(p.map((x) => x.cat))];
      const cat = weighted(
        cats,
        (c) => weight(o, "cats", c) * (last.some((r) => r.cat === c) ? 0.4 : 1),
        rng,
      );
      p = p.filter((x) => x.cat === cat);
      const stores = [...new Set(p.map((x) => x.storeId))];
      const store = weighted(
        stores,
        (id) => weight(o, "stores", id) * (last.some((r) => r.storeId === id) ? 0.45 : 1),
        rng,
      );
      p = p.filter((x) => x.storeId === store);
    }
    return withRandomAddons(
      weighted(p, (x) => itemScore(x, o, ctx), rng),
      o,
      rng,
      ctx,
    );
  }
  root.MealEngine = {
    categories,
    stores,
    forms,
    base,
    preset,
    defaultRules,
    dayKey,
    dateFor,
    isDate,
    shiftDay,
    monday,
    oddWeek,
    crowded,
    count,
    byLatest,
    inDays,
    summarize,
    money,
    cents,
    plus,
    context,
    inspect,
    pool,
    pickForm,
    pick,
    weight,
    chances,
    nutritionTags,
    recordTags,
    addonChance,
    limitFor,
    storeEstimate,
    favorite,
  };
  if (typeof module !== "undefined") module.exports = root.MealEngine;
})(typeof globalThis !== "undefined" ? globalThis : this);
