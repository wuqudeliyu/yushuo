# 系统文件互通（7B）

本机文件或系统云盘均可。每个签名文件只携带一份原始案件库或一份总结日程包。移动端在用户选择文件后验证 HMAC-SHA-256、内部版本及字段关联，再预览合并。确认后执行一次 SQLite 写入。没有监听目录、轮询、局域网服务或后台上传。

## 桌面操作

在 mobile/app 下执行 npm ci。用本地 Node 工具创建独立的随机配对密钥。示例使用仓库同级的 private 目录，请换成已经存在的私有目录。输出必须为新文件。

```sh
node --import tsx "scripts/sync.ts" new "../../../private/pair.key"
node --import tsx "scripts/sync.ts" sign "../../../private/pair.key" "../../../private/cases_store.json" "../../../private/cases.signed.json"
node --import tsx "scripts/sync.ts" sign "../../../private/pair.key" "../../../private/sync.json" "../../../private/agenda.signed.json"
node --import tsx "scripts/sync.ts" verify "../../../private/pair.key" "../../../private/from-phone.signed.json" "../../../private/verified.json"
```

1. 将密钥文件中的 64 位字符通过可信渠道输入手机设置页。密钥与同步包分开保管，不要使用 API Key。同步包内容明文可读，请选用可信存储。
2. 桌面文件签名后用系统文件传到手机。在设置中选取并验签，核对数量、确认合并。本地同 ID 案件、待办和日程优先，桌面对象和总结同 ID 更新。合并不传播删除。
3. 在手机设置中签名导出后，桌面运行 verify。将验证后的案件 JSON 按桌面端现有导入流程操作。总结日程遵循原契约，桌面端若没有导入入口，可保留验签后的文件用于交换或备份。
4. 兼容原始无签名 JSON 的入口在案件中心和记录对象页，仅做格式和关联校验。只用它们打开来源可信的旧文件。签名外层不能直接交给旧版桌面应用。

外层 app 为 yushuo-signed-1，version 为 1，payload 为原 JSON 字符串，mac 是使用 32 字节配对密钥对 payload 的 UTF-8 字节计算出的十六进制 HMAC。任何重新序列化须重新签名。双方须自行核对版本新旧，防止误导入旧备份。
