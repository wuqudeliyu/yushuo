import test from "node:test";
import assert from "node:assert/strict";
import {
  CASE_TYPES,
  CASE_STAGES,
  LPR_HISTORY,
  calcCourtFee,
  calcLprSegments,
  formatLprCsv,
  buildCaseChains,
  summarizePayments,
  summarizeDeadlines,
  validateCasesStore,
  mergeCasesStore,
  createEmptyStore,
  parseRates,
  type CasesStore,
} from "../src/core";

test("枚举与报价节点符合桌面契约", () => {
  assert.equal(Object.keys(CASE_TYPES).length, 7);
  assert.equal(new Set(CASE_STAGES.map((s) => s.id)).size, 19);
  assert.equal(LPR_HISTORY.length, 15);
  assert.deepEqual(LPR_HISTORY.at(-1), {
    date: "2025-05-20",
    lpr1y: 3,
    lpr5y: 3.5,
  });
});
for (const [amount, fee] of [
  [0, 50],
  [10000, 50],
  [100000, 2300],
  [200000, 4300],
  [500000, 8800],
  [1e6, 13800],
  [2e6, 22800],
  [5e6, 46800],
  [1e7, 81800],
  [2e7, 141800],
  [21e6, 146800],
]) {
  test("分档受理费 " + amount, () =>
    assert.equal(calcCourtFee({ amount }).acceptanceFee, fee),
  );
}
test("重叠仅减一次，执行费与保全费不减", () => {
  const fee = calcCourtFee({
    amount: 10000,
    isSimpleProcedure: true,
    isWithdrawn: true,
    isCounterclaim: true,
    includeExecution: true,
    executionAmount: 11e6,
    includePreservation: true,
    preservationAmount: 1e6,
  });
  assert.equal(fee.total, 25 + 78400 + 5000);
  assert.equal(fee.acceptanceFee, 25);
  assert.ok(fee.notes.join().includes("复核"));
});
test("执行和保全边界，无金额提示区间", () => {
  assert.match(
    calcCourtFee({ amount: 0, includeExecution: true }).notes.join(),
    /50.*500/,
  );
  for (const [amount, fee] of [
    [1, 50],
    [10000, 50],
    [500000, 7400],
    [5e6, 52400],
    [1e7, 77400],
    [11e6, 78400],
  ])
    assert.equal(
      calcCourtFee({ amount, includeExecution: true }).executionFee,
      fee,
    );
  for (const [amount, fee] of [
    [0, 30],
    [1000, 30],
    [100000, 1020],
    [1e6, 5000],
  ])
    assert.equal(
      calcCourtFee({ amount, includePreservation: true }).preservationFee,
      fee,
    );
  assert.throws(() => calcCourtFee({ amount: 100, caseCategory: "criminal" }));
});
const loan = {
  principal: 36500,
  startDate: "2025-05-19",
  endDate: "2025-05-23",
};
test("分段跨节点，还款当日先扣，同日累加，含起不含止", () => {
  const result = calcLprSegments({
    ...loan,
    payments: [
      { date: "2025-05-21", amount: 10000 },
      { date: "2025-05-21", amount: 8250 },
    ],
  });
  assert.deepEqual(
    result.segments.map((s) => [s.days, s.interest]),
    [
      [1, 3.1],
      [1, 3],
      [2, 3],
    ],
  );
  assert.equal(result.totalInterest, 9.1);
  assert.equal(result.remainingPrincipal, 18250);
  assert.ok(formatLprCsv(result).endsWith("合计,,4,18250.00,,,9.10"));
});
test("5年期、倍数、负基点、360天与自定义报价", () => {
  const customRates = parseRates(
    '[{"date":"2025-05-21","lpr1y":3,"lpr5y":3.6}]',
  );
  const result = calcLprSegments({
    ...loan,
    principal: "36000",
    startDate: "2025-05-20",
    multiplier: "1.5",
    bpOffset: -25,
    tenor: "5y",
    dayCount: 360,
    customRates,
  });
  assert.equal(result.totalInterest, 15.3);
  assert.equal(result.segments[1].appliedRate, 5.15);
  assert.throws(() =>
    parseRates(JSON.stringify([...customRates, ...customRates])),
  );
});
test("未变的同档报价不切段，闰日与恰好半分", () => {
  const r = calcLprSegments({
    ...loan,
    startDate: "2024-02-19",
    endDate: "2024-03-01",
  });
  assert.equal(r.segments.length, 1);
  assert.equal(r.totalDays, 11);
  assert.equal(
    calcLprSegments({
      ...loan,
      startDate: "2025-05-22",
      principal: 60,
      dayCount: 360,
    }).totalInterest,
    0.01,
  );
});
test("非法输入不参与计算", () => {
  for (const diff of [
    { principal: -1 },
    { principal: "10.011" },
    { principal: 9e12 + 1 },
    { principal: 0 },
    { startDate: "2025-02-29" },
    { startDate: "2019-08-19" },
    { endDate: loan.startDate },
    { multiplier: 0 },
    { bpOffset: -400 },
    { payments: [{ date: loan.endDate, amount: 1 }] },
    { payments: [{ date: loan.startDate, amount: 36501 }] },
  ])
    assert.throws(() => calcLprSegments({ ...loan, ...diff }));
});
test("防止回环丢失节点，缺失父节点回退至根案", () => {
  const records = ["a", "b", "c", "d", "e", "f"].map((id, i) => ({
    id,
    title: id,
    parentId: ["b", "a", "z", null, "missing", "f"][i],
    rootId: i === 4 ? "d" : null,
  }));
  const { roots, orphans } = buildCaseChains(records);
  assert.equal(roots[0].children[0].id, "e");
  assert.equal(orphans.length, 3);
  assert.doesNotThrow(() => JSON.stringify([roots, orphans]));
});
test("按本地日历日期分桶，完成优先", () => {
  const groups = summarizeDeadlines(
    [9, 0, -1, 3, 4, 7, -5].map((n, i) => ({
      caseId: "a",
      id: String(i),
      date: "2025-05-" + String(n + 15),
      title: "示例",
      done: i === 6,
    })),
    "2025-05-15",
  );
  assert.deepEqual(
    Object.values(groups).map((g) => g.length),
    [1, 2, 2, 1, 1],
  );
});
test("先到期先冲抵，退款扣除，发票不抵应收，跨案不冲抵", () => {
  const s = summarizePayments(
    [
      {
        caseId: "a",
        id: "1",
        type: "receivable",
        dueDate: "2025-01-03",
        amount: 60,
      },
      {
        caseId: "a",
        id: "2",
        type: "receivable",
        dueDate: "2025-01-02",
        amount: 40,
      },
      { caseId: "a", id: "3", type: "received", amount: 70.01 },
      { caseId: "a", id: "4", type: "refund", amount: 10.02 },
      { caseId: "a", id: "5", type: "invoice", amount: 30 },
      { caseId: "b", id: "6", type: "received", amount: 200 },
    ],
    "2025-01-04",
  );
  assert.deepEqual(s.overdueIds, ["1"]);
  assert.equal(s.byCase.a.received, 59.99);
  assert.equal(s.overdue, 40.01);
  assert.equal(s.outstanding, 40.01);
});
const a = { id: "a", title: "测试卷", closed: false };
const sample: CasesStore = {
  ...createEmptyStore(),
  cases: [a],
  payments: [{ caseId: "a", type: "received", amount: 12.34, id: "p" }],
};
test("防污染、深度和非普通对象", () => {
  for (const k of ["__proto__", "constructor", "prototype"])
    assert.equal(
      validateCasesStore({
        ...sample,
        x: JSON.parse('{"' + k + '":{"poison":1}}'),
      }),
      false,
    );
  let deep: unknown = 0;
  for (let i = 0; i < 31; i++) deep = [deep];
  assert.equal(validateCasesStore({ ...sample, deep }), false);
  assert.equal(
    validateCasesStore({ ...sample, x: Object.create({ hidden: "x" }) }),
    false,
  );
});
test("检查表结构、枚举、主键、外键、页数、日期、金额与利率", () => {
  assert.ok(validateCasesStore(sample));
  const p = sample.payments[0];
  for (const change of [
    { version: 2 },
    { app: "?" },
    { archiveDocs: undefined },
    { cases: [a, a] },
    { cases: [{ ...a, id: "a\n" }] },
    { cases: [{ ...a, caseType: "toString" }] },
    { cases: [{ ...a, stage: "no" }] },
    { payments: [{ ...p, caseId: "b" }] },
    ...[0, -1, Infinity, 9e12 + 0.01, 1.001, "1"].map((amount) => ({
      payments: [{ ...p, amount }],
    })),
    { deadlines: [{ ...a, caseId: "a", date: "2025-02-29" }] },
    { archiveDocs: [{ ...a, caseId: "a", pages: 1000001 }] },
    { customLprRates: [{ date: "2025-05-20", lpr1y: 3, lpr5y: 4 }] },
  ])
    assert.equal(validateCasesStore({ ...sample, ...change }), false);
});
test("合并只补缺，保留 false、扩展字段和原始输入", () => {
  const b = { ...a, title: "外来", court: "示例机构", closed: true };
  const result = mergeCasesStore(
    { ...sample, vendor: { tag: 1 } },
    { ...sample, cases: [b, { id: "b", title: "另案" }] },
  );
  assert.deepEqual(result.cases[0], { ...a, court: b.court });
  assert.equal(result.cases.length, 2);
  assert.equal(result.payments.length, 1);
  assert.ok("vendor" in result);
  result.payments[0].amount = 1;
  assert.equal(sample.payments[0].amount, 12.34);
  assert.throws(() => mergeCasesStore(sample, { ...sample, cases: [] }));
});
