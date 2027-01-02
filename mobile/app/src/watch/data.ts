import { check, fillMissing, nonEmpty, object, validId } from "../core";
import {
  emptySchedule,
  unique,
  validateSchedule,
  type Schedule,
} from "../calendar/data";
type Chat = {
  id: string;
  title: string;
  isGroup: boolean;
  unreadCount: number;
};
type Summary = {
  id: string;
  chatId: string;
  chatTitle: string;
  summary: string;
  createdAt: number;
  msgCount: number;
  highlights: string[];
};
type Feed = Schedule & { watchedChats: Chat[]; summaries: Summary[] };
export type Watch = Feed & { order: string[]; collapsed: string[] };
export type Sync = Feed & {
  app: "yushuo-sync-1";
  version: 1;
  exportedAt: number;
};
export const emptyWatch = (): Watch => ({
  ...emptySchedule(),
  watchedChats: [],
  summaries: [],
  order: [],
  collapsed: [],
});
const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
function validFeed(x: unknown): x is Feed {
  if (!validateSchedule(x) || !("watchedChats" in x) || !("summaries" in x))
    return false;
  const ids = new Set<string>();
  return (
    unique(x.watchedChats, (r) => {
      if (
        !validId(r.id) ||
        !nonEmpty(r.title) ||
        typeof r.isGroup !== "boolean" ||
        !count(r.unreadCount)
      )
        return false;
      ids.add(r.id);
      return true;
    }) &&
    unique(
      x.summaries,
      (r) =>
        validId(r.chatId) &&
        ids.has(r.chatId) &&
        typeof r.chatTitle === "string" &&
        nonEmpty(r.summary) &&
        count(r.createdAt) &&
        r.createdAt <= 253402300799 &&
        count(r.msgCount) &&
        Array.isArray(r.highlights) &&
        r.highlights.every((h) => typeof h === "string"),
    )
  );
}
export function isWatch(x: unknown): x is Watch {
  return (
    validFeed(x) &&
    "order" in x &&
    "collapsed" in x &&
    [x.order, x.collapsed].every(
      (v) =>
        Array.isArray(v) && v.every(validId) && new Set(v).size === v.length,
    )
  );
}
export function migrateCalendar(x: unknown) {
  return object(x) && validateSchedule(x) && !("watchedChats" in x)
    ? { ...emptyWatch(), ...x }
    : x;
}
export function isSync(x: unknown): x is Sync {
  return (
    object(x) &&
    x.app === "yushuo-sync-1" &&
    x.version === 1 &&
    count(x.exportedAt) &&
    validFeed(x) &&
    ![...x.todos, ...x.events].some((r) => "reminderId" in r)
  );
}
export function parseSync(text: string) {
  const x: unknown = JSON.parse(text.replace(/^\uFEFF/, ""));
  check(isSync(x), "同步包格式、版本或关联错误");
  return x;
}
export function toSync(s: Watch): Sync {
  function strip<T extends { reminderId?: string }>(row: T) {
    const copy = { ...row };
    delete copy.reminderId;
    return copy;
  }
  return {
    app: "yushuo-sync-1",
    version: 1,
    exportedAt: Math.floor(Date.now() / 1000),
    watchedChats: s.watchedChats,
    summaries: s.summaries,
    todos: s.todos.map(strip),
    events: s.events.map(strip),
  };
}
export function mergeSync(local: Watch, source: Sync): Watch {
  check(isWatch(local) && isSync(source), "无法导入同步包");
  const id = (r: { id: string }) => r.id;
  const result = {
    ...local,
    watchedChats: fillMissing(source.watchedChats, local.watchedChats, id),
    summaries: fillMissing(source.summaries, local.summaries, id),
    todos: fillMissing(local.todos, source.todos, id),
    events: fillMissing(local.events, source.events, id),
  };
  check(isWatch(result), "合并校验失败");
  return result;
}
export function groupSummaries(s: Watch) {
  const rank = new Map(s.order.map((id, i) => [id, i]));
  const buckets = new Map<string, Summary[]>();
  for (const r of s.summaries) {
    if (!buckets.has(r.chatId)) buckets.set(r.chatId, []);
    buckets.get(r.chatId)!.push(r);
  }
  return s.watchedChats
    .map((c) => {
      const rows = (buckets.get(c.id) ?? []).sort(
        (a, b) => b.createdAt - a.createdAt,
      );
      return { ...c, rows, last: rows[0]?.createdAt ?? 0 };
    })
    .sort(
      (a, b) =>
        (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) ||
        b.last - a.last,
    );
}
export function move(list: string[], from: number, to: number) {
  const next = list.slice();
  if (from >= 0 && from < list.length && to >= 0 && to < list.length)
    next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
export const clearGroup = (s: Watch, id: string) => ({
  ...s,
  summaries: s.summaries.filter((r) => r.chatId !== id),
});

export function sampleSync(): Sync {
  const watchedChats = ["远山项目组", "春禾咨询组", "青石工作室"].map(
    (title, i) => ({
      title,
      id: "sample-" + "abc"[i],
      isGroup: i < 2,
      unreadCount: [3, 1, 0][i],
    }),
  );
  function summary(
    group: number,
    id: number,
    summary: string,
    highlights: string[],
  ): Summary {
    const chat = watchedChats[group];
    return {
      id: "sample-s" + id,
      chatId: chat.id,
      chatTitle: chat.title,
      createdAt: 1798700400 - id * 5400,
      msgCount: 12 - id,
      summary,
      highlights,
    };
  }
  return {
    app: "yushuo-sync-1",
    version: 1,
    exportedAt: 1798704000,
    watchedChats,
    summaries: [
      summary(1, 1, "双方已确认会议议程，讨论合同履行时间表。", [
        "会前共享材料清单",
      ]),
      summary(0, 3, "已收到第一批采购资料，需核对合同附件。", []),
      summary(0, 0, "已补齐合同附件。项目组约定周二上午核对交付记录。", [
        "整理两次签收凭证",
        "确认会议时间",
      ]),
      summary(2, 2, "本轮修改已完成，等待对方确认。", []),
    ],
    todos: [
      {
        id: "sample-t1",
        title: "整理签收凭证",
        dueDate: "2027-01-05",
        time: "09:00",
        priority: "high",
        done: false,
        sourceChatTitle: watchedChats[0].title,
      },
      {
        id: "sample-t2",
        title: "核对合同附件",
        dueDate: "2026-12-31",
        time: "11:00",
        priority: "medium",
        done: true,
      },
      {
        id: "sample-t3",
        title: "确认下次会议时间",
        dueDate: "",
        time: "",
        priority: "medium",
        done: false,
      },
    ],
    events: [
      {
        id: "sample-e",
        title: "项目材料核对",
        date: "2027-01-05",
        time: "10:00",
        endTime: "11:00",
        location: "会议室",
        done: false,
      },
    ],
  };
}
