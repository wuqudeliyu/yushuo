import {
  CASE_STAGES,
  CASE_TYPES,
  cents,
  check,
  fixed,
  paymentLabels,
  validDate,
  type CasesStore,
  type Rate,
} from "./model";

export function object(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}
export function safeJson(v: unknown, depth = 0): boolean {
  if (depth > 30) return false;
  if (
    v === null ||
    typeof v === "string" ||
    typeof v === "boolean" ||
    Number.isFinite(v)
  )
    return true;
  if (!Array.isArray(v) && !object(v)) return false;
  return Object.entries(v).every(
    ([k, x]) =>
      !["__proto__", "constructor", "prototype"].includes(k) &&
      safeJson(x, depth + 1),
  );
}
export const nonEmpty = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;
export const validId = (v: unknown): v is string =>
  nonEmpty(v) && !/[\r\n]/.test(v);
export function validRates(rates: unknown): rates is Rate[] {
  if (!Array.isArray(rates)) return false;
  const dates = new Set<string>();
  for (const r of rates) {
    if (
      !object(r) ||
      !validDate(r.date) ||
      r.date <= "2025-05-20" ||
      dates.has(r.date)
    )
      return false;
    dates.add(r.date);
    // 桌面 v3.4 仅接受正报价，精确到小数点后四位。
    if (
      ![r.lpr1y, r.lpr5y].every(
        (x) =>
          typeof x === "number" &&
          x > 0 &&
          x <= 100 &&
          /^\d+(\.\d{1,4})?$/.test(String(x)) &&
          fixed(x, 4) > 0n,
      )
    )
      return false;
  }
  return true;
}
export function parseRates(text: string) {
  const list: unknown = JSON.parse(text);
  check(
    safeJson(list) && validRates(list),
    "报价须为日期唯一且晚于 2025-05-20 的利率数组",
  );
  return list;
}
const texts = [
  "title",
  "note",
  "client",
  "court",
  "caseNo",
  "category",
  "account",
  "session",
  "stage",
  "caseType",
  "rootId",
  "parentId",
  "date",
  "dueDate",
];
const tables = ["cases", "deadlines", "payments", "archiveDocs"] as const;
export function validateCasesStore(data: unknown): data is CasesStore {
  try {
    if (
      !object(data) ||
      data.app !== "yushuo-cases-1" ||
      data.version !== 1 ||
      !safeJson(data) ||
      !validRates(data.customLprRates)
    )
      return false;
    const cases = new Set<string>();
    for (const table of tables) {
      const rows = data[table];
      if (!Array.isArray(rows)) return false;
      const seen = new Set<string>();
      for (const r of rows) {
        if (!object(r) || !validId(r.id) || seen.has(r.id)) return false;
        seen.add(r.id);
        if (
          texts.some((k) => r[k] != null && typeof r[k] !== "string") ||
          ["closed", "done"].some((k) => k in r && typeof r[k] !== "boolean")
        )
          return false;
        if (table !== "payments" && !nonEmpty(r.title)) return false;
        if (table === "cases") {
          if (r.caseType && !Object.hasOwn(CASE_TYPES, String(r.caseType)))
            return false;
          if (r.stage && !CASE_STAGES.some((s) => s.id === r.stage))
            return false;
          cases.add(r.id);
          continue;
        }
        if (!validId(r.caseId) || !cases.has(r.caseId)) return false;
        switch (table) {
          case "deadlines":
            if (
              !validDate(r.date) ||
              ("synced" in r &&
                (!Array.isArray(r.synced) || !r.synced.every(nonEmpty)))
            )
              return false;
            break;
          case "payments":
            if (
              typeof r.type !== "string" ||
              !Object.hasOwn(paymentLabels, r.type) ||
              typeof r.amount !== "number" ||
              cents(r.amount) <= 0n
            )
              return false;
            if (
              (r.date && !validDate(r.date)) ||
              (r.dueDate && !validDate(r.dueDate))
            )
              return false;
            break;
          case "archiveDocs":
            if (
              typeof r.pages !== "number" ||
              !Number.isSafeInteger(r.pages) ||
              r.pages < 1 ||
              r.pages > 1000000
            )
              return false;
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}
export function fillMissing<T extends object>(
  local: T[],
  incoming: T[],
  key: (r: T) => string,
) {
  const rows = new Map(local.map((r) => [key(r), r]));
  for (const r of incoming) rows.set(key(r), { ...r, ...rows.get(key(r)) });
  return [...rows.values()];
}
export function mergeCasesStore(
  local: CasesStore,
  incoming: CasesStore,
): CasesStore {
  check(
    validateCasesStore(local) && validateCasesStore(incoming),
    "案件库校验失败，未合并",
  );
  const id = (row: { id: string }) => row.id;
  const next = {
    ...incoming,
    ...local,
    cases: fillMissing(local.cases, incoming.cases, id),
    deadlines: fillMissing(local.deadlines, incoming.deadlines, id),
    payments: fillMissing(local.payments, incoming.payments, id),
    archiveDocs: fillMissing(local.archiveDocs, incoming.archiveDocs, id),
    customLprRates: fillMissing(
      local.customLprRates,
      incoming.customLprRates,
      (r) => r.date,
    ),
  };
  check(validateCasesStore(next), "合并结果不合法");
  return JSON.parse(JSON.stringify(next)) as CasesStore;
}
