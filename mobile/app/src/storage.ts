import { check } from "./core";
export function persist<T>(
  next: T,
  valid: (v: unknown) => v is T,
  write: (s: string) => void,
  publish: (v: T) => void,
) {
  check(valid(next), "数据校验未通过，请检查必填项、日期与金额。");
  // SQLite 单条 upsert 成功后才更新界面，异常时继续展示原快照。
  write(JSON.stringify(next));
  publish(next);
}
