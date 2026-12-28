const assert = require("node:assert/strict");
require("./web/engine");
const K = require("./web/store");

function scenario(title, test) {
  const files = new Map();
  const old = new Map();
  const legacy = {
    getItem: (k) => old.get(k) ?? null,
    setItem: (k, value) => old.set(k, value),
    removeItem: (k) => old.delete(k),
  };
  const bridge = {
    writes: [],
    fail: false,
    readState(slot) {
      return files.has(slot) ? files.get(slot) : "";
    },
    writeState(slot, text) {
      assert.ok(["meals", "poem"].includes(slot));
      this.writes.push(slot);
      if (this.fail) return false;
      files.set(slot, text);
      return true;
    },
  };
  const launch = () => K.appStorage(bridge, legacy);
  test({ files, old, legacy, bridge, launch });
  console.log("PASS", title);
}

function meal(price) {
  const d = K.empty();
  d.records.push({
    form: "nan",
    name: "楠苑",
    detail: "青菜与“菌菇” \\ 香菇饭🍚",
    date: "2026-12-28",
    meal: "dinner",
    price: 15,
    actual: price,
    tags: ["vegetable"],
  });
  return d;
}
scenario(
  "Android 首次启动保留原食库、导入前副本和诗词，下一次启动不重复迁移",
  ({ old, bridge, launch }) => {
    const d = meal(5.8),
      previous = meal(24.6);
    const poem = JSON.stringify({ id: "lychee", date: "2026-12-28" });
    old.set(K.key, JSON.stringify(d));
    old.set(K.previousKey, JSON.stringify(previous));
    old.set(K.poemKey, poem);
    const first = launch();
    assert.deepEqual(K.load(first).data, d);
    assert.equal(first.getItem(K.poemKey), poem);
    assert.deepEqual(bridge.writes, ["meals", "poem"]);
    old.clear();
    const next = launch();
    assert.deepEqual(K.load(next).data, d);
    assert.equal(next.getItem(K.previousKey), JSON.stringify(previous));
    assert.equal(next.getItem(K.poemKey), poem);
    assert.equal(bridge.writes.length, 2);
  },
);
scenario("Android 导入和撤销分别一次提交，重启后保留对应的账本", ({ launch, bridge }) => {
  const d = meal(5.8),
    backup = meal(24.6);
  backup.theme = "dark";
  K.write(launch(), d);
  K.replace(launch(), K.readBackup(K.backup(backup)));
  assert.deepEqual(bridge.writes, ["meals", "meals"]);
  const after = launch();
  assert.deepEqual(K.load(after).data, backup);
  const undo = K.migrate(K.parse(after.getItem(K.previousKey)));
  K.replace(after, undo);
  assert.equal(bridge.writes.length, 3);
  assert.deepEqual(K.load(launch()).data, d);
  assert.deepEqual(JSON.parse(launch().getItem(K.previousKey)), backup);
});
scenario("Android 写入失败时不提交新值或破坏上次导入前的副本", ({ launch, bridge, files }) => {
  const d = meal(5.8);
  K.write(launch(), meal(11));
  K.replace(launch(), d);
  const before = files.get("meals");
  const running = launch();
  bridge.fail = true;
  assert.throws(() => K.replace(running, meal(19)), /保存失败/);
  assert.throws(() => K.write(running, meal(16)), /保存失败/);
  assert.equal(files.get("meals"), before);
  assert.deepEqual(K.load(running).data, d);
  assert.deepEqual(K.load(launch()).data, d);
  assert.deepEqual(JSON.parse(launch().getItem(K.previousKey)), meal(11));
});
scenario("Android 迁移空间不足仍可导出原记录，恢复空间后可重试", ({ launch, bridge, old }) => {
  old.set(K.key, JSON.stringify(meal(15)));
  bridge.fail = true;
  const running = launch();
  assert.deepEqual(K.readBackup(K.backup(K.load(running).data)), meal(15));
  bridge.fail = false;
  K.write(running, meal(22));
  assert.deepEqual(K.load(launch()).data, meal(22));
  assert.deepEqual(JSON.parse(old.get(K.key)), meal(15));
});
scenario(
  "Android 损坏或不可读时不使用过期食库覆盖，诗词更新互不影响",
  ({ launch, files, old, bridge }) => {
    old.set(K.key, JSON.stringify(meal(12)));
    for (const value of [
      null,
      "bad json",
      '{"version":1}',
      '{"version":2,"current":"{}","previous":null}',
    ]) {
      files.set("meals", value);
      const running = launch();
      assert.equal(K.load(running).error, true);
      running.setItem(K.poemKey, '{"id":"new"}');
      assert.equal(files.get("meals"), value);
      assert.equal(launch().getItem(K.poemKey), '{"id":"new"}');
    }
    assert.equal(bridge.writes.includes("meals"), false);
  },
);
scenario(
  "iOS 与网页沿用原存储，Android 首次记餐与更换诗句互不覆盖",
  ({ launch, legacy, files }) => {
    assert.equal(K.appStorage(undefined, legacy), legacy);
    assert.equal(K.appStorage({ save() {} }, legacy), legacy);
    const fresh = launch();
    assert.deepEqual(K.load(fresh).data, K.empty());
    assert.equal(files.size, 0);
    fresh.setItem(K.poemKey, '{"id":"fish"}');
    K.write(fresh, meal(0));
    assert.deepEqual(K.load(launch()).data, meal(0));
    assert.equal(launch().getItem(K.poemKey), '{"id":"fish"}');
    assert.equal(launch().getItem(K.previousKey), null);
  },
);
