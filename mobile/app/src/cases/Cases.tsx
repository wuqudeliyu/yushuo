import React, { useMemo, useState } from "react";
import { View, FlatList, Pressable } from "react-native";
import { ChevronRight, FolderOpen } from "lucide-react-native";
import {
  createEmptyStore,
  validateCasesStore,
  mergeCasesStore,
  summarizePayments,
  summarizeDeadlines,
  paymentLabels,
  type CasesStore,
  type CaseRecord,
} from "../core";
import {
  Back,
  Button,
  Select,
  confirmAction,
  localDay,
  useStore,
  Field,
} from "../common";
import { Card, Choices, Label, layout, Page, useColors } from "../ui";
import { pickText, share } from "../files";
import {
  casesJson,
  chainRows,
  deleteCase,
  exportCasesIcs,
  readCases,
  sampleCases,
} from "./data";
import {
  CaseEditor,
  EntryEditor,
  sections,
  stages,
  types,
  type Section,
} from "./Editors";
import { CourtFee, Lpr } from "./Calculators";
import { Recognition } from "../ai/Recognition";

const labels = {
  overdue: "逾期",
  within3: "3 日内",
  within7: "7 日内",
  later: "稍后",
  done: "已完成",
};
const money = (v: number) => "¥" + v.toFixed(2);
type Screen =
  | "list"
  | "detail"
  | "edit"
  | "entry"
  | "lpr"
  | "fee"
  | "recognize"
  | "import"
  | "deadlines"
  | "payments";
