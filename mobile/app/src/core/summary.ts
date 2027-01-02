import {
  cents,
  check,
  distance,
  validDate,
  yuan,
  type CaseRecord,
  type Deadline,
  type Payment,
} from "./model";

export type CaseNode = CaseRecord & { children: CaseNode[] };
export function buildCaseChains(cases: CaseRecord[]) {
  const nodes = new Map<string, CaseNode>(
    cases.map((c) => [c.id, { ...c, children: [] }]),
  );
  const parents = new Map<string, string>(),
    roots: CaseNode[] = [],
    orphans: CaseNode[] = [];
  for (const n of nodes.values()) {
    const fallback = n.rootId !== n.id ? n.rootId : null;
    const id =
      n.parentId && nodes.has(n.parentId) ? n.parentId : fallback || n.parentId;
    if (!id) roots.push(n);
    else if (nodes.has(id)) parents.set(n.id, id);
    else orphans.push(n);
  }
  // 先剪断每个环的一条边，再挂载子节点。迭代遍历避免长链递归溢出。
  const done = new Set<string>();
  for (const id of parents.keys()) {
    if (done.has(id)) continue;
    const path = new Set<string>();
    let current = id;
    while (!done.has(current) && parents.has(current)) {
      if (path.has(current)) {
        parents.delete(current);
        orphans.push(nodes.get(current)!);
        break;
      }
      path.add(current);
      current = parents.get(current)!;
    }
    for (const key of path) done.add(key);
  }
  for (const [child, parent] of parents)
    nodes.get(parent)!.children.push(nodes.get(child)!);
  return { roots, orphans };
}
export function summarizeDeadlines(rows: Deadline[], today: string) {
  check(validDate(today), "基准日期无效");
  const list = (): (Deadline & { days: number })[] => [];
  const groups = {
    overdue: list(),
    within3: list(),
    within7: list(),
    later: list(),
    done: list(),
  };
  for (const row of [...rows].sort((a, b) => a.date.localeCompare(b.date))) {
    const days = distance(today, row.date);
    const bucket = row.done
      ? "done"
      : days < 0
        ? "overdue"
        : days <= 3
          ? "within3"
          : days <= 7
            ? "within7"
            : "later";
    groups[bucket].push({ ...row, days });
  }
  return groups;
}
const empty = () => ({
  receivable: 0n,
  received: 0n,
  refund: 0n,
  invoice: 0n,
  outstanding: 0n,
  overdue: 0n,
});
type Totals = ReturnType<typeof empty>;
const amounts = (row: Totals) =>
  Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k, yuan(v)]),
  ) as Record<keyof Totals, number>;
export function summarizePayments(rows: Payment[], today: string) {
  check(validDate(today), "基准日期无效");
  const groups = new Map<string, Payment[]>(),
    sum = empty(),
    overdueIds: string[] = [];
  const byCase: Record<string, ReturnType<typeof amounts>> = Object.create(
    null,
  );
  for (const p of rows) {
    if (!groups.has(p.caseId)) groups.set(p.caseId, []);
    groups.get(p.caseId)!.push(p);
  }
  for (const [id, list] of groups) {
    const item = empty();
    for (const p of list) item[p.type] += cents(p.amount);
    item.received -= item.refund;
    item.outstanding =
      item.receivable > item.received ? item.receivable - item.received : 0n;
    const due = list
      .filter((p) => p.type === "receivable" && p.dueDate && p.dueDate < today)
      .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
    let credit = item.received > 0n ? item.received : 0n;
    for (const p of due) {
      const needed = cents(p.amount);
      if (credit < needed) {
        item.overdue += needed - credit;
        overdueIds.push(p.id);
        credit = 0n;
      } else credit -= needed;
    }
    byCase[id] = amounts(item);
    for (const k of Object.keys(sum) as (keyof Totals)[]) sum[k] += item[k];
  }
  return { ...amounts(sum), byCase, overdueIds };
}
