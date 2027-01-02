# 出处、文件对照与开源致谢

本文件逐模块列出 **鱼说（Windows / macOS）** 使用的上游项目、只读钩子组件、参考资料、对应文件路径与开源许可。未列入的页面逻辑均为鱼说本地新增或二次调整。

> 核查说明：所有上游文件路径均来自实际集成代码与仓库目录核对；不包含任何个人聊天记录、真实案号、密钥或私有数据。

---

## 1. Windows 底层基线：StoriesInWX / SIWX

- **上游项目**：[`245678000000/stories-in-wx`](https://github.com/245678000000/stories-in-wx)（底层基线 `v5.13.1`；原应用免责声明中亦引用 [`ImUpXuu/SIWX`](https://github.com/ImUpXuu/SIWX)）
- **使用范围**：Windows 端后端可执行程序与原始前端壳

| 鱼说 Windows 文件 | 来源与用途 | 鱼说改动 |
| --- | --- | --- |
| `siwx-backend/siwx-backend.exe` 及 `_internal/` 运行库 | 上游 `v5.13.1` 原生后端与依赖（Flask、SQLCipher 解密与只读 API） | 未改动二进制（143 个 `.exe/.pyd/.dll` 保持原哈希） |
| `siwx-backend/_internal/ui/index.html`、`app.js`、`app.css` | 上游 SPA 壳与路由加载器 | 新增首页预缓冲、固定 `UI_VERSION` 模块缓存、全量 `modulepreload`、悬停预热、`sx-side`/`sx-view` 分离过渡动画；注册案件中心 |
| `ui/pages/chat.*`、`contacts.*`、`sns.*`、`fav.*`、`pay.*`、`daily.*`、`export.*`、`backup.*`、`cloud.*`、`mcp.*`、`logs.*`、`settings.*` | 上游只读查看、导出与配置页面 | 保留原有能力 |
| `ui/pages/ai.*`、`ai_center.*` | 上游 AI 助手与总领 AI 入口 | 多选会话分析放宽至每会话 50,000 条、字数不限（配合 `cases_multi_chat.js`） |
| `ui/pages/stats.*`、`annual_wrapped.*` | 上游统计与年度报告页 | 修复热力图按本地日历年过滤并同日累加；区分全站连续与单人连聊 |
| `ui/pages/todos.*` | 上游待办与日程页 | 重构为「记录对象 / 日历视图 / 待办清单 / 已完成」四板块，新增分对象总结、折叠、拖拽排序、一键清空、日历右侧紧凑日程列、内存快照秒开与完成彩带/提示音 |

---

## 2. macOS 取密钥钩子与只读微信组件：wechat-macos-reverse

- **上游项目**：[`wang2032/wechat-macos-reverse`](https://github.com/wang2032/wechat-macos-reverse)
- **上游提交**：`2dd6f894692248c8c24e2af419b9a84d2a5e2a85`
- **许可协议**：MIT License，Copyright (c) 2026 Joey (wang2032)（见包内 `Yushuo-Source/wechat/LICENSE`）
- **安全边界**：仅裁剪集成 **只读链路**，未包含发送 agent、sendapi、MCP、OpenClaw 集成、自动回复或朋友圈写入等任何写操作。

| 鱼说 macOS 文件（`Yushuo-Source/wechat/`） | 对应上游组件 / 用途 | 本地修改说明 |
| --- | --- | --- |
| `tools/wxhook_dylib.c` → `build/wxhook.dylib` | 微信隔离副本取密钥钩子（Hook） | 仅用于读取本机本人账号密钥 |
| `tools/wxq.c` → `build/wxq` | 只读 SQLCipher 查询工具 | 随包保留只读编译产物 |
| `tools/wxdec.c` → `build/wxdec` | 本机微信数据库整库解密工具 | 随包保留只读编译产物 |
| `src/wxr/config.py`、`core.py`、`wx.py` | 会话与消息解析核心 | 保留只读模型与解析逻辑 |
| `src/wxr/zstd.py` | zstd 解压封装 | 改为惰性加载 `libzstd`，支持 `WXR_ZSTD` 与常见 Homebrew 路径，缺库时仅在实际解压时报错 |
| `src/wxr/pipeline/export.py` | 导出校验流程 | 去掉对系统 `sqlite3` 命令行的依赖，改用 Python 标准库校验解密结果 |
| `src/wxr/pipeline/build_export.py` | 离线导出建库 | 账号目录名去掉末尾 `_<hash>` 后缀作为自身 `wxid`，与 `core.me()` 一致 |
| `Makefile` | 构建脚本 | 精简为仅编译只读链路所需的 `wxq`、`wxdec`、`wxhook.dylib` |
| `bridge/bootstrap.py`、`bridge/yushuo_bridge.py` | 鱼说新增 | 环境诊断、抓钥编排、会话读取与导出桥接器 |
| `ocrhelper.swift` | 鱼说新增 | macOS 本机 Vision 图片文字辅助识别（原图不上传） |
| `lib/libzstd.1.dylib`（许可 `lib/LICENSE-zstd.txt`） | 随包 zstd 动态库 | 便于免 Homebrew 直接解压读取 |

*(以上内容在 `鱼说.app/Contents/Resources/wechat/` 下镜像存放。)*

---

## 3. 办案能力设计参考：法穿SI Copilot（FachuanHybridSystem）

- **参考项目**：[`Lawyer-ray/FachuanHybridSystem`](https://github.com/Lawyer-ray/FachuanHybridSystem)（法穿SI Copilot）
- **上游许可**：MIT License + **附加限制条款**（Source-Available，Copyright (c) 2026 HuangSong，允许个人自用与内部修改，限制打包转售、收费或换皮参赛）。
- **使用方式声明**：鱼说**仅参考该项目的业务模型、字段设计与办案流程思路**，全部以纯前端零依赖模块（`cases_store.json`，Win/Mac 通用）**独立重新实现**，未拷贝上游源码或任何私有数据；明确沿用其「不自动向法院提交，仅辅助准备并由人工核对确认」原则。

| 鱼说模块 / 文件（Win `ui/pages/` & Mac `web/`） | 实现的能力 | 参考的上游 `FachuanHybridSystem` 文件 |
| --- | --- | --- |
| `cases_core.js`、`cases.js` | 19 种诉讼阶段、案件链追溯（一审→二审→再审→执行） | `backend/apps/cases/services/case/case_chain_service.py`、`backend/apps/contracts/services/contract/stage_tree.py`、`frontend/src/features/material-prep/stages.ts` |
| `cases_core.js`（`calcCourtFee`） | 财产案件受理费、保全费、执行费分档估算与减半提示 | `backend/apps/cases/services/data/litigation_fee_calculator_service.py`、`backend/apps/cases/api/litigation_fee_api.py`、`backend/apps/cases/schemas/litigation_fee_schemas.py` |
| `cases_core.js`（`LPR_HISTORY`、`calcLprSegments`、`formatLprCsv`） | LPR 历史 15 节点分段计息、部分还款扣本金、CSV 导出与自定义利率 JSON | `backend/apps/finance/services/calculator/interest_calculator.py`、`backend/apps/finance/services/lpr/rate_service.py`、`backend/apps/finance/services/lpr/seed_data_loader.py`、`frontend/src/features/tools/lpr/lpr-parse.ts` |
| `cases_core.js`、`cases.js` | 收款跟踪与按案先到期冲抵 | `backend/apps/contracts/services/payment/contract_payment_service.py`、`backend/apps/contracts/services/client_payment/client_payment_service.py` |
| `cases_calendar.js`、`cases.js` | 重要日期提醒、期限清单、导出 `.ics` 与单向同步日程 | `backend/apps/agent/pi/skills/deadline-queries/SKILL.md`、`backend/mcp_server/tools/reminders/deadlines.py` |
| `cases.js`、`cases_pdf_merge.js` | 卷内目录编辑、A4 归档封面/目录打印、合并 PDF | `backend/apps/cases/services/material/case_material_archive_service.py`、`backend/apps/automation/services/sms/case_folder_archive_service.py`、`backend/apps/core/services/pdf_merge_service.py`、`frontend/src/features/workbench/components/deal-detail/archive/use-a4-report.ts` |
| `cases_doc_ai.js` | 文书拖入识别、要素提取、归档前人工逐项确认 | `backend/apps/automation/services/sms/court_sms_document_intake.py`、`backend/apps/contracts/services/contract/intake/extract_service.py`、`backend/apps/contracts/services/contract/intake/normalize.py` |

---

## 4. 法规与官方利率数据依据

| 用途 | 对应模块 | 官方来源 |
| --- | --- | --- |
| 财产案件受理费、保全费（上限 5,000 元）、执行费分档及减半规则（多种减半条件叠加仅减一次并提示复核） | `cases_core.js`（`calcCourtFee`） | [《诉讼费用交纳办法》第 13–18 条（国家行政法规库 LawID=1555）](https://xzfg.moj.gov.cn/front/law/detail?LawID=1555) |
| 内置 2019-08-20 至 2025-05-20 共 15 个 LPR 变动节点（1 年期与 5 年期以上，含起不含止、分段四舍五入至分） | `cases_core.js`（`LPR_HISTORY`） | [中国银行 LPR 历史报价](https://www.boc.cn/fimarkets/lilv/fd32/201310/t20131031_2591219.html) |

---

## 5. 随包第三方开源库与运行依赖

| 库名与版本 | 许可 | 随包位置 | 用途 |
| --- | --- | --- | --- |
| `pdf-lib` `1.17.1` | MIT | `vendor/pdf-lib.min.js`（许可 `pdf-lib-LICENSE.md`） | 双端本地离线合并 PDF 与统计页数 |
| `pdf.js` (`pdfjs-dist`) `4.10.38` | Apache-2.0 | `vendor/pdf.min.js`、`vendor/pdf.worker.min.js`（许可 `pdfjs-LICENSE.txt`） | 浏览器本地提取电子版 PDF 正文、渲染扫描 PDF 为 JPEG |
| `Vue` 3 (global prod) | MIT | Win `ui/vendor/vue.global.prod.js` | Windows 前端视图渲染框架 |
| `libzstd` | BSD / GPL 双许可 | Mac `wechat/lib/libzstd.1.dylib`（许可 `LICENSE-zstd.txt`） | macOS 微信消息 zstd 解压 |
| Flask 3.1.3、Werkzeug 3.1.9、Click 8.5.1、ItsDangerous 2.2.0、MarkupSafe 3.0.4、psutil、pycryptodome、zstandard、pilk、openpyxl 等 | 各自开源许可 | Win `siwx-backend/_internal/*.dist-info/licenses/` | Windows 后端运行依赖（随原始 `StoriesInWX` 集成） |
| Python 3.10+、`olefile`、`PyMuPDF`（不随包捆绑） | 用户本机可选 | — | Windows 可选桥接读取特殊旧版 `.doc` 与 PDF 文字层检测 |

---

## 6. 鱼说本地新增 / 独立重构文件

| 平台 | 文件 | 职责 |
| --- | --- | --- |
| Windows | `启动鱼说.cmd`、`siwx-backend/launch_yushuo.py` | 统一启动入口，通用检测 Python 3.10+（排除 `WindowsApps`），按需启动/复用本机视觉代理（`18801`–`18810`） |
| Windows | `siwx-backend/agy.cmd`、`siwx-backend/agy_bridge.py` | Antigravity CLI 流式桥接、长上下文临时文件与附件识别 |
| Windows | `siwx-backend/vision_ocr_proxy.py` | 零依赖本机回环 CORS 代理（校验 Origin/公网 HTTPS/禁重定向/12 MB 限额/不记录密钥） |
| Win & Mac | `cases_core.js`、`cases_store.js`、`cases_calendar.js`、`cases_celebrate.js`、`cases_doc_ai.js`、`cases_multi_chat.js`、`cases_pdf_merge.js` | 双端共用案件中心逻辑、纯 JS `.doc`（OLE2）提取、多选 50,000 条游标分页、完成彩带/提示音、离线 PDF 封装 |
| macOS | `Yushuo-Source/web/native_caps.js`、`main.m` 扩展 | 带请求编号的保存回执、受限 PDF 二进制导出与 A4 打印（保留旧 2.7 二进制兼容降级） |
| Windows（本机插件） | `%LOCALAPPDATA%\stories-in-wx\plugins\todos_hub.py`（不随包发布） | 记录巡检与真实未读计数修复（取消 `SessionTable.unread_count` 上限截断）、弹窗组件路径解析 |
