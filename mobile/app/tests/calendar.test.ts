import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarDays,
  scheduleRows,
  validateSchedule,
  changeMonth,
  feedbackFor,
  type Schedule,
} from "../src/calendar/data";

const sample: Schedule = {
  todos: [
    {
      id: "d",
      title: "测试",
      done: true,
      dueDate: "2024-02-29",
      time: "",
      priority: "low",
    },
    {
      id: "u",
      title: "待定",
      dueDate: "",
      time: "",
      priority: "medium",
      done: false,
    },
  ],
  events: [
    {
      id: "e",
      title: "会面",
      date: "2024-02-29",
      time: "10:00",
      endTime: "11:00",
      location: "",
      done: false,
    },
  ],
};
test("月历周一起，闰日跨月按最后一日处理", () => {
  const days = calendarDays("2024-02-29", "月");
  assert.equal(days[0], "2024-01-29");
  assert.equal(days.length % 7, 0);
  assert.equal(changeMonth("2024-01-31", 1), "2024-02-29");
  assert.equal(calendarDays("2024-01-01", "周").length, 7);
});
test("已完成仍在日历，未定期待办只在清单展示", () => {
  assert.ok(validateSchedule(sample));
  assert.equal(scheduleRows(sample, "日历", "2024-02-29", "日").length, 2);
  assert.equal(scheduleRows(sample, "待办", "2024-02-29", "月")[0].id, "u");
  assert.equal(scheduleRows(sample, "已完成", "2024-02-29", "日")[0].id, "d");
  assert.equal(
    validateSchedule({
      ...sample,
      events: [{ ...sample.events[0], time: "24:00" }],
    }),
    false,
  );
});
test("静音、减少动态效果独立生效，撤销完成不反馈", () => {
  assert.deepEqual(feedbackFor(true, false, false), {
    play: false,
    animate: true,
  });
  assert.deepEqual(feedbackFor(true, true, true), {
    play: true,
    animate: false,
  });
  assert.deepEqual(feedbackFor(false, true, false), {
    play: false,
    animate: false,
  });
});
