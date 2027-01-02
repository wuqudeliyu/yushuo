import { nonEmpty, object, safeJson, validDate, validId } from "../core";
export const CALENDAR_KEY = "{{SECRET_d5qwtwdw}}";
export const SOUND_KEY = "{{SECRET_23fxeafy}}";
type Task = {
  id: string;
  title: string;
  time: string;
  done: boolean;
  reminderId?: string;
};
export type Todo = Task & {
  dueDate: string;
  priority: "medium" | "high" | "low";
  sourceChatTitle?: string;
};
export type EventItem = Task & {
  date: string;
  endTime: string;
  location: string;
};
export type Schedule = { todos: Todo[]; events: EventItem[] };
export const emptySchedule = (): Schedule => ({ todos: [], events: [] });
export type Item = Todo | EventItem;
export const dateOf = (r: Item) => ("date" in r ? r.date : r.dueDate);
export const isTime = (v: unknown) =>
  typeof v === "string" && (v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v));
export function unique(
  list: unknown,
  check: (r: Record<string, unknown>) => boolean,
) {
  if (!Array.isArray(list)) return false;
  const ids = new Set<string>();
  for (const r of list) {
    if (!object(r) || !validId(r.id) || ids.has(r.id) || !check(r))
      return false;
    ids.add(r.id);
  }
  return true;
}
export function validateSchedule(s: unknown): s is Schedule {
  if (!object(s) || !safeJson(s)) return false;
  const common = (r: Record<string, unknown>) =>
    nonEmpty(r.title) &&
    typeof r.done === "boolean" &&
    isTime(r.time) &&
    (!("reminderId" in r) || validId(r.reminderId));
  return (
    unique(
      s.todos,
      (r) =>
        common(r) &&
        !("date" in r) &&
        (r.dueDate === "" || validDate(r.dueDate)) &&
        (r.priority === "low" ||
          r.priority === "medium" ||
          r.priority === "high") &&
        (!("sourceChatTitle" in r) || typeof r.sourceChatTitle === "string"),
    ) &&
    unique(
      s.events,
      (r) =>
        common(r) &&
        validDate(r.date) &&
        isTime(r.endTime) &&
        typeof r.location === "string",
    )
  );
}
const iso = (dt: Date) => dt.toISOString().slice(0, 10);
export function addDays(date: string, n: number) {
  return iso(new Date(Date.parse(date) + n * 86400000));
}
export function changeMonth(day: string, n: number) {
  const d = new Date(day);
  const target = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0),
  );
  target.setUTCDate(Math.min(d.getUTCDate(), target.getUTCDate()));
  return iso(target);
}
export function calendarDays(day: string, view: string) {
  if (view === "日" || view === "列表") return [day];
  const start = view === "月" ? day.slice(0, 8) + "01" : day;
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  const count =
    view === "周"
      ? 7
      : Math.ceil(
          (offset + Number(addDays(changeMonth(start, 1), -1).slice(-2))) / 7,
        ) * 7;
  return Array.from({ length: count }, (_, i) => addDays(start, i - offset));
}
export function scheduleRows(
  s: Schedule,
  tab: string,
  day: string,
  view: string,
) {
  const days = new Set(calendarDays(day, view));
  return [...s.todos, ...s.events]
    .filter((r) => {
      if (tab === "待办") return "dueDate" in r && !r.done;
      if (tab === "已完成") return r.done;
      const date = dateOf(r);
      return (
        !!date &&
        (view === "列表" ||
          (view === "月"
            ? date.slice(0, 7) === day.slice(0, 7)
            : days.has(date)))
      );
    })
    .sort((a, b) =>
      ((dateOf(a) || "9999") + a.time).localeCompare(
        (dateOf(b) || "9999") + b.time,
      ),
    );
}
export const feedbackFor = (
  done: boolean,
  sound: boolean,
  reduced: boolean,
) => ({ play: done && sound, animate: done && !reduced });
export function replaceTask(
  s: Schedule,
  entry: Item,
  remove = false,
): Schedule {
  const key = "date" in entry ? "events" : "todos";
  const rows = s[key].filter((r) => r.id !== entry.id);
  return { ...s, [key]: remove ? rows : [entry, ...rows] };
}
