# 三端数据契约（DATA_CONTRACT）

移动端必须严格兼容 Windows 与 macOS 桌面版现用的 **`cases_store.json`** 格式，确保任意一端导出的文件可在另一端无损校验、合并或替换。

> 所有字段名、枚举值与校验规则对齐桌面端 `cases_core.js`。

---

## 1. 案件库：`cases_store.json`

顶层结构：

```json
{
  "app": "yushuo-cases-1",
  "version": 1,
  "cases": [],
  "deadlines": [],
  "payments": [],
  "archiveDocs": [],
  "customLprRates": []
}
```

### 安全与校验规则

- 必须校验 `app === "yushuo-cases-1"` 且 `version === 1`。
- 拒绝包含 `__proto__`、`constructor`、`prototype` 的键，对象嵌套深度上限 `30`。
- 每个数组内记录主键唯一（`customLprRates` 以 `date` 为键，其余以 `id` 为键），主键禁止含换行符 `\r` / `\n`。
- `deadlines`、`payments`、`archiveDocs` 的 `caseId` 必须指向 `cases` 中已存在的 `id`。
- 合并策略（同主键）：**保留已有值，仅用导入记录补缺**；合并后再次整库校验通过才可落盘。

### 枚举值

- **`CASE_TYPES`（7 种案件类型）**：
  `civil`（民事）、`criminal`（刑事）、`administrative`（行政）、`labor`（劳动）、`intl`（涉外）、`special`（专项）、`advisor`（法律顾问）

- **`CASE_STAGES`（19 种诉讼阶段）**：
  | `id` | `label` | `category` |
  | --- | --- | --- |
  | `mediation` | 诉前调解 | 诉前 |
  | `preserve` | 诉前保全 | 诉前 |
  | `first_file` | 一审立案 | 一审 |
  | `first_trial` | 一审审理 | 一审 |
  | `first_judgment` | 一审宣判 | 一审 |
  | `appeal_file` | 二审立案 | 二审 |
  | `appeal_trial` | 二审审理 | 二审 |
  | `appeal_judgment` | 二审裁判 | 二审 |
  | `retrial_apply` | 再审申请 | 再审 |
  | `retrial` | 再审审理 | 再审 |
  | `protest` | 申诉/抗诉 | 监督 |
  | `enforce_file` | 执行立案 | 执行 |
  | `enforce` | 执行中 | 执行 |
  | `suspended` | 终结本次执行 | 执行 |
  | `terminated` | 执行终结 | 执行 |
  | `bankruptcy` | 破产债权申报 | 破产 |
  | `investigation` | 侦查 | 刑事 |
  | `prosecution` | 审查起诉 | 刑事 |
  | `criminal_trial` | 刑事审判 | 刑事 |

### 各表核心字段

- **`cases[]`**：`id` (string*), `title` (string*), `caseNo?`, `court?`, `client?`, `caseType?` (`CASE_TYPES`), `stage?` (`CASE_STAGES`), `rootId?`, `parentId?`, `closed?` (boolean), `account?`, `session?`, `note?`
- **`deadlines[]`**：`id` (string*), `caseId` (string*), `title` (string*), `date` (`YYYY-MM-DD`*), `done?` (boolean), `synced?` (string[]), `note?`
- **`payments[]`**：`id` (string*), `caseId` (string*), `type` (`"receivable" | "received" | "refund" | "invoice"`*), `amount` (number > 0，单位元*), `date?` (`YYYY-MM-DD`), `dueDate?` (`YYYY-MM-DD`), `note?`
- **`archiveDocs[]`**：`id` (string*), `caseId` (string*), `title` (string*), `pages` (int `1..1000000`*), `category?`, `note?`
- **`customLprRates[]`**：`date` (`YYYY-MM-DD`，须晚于 `2025-05-20`*), `lpr1y` (number `> 0` 且 `<= 100`，最多 4 位小数*), `lpr5y` (number `> 0` 且 `<= 100`，最多 4 位小数*)

---

## 2. 计算规则（必须通过桌面端同口径单测）

- **LPR 分段计息**：
  - 内置 15 个历史节点（`2019-08-20` 至 `2025-05-20`）。
  - 含起日不含止日，分段四舍五入至分（`BigInt` 定点运算，避免浮点误差）。
  - 支持 `1y` / `5y`、倍数、基点加减、360 / 365 年天数、部分还款（还款当日扣减本金）与 CSV 导出。
- **诉讼费核对（仅财产案件）**：
  - 按《诉讼费用交纳办法》第 13–18 条逐档计算。
  - 受理费：1 万以内 50 元起，依次 2.5% / 2% / 1.5% / 1% / 0.9% / 0.8% / 0.7% / 0.6% / 0.5%。
  - 简易 / 撤诉 / 反诉减半条件重叠时仅减半一次，并提示律师复核。
  - 保全费封顶 `5,000` 元；无执行金额时提示 `50–500` 元区间。
- **收款冲抵**：
  - 按案件分别汇总 `received - refund` 与 `receivable`；逾期判定按 `dueDate` 先到期先冲抵。

---

## 3. 记录总结与待办同步包（供桌面端 → 移动端单向导入）

建议移动端支持导入精简 JSON 包：

```json
{
  "app": "yushuo-sync-1",
  "version": 1,
  "exportedAt": 1798704000,
  "watchedChats": [
    { "id": "demo_group_1", "title": "示例项目群", "isGroup": true, "unreadCount": 0 }
  ],
  "summaries": [
    { "id": "sum_1", "chatId": "demo_group_1", "chatTitle": "示例项目群", "createdAt": 1798703900, "msgCount": 12, "summary": "脱敏示例摘要。", "highlights": ["要点一"] }
  ],
  "todos": [
    { "id": "td_1", "title": "示例待办", "dueDate": "2027-01-05", "time": "", "priority": "medium", "done": false, "sourceChatTitle": "示例项目群" }
  ],
  "events": [
    { "id": "ev_1", "title": "示例日程", "date": "2027-01-06", "time": "10:00", "endTime": "11:00", "location": "", "done": false }
  ]
}
```