export const CASES_KEY = "cases-v1";
function summary(s: CasesStore) {
  return (
    s.cases.length +
    " 案 · " +
    s.deadlines.length +
    " 期限 · " +
    s.payments.length +
    " 款项 · " +
    s.archiveDocs.length +
    " 文档 · " +
    s.customLprRates.length +
    " 报价"
  );
}
export function Cases() {
  const [s, update, error] = useStore(
    CASES_KEY,
    createEmptyStore,
    validateCasesStore,
  );
  const [screen, show] = useState<Screen>("list");
  const [selected, select] = useState(""),
    [entry, edit] = useState<string>();
  const [section, change] = useState<Section>("deadlines");
  const [type, t] = useState(""),
    [stage, setStage] = useState(""),
    [closed, close] = useState("全部"),
    [search, query] = useState("");
  const [incoming, preview] = useState<CasesStore>();
  const c = useColors();
  const record = s.cases.find((r) => r.id === selected);
  const names = useMemo(
    () => new Map(s.cases.map((r) => [r.id, r.title])),
    [s.cases],
  );
  const today = localDay();
  const payments = useMemo(
    () => summarizePayments(s.payments, today),
    [s.payments, today],
  );
  const items = useMemo(
    () =>
      s.cases.filter(
        (r) =>
          (!type || r.caseType === type) &&
          (!stage || r.stage === stage) &&
          (closed === "全部" || !!r.closed === (closed === "已结案")) &&
          [r.title, r.caseNo, r.client].join(" ").includes(search.trim()),
      ),
    [s.cases, type, stage, closed, search],
  );
  function list() {
    select("");
    show("list");
  }
  function open(id: string) {
    select(id);
    show("detail");
    change("deadlines");
  }
  function add(id?: string) {
    edit(id);
    show("entry");
  }
  const go = () => show(record ? "detail" : "list");
  const props = { s, update, go };
  function upload(data: CasesStore) {
    preview(data);
    show("import");
  }
  if (error)
    return (
      <Page>
        <Label>本地案件库读取失败，已停止写入，请保留原数据。</Label>
      </Page>
    );
  if (screen === "edit") return <CaseEditor {...props} record={record} />;
  if (screen === "entry" && record)
    return (
      <EntryEditor {...props} section={section} caseId={record.id} id={entry} />
    );
  if (screen === "recognize") return <Recognition {...props} />;
  if (screen === "fee") return <CourtFee go={list} />;
  if (screen === "lpr")
    return (
      <Lpr
        go={list}
        rates={s.customLprRates}
        setRates={(customLprRates) => update({ ...s, customLprRates })}
      />
    );
  if (screen === "import" && incoming) {
    const merged = mergeCasesStore(s, incoming);
    function apply(replace: boolean) {
      confirmAction(
        replace ? "确认覆盖全部案件库？" : "确认合并案件库？",
        replace
          ? "本地案件和关联数据将被文件内容替代。"
          : "同一主键保留本地值，仅补充缺失字段。",
        () => {
          update(replace ? incoming! : merged);
          preview(undefined);
          list();
        },
      );
    }
    return (
      <Page>
        <Back label="导入预览" go={list} />
        <Card>
          <Label style={layout.heading}>文件内容</Label>
          <Label>{summary(incoming)}</Label>
          {incoming.cases.slice(0, 4).map((r) => (
            <Label key={r.id} muted>
              {r.title}
            </Label>
          ))}
          <Label style={layout.heading}>本机现有</Label>
          <Label>{summary(s)}</Label>
          <Label style={layout.heading}>合并后</Label>
          <Label>{summary(merged)}</Label>
          <Button
            label="合并并保留本地值"
            kind="main"
            onPress={() => apply(false)}
          />
          <Button
            label="覆盖本地案件库"
            kind="danger"
            onPress={() => apply(true)}
          />
        </Card>
      </Page>
    );
  }
  function row(r: CaseRecord) {
    return (
      <Pressable accessibilityRole="button" onPress={() => open(r.id)}>
        <Card>
          <View style={layout.row}>
            <Label style={[layout.heading, layout.grow]}>{r.title}</Label>
            <Label
              style={{ color: r.closed ? c.dim : c.green, fontWeight: "600" }}
            >
              {r.closed ? "已结案" : "在办"}
            </Label>
            <ChevronRight size={16} color={c.dim} />
          </View>
          <Label muted>
            {[types[r.caseType || ""], stages[r.stage || ""], r.caseNo]
              .filter(Boolean)
              .join("　·　") || "待补充类型与阶段"}
          </Label>
          {!!payments.byCase[r.id] && (
            <Label>待收 {money(payments.byCase[r.id].outstanding)}</Label>
          )}
        </Card>
      </Pressable>
    );
  }
  if (screen === "list")
    return (
      <FlatList
        contentContainerStyle={layout.pad}
        data={items}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => row(item)}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={layout.row}>
              <View style={layout.grow}>
                <Label muted>
                  在办 {s.cases.filter((x) => !x.closed).length}　·　共{" "}
                  {s.cases.length} 件
                </Label>
              </View>
              <Button label="识别归档" onPress={() => show("recognize")} />
              <Button
                label="＋ 新建案件"
                kind="main"
                onPress={() => {
                  select("");
                  show("edit");
                }}
              />
            </View>
            <View style={layout.row}>
              <Button label="重要日期" onPress={() => show("deadlines")} />
              <Button label="收款" onPress={() => show("payments")} />
              <Button label="诉讼费" onPress={() => show("fee")} />
              <Button label="LPR" onPress={() => show("lpr")} />
            </View>
            <Field
              placeholder="搜索案件、案号或当事人"
              value={search}
              onChangeText={query}
            />
            <View style={layout.row}>
              <Select
                label="案件类型"
                value={type}
                set={t}
                options={{ "": "全部类型", ...types }}
              />
              <Select
                label="诉讼阶段"
                value={stage}
                set={setStage}
                options={{ "": "全部阶段", ...stages }}
              />
            </View>
            <Choices
              items={["全部", "在办", "已结案"]}
              value={closed}
              onChange={close}
            />
          </View>
        }
        ListEmptyComponent={
          <Card>
            <FolderOpen size={28} color={c.green} />
            <Label>
              {s.cases.length
                ? "没有匹配的案件"
                : "还没有案件，可新建或导入案件库"}
            </Label>
            {!s.cases.length && (
              <Button
                label="预览脱敏示例"
                onPress={() => upload(sampleCases())}
              />
            )}
          </Card>
        }
        ListFooterComponent={
          <View style={layout.row}>
            <Button
              label="导入案件库"
              kind="link"
              onPress={async () => {
                const text = await pickText();
                if (text) upload(readCases(text));
              }}
            />
            <Button
              label="导出案件库"
              kind="link"
              onPress={() => share("cases_store.json", casesJson(s))}
            />
          </View>
        }
      />
    );
  const scope = screen === "detail" ? record : undefined;
  const current = scope
    ? section
    : screen === "payments"
      ? "payments"
      : "deadlines";
  const match = (r: { caseId: string }) => !scope || r.caseId === scope.id;
  const dates = s.deadlines.filter(match);
  const groups = summarizeDeadlines(dates, today);
  const totals = scope
    ? summarizePayments(s.payments.filter(match), today)
    : payments;
  const rows: {
    id: string;
    caseId: string;
    note?: string | null;
    text: string;
    sub: string;
  }[] =
    current === "payments"
      ? s.payments.filter(match).map((p) => ({
          ...p,
          text: paymentLabels[p.type] + "　" + money(p.amount),
          sub: [
            p.date,
            p.dueDate && "到期 " + p.dueDate,
            totals.overdueIds.includes(p.id) && "逾期",
          ]
            .filter(Boolean)
            .join(" · "),
        }))
      : current === "archiveDocs"
        ? s.archiveDocs.filter(match).map((d) => ({
            ...d,
            text: d.title,
            sub: (d.category || "材料") + " · " + d.pages + " 页",
          }))
        : (Object.keys(labels) as (keyof typeof labels)[]).flatMap((k) =>
            groups[k].map((d) => ({
              ...d,
              text: (d.done ? "✓ " : "") + d.title,
              sub: labels[k] + " · " + d.date,
            })),
          );
  return (
    <FlatList
      key={scope?.id || current}
      data={rows}
      contentContainerStyle={layout.pad}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <Back label={scope ? "案件详情" : sections[current]} go={list} />
          {scope && (
            <>
              <Card>
                <Label style={layout.heading}>{scope.title}</Label>
                <Label muted>
                  {[
                    types[scope.caseType || ""],
                    stages[scope.stage || ""],
                    scope.closed ? "已结案" : "在办",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Label>
                {[scope.caseNo, scope.court, scope.client, scope.note].map(
                  (v, i) =>
                    v ? (
                      <Label key={i} selectable>
                        {v}
                      </Label>
                    ) : null,
                )}
                <View style={layout.row}>
                  <Button label="编辑案件" onPress={() => show("edit")} />
                  <Button
                    kind="danger"
                    label="删除案件"
                    onPress={() =>
                      confirmAction(
                        "删除本案及关联记录？",
                        "该案期限、款项和归档目录也会删除，关联子案保留。",
                        () => {
                          update(deleteCase(s, scope.id));
                          list();
                        },
                      )
                    }
                  />
                </View>
              </Card>
              <Card>
                <Label style={layout.heading}>案件链</Label>
                {chainRows(s.cases, scope.id).map(({ node, depth, broken }) => (
                  <Pressable
                    key={node.id}
                    accessibilityRole="button"
                    onPress={() => open(node.id)}
                    style={{
                      paddingLeft: Math.min(depth, 6) * 12,
                      paddingVertical: 7,
                    }}
                  >
                    <Label
                      style={{ color: node.id === scope.id ? c.green : c.text }}
                    >
                      {depth ? "↳ " : ""}
                      {broken ? "待核对关联 · " : ""}
                      {stages[node.stage || ""] || "未选阶段"}　
                      {node.caseNo || node.title}
                    </Label>
                  </Pressable>
                ))}
              </Card>
              <Choices
                items={Object.values(sections)}
                value={sections[section]}
                onChange={(v) =>
                  change(
                    (Object.keys(sections) as Section[]).find(
                      (k) => sections[k] === v,
                    )!,
                  )
                }
              />
            </>
          )}
          {current === "payments" && (
            <Card>
              <Label muted>待收金额</Label>
              <Label style={[layout.title, { color: c.green }]}>
                {money(totals.outstanding)}
              </Label>
              <Label>
                应收 {money(totals.receivable)} · 净收 {money(totals.received)}
              </Label>
              <Label>
                开票 {money(totals.invoice)} · 退款 {money(totals.refund)}
              </Label>
              <Label style={{ color: c.amber }}>
                已逾期 {money(totals.overdue)}
              </Label>
            </Card>
          )}
          <View style={layout.row}>
            {scope && <Button label="＋ 新增记录" onPress={() => add()} />}
            {current === "deadlines" && (
              <Button
                label="导出 .ics"
                disabled={!dates.length}
                onPress={() =>
                  share(
                    "deadlines.ics",
                    exportCasesIcs(dates, s.cases),
                    "text/calendar",
                  )
                }
              />
            )}
          </View>
        </View>
      }
      keyExtractor={(r) => r.id}
      ListEmptyComponent={<Label muted>暂无记录</Label>}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => (scope ? add(item.id) : open(item.caseId))}
        >
          <Card>
            <Label style={layout.heading}>{item.text}</Label>
            {!scope && <Label>{names.get(item.caseId)}</Label>}
            <Label muted>{item.sub}</Label>
            {!!item.note && <Label muted>{item.note}</Label>}
          </Card>
        </Pressable>
      )}
    />
  );
}
