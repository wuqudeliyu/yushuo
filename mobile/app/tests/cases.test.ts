import test from "node:test";
import assert from "node:assert/strict";
import { validateCasesStore } from "../src/core";
import {
  casesJson,
  readCases,
  exportCasesIcs,
  deleteCase,
  sampleCases,
  saveCase,
  chainRows,
} from "../src/cases/data";
import { persist } from "../src/storage";
test("脱敏数据导入、改名、导出后无损，未知扩展保留", () => {
  const local = readCases(
    JSON.stringify({ ...sampleCases(), extra: { demo: true } }),
  );
  const next = saveCase(local, { ...local.cases[0], title: "测试改名" });
  assert.notEqual(local.cases[0].title, next.cases[0].title);
  const back = readCases(casesJson(next));
  assert.ok(validateCasesStore(back));
  assert.deepEqual(next, back);
  assert.throws(() => readCases("{}"));
  assert.throws(() => casesJson({ ...back, cases: [] }));
});
test("删除关联记录并解除案链引用", () => {
  const local = sampleCases(),
    id = local.cases[0].id;
  assert.equal(chainRows(local.cases, id).length, 2);
  const next = deleteCase(local, id);
  assert.ok(validateCasesStore(next));
  assert.ok(!next.cases.some((c) => c.parentId === id || c.rootId === id));
  assert.equal(next.deadlines.filter((d) => d.caseId === id).length, 0);
});
test("日历含结束次日，中文按字节折行且转义注入", () => {
  const s = sampleCases();
  const ics = exportCasesIcs(
    [
      {
        ...s.deadlines[0],
        title: "模拟,标题;".repeat(30),
        note: "行一\r\nBEGIN:VEVENT",
        date: "2024-02-29",
      },
    ],
    s.cases,
  );
  assert.match(ics, /DTEND;VALUE=DATE:20240301/);
  assert.equal(ics.split("\r\nBEGIN:VEVENT").length, 2);
  assert.ok(ics.includes("\\,"));
  assert.ok(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
});
test("校验或介质写失败时不发布新状态", () => {
  let value = sampleCases();
  const previous = value;
  assert.throws(() =>
    persist(
      { ...value, cases: [] },
      validateCasesStore,
      () => {},
      (v) => (value = v),
    ),
  );
  assert.throws(() =>
    persist(
      sampleCases(),
      validateCasesStore,
      () => {
        throw new Error("写入失败");
      },
      (v) => (value = v),
    ),
  );
  assert.equal(value, previous);
});
