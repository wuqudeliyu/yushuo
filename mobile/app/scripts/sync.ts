import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { sign, verify } from "../src/sync/envelope";

// 密钥只从单独文件读取，避免出现在命令历史或终端输出。
function run() {
  const [op, keyfile, input, output] = process.argv.slice(2);
  if (!keyfile) throw new Error();
  const create = (path: string, body: string) =>
    writeFileSync(path, body, { flag: "wx", mode: 0o600 });
  if (op === "new") {
    create(keyfile, randomBytes(32).toString("hex") + "\n");
    return;
  }
  if (!input || !output || !(op === "sign" || op === "verify"))
    throw new Error();
  const key = readFileSync(keyfile, "utf8").trim(),
    text = readFileSync(input, "utf8").replace(/^\uFEFF/, "");
  const result =
    op === "sign"
      ? sign(JSON.parse(text), key)
      : JSON.stringify(verify(text, key), null, 2);
  create(output, result);
}
try {
  run();
  console.info("已写入新文件。");
} catch {
  console.error(
    "未完成。请检查参数、文件、密钥、签名及数据格式，输出路径必须不存在。",
  );
  process.exitCode = 1;
}
