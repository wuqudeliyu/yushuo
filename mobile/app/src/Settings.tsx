import React from "react";
import { SyncPanel } from "./sync/SyncPanel";
import { AiSettings } from "./ai/Recognition";
import { SoundSetting } from "./calendar/Calendar";
import { modes, type Mode } from "./theme";
import { Page, Card, Choices, Label, layout } from "./ui";

export function Settings({
  mode,
  change,
}: {
  mode: Mode;
  change: (mode: Mode) => void;
}) {
  return (
    <Page>
      <Card>
        <Label style={layout.heading}>外观</Label>
        <Choices items={modes} value={mode} onChange={change} />
        <SoundSetting />
      </Card>
      <SyncPanel />
      <AiSettings />
      <Card>
        <Label style={layout.heading}>关于鱼说</Label>
        <Label muted>移动工作台 · 1.0.0</Label>
        <Label muted>
          仅使用主动导入的数据，无需访问微信。桌面项目及工作流参考来源见仓库
          ATTRIBUTION.md。
        </Label>
      </Card>
    </Page>
  );
}
