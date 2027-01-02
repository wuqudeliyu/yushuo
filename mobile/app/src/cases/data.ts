import {
  buildCaseChains,
  check,
  createEmptyStore,
  validateCasesStore,
  validDate,
  type CaseNode,
  type CaseRecord,
  type CasesStore,
  type Deadline,
} from "../core";

export function readCases(text: string) {
  const obj: unknown = JSON.parse(text.replace(/^\uFEFF/, ""));
  check(validateCasesStore(obj), "案件库无效，请检查版本、主键、关联与金额。");
  return obj;
}
export function casesJson(s: CasesStore) {
  check(validateCasesStore(s), "无法导出无效案件库");
  return JSON.stringify(s, null, 2);
}
export function upsert<T extends { id: string }>(rows: T[], entry: T) {
  return rows.some((r) => r.id === entry.id)
    ? rows.map((r) => (r.id === entry.id ? entry : r))
    : [entry, ...rows];
}
export function saveCase(s: CasesStore, c: CaseRecord) {
  check(c.title.trim() && c.id !== c.parentId, "请填写案件名称并检查父案");
  const next = { ...s, cases: upsert(s.cases, c) };
  const parents = new Map(next.cases.map((r) => [r.id, r.parentId]));
  let id = c.parentId;
  const seen = new Set([c.id]);
  while (id) {
    check(!seen.has(id), "父案不能形成环路");
    seen.add(id);
    id = parents.get(id);
  }
  return next;
}
export function deleteCase(s: CasesStore, id: string): CasesStore {
  const keep = (row: { caseId: string }) => row.caseId !== id;
  return {
    ...s,
    cases: s.cases
      .filter((c) => c.id !== id)
      .map((c) => ({
        ...c,
        ...(c.parentId === id ? { parentId: "" } : {}),
        ...(c.rootId === id ? { rootId: "" } : {}),
      })),
    payments: s.payments.filter(keep),
    deadlines: s.deadlines.filter(keep),
    archiveDocs: s.archiveDocs.filter(keep),
  };
}
export function chainRows(cases: CaseRecord[], selected: string) {
  const { roots, orphans } = buildCaseChains(cases);
  for (const head of [...roots, ...orphans]) {
    const stack = [{ node: head, depth: 0 }],
      rows: { node: CaseNode; depth: number; broken: boolean }[] = [];
    while (stack.length) {
      const { node, depth } = stack.pop()!;
      rows.push({ node, depth, broken: !depth && orphans.includes(head) });
      for (let i = node.children.length - 1; i >= 0; i--)
        stack.push({ node: node.children[i], depth: depth + 1 });
    }
    if (rows.some((r) => r.node.id === selected)) return rows;
  }
  return [];
}
function fold(line: string) {
  let used = 0,
    output = "";
  for (const char of line) {
    const cp = char.codePointAt(0)!;
    const bytes = cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4;
    if (used + bytes > 75) {
      output += "\r\n ";
      used = 1;
    }
    used += bytes;
    output += char;
  }
  return output;
}
export function exportCasesIcs(rows: Deadline[], cases: CaseRecord[]) {
  const escape = (v: string) =>
    v.replace(/[\\,;]/g, "\\$&").replace(/\r\n?|\n/g, "\\n");
  const date = (v: string) => v.replace(/-/g, "");
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const names = new Map(cases.map((c) => [c.id, c.title]));
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yushuo//Mobile//ZH",
  ];
  for (const d of rows) {
    check(validDate(d.date), "无效的日历日期");
    const next = new Date(Date.parse(d.date) + 86400000)
      .toISOString()
      .slice(0, 10);
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + encodeURIComponent(d.id) + "@cases.yushuo.local",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + date(d.date),
      "DTEND;VALUE=DATE:" + date(next),
      "SUMMARY:" +
        escape(
          (d.done ? "✓ " : "") + (names.get(d.caseId) ?? "") + " · " + d.title,
        ),
      "DESCRIPTION:" + escape(d.note ?? ""),
      "END:VEVENT",
    );
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n");
}
export function sampleCases(): CasesStore {
  return {
    ...createEmptyStore(),
    cases: [
      {
        id: "demo-c2",
        title: "设备采购合同纠纷",
        court: "示例法院",
        client: "示例委托方",
        caseType: "civil",
        stage: "appeal_trial",
        parentId: "demo-c1",
        rootId: "demo-c1",
        caseNo: "演示编号 02",
      },
      {
        id: "demo-c1",
        title: "设备采购合同纠纷",
        caseType: "civil",
        stage: "first_judgment",
        closed: true,
        caseNo: "演示编号 01",
      },
      {
        id: "demo-c3",
        title: "劳动报酬争议",
        caseType: "labor",
        stage: "mediation",
      },
    ],
    deadlines: [
      {
        id: "demo-d",
        caseId: "demo-c2",
        title: "补充证据",
        date: "2027-01-05",
      },
    ],
    payments: [
      {
        id: "demo-p",
        caseId: "demo-c2",
        type: "receivable",
        amount: 16500.55,
        dueDate: "2027-01-10",
      },
      { id: "demo-p2", caseId: "demo-c2", type: "received", amount: 5000 },
    ],
    archiveDocs: [
      { id: "demo-a", caseId: "demo-c2", title: "采购协议副本", pages: 6 },
    ],
  };
}
