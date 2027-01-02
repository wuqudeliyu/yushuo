import React, { useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  calcCourtFee,
  calcLprSegments,
  check,
  formatLprCsv,
  parseRates,
  type Rate,
} from "../core";
import { Back, Button, Field, Toggle, notify } from "../common";
import { Card, Choices, Label, layout, Page, useColors } from "../ui";
import { pickText, share } from "../files";

export function CourtFee({ go }: { go: () => void }) {
  const [amount, set] = useState("");
  const [simple, simpleSet] = useState(false),
    [withdraw, withdrawSet] = useState(false),
    [counter, counterSet] = useState(false),
    [appeal, appealSet] = useState(false);
  const [preserve, pSet] = useState(false),
    [execute, eSet] = useState(false);
  const [p, pp] = useState(""),
    [e, ee] = useState("");
  let result: ReturnType<typeof calcCourtFee> | undefined;
  try {
    if (amount)
      result = calcCourtFee({
        amount,
        isSimpleProcedure: simple,
        isWithdrawn: withdraw,
        isCounterclaim: counter,
        isAppeal: appeal,
        includePreservation: preserve,
        preservationAmount: p || amount,
        includeExecution: execute,
        executionAmount: e || amount,
      });
  } catch {}
  return (
    <Page>
      <Back label="财产案件诉讼费" go={go} />
      <Card>
        <Field
          label="请求金额（元）"
          value={amount}
          onChangeText={set}
          keyboardType="decimal-pad"
          placeholder="请输入金额"
        />
        <Toggle label="简易程序" value={simple} set={simpleSet} />
        <Toggle label="调解或撤诉" value={withdraw} set={withdrawSet} />
        <Toggle label="合并审理的反诉" value={counter} set={counterSet} />
        <Toggle label="上诉" value={appeal} set={appealSet} />
        <Toggle label="计算保全费" value={preserve} set={pSet} />
        {preserve && (
          <Field
            label="保全金额（元）"
            placeholder="默认同请求金额"
            value={p}
            onChangeText={pp}
            keyboardType="decimal-pad"
          />
        )}
        <Toggle label="计算执行费" value={execute} set={eSet} />
        {execute && (
          <Field
            label="执行金额（元）"
            placeholder="默认同请求金额，无金额请填 0"
            value={e}
            onChangeText={ee}
            keyboardType="decimal-pad"
          />
        )}
      </Card>
      {result ? (
        <Card>
          <Label style={layout.heading}>
            预计合计 ¥{result.total.toFixed(2)}
          </Label>
          <Label selectable>
            受理 ¥{result.acceptanceFee.toFixed(2)} · 保全 ¥
            {result.preservationFee.toFixed(2)} · 执行 ¥
            {result.executionFee.toFixed(2)}
          </Label>
          {result.notes.map((n) => (
            <Label muted key={n}>
              {n}
            </Label>
          ))}
          {result.details.map((d) => (
            <Label key={d.label + d.from}>
              {d.label} · {d.amount.toFixed(2)} ×{" "}
              {d.rate === null ? "定额" : d.rate + "%"}　¥{d.fee.toFixed(2)}
            </Label>
          ))}
        </Card>
      ) : (
        !!amount && <Label muted>请核对金额格式，最多两位小数。</Label>
      )}
    </Page>
  );
}

