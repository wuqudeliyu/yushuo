import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { sampleSync } from "../src/watch/data";
import { sampleCases } from "../src/cases/data";
import { sign, verify } from "../src/sync/envelope";
import { persist } from "../src/storage";
import { validateCasesStore } from "../src/core";
const key = randomBytes(32).toString("hex");
test("两类数据分别签名、交叉核验并还原原始字段", () => {
  for (const data of [sampleCases(), sampleSync()]) {
    const text = sign(data, key);
    const { payload, mac } = JSON.parse(text);
    assert.equal(
      mac,
      createHmac("sha256", Buffer.from(key, "hex"))
        .update(payload)
        .digest("hex"),
    );
    assert.deepEqual(verify(text, key), data);
    assert.ok(!text.includes(key));
    assert.throws(() => verify(text, randomBytes(32).toString("hex")));
    assert.throws(() => verify(JSON.stringify(data), key));
  }
});
test("篡改、签名正确但外键非法、版本错误均在落盘前终止", () => {
  const original = sampleCases();
  const envelope = JSON.parse(sign(original, key));
  const payload = JSON.stringify({ ...original, cases: [] });
  const mac = createHmac("sha256", Buffer.from(key, "hex"))
    .update(payload)
    .digest("hex");
  let writes = 0;
  for (const bad of [
    { ...envelope, payload },
    { ...envelope, mac: "0".repeat(64) },
    { ...envelope, payload, mac },
    { ...envelope, version: 2 },
  ]) {
    assert.throws(() => {
      const data = verify(JSON.stringify(bad), key);
      if (validateCasesStore(data))
        persist(
          data,
          validateCasesStore,
          () => writes++,
          () => {},
        );
    });
  }
  assert.equal(writes, 0);
});
test("不签无效数据或弱密钥", () => {
  assert.throws(() => sign({ ...sampleSync(), watchedChats: [] }, key));
  assert.throws(() => sign(sampleCases(), "short"));
});
