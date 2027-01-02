import { hmac } from "@noble/hashes/hmac";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";
import {
  check,
  object,
  safeJson,
  validateCasesStore,
  type CasesStore,
} from "../core";
import { isSync, type Sync } from "../watch/data";

type Payload = CasesStore | Sync;
export const validKey = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-fA-F]{64}$/.test(value);
function digest(payload: string, key: string) {
  check(validKey(key), "请使用桌面工具生成的 64 位十六进制配对密钥");
  return hmac(sha256, hexToBytes(key), utf8ToBytes(payload));
}
function validate(x: unknown): asserts x is Payload {
  check(validateCasesStore(x) || isSync(x), "同步数据结构或关联无效");
}
export function sign(data: unknown, key: string) {
  validate(data);
  const payload = JSON.stringify(data);
  return JSON.stringify({
    app: "yushuo-signed-1",
    version: 1,
    payload,
    mac: bytesToHex(digest(payload, key)),
  });
}
export function verify(raw: string, key: string): Payload {
  const pkg: unknown = JSON.parse(raw);
  check(
    object(pkg) &&
      safeJson(pkg) &&
      pkg.app === "yushuo-signed-1" &&
      pkg.version === 1 &&
      typeof pkg.payload === "string" &&
      validKey(pkg.mac),
    "不是受支持的签名文件",
  );
  const expected = digest(pkg.payload, key),
    actual = hexToBytes(pkg.mac);
  let difference = 0;
  for (let i = 0; i < expected.length; i++)
    difference |= expected[i] ^ actual[i];
  check(difference === 0, "签名验证失败，原数据保持不变");
  const data: unknown = JSON.parse(pkg.payload);
  validate(data);
  return data;
}
