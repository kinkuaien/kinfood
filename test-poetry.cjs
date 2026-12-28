const assert = require("node:assert/strict"),
  P = require("./web/poetry");
const first = P.current(null, "2026-10-24", false, () => 0);
assert.equal(
  P.current(first, "2026-10-24", false, () => 0.9),
  first,
);
const next = P.current(first, "2026-10-25", false, () => 0);
assert.notEqual(next.id, first.id);
assert.equal(next.date, "2026-10-25");
const manual = P.current(first, "2026-10-24", true, () => 0);
assert.notEqual(manual.id, first.id);
assert.equal(P.current(JSON.parse(JSON.stringify(manual)), "2026-10-24").id, manual.id);
const repaired = P.current({ date: "2026-10-24", id: "invalid" }, "2026-10-24");
assert(P.poems.some((p) => p.id === repaired.id));
assert.equal(P.dateKey(new Date(2026, 9, 24, 23, 59)), "2026-10-24");
assert.equal(P.dateKey(new Date(2026, 9, 25, 0, 0)), "2026-10-25");
assert.equal(new Set(P.poems.map((p) => p.id)).size, P.poems.length);
assert(P.poems.every((p) => p.text && p.author && p.title && p.dynasty));
console.log("PASS 同日稳定、跨日更新、手动不重复、重启保留、损坏状态回退、本地日期边界、诗词信息完整");
