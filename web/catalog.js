"use strict";
function normalize(str) {
  return String(str).normalize("NFKC").toLowerCase().replace(/\s/g, "");
}
function searchBox(id, label, current) {
  return (
    '<div class="search">' +
    icon("search", 19) +
    '<input type="search" enterkeyhint="search" autocomplete="off" aria-label="' +
    label +
    '" id="' +
    id +
    '" placeholder="' +
    label +
    '" value="' +
    esc(current) +
    '"></div>'
  );
}
function storeFor(id) {
  return E.stores.find((t) => t.id === id);
}
function itemKey(place, id) {
  return (place.startsWith("form_") ? place.slice(5) : place) + ":" + id;
}
function ownerName(place) {
  return place.startsWith("form_") ? nameOf(place.slice(5)) : storeFor(place)?.name;
}
function catalog() {
  return (
    '<div class="title"><h1>我的食库</h1><div class="flex">' +
    button("preferencesMenu", icon("gear", 22), "icon-btn", 'aria-label="设置"') +
    button("add", icon("plus", 17) + "添加", "compact") +
    "</div></div>" +
    searchBox("catalogQuery", "搜方式、分类、店铺或菜品", s.catalogSearch) +
    segments(
      [
        ["places", "方式"],
        ["takeout", "外卖店"],
        ["types", "分类"],
        ["sides", "加餐"],
        ["favorites", icon("heart", 17) + '<span class="sr-only">收藏</span>'],
      ],
      s.library,
      "library",
      "tabs",
    ) +
    '<div id="catalogList">' +
    catalogList() +
    "</div>" +
    '<div class="catalog-footer">' +
    button("rules", icon("calendar", 17) + "选餐规则", "text-btn") +
    button("backup", icon("file", 17) + "数据备份", "text-btn") +
    button("preferencesMenu", icon("gear", 17) + "设置", "text-btn") +
    "</div>"
  );
}
function catalogList() {
  const q = normalize(s.catalogSearch),
    tab = s.library;
  const match = (...strings) => !q || normalize(strings.join(" ")).includes(q);
  const show = (k, fav) =>
    !!q || tab === k || (tab === "favorites" && fav && data.favorites.includes(fav));
  const ctx = E.context(options());
  const groups = { places: [], takeout: [], types: [], sides: [], dishes: [] };
  const price = (v) => money(v);
  for (const [id, name] of Object.entries(E.forms)) {
    if (!show("places", "form:" + id) || !match(name)) continue;
    const count = (data.items["form_" + id] || []).length;
    const info =
      id === "delivery"
        ? E.stores.length + " 家店铺"
        : count
          ? count + " 道菜"
          : price(data.formPrices[id] ?? 20);
    const paused = data.hiddenForms.includes(id) ? "已暂停 · " : "";
    groups.places.push(
      line("place form_" + id, name, paused + info + " · 权重 " + getWeight("forms", id)),
    );
  }
  for (const t of E.stores) {
    if (!show("takeout", "store:" + t.id) || !match(t.name, E.categories[t.cat])) continue;
    const n = (data.items[t.id] || []).length,
      p = E.storeEstimate(t, data, ctx).price;
    groups.takeout.push(
      line(
        "place " + t.id,
        t.name,
        (data.hiddenStores.includes(t.id) ? "已暂停 · " : "") +
          E.categories[t.cat] +
          " · " +
          (n ? n + " 道菜" : price(p)) +
          " · 权重 " +
          getWeight("stores", t.id),
      ),
    );
  }
  for (const [id, name] of Object.entries(E.categories)) {
    if (!show("types") || !match(name)) continue;
    groups.types.push(
      line(
        "category " + id,
        name,
        E.stores.filter((t) => t.cat === id).length +
          " 家店铺 · " +
          price(data.prices[id]) +
          " · 权重 " +
          getWeight("cats", id),
      ),
    );
  }
  for (const a of data.addons) {
    if (!show("sides") || !match(a.name, ...a.forms.map(nameOf))) continue;
    groups.sides.push(
      line(
        "addon " + a.id,
        a.name + "　" + money(a.price),
        a.forms.map(nameOf).join("、") +
          " · " +
          (!a.enabled ? "已暂停" : a.mode === "random" ? "随机 " + a.probability + "%" : "仅手动"),
      ),
    );
  }
  if (q || tab === "favorites") {
    for (const [key, items] of Object.entries(data.items))
      for (const x of items) {
        if (!show("dishes", "item:" + itemKey(key, x.id)) || !match(x.name, ownerName(key))) continue;
        groups.dishes.push(
          line(
            "editItem " + key + " " + x.id,
            x.name,
            ownerName(key) + " · " + price(x.price) + (x.disabled ? " · 已暂停" : ""),
          ),
        );
      }
  }
  const labels = {
    places: "就餐方式",
    takeout: nameOf("delivery") + "店铺",
    types: "食物分类",
    sides: "随餐加餐",
    dishes: "菜品",
  };
  let body = "";
  for (const k of ["dishes", "places", "sides", "types", "takeout"])
    if (groups[k].length) body += group(labels[k] + " · " + groups[k].length, groups[k].join(""));
  if (!body)
    body =
      '<div class="empty">' +
      icon(q ? "search" : "heart", 28) +
      "<h2>" +
      (q ? "没有找到相关内容" : tab === "favorites" ? "还没有收藏" : "还没有内容") +
      "</h2>" +
      (q
        ? button("clearCatalog", "清除搜索", "secondary")
        : tab === "favorites"
          ? note("打开方式、店铺或菜品，点爱心收藏。")
          : button("add", "添加内容", "secondary")) +
      "</div>";
  if (tab === "sides" && !q)
    body +=
      button("addon", icon("plus", 16) + "新增加餐", "secondary wide") +
      switchField("nutritionBoost", "根据近期标签调整搭配", data.nutritionBoost) +
      note(
        "近 7 天至少记录 4 餐，且没有某个标签时，相应加餐的随机概率增加 25 个百分点，最多调至 90%。原本更高、为零或不随机的概率保持不变。只根据已记标签调整。",
      );
  if (tab === "takeout" && !q)
    body =
      note("先用菜品或店铺价格，再参考上次实付和预设估价。平价外卖按 15 元试算，不代表实际成交价。") +
      body;
  return body;
}
function setLibrary(k) {
  s.library = k;
  s.catalogSearch = "";
  closeSheet();
  render();
  window.scrollTo(0, 0);
}
function weightField(level, id) {
  return (
    field(
      "editWeight",
      "抽取权重（0–100）",
      getWeight(level, id),
      "text",
      'inputmode="decimal" maxlength="6"',
    ) + note("默认 10。20 是 10 的两倍，0 不参与。")
  );
}
function readWeight(id = "#editWeight") {
  const n = E.money($(id).value, true);
  return n !== null && n <= 100 ? n : null;
}
function itemRows(key) {
  return (data.items[key] || [])
    .map((i) =>
      line(
        "editItem " + key + " " + i.id,
        i.name,
        money(i.price) +
          " · " +
          (i.disabled ? "已暂停" : "权重 " + getWeight("items", itemKey(key, i.id))),
      ),
    )
    .join("");
}
function place(key, stack = true) {
  const form = key.startsWith("form_"),
    id = form ? key.slice(5) : key,
    t = form ? null : storeFor(id),
    f = nameOf(id);
  const hidden = (form ? data.hiddenForms : data.hiddenStores).includes(id);
  const isDelivery = key === "form_delivery";
  const price = form ? data.formPrices[id] : E.storeEstimate(t, options()).price;
  const items = itemRows(key);
  const summary =
    (form
      ? isDelivery
        ? E.stores.length + " 家店铺"
        : "整餐 " + money(price)
      : E.categories[t.cat] + " · " + money(price)) +
    " · 权重 " +
    getWeight(form ? "forms" : "stores", id);
  sheet(
    form ? f : t.name,
    '<div class="split"><div class="muted">' +
      esc(summary) +
      "</div>" +
      starButton((form ? "form:" : "store:") + id) +
      "</div>" +
      '<div class="pair">' +
      button((form ? "editForm " : "store ") + id, icon("pen", 16) + "名称与权重", "secondary") +
      button("pause " + key, hidden ? "恢复抽取" : "暂停抽取", "secondary") +
      "</div>" +
      (isDelivery
        ? button("library takeout", "管理外卖店", "primary wide") +
          button("library types", "修改分类与估价", "secondary wide")
        : '<div class="pair">' +
          button("editItem " + key, icon("plus", 16) + "添加菜品", "primary") +
          button("batch " + key, "批量录入", "secondary") +
          "</div>" +
          (items
            ? group("菜品 · " + data.items[key].length, items)
            : note("还没有菜品，暂按整餐估价。录入后会抽到具体菜品。"))),
    stack && !$("#overlay").hidden,
  );
}
function pausePlace(key) {
  const form = key.startsWith("form_"),
    id = form ? key.slice(5) : key;
  const field = form ? "hiddenForms" : "hiddenStores";
  commitSettings(
    (d) => {
      d[field] = d[field].includes(id) ? d[field].filter((x) => x !== id) : [...d[field], id];
    },
    () => place(key),
  );
}
function addContent() {
  sheet(
    "添加内容",
    '<div class="list">' +
      line("pickPlace", "菜品", "单个或批量录入") +
      line("store", "外卖店") +
      line("category", "食物分类") +
      line("addon", "随餐加餐", "例如水果或酸奶") +
      line("editForm", "就餐方式", "例如便利店或新食堂") +
      "</div>",
  );
}
function pickPlace() {
  sheet(
    "添加到哪里？",
    searchBox("pickQuery", "搜就餐方式或店铺", "") +
      '<div id="placeList">' +
      pickPlaceList("") +
      "</div>",
    true,
  );
}
function pickPlaceList(q) {
  const places = [
    ...Object.entries(E.forms)
      .filter(([id]) => id !== "delivery")
      .map(([id, name]) => ["form_" + id, name]),
    ...E.stores.map((t) => [t.id, t.name]),
  ];
  const rows = places
    .filter(([, name]) => normalize(name).includes(normalize(q)))
    .map(([id, name]) => line("place " + id, name))
    .join("");
  return rows ? '<div class="list">' + rows + "</div>" : note("未找到，可先新增就餐方式或外卖店。");
}
function editForm(id) {
  const title = id ? "编辑就餐方式" : "新增就餐方式";
  sheet(
    title,
    field("formEditName", "名称", id ? E.forms[id] : "", "text", 'maxlength="40"') +
      (id === "delivery"
        ? ""
        : costField("formEditPrice", "未录菜品时的整餐估价", id ? (data.formPrices[id] ?? 20) : "")) +
      weightField("forms", id || "new") +
      button("saveForm" + (id ? " " + id : ""), "保存就餐方式", "primary wide") +
      (id
        ? button(
            "restore form " + id,
            E.preset.forms[id] ? "恢复此方式默认设置" : "恢复初始名称和权重",
            "text-btn wide",
          )
        : "") +
      removeCustom("form", id),
    !$("#overlay").hidden,
  );
}
function saveFormEdit(id) {
  const name = $("#formEditName").value.trim(),
    price = id === "delivery" ? 0 : E.money($("#formEditPrice").value),
    w = readWeight();
  if (!name || price === null || w === null) return toast("请检查名称、估价和权重");
  if (Object.entries(E.forms).some(([k, v]) => k !== id && normalize(v) === normalize(name)))
    return toast("已有同名方式");
  commitSettings(
    (d) => {
      if (id) d.formNames[id] = name;
      else {
        id = idFor("customform_");
        d.extraForms.push({ id, name });
      }
      d.weights.forms[id] = w;
      if (id !== "delivery") d.formPrices[id] = price;
    },
    () => place("form_" + id),
  );
}
function editStore(id) {
  const t = storeFor(id);
  sheet(
    id ? "编辑店铺" : "新增外卖店",
    field("storeName", "店铺名称", t?.name || "", "text", 'maxlength="100"') +
      selectField(
        "storeCat",
        "食物分类",
        Object.entries(E.categories)
          .map(([k, n]) => option(k, n, t?.cat === k))
          .join(""),
      ) +
      costField(
        "storePrice",
        "店铺估价（含配送、包装）",
        data.storePrices[id] ?? "",
        "留空沿用上次实付或分类估价",
      ) +
      weightField("stores", id || "new") +
      button("saveStore" + (id ? " " + id : ""), "保存店铺", "primary wide") +
      (t && E.preset.stores.some((x) => x.id === id)
        ? button("restore store " + id, "恢复此店铺默认设置", "text-btn wide")
        : "") +
      removeCustom("store", id),
    !$("#overlay").hidden,
  );
}
function saveStore(id) {
  const name = $("#storeName").value.trim(),
    cat = $("#storeCat").value,
    w = readWeight(),
    raw = $("#storePrice").value.trim();
  const price = E.money(raw);
  if (!name || w === null || (raw && price === null)) return toast("请检查店名、估价和权重");
  if (E.stores.some((t) => t.id !== id && normalize(t.name) === normalize(name)))
    return toast("已有同名店铺");
  commitSettings(
    (d) => {
      const custom = d.extraStores.find((t) => t.id === id);
      if (custom) {
        Object.assign(custom, { name, cat });
        delete d.storeEdits[id];
      } else if (id) d.storeEdits[id] = { name, cat };
      else {
        id = idFor("customstore_");
        d.extraStores.push({ id, name, cat });
      }
      if (price !== null) d.storePrices[id] = price;
      else delete d.storePrices[id];
      d.weights.stores[id] = w;
    },
    () => place(id),
  );
}
function editCategory(id) {
  sheet(
    id ? "编辑分类" : "新增分类",
    field("categoryName", "分类名称", id ? E.categories[id] : "", "text", 'maxlength="40"') +
      costField("categoryPrice", "单人总到手估价", id ? data.prices[id] : "") +
      weightField("cats", id || "new") +
      button("saveCategory" + (id ? " " + id : ""), "保存分类", "primary wide") +
      (E.preset.categories[id]
        ? button("restore cat " + id, "恢复此分类默认设置", "text-btn wide")
        : "") +
      removeCustom("cat", id),
    !$("#overlay").hidden,
  );
}
function saveCategory(id) {
  const name = $("#categoryName").value.trim(),
    price = E.money($("#categoryPrice").value),
    w = readWeight();
  if (!name || price === null || w === null) return toast("请检查分类名、估价和权重");
  if (Object.entries(E.categories).some(([k, n]) => id !== k && normalize(n) === normalize(name)))
    return toast("已有同名分类");
  commitSettings(
    (d) => {
      if (id) d.catNames[id] = name;
      else {
        id = idFor("customcat_");
        d.extraCats[id] = name;
      }
      d.weights.cats[id] = w;
      d.prices[id] = price;
    },
    () => {
      setLibrary("types");
      toast("分类已保存");
    },
  );
}
function editItem(key, id) {
  const x = (data.items[key] || []).find((i) => i.id === id);
  sheet(
    x ? "编辑菜品" : "添加菜品",
    '<div class="split"><b>' +
      esc(ownerName(key)) +
      "</b>" +
      (x ? starButton("item:" + itemKey(key, id)) : "") +
      "</div>" +
      field("itemName", "菜品名称", x?.name || "", "text", 'maxlength="100"') +
      costField(
        "itemPrice",
        "这份餐的总金额",
        x?.price ?? "",
        key.startsWith("form_") ? "例如 18.5" : "含配送、包装",
      ) +
      tagsField(x?.tags) +
      weightField("items", id ? itemKey(key, id) : "new") +
      switchField("itemEnabled", "参与随机抽取", !x?.disabled) +
      button("saveItem " + key + (id ? " " + id : ""), x ? "保存菜品" : "添加菜品", "primary wide") +
      (x ? button("removeItem " + key + " " + id, "删除菜品", "text-btn red wide") : ""),
    !$("#overlay").hidden,
  );
}
function saveItem(key, id) {
  const name = $("#itemName").value.trim(),
    price = E.money($("#itemPrice").value),
    w = readWeight();
  if (!name || price === null || w === null) return toast("请检查菜名、价格和权重");
  if ((data.items[key] || []).some((x) => x.id !== id && normalize(x.name) === normalize(name)))
    return toast("这里已有同名菜品");
  commitSettings(
    (d) => {
      const items = (d.items[key] ??= []);
      const item = {
        id: id || idFor("dish_"),
        name,
        price,
        tags: readTags(),
        disabled: !$("#itemEnabled").checked,
      };
      const index = items.findIndex((x) => x.id === id);
      if (index === -1) items.push(item);
      else items[index] = item;
      d.weights.items[itemKey(key, item.id)] = w;
    },
    () => {
      place(key);
      toast("菜品已保存");
    },
  );
}
function removeItem(key, id) {
  confirmSheet(
    "删除这个菜品？",
    "已记录的餐食会保留。",
    "deleteItem " + key + " " + id,
    "确认删除",
    true,
  );
}
function deleteItem(key, id) {
  commitSettings(
    (d) => {
      const weight = itemKey(key, id);
      d.items[key] = d.items[key].filter((x) => x.id !== id);
      delete d.weights.items[weight];
      d.favorites = d.favorites.filter((x) => x !== "item:" + weight);
    },
    () => place(key),
  );
}
function batch(key) {
  sheet(
    "批量添加菜品",
    "<b>" +
      esc(ownerName(key)) +
      "</b>" +
      note("每行一个菜名和总价，用空格或逗号分隔。") +
      '<textarea class="field" aria-label="批量菜品" id="batch" rows="7" placeholder="番茄炒蛋饭 15&#10;青椒牛肉饭 19.5"></textarea><div class="note" id="batchStatus" role="status"></div>' +
      button("batchSave " + key, "批量保存", "primary wide"),
    true,
  );
}
function batchSave(key) {
  const { items, invalid } = K.splitBatch($("#batch").value, data.items[key]);
  if (invalid.length || !items.length) {
    $("#batchStatus").textContent = invalid.length
      ? "第 " + invalid.join("、") + " 行格式、金额或重名有误。请修正后再保存。"
      : "请填写菜名和金额";
    return;
  }
  commitSettings(
    (d) => {
      d.items[key] = [...(d.items[key] || []), ...items.map((x) => ({ ...x, id: idFor("dish_") }))];
    },
    () => {
      place(key);
      toast("已添加 " + items.length + " 道菜");
    },
  );
}
function editAddon(id) {
  const a = data.addons.find((x) => x.id === id) || {
    name: "",
    price: "",
    forms: [],
    enabled: true,
    mode: "random",
    probability: 30,
    tags: [],
  };
  sheet(
    id ? "编辑加餐" : "新增加餐",
    field("addonName", "名称", a.name, "text", 'maxlength="40"') +
      costField("addonPrice", "加餐金额", a.price) +
      '<fieldset><legend>适用方式（可多选）</legend><div class="checks">' +
      Object.entries(E.forms)
        .map(
          ([k, n]) =>
            '<label><input type="checkbox" data-addon-form="' +
            k +
            '"' +
            checked(a.forms.includes(k)) +
            ">" +
            esc(n) +
            "</label>",
        )
        .join("") +
      "</div></fieldset>" +
      switchField("addonEnabled", "启用加餐", a.enabled) +
      switchField("addonRandom", "随餐随机加入", a.mode === "random") +
      field(
        "addonProbability",
        "随机加入概率（0–100%）",
        a.probability,
        "text",
        'inputmode="decimal" maxlength="5"',
      ) +
      tagsField(a.tags) +
      button("saveAddon" + (id ? " " + id : ""), "保存加餐", "primary wide") +
      (id === "fruit" ? button("restore addon fruit", "恢复水果默认设置", "text-btn wide") : "") +
      (id ? button("removeAddon " + id, "删除加餐", "text-btn red wide") : ""),
    !$("#overlay").hidden,
  );
}
function saveAddon(id) {
  const name = $("#addonName").value.trim(),
    price = E.money($("#addonPrice").value),
    probability = readWeight("#addonProbability");
  const forms = $$("[data-addon-form]:checked").map((x) => x.dataset.addonForm);
  if (!name || price === null || probability === null || !forms.length)
    return toast("请检查名称、金额、概率和适用方式");
  if (data.addons.some((a) => a.id !== id && normalize(a.name) === normalize(name)))
    return toast("已有同名加餐");
  const a = {
    id: id || idFor("addon_"),
    name,
    price,
    probability,
    enabled: $("#addonEnabled").checked,
    mode: $("#addonRandom").checked ? "random" : "manual",
    tags: readTags(),
    forms,
  };
  commitSettings(
    (d) => {
      const i = d.addons.findIndex((x) => x.id === id);
      if (i >= 0) d.addons[i] = a;
      else d.addons.push(a);
    },
    () => {
      delete s.addonChoices[a.id];
      setLibrary("sides");
      toast("加餐已保存");
    },
  );
}
function restoreEntry(type, id) {
  confirmSheet(
    "恢复此项默认设置？",
    type === "addon"
      ? "恢复为水果，10 元，适用" + nameOf("qiu") + "，随机 30%。"
      : "保留已录入的菜品和历史。",
    "doRestore " + type + " " + id,
    "确认恢复",
  );
}
function doRestoreEntry(type, id) {
  commitSettings(
    (d) => {
      if (type === "form") {
        delete d.formNames[id];
        delete d.weights.forms[id];
        if (E.preset.formPrices[id]) d.formPrices[id] = E.preset.formPrices[id];
        d.hiddenForms = d.hiddenForms.filter((x) => x !== id);
      } else if (type === "cat") {
        delete d.catNames[id];
        delete d.weights.cats[id];
        d.prices[id] = E.preset.base[id];
      } else if (type === "addon") {
        d.addons = d.addons.map((a) => (a.id === id ? K.fruit() : a));
      } else {
        delete d.storeEdits[id];
        delete d.storePrices[id];
        delete d.weights.stores[id];
        d.hiddenStores = d.hiddenStores.filter((x) => x !== id);
      }
    },
    () => {
      if (type === "addon") delete s.addonChoices[id];
      toast("已恢复默认设置");
    },
  );
}
function removeCustom(type, id) {
  const custom =
    type === "form"
      ? data.extraForms.some((f) => f.id === id)
      : type === "store"
        ? data.extraStores.some((t) => t.id === id)
        : Object.hasOwn(data.extraCats, id);
  return custom ? button("removeCustom " + type + " " + id, "删除此项", "text-btn wide red") : "";
}
function removePlace(type, id) {
  if (type === "cat" && E.stores.some((t) => t.cat === id))
    return toast("请先把分类下的店铺移至其他分类");
  if (type === "form" && data.addons.some((a) => a.forms.includes(id)))
    return toast("请先修改关联加餐的适用方式");
  const key = type === "form" ? "form_" + id : id;
  if (data.items[key]?.length) return toast("请先移除这里的菜品，或暂停抽取");
  confirmSheet(
    "删除自建内容？",
    "历史用餐记录仍会保留。",
    "deleteCustom " + type + " " + id,
    "确认删除",
    true,
  );
}
function deleteCustom(type, id) {
  commitSettings(
    (d) => {
      if (type === "cat") {
        for (const t of d.extraStores) if (t.cat === id) t.cat = d.storeEdits[t.id].cat;
        delete d.catNames[id];
        delete d.extraCats[id];
        delete d.prices[id];
        delete d.weights.cats[id];
      } else if (type === "form") {
        delete d.formNames[id];
        delete d.formPrices[id];
        delete d.weights.forms[id];
        delete d.items["form_" + id];
        d.extraForms = d.extraForms.filter((x) => x.id !== id);
        d.hiddenForms = d.hiddenForms.filter((x) => x !== id);
      } else {
        delete d.storeEdits[id];
        delete d.storePrices[id];
        delete d.weights.stores[id];
        delete d.items[id];
        d.extraStores = d.extraStores.filter((x) => x.id !== id);
        d.hiddenStores = d.hiddenStores.filter((x) => x !== id);
      }
      d.favorites = d.favorites.filter((x) => x !== type + ":" + id);
    },
    () => toast("已删除"),
  );
}
Object.assign(actions, {
  library: setLibrary,
  clearCatalog: () => {
    s.catalogSearch = "";
    render();
  },
  place,
  pause: pausePlace,
  editForm,
  saveForm: saveFormEdit,
  add: addContent,
  pickPlace,
  store: editStore,
  saveStore,
  category: editCategory,
  saveCategory,
  editItem,
  saveItem,
  removeItem,
  deleteItem,
  batch,
  batchSave,
  addon: editAddon,
  saveAddon,
  removeAddon: (id) =>
    confirmSheet("删除加餐？", "历史用餐记录会保留。", "deleteAddon " + id, "确认删除", true),
  deleteAddon: (id) => commitSettings((d) => (d.addons = d.addons.filter((a) => a.id !== id))),
  restore: restoreEntry,
  doRestore: doRestoreEntry,
  removeCustom: removePlace,
  deleteCustom,
});
