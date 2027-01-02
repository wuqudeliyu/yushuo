import {
  cents,
  check,
  distance,
  fixed,
  roundDiv,
  validDate,
  yuan,
  type Rate,
} from "./model";
import { parseRates, validRates } from "./store";

// 中国银行历史报价。只在两档中至少一档变化时记录节点。
const quotes: [string, number, number][] = [
  ["2019-08-20", 4.25, 4.85],
  ["2019-09-20", 4.2, 4.85],
  ["2019-11-20", 4.15, 4.8],
  ["2020-02-20", 4.05, 4.75],
  ["2020-04-20", 3.85, 4.65],
  ["2021-12-20", 3.8, 4.65],
  ["2022-01-20", 3.7, 4.6],
  ["2022-05-20", 3.7, 4.45],
  ["2022-08-22", 3.65, 4.3],
  ["2023-06-20", 3.55, 4.2],
  ["2023-08-21", 3.45, 4.2],
  ["2024-02-20", 3.45, 3.95],
  ["2024-07-22", 3.35, 3.85],
  ["2024-10-21", 3.1, 3.6],
  ["2025-05-20", 3, 3.5],
];
export const LPR_HISTORY: Rate[] = quotes.map(([date, lpr1y, lpr5y]) => ({
  date,
  lpr1y,
  lpr5y,
}));
type Amount = number | string;
export type Loan = {
  principal: Amount;
  startDate: string;
  endDate: string;
  tenor?: "1y" | "5y";
  multiplier?: Amount;
  bpOffset?: Amount;
  dayCount?: 360 | 365;
  customRates?: Rate[] | string;
  payments?: { date: string; amount: Amount }[];
};
export function calcLprSegments({
  principal,
  startDate,
  endDate,
  tenor = "1y",
  multiplier = 1,
  bpOffset = 0,
  dayCount = 365,
  customRates = [],
  payments = [],
}: Loan) {
  check(
    validDate(startDate) &&
      startDate >= "2019-08-20" &&
      validDate(endDate) &&
      endDate > startDate,
    "起日不得早于 2019-08-20，止日须在起日之后",
  );
  check(
    [360, 365].includes(dayCount) && ["1y", "5y"].includes(tenor),
    "年天数或期限无效",
  );
  const factor = fixed(multiplier, 4),
    adjustment = fixed(bpOffset, 4) * 100n;
  check(factor > 0n && factor <= 10000000n, "倍数须大于 0 且不超过 1000");
  let balance = cents(principal),
    sum = 0n;
  check(balance > 0n, "请输入正数本金");
  const extra =
    typeof customRates === "string" ? parseRates(customRates) : customRates;
  check(validRates(extra), "自定义报价无效");
  const changes = new Map<string, number>();
  const repayments = new Map<string, bigint>();
  const key = tenor === "1y" ? "lpr1y" : "lpr5y";
  let last: number | undefined;
  for (const r of [...LPR_HISTORY, ...extra].sort((a, b) =>
    a.date.localeCompare(b.date),
  )) {
    if (r.date >= endDate) break;
    if (r[key] !== last)
      changes.set(r.date < startDate ? startDate : r.date, r[key]);
    last = r[key];
  }
  for (const p of payments) {
    check(
      validDate(p.date) && p.date >= startDate && p.date < endDate,
      "还款日超出计息区间",
    );
    const value = cents(p.amount);
    check(value > 0n, "还款须大于零");
    repayments.set(p.date, (repayments.get(p.date) ?? 0n) + value);
  }
  const points = Array.from(
    new Set([...changes.keys(), ...repayments.keys(), endDate]),
  ).sort();
  let baseRate = changes.get(startDate)!;
  const segments = points.slice(0, -1).map((from, i) => {
    const to = points[i + 1],
      days = distance(from, to);
    balance -= repayments.get(from) ?? 0n;
    check(balance >= 0n, "累计还款超过本金");
    baseRate = changes.get(from) ?? baseRate;
    // 基准百分数与倍数各保留四位，基点转换后与乘积统一至八位。
    const rate = fixed(baseRate, 4) * factor + adjustment;
    check(rate >= 0n && rate <= 10000000000000n, "执行利率超出范围");
    const interest = roundDiv(
      balance * BigInt(days) * rate,
      10000000000n * BigInt(dayCount),
    );
    sum += interest;
    check(sum <= 9000000000000000n, "累计利息超过显示精度");
    return {
      from,
      to,
      days,
      principal: yuan(balance),
      baseRate,
      appliedRate: Number(rate) / 1e8,
      interest: yuan(interest),
    };
  });
  return {
    segments,
    totalDays: distance(startDate, endDate),
    remainingPrincipal: yuan(balance),
    totalInterest: yuan(sum),
  };
}
export function formatLprCsv(result: ReturnType<typeof calcLprSegments>) {
  const lines = [
    [
      "起日",
      "止日（不含）",
      "天数",
      "本金",
      "基准年利率%",
      "执行年利率%",
      "利息",
    ],
    ...result.segments.map((s) => [
      s.from,
      s.to,
      s.days,
      s.principal.toFixed(2),
      s.baseRate,
      s.appliedRate,
      s.interest.toFixed(2),
    ]),
    [
      "合计",
      "",
      result.totalDays,
      result.remainingPrincipal.toFixed(2),
      "",
      "",
      result.totalInterest.toFixed(2),
    ],
  ];
  return lines.map((row) => row.join(",")).join("\r\n");
}

