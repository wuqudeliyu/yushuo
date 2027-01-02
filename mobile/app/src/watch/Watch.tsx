import React, { useMemo, useRef, useState } from "react";
import { Animated, FlatList, Pressable, View } from "react-native";
import {
  ChevronDown,
  ChevronRight,
  GripVertical,
  MessagesSquare,
  Users,
  UserRound,
} from "lucide-react-native";
import { attempt, Button, confirmAction, Field, useStore } from "../common";
import { Card, Label, layout, Page, useColors } from "../ui";
import { pickText } from "../files";
import { CALENDAR_KEY } from "../calendar/data";
import {
  clearGroup,
  emptyWatch,
  groupSummaries,
  isWatch,
  mergeSync,
  migrateCalendar,
  move,
  parseSync,
  sampleSync,
  type Sync,
} from "./data";

function timestamp(t: number) {
  const d = new Date(t * 1000);
  return (
    d.getMonth() +
    1 +
    "月" +
    d.getDate() +
    "日 " +
    [d.getHours(), d.getMinutes()]
      .map((n) => String(n).padStart(2, "0"))
      .join(":")
  );
}
export function WatchScreen() {
  const [s, update, error] = useStore(
    CALENDAR_KEY,
    emptyWatch,
    isWatch,
    migrateCalendar,
  );
  const c = useColors();
  const [search, set] = useState("");
  const groups = useMemo(() => groupSummaries(s), [s]);
  const filtered = groups.filter(
    (g) =>
      g.title.includes(search.trim()) ||
      g.rows.some((r) => r.summary.includes(search.trim())),
  );
  const ids = groups.map((r) => r.id);
  const [active, activate] = useState(""),
    [target, highlight] = useState("");
  const offset = useRef(new Animated.Value(0)).current;
  const heights = useRef(new Map<string, number>()).current;
  const drag = useRef({ from: -1, to: -1, y: 0, held: false }).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  function reorder(from: number, to: number) {
    if (from !== to) update({ ...s, order: move(ids, from, to) });
  }
  function start(index: number, y: number) {
    if (search.trim()) return;
    drag.from = index;
    drag.to = index;
    drag.y = y;
    timer.current = setTimeout(() => {
      drag.held = true;
      activate(ids[index]);
      highlight(ids[index]);
    }, 330);
  }
  function track(y: number) {
    const dy = y - drag.y;
    if (!drag.held) {
      if (Math.abs(dy) > 10) clearTimeout(timer.current);
      return;
    }
    offset.setValue(dy);
    let to = drag.from,
      remaining = Math.abs(dy);
    const dir = dy < 0 ? -1 : 1;
    while (ids[to + dir]) {
      const h = (heights.get(ids[to + dir]) ?? 95) + 14;
      if (remaining < Math.min(62, h / 2)) break;
      to += dir;
      remaining -= h;
    }
    drag.to = to;
    highlight(ids[to]);
  }
  function finish(cancel = false) {
    clearTimeout(timer.current);
    if (!cancel && drag.held) attempt(() => reorder(drag.from, drag.to));
    drag.held = false;
    activate("");
    highlight("");
    offset.setValue(0);
  }
  function load(data: Sync) {
    const detail =
      data.watchedChats.length +
      " 个对象，" +
      data.summaries.length +
      " 条总结，" +
      data.todos.length +
      " 项待办，" +
      data.events.length +
      " 项日程。保留本机同名主键的日程和待办。";
    confirmAction("导入预览", detail, () => update(mergeSync(s, data)));
  }
  async function pick() {
    const text = await pickText();
    if (text) load(parseSync(text));
  }
  if (error)
    return (
      <Page>
        <Label>本地数据异常，已停止写入。</Label>
      </Page>
    );
  if (!groups.length)
    return (
      <Page>
        <Card style={{ gap: 14, padding: 22 }}>
          <View
            style={{
              alignSelf: "flex-start",
              padding: 14,
              borderRadius: 18,
              backgroundColor: c.tint,
            }}
          >
            <MessagesSquare size={30} color={c.green} />
          </View>
          <Label style={layout.heading}>按对象查看消息总结</Label>
          <Label muted>
            从桌面端导入总结、待办与日程。所有内容保存在本机，离线也能查看。
          </Label>
          <Button label="导入同步 JSON" kind="main" onPress={pick} />
          <Button label="体验脱敏示例" onPress={() => load(sampleSync())} />
        </Card>
      </Page>
    );
  return (
    <FlatList
      contentContainerStyle={layout.pad}
      scrollEnabled={!active}
      data={filtered}
      keyExtractor={(r) => r.id}
      removeClippedSubviews={false}
      ListHeaderComponent={
        <View style={{ gap: 8 }}>
          <View style={layout.row}>
            <View style={layout.grow}>
              <Field
                value={search}
                onChangeText={set}
                placeholder="查找对象或总结"
              />
            </View>
            <Button label="导入" onPress={pick} />
          </View>
          <View style={layout.row}>
            <Button
              label="全部收起"
              kind="link"
              onPress={() => update({ ...s, collapsed: ids })}
            />
            <Button
              label="全部展开"
              kind="link"
              onPress={() => update({ ...s, collapsed: [] })}
            />
            <Button
              label="恢复按时间排"
              kind="link"
              disabled={!s.order.length}
              onPress={() => update({ ...s, order: [] })}
            />
          </View>
          <Label muted style={{ fontSize: 13 }}>
            {filtered.length} 个对象　·　
            {search.trim()
              ? "清除筛选后可排序"
              : active
                ? "松开以调整顺序"
                : "长按右侧手柄拖动排序"}
          </Label>
        </View>
      }
      renderItem={({ item: g, index }) => {
        const closed = s.collapsed.includes(g.id);
        const Icon = g.isGroup ? Users : UserRound,
          Chevron = closed ? ChevronRight : ChevronDown;
        return (
          <Animated.View
            onLayout={(e) => heights.set(g.id, e.nativeEvent.layout.height)}
            style={
              active === g.id
                ? {
                    opacity: 0.85,
                    transform: [{ translateY: offset }],
                    zIndex: 10,
                  }
                : undefined
            }
          >
            <Card
              style={
                target === g.id
                  ? { borderColor: c.green, borderWidth: 2 }
                  : undefined
              }
            >
              <View style={[layout.row, { flexWrap: "nowrap" }]}>
                <Pressable
                  style={[layout.row, layout.grow, { flexWrap: "nowrap" }]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: !closed }}
                  onPress={() =>
                    update({
                      ...s,
                      collapsed: closed
                        ? s.collapsed.filter((id) => id !== g.id)
                        : [...s.collapsed, g.id],
                    })
                  }
                >
                  <View
                    style={{
                      padding: 10,
                      borderRadius: 14,
                      backgroundColor: c.tint,
                    }}
                  >
                    <Icon color={c.green} size={20} />
                  </View>
                  <View style={layout.grow}>
                    <Label style={layout.heading}>{g.title}</Label>
                    <Label muted style={{ fontSize: 12 }}>
                      {g.rows.length} 条总结
                      {g.last ? " · " + timestamp(g.last) : ""}
                    </Label>
                  </View>
                  <Chevron size={17} color={c.dim} />
                </Pressable>
                {!search.trim() && (
                  <View
                    style={{ padding: 10 }}
                    accessible
                    accessibilityLabel={"排序 " + g.title}
                    accessibilityRole="adjustable"
                    accessibilityActions={[
                      { name: "increment", label: "下移" },
                      { name: "decrement", label: "上移" },
                    ]}
                    onAccessibilityAction={(e) =>
                      reorder(
                        index,
                        index +
                          (e.nativeEvent.actionName === "increment" ? 1 : -1),
                      )
                    }
                    onStartShouldSetResponder={() => true}
                    onResponderGrant={(e) => start(index, e.nativeEvent.pageY)}
                    onResponderMove={(e) => track(e.nativeEvent.pageY)}
                    onResponderRelease={() => finish()}
                    onResponderTerminationRequest={() => !drag.held}
                    onResponderTerminate={() => finish(true)}
                  >
                    <GripVertical
                      size={22}
                      color={active === g.id ? c.green : c.dim}
                    />
                  </View>
                )}
              </View>
              {!closed &&
                g.rows.map((row) => (
                  <View
                    key={row.id}
                    style={{
                      borderColor: c.line,
                      borderTopWidth: 1,
                      paddingTop: 10,
                      gap: 6,
                    }}
                  >
                    <Label muted style={{ fontSize: 12 }}>
                      {timestamp(row.createdAt)}　·　{row.msgCount} 条消息
                    </Label>
                    <Label selectable style={{ fontSize: 16, lineHeight: 26 }}>
                      {row.summary}
                    </Label>
                    {row.highlights.map((h, i) => (
                      <Label key={i} selectable style={{ color: c.green }}>
                        •　{h}
                      </Label>
                    ))}
                  </View>
                ))}
              {!closed && g.rows.length > 0 && (
                <View style={{ alignSelf: "flex-end" }}>
                  <Button
                    kind="danger"
                    label="清空总结"
                    onPress={() =>
                      confirmAction(
                        "清空「" + g.title + "」的总结？",
                        "只删除本组 " +
                          g.rows.length +
                          " 条总结，保留对象与其他数据。",
                        () => update(clearGroup(s, g.id)),
                      )
                    }
                  />
                </View>
              )}
            </Card>
          </Animated.View>
        );
      }}
    />
  );
}
