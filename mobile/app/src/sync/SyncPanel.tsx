import React, { useState } from "react";
import { View } from "react-native";
import { Button, Field, useStore, confirmAction } from "../common";
import {
  createEmptyStore,
  mergeCasesStore,
  validateCasesStore,
  check,
} from "../core";
import { CASES_KEY } from "../cases/Cases";
import { CALENDAR_KEY } from "../calendar/data";
import {
  emptyWatch,
  isWatch,
  migrateCalendar,
  mergeSync,
  toSync,
} from "../watch/data";
import { Card, Label, layout } from "../ui";
import { pickText, share } from "../files";
import { sign, validKey, verify } from "./envelope";

export function SyncPanel() {
  const [key, change] = useState("");
  const [cases, setCases, casesError] = useStore(
    CASES_KEY,
    createEmptyStore,
    validateCasesStore,
  );
  const [feed, setFeed, feedError] = useStore(
    CALENDAR_KEY,
    emptyWatch,
    isWatch,
    migrateCalendar,
  );
  const [pending, preview] = useState<ReturnType<typeof verify>>();
  if (casesError || feedError)
    return (
      <Card>
        <Label>本地数据读取失败，已暂停同步。</Label>
      </Card>
    );
  const enabled = validKey(key);
  async function load() {
    preview(undefined);
    const raw = await pickText();
    if (raw) preview(verify(raw, key));
  }
  function apply() {
    check(pending, "请先验签");
    confirmAction(
      "合并已验签的数据？",
      "案件、日程和待办保留本地已有值，桌面总结按同 ID 更新。",
      () => {
        if (pending.app === "yushuo-cases-1")
          setCases(mergeCasesStore(cases, pending));
        else setFeed(mergeSync(feed, pending));
        preview(undefined);
        change("");
      },
    );
  }
  return (
    <Card>
      <Label style={layout.heading}>桌面文件同步</Label>
      <Label muted>
        通过系统文件或 iCloud Drive
        交换。签名可验证来源和完整性，文件内容仍为明文。配对密钥离开此页即清除。
      </Label>
      <Field
        label="桌面配对密钥"
        secureTextEntry
        autoComplete="off"
        value={key}
        autoCapitalize="none"
        onChangeText={(v) => {
          preview(undefined);
          change(v.trim());
        }}
        placeholder="64 位十六进制字符"
      />
      <Button
        label="选择签名文件并验签"
        disabled={!enabled}
        onPress={load}
        kind="main"
      />
      {pending && (
        <Card>
          <Label>
            {pending.app === "yushuo-cases-1"
              ? "已验签 · " +
                pending.cases.length +
                " 个案件，" +
                pending.deadlines.length +
                " 项期限，" +
                pending.payments.length +
                " 笔款项"
              : "已验签 · " +
                pending.watchedChats.length +
                " 个对象，" +
                pending.summaries.length +
                " 条总结，" +
                pending.todos.length +
                " 项待办，" +
                pending.events.length +
                " 项日程"}
          </Label>
          <View style={layout.row}>
            <Button label="合并" onPress={apply} />
            <Button
              label="取消"
              kind="link"
              onPress={() => preview(undefined)}
            />
          </View>
        </Card>
      )}
      <View style={layout.row}>
        <Button
          label="签名导出案件"
          disabled={!enabled}
          onPress={() => share("cases.signed.json", sign(cases, key))}
        />
        <Button
          label="签名导出总结与日历"
          disabled={!enabled}
          onPress={() => share("agenda.signed.json", sign(toSync(feed), key))}
        />
      </View>
    </Card>
  );
}
