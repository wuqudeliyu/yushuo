export const CASE_TYPES = {
  civil: "民事",
  criminal: "刑事",
  administrative: "行政",
  labor: "劳动",
  intl: "涉外",
  special: "专项",
  advisor: "法律顾问",
};
export const CASE_STAGES = [
  ["mediation", "诉前调解", "诉前"],
  ["preserve", "诉前保全", "诉前"],
  ["first_file", "一审立案", "一审"],
  ["first_trial", "一审审理", "一审"],
  ["first_judgment", "一审宣判", "一审"],
  ["appeal_file", "二审立案", "二审"],
  ["appeal_trial", "二审审理", "二审"],
  ["appeal_judgment", "二审裁判", "二审"],
  ["retrial_apply", "再审申请", "再审"],
  ["retrial", "再审审理", "再审"],
  ["protest", "申诉/抗诉", "监督"],
  ["enforce_file", "执行立案", "执行"],
  ["enforce", "执行中", "执行"],
  ["suspended", "终结本次执行", "执行"],
  ["terminated", "执行终结", "执行"],
  ["bankruptcy", "破产债权申报", "破产"],
  ["investigation", "侦查", "刑事"],
  ["prosecution", "审查起诉", "刑事"],
  ["criminal_trial", "刑事审判", "刑事"],
].map(([id, label, category]) => ({ id, label, category }));
export const paymentLabels = {
  receivable: "应收",
  received: "实收",
  refund: "退款",
  invoice: "开票",
};
type Note = { id: string; note?: string | null };
export type CaseRecord = Note & {
  title: string;
  caseNo?: string | null;
  court?: string | null;
  client?: string | null;
  caseType?: string | null;
  stage?: string | null;
  rootId?: string | null;
  parentId?: string | null;
  closed?: boolean;
  account?: string | null;
  session?: string | null;
};
export type Deadline = Note & {
  caseId: string;
  title: string;
  date: string;
  done?: boolean;
  synced?: string[];
};
export type Payment = Note & {
  caseId: string;
  type: keyof typeof paymentLabels;
  amount: number;
  date?: string | null;
  dueDate?: string | null;
};
export type ArchiveDoc = Note & {
  caseId: string;
  title: string;
  pages: number;
  category?: string | null;
};
export type Rate = { date: string; lpr1y: number; lpr5y: number };
export interface CasesStore {
  app: "yushuo-cases-1";
  version: 1;
  cases: CaseRecord[];
  deadlines: Deadline[];
  payments: Payment[];
  archiveDocs: ArchiveDoc[];
  customLprRates: Rate[];
  [extra: string]: unknown;
}
export const createEmptyStore = (): CasesStore => ({
  app: "yushuo-cases-1",
  version: 1,
  cases: [],
  deadlines: [],
  payments: [],
  archiveDocs: [],
  customLprRates: [],
});

export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
export function validDate(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}
export const distance = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / 86400000;
export function fixed(value: number | string, digits = 2) {
  const s = String(value);
  check(s.length <= 32 && /^-?\d+(\.\d+)?$/.test(s), "请填写有效数值");
  const [int, frac = ""] = s.replace(/^-/, "").split(".");
  check(frac.length <= digits, "小数位数不能超过 " + digits);
  return (
    BigInt(int + frac.padEnd(digits, "0")) * (s.startsWith("-") ? -1n : 1n)
  );
}
export function cents(value: number | string) {
  const n = fixed(value);
  check(n >= 0n && n <= 900000000000000n, "金额须在 0 至 9 万亿元之间");
  return n;
}
export const yuan = (v: bigint) => Number(v) / 100;
export const roundDiv = (n: bigint, d: bigint) => (n + d / 2n) / d;
