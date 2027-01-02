import React, { useEffect, useState } from "react";
import { AccessibilityInfo, View, FlatList, Pressable } from "react-native";
import { CheckCircle2, Circle, Bell } from "lucide-react-native";
import {
  Back,
  Button,
  Field,
  Toggle,
  Select,
  confirmAction,
  localDay,
  uid,
  useStore,
  attempt,
} from "../common";
import { Card, Choices, Label, layout, Page, useColors } from "../ui";
import { read, save } from "../kv";
import { check } from "../core";
import {
  addDays,
  calendarDays,
  CALENDAR_KEY,
  changeMonth,
  dateOf,
  emptySchedule,
  feedbackFor,
  replaceTask,
  scheduleRows,
  SOUND_KEY,
  validateSchedule,
  type Item,
  type Todo,
} from "./data";
import {
  cancelReminder,
  Confetti,
  scheduleReminder,
  useClick,
} from "./feedback";
export function SoundSetting() {
  const [sound, set] = useState(() => read(SOUND_KEY) !== "off");
  return (
    <Toggle
      label="完成待办时播放提示音"
      value={sound}
      set={(v) =>
        attempt(() => {
          save(SOUND_KEY, v ? "on" : "off");
          set(v);
        })
      }
    />
  );
}
function Grid({
  day,
  select,
  view,
  marks,
}: {
  day: string;
  select: (d: string) => void;
  view: string;
  marks: Map<string, boolean>;
}) {
  const c = useColors();
  return (
    <Card style={{ gap: 5, padding: 10 }}>
      <View style={layout.row}>
        <Button
          kind="link"
          label="‹ 上一页"
          onPress={() =>
            select(
              view === "月"
                ? changeMonth(day, -1)
                : addDays(day, view === "周" ? -7 : -1),
            )
          }
        />
        <Label
          style={[layout.grow, { fontWeight: "700", textAlign: "center" }]}
        >
          {view === "月" ? day.slice(0, 7) : day}
        </Label>
        <Button
          kind="link"
          label="下一页 ›"
          onPress={() =>
            select(
              view === "月"
                ? changeMonth(day, 1)
                : addDays(day, view === "周" ? 7 : 1),
            )
          }
        />
      </View>
      {view !== "日" && (
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {Array.from("一二三四五六日").map((v) => (
            <Label
              muted
              key={v}
              style={{ width: "14.28%", textAlign: "center", fontSize: 13 }}
            >
              {v}
            </Label>
          ))}
          {calendarDays(day, view).map((d) => {
            const selected = d === day,
              today = d === localDay(),
              faded = view === "月" && d.slice(0, 7) !== day.slice(0, 7);
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={d + (marks.has(d) ? " 有安排" : "")}
                accessibilityState={{ selected }}
                onPress={() => select(d)}
                style={{
                  width: "14.28%",
                  alignItems: "center",
                  paddingVertical: 2,
                }}
              >
                <View
                  style={{
                    minWidth: 36,
                    minHeight: 38,
                    borderRadius: 13,
                    justifyContent: "center",
                    alignItems: "center",
                    backgroundColor: selected
                      ? c.button
                      : today
                        ? c.tint
                        : "transparent",
                  }}
                >
                  <Label
                    style={{
                      fontWeight: today || selected ? "700" : "400",
                      color: selected ? "white" : today ? c.green : c.text,
                      opacity: faded ? 0.44 : 1,
                    }}
                  >
                    {Number(d.slice(-2))}
                  </Label>
                  <View
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 4,
                      backgroundColor: !marks.has(d)
                        ? "transparent"
                        : selected
                          ? "white"
                          : marks.get(d)
                            ? c.green
                            : c.dim,
                    }}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </Card>
  );
}
export function Calendar() {
  const c = useColors();
  const [s, update, error] = useStore(
    CALENDAR_KEY,
    emptySchedule,
    validateSchedule,
  );
  const [tab, setTab] = useState("日历"),
    [view, setView] = useState("月"),
    [day, select] = useState(() => localDay());
  const [item, setItem] = useState<Item>(),
    [remind, toggle] = useState(false),
    [busy, working] = useState(false);
  const [count, burst] = useState(0),
    [reduced, reduce] = useState(true);
  const play = useClick();
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(reduce);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      reduce,
    );
    return () => sub.remove();
  }, []);
  if (error)
    return (
      <Page>
        <Label>日程读取失败，已停止写入。</Label>
      </Page>
    );
  const rows = scheduleRows(s, tab, day, view);
  const marks = new Map<string, boolean>();
  for (const r of [...s.todos, ...s.events])
    marks.set(dateOf(r), !r.done || !!marks.get(dateOf(r)));
  function edit(v: Item) {
    setItem(v);
    toggle(!!v.reminderId);
  }
  async function apply(task: Item, alarm = false, remove = false) {
    if (busy) return;
    working(true);
    try {
      const record = { ...task, title: task.title.trim() };
      delete record.reminderId;
      check(
        remove || validateSchedule(replaceTask(s, record)),
        "请填写名称，日期用 YYYY-MM-DD，时间用 HH:mm",
      );
      if (!remove && "date" in record && record.endTime && record.time)
        check(record.endTime > record.time, "结束时间须晚于开始时间");
      if (alarm) record.reminderId = await scheduleReminder(record);
      try {
        update(replaceTask(s, record, remove));
      } catch (e) {
        await cancelReminder(record.reminderId);
        throw e;
      }
      setItem(undefined);
      await cancelReminder(task.reminderId);
    } finally {
      working(false);
    }
  }
  async function finish(r: Item) {
    if (busy) return;
    await apply({ ...r, done: !r.done });
    const feedback = feedbackFor(
      "dueDate" in r && !r.done,
      read(SOUND_KEY) !== "off",
      reduced,
    );
    if (feedback.animate) burst((v) => v + 1);
    if (feedback.play) await play();
  }
  if (item) {
    const isEvent = "date" in item,
      exists = (isEvent ? s.events : s.todos).some((r) => r.id === item.id);
    return (
      <Page>
        <Back
          label={(exists ? "编辑" : "新建") + (isEvent ? "日程" : "待办")}
          go={() => setItem(undefined)}
        />
        <Card>
          <Field
            label="名称 *"
            value={item.title}
            onChangeText={(title) => setItem({ ...item, title })}
          />
          <Field
            label={isEvent ? "日期 *" : "到期日（可留空）"}
            value={dateOf(item)}
            onChangeText={(v) =>
              setItem(isEvent ? { ...item, date: v } : { ...item, dueDate: v })
            }
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="时间"
            placeholder="HH:mm"
            value={item.time}
            onChangeText={(time) => setItem({ ...item, time })}
          />
          {isEvent ? (
            <>
              <Field
                label="结束时间"
                placeholder="HH:mm"
                value={item.endTime}
                onChangeText={(endTime) => setItem({ ...item, endTime })}
              />
              <Field
                label="地点"
                value={item.location}
                onChangeText={(location) => setItem({ ...item, location })}
              />
            </>
          ) : (
            <Select
              label="优先级"
              value={item.priority}
              options={{ high: "高优先级", medium: "普通", low: "低优先级" }}
              set={(v) => setItem({ ...item, priority: v as Todo["priority"] })}
            />
          )}
          {!!dateOf(item) && !item.done && (
            <Toggle
              label="本机提醒（默认 09:00）"
              value={remind}
              set={toggle}
            />
          )}
          <Button
            label="保存"
            kind="main"
            disabled={busy}
            onPress={() => apply(item, remind && !!dateOf(item) && !item.done)}
          />
          {exists && (
            <Button
              label="删除"
              kind="danger"
              disabled={busy}
              onPress={() =>
                confirmAction("确认删除？", "同时取消本机提醒。", () =>
                  apply(item, false, true),
                )
              }
            />
          )}
        </Card>
      </Page>
    );
  }
  return (
    <View style={layout.grow}>
      <FlatList
        data={rows}
        keyExtractor={(r) => ("date" in r ? "e" : "t") + r.id}
        contentContainerStyle={layout.pad}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <Choices
              items={["日历", "待办", "已完成"]}
              value={tab}
              onChange={setTab}
            />
            {tab === "日历" && (
              <>
                <Choices
                  items={["月", "周", "日", "列表"]}
                  value={view}
                  onChange={setView}
                />
                {view !== "列表" && (
                  <Grid day={day} select={select} view={view} marks={marks} />
                )}
              </>
            )}
            <View style={layout.row}>
              <Button
                label="＋ 待办"
                kind="main"
                onPress={() =>
                  edit({
                    id: uid(),
                    title: "",
                    time: "",
                    dueDate: tab === "日历" ? day : "",
                    priority: "medium",
                    done: false,
                  })
                }
              />
              <Button
                label="＋ 日程"
                onPress={() =>
                  edit({
                    id: uid(),
                    title: "",
                    time: "",
                    endTime: "",
                    date: day,
                    location: "",
                    done: false,
                  })
                }
              />
              <Button
                label="今天"
                kind="link"
                onPress={() => {
                  select(localDay());
                  setView("日");
                  setTab("日历");
                }}
              />
            </View>
            <Label muted>
              {tab === "日历"
                ? view === "列表"
                  ? "全部安排"
                  : view === "日"
                    ? day + " 的安排"
                    : "本" + view + "安排"
                : tab}{" "}
              · {rows.length} 项
            </Label>
          </View>
        }
        ListEmptyComponent={
          <Card>
            <Label muted>暂无安排</Label>
          </Card>
        }
        renderItem={({ item: r }) => (
          <Card style={layout.row}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: r.done }}
              accessibilityLabel={r.done ? "撤销完成" : "标记完成"}
              hitSlop={6}
              onPress={() => attempt(() => finish(r))}
            >
              {r.done ? (
                <CheckCircle2 color={c.green} />
              ) : (
                <Circle
                  color={
                    "priority" in r && r.priority === "high" ? c.amber : c.dim
                  }
                />
              )}
            </Pressable>
            <Pressable
              style={layout.grow}
              accessibilityRole="button"
              onPress={() => edit(r)}
            >
              <Label
                style={{
                  fontWeight: "600",
                  color: r.done ? c.dim : c.text,
                  textDecorationLine: r.done ? "line-through" : "none",
                }}
              >
                {r.title}
              </Label>
              <Label muted style={{ fontSize: 13 }}>
                {[
                  "date" in r ? "日程" : "待办",
                  dateOf(r) || "未定期",
                  r.time + ("endTime" in r && r.endTime ? "–" + r.endTime : ""),
                  "location" in r ? r.location : r.sourceChatTitle,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Label>
            </Pressable>
            {!!r.reminderId && <Bell color={c.green} size={16} />}
          </Card>
        )}
      />
      {!!count && !reduced && <Confetti key={count} />}
    </View>
  );
}
