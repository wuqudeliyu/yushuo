import test from "node:test";
import assert from "node:assert/strict";
import { palette, tabs } from "../src/theme";

test("记录对象为首屏，四个标签顺序固定", () => {
  assert.deepEqual(tabs, ["记录对象", "日历日程", "案件中心", "设置"]);
});
test("跟随系统与手动主题均可切换", () => {
  assert.equal(palette("跟随系统", "dark").dark, true);
  assert.equal(palette("浅色", "dark").dark, false);
  assert.equal(palette("深色", "light").dark, true);
  assert.equal(palette("跟随系统", null).dark, false);
});
