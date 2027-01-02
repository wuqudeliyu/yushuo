import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import {
  endpoint,
  recognize,
  commitReview,
  emptyReview,
  resize,
  type Transport,
} from "../src/ai/data";
import { casesJson, sampleCases } from "../src/cases/data";
import { validateCasesStore } from "../src/core";

const config = {
  key: randomUUID(),
  model: "example",
  base: "https://example.org/v1",
};
const packet = { kind: "text" as const, data: "合成的测试内容" };
test("仅允许 HTTPS 或精确回环，拒绝用户信息、查询参数、伪造回环", () => {
  assert.equal(endpoint(config.base), config.base + "/chat/completions");
  assert.equal(
    endpoint("http://[::1]:8000"),
    "http://[::1]:8000/chat/completions",
  );
  for (const base of [
    "http://localhost.example.org",
    "http://127.0.0.1@example.org",
    "http://192.168.1.2",
    "https://example.org/?key=x",
    "file:///bad",
    "https://u:p@example.org",
    "http://localhost\\@a.com",
  ])
    assert.throws(() => endpoint(base));
});
test("模拟成功，授权头隔离，未确认或取消均不写库，确认后仅保存勾选期限", async () => {
  const original = sampleCases(),
    before = casesJson(original);
  const mock: Transport = async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer " + config.key);
    assert.equal(options.redirect, "error");
    assert.ok(!url.includes(config.key) && !options.body.includes(config.key));
    return JSON.stringify({
      title: "示例项目",
      client: "示例方",
      amount: 10.15,
      caseType: "civil",
      stage: "first_file",
      deadlines: [
        { title: "待复核", date: "2027-01-01" },
        { title: "不纳入", date: "2027-02-01" },
      ],
    });
  };
  const review = await recognize(config, packet, mock);
  assert.ok(!review.failed);
  assert.equal(commitReview(original, null, randomUUID), original);
  assert.equal(casesJson(original), before);
  review.dates[0].checked = true;
  const next = commitReview(original, review, randomUUID);
  assert.ok(validateCasesStore(next));
  assert.equal(next.deadlines.length, original.deadlines.length + 1);
  assert.equal(next.payments.length, original.payments.length);
  assert.ok(!casesJson(next).includes(config.key));
});
test("网络失败、回显密钥、伪造结构均安全转手工录入", async () => {
  const previous = console.log,
    records: unknown[] = [];
  console.log = (...args) => {
    records.push(args);
  };
  try {
    for (const mock of [
      async () => {
        throw new Error(config.key);
      },
      async () => JSON.stringify({ title: config.key }),
      async () => "{}",
    ]) {
      const draft = await recognize(config, packet, mock);
      assert.ok(draft.failed);
      draft.fields.title = "测试手工录入";
      const result = commitReview(sampleCases(), draft, randomUUID);
      assert.ok(!JSON.stringify([draft, result, records]).includes(config.key));
    }
  } finally {
    console.log = previous;
  }
});
test("最长边约束且不放大小图，未填标题不能归档", () => {
  assert.deepEqual(resize(3000, 4000), { height: 1600 });
  assert.deepEqual(resize(2000, 1700), { width: 1600 });
  assert.deepEqual(resize(800, 600), null);
  assert.throws(() => commitReview(sampleCases(), emptyReview(), randomUUID));
});