export function Lpr({
  go,
  rates,
  setRates,
}: {
  go: () => void;
  rates: Rate[];
  setRates: (r: Rate[]) => void;
}) {
  const [principal, set] = useState(""),
    [startDate, start] = useState(""),
    [endDate, end] = useState("");
  const [tenor, change] = useState("1 年期"),
    [basis, setBasis] = useState("365 天");
  const [multi, m] = useState("1"),
    [bp, b] = useState("0"),
    [paid, p] = useState("");
  const [custom, setCustom] = useState(
    rates.length ? JSON.stringify(rates) : "",
  );
  const c = useColors();
  function calculate() {
    const payments = paid
      .split(/\r?\n/)
      .filter((s) => s.trim())
      .map((s) => {
        const [date, amount, extra] = s.trim().split(/[，,\s]+/);
        check(date && amount && !extra, "还款格式为日期、金额，每行一笔");
        return { date, amount };
      });
    return calcLprSegments({
      principal,
      startDate,
      endDate,
      tenor: tenor === "1 年期" ? "1y" : "5y",
      dayCount: basis === "365 天" ? 365 : 360,
      multiplier: multi,
      bpOffset: bp,
      payments,
      customRates: custom.trim() ? parseRates(custom) : [],
    });
  }
  let result: ReturnType<typeof calculate> | undefined,
    error = "";
  if (principal && startDate && endDate)
    try {
      result = calculate();
    } catch (e) {
      error =
        e instanceof SyntaxError ? "报价 JSON 无效" : (e as Error).message;
    }
  const csv = result ? formatLprCsv(result) : "";
  return (
    <Page>
      <Back label="LPR 分段计息" go={go} />
      <Card>
        <Field
          label="本金（元）"
          keyboardType="decimal-pad"
          value={principal}
          onChangeText={set}
          placeholder="请输入本金"
        />
        <View style={layout.row}>
          <View style={layout.grow}>
            <Field
              label="起日（含）"
              value={startDate}
              onChangeText={start}
              placeholder="YYYY-MM-DD"
            />
          </View>
          <View style={layout.grow}>
            <Field
              label="止日（不含）"
              value={endDate}
              onChangeText={end}
              placeholder="YYYY-MM-DD"
            />
          </View>
        </View>
        <Choices
          items={["1 年期", "5 年期以上"]}
          value={tenor}
          onChange={change}
        />
        <Choices
          items={["365 天", "360 天"]}
          value={basis}
          onChange={setBasis}
        />
        <View style={layout.row}>
          <View style={layout.grow}>
            <Field
              label="倍数"
              keyboardType="decimal-pad"
              value={multi}
              onChangeText={m}
            />
          </View>
          <View style={layout.grow}>
            <Field label="加减基点（BP）" value={bp} onChangeText={b} />
          </View>
        </View>
        <Field
          label="部分还款 · 每行一笔（可选）"
          multiline
          value={paid}
          onChangeText={p}
          placeholder="2025-05-21, 5000.00"
        />
      </Card>
      {!!error && <Label style={{ color: c.danger }}>{error}</Label>}
      {result && (
        <Card>
          <Label muted>累计利息 · {result.totalDays} 天</Label>
          <Label selectable style={[layout.title, { color: c.green }]}>
            ¥{result.totalInterest.toFixed(2)}
          </Label>
          <Label>剩余本金 ¥{result.remainingPrincipal.toFixed(2)}</Label>
          <View style={layout.row}>
            <Button
              label="复制明细"
              onPress={async () => {
                await Clipboard.setStringAsync(csv);
                notify("已复制");
              }}
            />
            <Button
              label="导出 CSV"
              onPress={() => share("lpr.csv", "\uFEFF" + csv, "text/csv")}
            />
          </View>
          {result.segments.map((s) => (
            <View
              key={s.from}
              style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 10 }}
            >
              <Label>
                {s.from} → {s.to} · {s.days} 天
              </Label>
              <Label muted>
                ¥{s.principal.toFixed(2)} · {s.appliedRate}% · 利息 ¥
                {s.interest.toFixed(2)}
              </Label>
            </View>
          ))}
        </Card>
      )}
      <Card>
        <Label style={layout.heading}>自定义 LPR 报价</Label>
        <Label muted>
          内置 15 个节点至 2025-05-20。后续区间沿用最后报价，请按实际发布补充。
        </Label>
        <Field
          multiline
          label="利率 JSON 数组"
          value={custom}
          onChangeText={setCustom}
          placeholder={'[{"date":"2026-01-20","lpr1y":3,"lpr5y":3.5}]'}
        />
        <View style={layout.row}>
          <Button
            label="读取 JSON"
            onPress={async () => {
              const s = await pickText();
              if (s) setCustom(JSON.stringify(parseRates(s)));
            }}
          />
          <Button
            label="保存报价到案件库"
            onPress={() => {
              setRates(parseRates(custom || "[]"));
              notify("报价已保存");
            }}
          />
        </View>
      </Card>
    </Page>
  );
}
