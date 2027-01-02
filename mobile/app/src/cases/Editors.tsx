import React, { useState } from "react";
import { View } from "react-native";
import {
  CASE_STAGES,
  CASE_TYPES,
  cents,
  check,
  paymentLabels,
  yuan,
  type CasesStore,
  type CaseRecord,
  type Payment,
} from "../core";
import {
  Back,
  Button,
  Field,
  Select,
  Toggle,
  confirmAction,
  localDay,
  uid,
} from "../common";
import { Page, layout, Card } from "../ui";
import { saveCase, upsert } from "./data";

export const stages = Object.fromEntries(
  CASE_STAGES.map((s) => [s.id, s.label]),
);
export const types: Record<string, string> = CASE_TYPES;
export type StoreProps = {
  s: CasesStore;
  update: (s: CasesStore) => void;
  go: () => void;
};
export function CaseFields({
  value,
  set,
}: {
  value: CaseRecord;
  set: (c: CaseRecord) => void;
}) {
  const text = (k: keyof CaseRecord, label: string) => (
    <Field
      label={label}
      value={String(value[k] ?? "")}
      multiline={k === "note"}
      onChangeText={(v) => set({ ...value, [k]: v })}
    />
  );
  return (
    <>
      {text("title", "案件名称 *")}
      {text("caseNo", "案号")}
      {text("client", "当事人 / 委托人")}
      {text("court", "承办机构")}
      <View style={layout.row}>
        <Select
          label="类型"
          value={value.caseType || ""}
          set={(caseType) => set({ ...value, caseType })}
          options={{ "": "未选类型", ...types }}
        />
        <Select
          label="阶段"
          value={value.stage || ""}
          set={(stage) => set({ ...value, stage })}
          options={{ "": "未选阶段", ...stages }}
        />
      </View>
      {text("note", "备注")}
    </>
  );
}
export function CaseEditor({
  s,
  update,
  go,
  record,
}: { record?: CaseRecord } & StoreProps) {
  const [c, set] = useState<CaseRecord>(
    () =>
      record ?? {
        id: uid(),
        title: "",
        caseType: "civil",
        stage: "first_file",
      },
  );
  const parents = Object.fromEntries(
    s.cases
      .filter((r) => r.id !== c.id)
      .map((r) => [
        r.id,
        [r.title, r.caseNo, stages[r.stage || ""]].filter(Boolean).join(" · "),
      ]),
  );
  return (
    <Page>
      <Back label={record ? "编辑案件" : "新建案件"} go={go} />
      <Card>
        <CaseFields value={c} set={set} />
        <Select
          label="关联前序案件"
          value={c.parentId || ""}
          options={{ "": "无前序案件", ...parents }}
          set={(parentId) => {
            const parent = s.cases.find((r) => r.id === parentId);
            set({ ...c, parentId, rootId: parent?.rootId || parentId });
          }}
        />
        <Toggle
          label="已结案"
          value={!!c.closed}
          set={(closed) => set({ ...c, closed })}
        />
        <Button
          kind="main"
          label="保存案件"
          onPress={() => {
            update(saveCase(s, { ...c, title: c.title.trim() }));
            go();
          }}
        />
      </Card>
    </Page>
  );
}

export const sections = {
  deadlines: "重要日期",
  payments: "收款跟踪",
  archiveDocs: "归档目录",
};
export type Section = keyof typeof sections;
export function EntryEditor({
  s,
  go,
  update,
  section,
  caseId,
  id,
}: StoreProps & { section: Section; caseId: string; id?: string }) {
  const d = s.deadlines.find((r) => r.id === id),
    p = s.payments.find((r) => r.id === id),
    a = s.archiveDocs.find((r) => r.id === id);
  const existing = section === "deadlines" ? d : section === "payments" ? p : a;
  const [title, t] = useState(
    section === "deadlines" ? d?.title || "" : a?.title || "",
  );
  const [date, setDate] = useState(
      (section === "deadlines" ? d?.date : p?.date) ?? localDay(),
    ),
    [due, dueSet] = useState(p?.dueDate ?? "");
  const [done, tick] = useState(!!d?.done),
    [amount, m] = useState(p?.amount.toFixed(2) ?? ""),
    [pages, pag] = useState(String(a?.pages ?? 1));
  const [type, change] = useState<Payment["type"]>(p?.type ?? "receivable");
  const [category, cat] = useState(a?.category ?? ""),
    [note, n] = useState(existing?.note ?? "");
  function submit() {
    const base = { caseId, id: id ?? uid(), note };
    if (section === "deadlines") {
      update({
        ...s,
        deadlines: upsert(s.deadlines, { ...d, ...base, title, date, done }),
      });
    } else if (section === "payments") {
      update({
        ...s,
        payments: upsert(s.payments, {
          ...p,
          ...base,
          type,
          date,
          dueDate: due,
          amount: yuan(cents(amount)),
        }),
      });
    } else {
      check(/^\d+$/.test(pages), "请输入整数页数");
      update({
        ...s,
        archiveDocs: upsert(s.archiveDocs, {
          ...a,
          ...base,
          title,
          pages: Number(pages),
          category,
        }),
      });
    }
    go();
  }
  return (
    <Page>
      <Back label={(id ? "编辑" : "新增") + sections[section]} go={go} />
      <Card>
        {section !== "payments" && (
          <Field label="名称 *" value={title} onChangeText={t} />
        )}
        {section === "payments" && (
          <>
            <Select
              label="款项类型"
              options={paymentLabels}
              value={type}
              set={(v) => change(v as Payment["type"])}
            />
            <Field
              label="金额（元）"
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={m}
            />
            <Field
              label="到期日"
              value={due}
              placeholder="YYYY-MM-DD"
              onChangeText={dueSet}
            />
          </>
        )}
        {section !== "archiveDocs" && (
          <Field
            label="日期"
            placeholder="YYYY-MM-DD"
            value={date}
            onChangeText={setDate}
          />
        )}
        {section === "deadlines" && (
          <Toggle label="已完成" value={done} set={tick} />
        )}
        {section === "archiveDocs" && (
          <>
            <Field label="类别" value={category} onChangeText={cat} />
            <Field
              label="页数"
              value={pages}
              keyboardType="number-pad"
              onChangeText={pag}
            />
          </>
        )}
        <Field label="备注" multiline value={note} onChangeText={n} />
        <Button kind="main" label="保存记录" onPress={submit} />
        {id && (
          <Button
            label="删除记录"
            kind="danger"
            onPress={() =>
              confirmAction("删除记录", "删除后不能撤销。", () => {
                update({
                  ...s,
                  [section]: s[section].filter((r) => r.id !== id),
                });
                go();
              })
            }
          />
        )}
      </Card>
    </Page>
  );
}
