import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import {
  Back,
  Button,
  Field,
  Select,
  Toggle,
  confirmAction,
  notify,
  uid,
} from "../common";
import { Card, Label, Page, layout, useColors } from "../ui";
import { check } from "../core";
import { CaseFields, type StoreProps } from "../cases/Editors";
import {
  commitReview,
  emptyReview,
  endpoint,
  providers,
  recognize,
  type Material,
  type Review,
} from "./data";
import { configuration, configure, document, photo, send } from "./native";

export function AiSettings() {
  const [provider, select] = useState("OpenAI"),
    [base, setBase] = useState(providers.OpenAI[0]),
    [model, setModel] = useState(providers.OpenAI[1]),
    [key, setKey] = useState("");
  const [stored, setStored] = useState(false);
  useEffect(() => {
    let mounted = true;
    configuration()
      .then((v) => {
        if (v && mounted) {
          setBase(v.base);
          setModel(v.model);
          setStored(true);
          select(
            Object.keys(providers).find((k) => providers[k][0] === v.base) ||
              "自定义",
          );
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  function preset(v: string) {
    select(v);
    setKey("");
    setBase(providers[v]?.[0] ?? "");
    setModel(providers[v]?.[1] ?? "");
  }
  return (
    <Card>
      <Label style={layout.heading}>AI 文书识别</Label>
      <Label muted>
        {stored
          ? "已配置，更新时请重新输入密钥。"
          : "可选，密钥仅存于设备安全存储。"}
      </Label>
      <Select
        label="服务商"
        value={provider}
        options={Object.fromEntries(
          [...Object.keys(providers), "自定义"].map((v) => [v, v]),
        )}
        set={preset}
      />
      <Field
        label="兼容接口地址"
        autoCapitalize="none"
        value={base}
        onChangeText={(v) => {
          setBase(v);
          setKey("");
        }}
      />
      <Field
        label="模型或接入点 ID"
        value={model}
        autoCapitalize="none"
        onChangeText={setModel}
      />
      <Field
        label="API Key"
        value={key}
        onChangeText={setKey}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="off"
        textContentType="none"
        placeholder={stored ? "已安全保存" : "输入密钥"}
      />
      <Label muted>
        请核对服务商、区域地址与模型权限。照片需要视觉模型，PDF
        需要支持文件输入。
      </Label>
      <View style={layout.row}>
        <Button
          label="保存配置"
          onPress={async () => {
            await configure({
              base: base.trim(),
              model: model.trim(),
              key: key.trim(),
            });
            setStored(true);
            setKey("");
            notify("已安全保存");
          }}
        />
        {stored && (
          <Button
            label="移除配置"
            kind="danger"
            onPress={() =>
              confirmAction(
                "移除 AI 配置？",
                "将同时清除设备上的密钥。",
                async () => {
                  await configure(null);
                  setStored(false);
                  setKey("");
                  preset("OpenAI");
                },
              )
            }
          />
        )}
      </View>
    </Card>
  );
}
export function Recognition({ s, update, go }: StoreProps) {
  const [review, set] = useState<Review>(),
    [busy, loading] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const c = useColors();
  useEffect(() => () => controller.current?.abort(), []);
  function cancel() {
    controller.current?.abort();
    go();
  }
  async function pick(read: () => Promise<Material | undefined>) {
    const material = await read();
    if (!material) return;
    const config = await configuration();
    if (!config) {
      notify("尚未配置 AI", "未发送材料。可在设置中配置，或继续手动录入。");
      set(emptyReview());
      return;
    }
    confirmAction(
      "确认向 AI 服务发送材料？",
      "将把所选" +
        { text: "文档正文", pdf: "完整 PDF", image: "压缩照片" }[
          material.kind
        ] +
        "发送至 " +
        endpoint(config.base) +
        "（" +
        config.model +
        "）。请确认有权提供该材料。",
      async () => {
        const request = new AbortController();
        controller.current = request;
        loading(true);
        const timeout = setTimeout(() => request.abort(), 60000);
        try {
          const draft = await recognize(config, material, send, request.signal);
          if (controller.current === request) set(draft);
        } finally {
          clearTimeout(timeout);
          loading(false);
        }
      },
    );
  }
  if (!review)
    return (
      <Page>
        <Back label="文书识别" go={cancel} />
        <Card>
          <Label style={layout.heading}>
            {busy ? "正在识别…" : "选择材料"}
          </Label>
          <Label muted>
            发送前会再次确认。识别结果经你核对后才写入本机，原文件不会随案保存。
          </Label>
          {busy ? (
            <Button label="取消识别" onPress={cancel} />
          ) : (
            <>
              <Button
                label="拍照识别"
                kind="main"
                onPress={() => pick(photo)}
              />
              <Button
                label="选文档 · TXT / MD / PDF"
                onPress={() => pick(document)}
              />
              <Button
                label="手动录入"
                kind="link"
                onPress={() => set(emptyReview())}
              />
            </>
          )}
        </Card>
      </Page>
    );
  function dateField(i: number, patch: Partial<Review["dates"][number]>) {
    set(
      (d) =>
        d && {
          ...d,
          dates: d.dates.map((r, j) => (j === i ? { ...r, ...patch } : r)),
        },
    );
  }
  return (
    <Page>
      <Back label="归档前核对" go={cancel} />
      <Card>
        <Label style={{ color: c.amber }}>
          {review.failed
            ? "识别失败，未写入任何数据。请手动录入。"
            : "请对照原文核实案号、当事人、金额和期限。"}
        </Label>
        <CaseFields
          value={review.fields}
          set={(fields) => set({ ...review, fields })}
        />
        <Field
          label="涉案金额（元，记入备注）"
          value={review.amount}
          onChangeText={(amount) => set({ ...review, amount })}
          keyboardType="decimal-pad"
        />
      </Card>
      <Card>
        <Label style={layout.heading}>仅归档勾选的期限</Label>
        {review.dates.map((r, i) => (
          <View key={i} style={{ gap: 6 }}>
            <Toggle
              label={"期限 " + (i + 1)}
              value={r.checked}
              set={(checked) => dateField(i, { checked })}
            />
            <Field
              placeholder="期限名称"
              value={r.title}
              onChangeText={(title) => dateField(i, { title })}
            />
            <Field
              placeholder="YYYY-MM-DD"
              value={r.date}
              onChangeText={(date) => dateField(i, { date })}
            />
          </View>
        ))}
        <Button
          label="＋ 添加期限"
          onPress={() =>
            set({
              ...review,
              dates: [...review.dates, { title: "", date: "", checked: false }],
            })
          }
        />
      </Card>
      <Button
        label="确认归档"
        kind="main"
        onPress={() => {
          check(review.fields.title.trim(), "请填写案件名称");
          update(commitReview(s, review, uid));
          go();
        }}
      />
      <Button label="取消，不保存" kind="link" onPress={cancel} />
    </Page>
  );
}
