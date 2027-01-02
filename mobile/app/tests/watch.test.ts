import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyWatch,
  sampleSync,
  groupSummaries,
  mergeSync,
  parseSync,
  move,
  clearGroup,
  toSync,
  isWatch,
} from "../src/watch/data";
import { replaceTask } from "../src/calendar/data";

test("分组、降序、拖动、折叠和仅清空一组在序列化后保留", () => {
  const local = mergeSync(
    emptyWatch(),
    parseSync(JSON.stringify(sampleSync())),
  );
  const groups = groupSummaries(local);
  assert.equal(groups[0].id, "sample-a");
  assert.ok(groups[0].rows[0].createdAt > groups[0].rows[1].createdAt);
  const order = move(
    groups.map((g) => g.id),
    0,
    2,
  );
  const saved = JSON.parse(
    JSON.stringify(
      clearGroup({ ...local, order, collapsed: ["sample-b"] }, "sample-a"),
    ),
  );
  assert.ok(isWatch(saved));
  assert.equal(groupSummaries(saved)[0].id, "sample-b");
  assert.equal(saved.summaries.length, local.summaries.length - 2);
  assert.ok(saved.collapsed.includes("sample-b"));
  assert.equal(local.summaries.length, 4);
});
test("拒绝签名或格式错、重复项、断链和非法提醒", () => {
  const s = sampleSync();
  for (const x of [
    { app: "x" },
    { version: 2 },
    { watchedChats: [] },
    { todos: [s.todos[0], s.todos[0]] },
    { events: [{ ...s.events[0], date: "2027-02-30" }] },
    { todos: [{ ...s.todos[0], reminderId: "foreign" }] },
  ])
    assert.throws(() => parseSync(JSON.stringify({ ...s, ...x })));
});
test("日历更新不丢记录数据，导出剥离本机提醒与排序", () => {
  const s = mergeSync(emptyWatch(), sampleSync());
  const next = replaceTask(s, {
    ...s.todos[0],
    done: true,
    reminderId: "private",
  });
  assert.ok(isWatch(next));
  const pkg = toSync(next);
  assert.ok(pkg.todos[0].done);
  assert.ok(!JSON.stringify(pkg).includes("private"));
  assert.equal(pkg.summaries.length, 4);
  assert.equal(mergeSync(next, sampleSync()).todos.length, s.todos.length);
});