type FeeInput = {
  amount: Amount;
  caseCategory?: string;
  isSimpleProcedure?: boolean;
  isWithdrawn?: boolean;
  isCounterclaim?: boolean;
  isAppeal?: boolean;
  includePreservation?: boolean;
  preservationAmount?: Amount;
  includeExecution?: boolean;
  executionAmount?: Amount;
};
type Tier = {
  label: string;
  from: number;
  to: number | null;
  amount: number;
  rate: number | null;
  fee: number;
};
export function calcCourtFee(input: FeeInput) {
  const {
    amount,
    caseCategory = "property",
    isSimpleProcedure,
    isWithdrawn,
    isCounterclaim,
    isAppeal,
    includePreservation,
    preservationAmount = amount,
    includeExecution,
    executionAmount = amount,
  } = input;
  check(caseCategory === "property", "仅支持财产案件");
  const notes = [
    "按《诉讼费用交纳办法》第 13–18 条估算，分档明细为减半及封顶前金额，以法院通知为准。",
  ];
  const details: Tier[] = [];
  // 所有档按万分之一分累计，最后统一减半、舍入。
  function fee(
    label: string,
    value: Amount,
    flat: number,
    limits: number[],
    bp: number[],
    half = false,
  ) {
    const money = cents(value);
    let lower = 0n,
      raw = 0n;
    for (const [i, upper] of [...limits, null].entries()) {
      const ceiling = upper === null ? money : cents(upper);
      const part = (money < ceiling ? money : ceiling) - lower;
      const charge = i === 0 ? cents(flat) * 10000n : part * BigInt(bp[i - 1]);
      raw += charge;
      details.push({
        label,
        from: yuan(lower),
        to: upper,
        amount: yuan(part),
        rate: i === 0 ? null : bp[i - 1] / 100,
        fee: yuan(roundDiv(charge, 10000n)),
      });
      if (ceiling >= money) break;
      lower = ceiling;
    }
    return roundDiv(raw, half ? 20000n : 10000n);
  }
  const conditions = [isSimpleProcedure, isWithdrawn, isCounterclaim].filter(
    Boolean,
  ).length;
  const accepted = fee(
    "受理",
    amount,
    50,
    [1e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7],
    [250, 200, 150, 100, 90, 80, 70, 60, 50],
    conditions > 0,
  );
  if (conditions) notes.push("只减半受理费。");
  if (conditions > 1) notes.push("减半条件重叠，仅减一次，请律师复核。");
  if (isCounterclaim) notes.push("反诉减半须经法院决定合并审理。");
  if (isAppeal) notes.push("上诉按不服一审判决部分的请求金额计算。");
  let preserved = 0n,
    executed = 0n;
  if (includePreservation) {
    preserved = fee("保全", preservationAmount, 30, [1000, 1e5], [100, 50]);
    if (preserved > 500000n) preserved = 500000n;
    notes.push("保全费按实际保全数额计算，最高 5000 元。");
  }
  if (includeExecution) {
    if (cents(executionAmount) === 0n)
      notes.push("无执行金额时为 50–500 元，未计入合计。");
    else
      executed = fee(
        "执行",
        executionAmount,
        50,
        [1e4, 5e5, 5e6, 1e7],
        [150, 100, 50, 10],
      );
  }
  return {
    acceptanceFee: yuan(accepted),
    preservationFee: yuan(preserved),
    executionFee: yuan(executed),
    total: yuan(accepted + preserved + executed),
    details,
    notes,
  };
}
