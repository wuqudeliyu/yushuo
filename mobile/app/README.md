# 鱼说移动工作台

使用 Node.js 22.13+ 或 24、npm 11 和 Expo SDK 54。在 mobile/app 下运行以下命令。

```sh
npm ci
npm start
npm run android
npm run ios
npm run web
npm run check
```

启动命令任选一种。Android 本地构建需要 JDK 17 和 Android SDK，iOS 需要完整 Xcode 和 CocoaPods。Expo Go 需匹配 SDK 54。Web 仅用于界面预览，原生能力以安装包为准。单独检查可用 `npm test`、`npm run lint`、`npm run typecheck`。

应用默认打开监听对象。设置中可选跟随系统、浅色、深色。主题偏好保存在设备上。

## 在本机体验

1. 在监听对象页选择「体验脱敏示例」。核对数量后可查看分组、折叠、长按手柄换序。在日历中可切换月、周、日、列表和待办。
2. 在空案件库选择「预览脱敏示例」。确认合并后可查看案件链，添加重要日期、收款和目录条目。导入原始 JSON 仅用于可信文件，覆盖前请先导出备份。
3. 在「设置 → 桌面文件同步」使用[系统文件签名方案](SYNC.md)。分别交换案件与总结日程，配对密钥与模型 API Key 完全分离。
4. 识别归档可直接手录。启用识别时，在设置输入本人有权使用的 OpenAI 兼容地址、接入点或模型 ID 与密钥。预设可改，模型与区域端点以服务商账户为准。切换地址需重新输入密钥。完整配置仅存 SecureStore，Web 预览不提供凭据持久化。

仅在用户确认发送后才请求 AI 接口。远程地址要求 HTTPS，回环 HTTP 仅用于本机调试且可能受系统传输策略限制。拍照最长边 1600 像素。文本文件上限 500 KB，按 UTF-8 读取。PDF 上限 12 MB，使用兼容接口的文件输入格式，模型不支持时可改用照片或手录。核对页的期限默认不勾选。金额放入案件备注，不推定为应收款。归档目录记录元数据，原始文件自行保管。

## 计算和数据边界

- 单笔金额上限 9 万亿元，精确到分。LPR 按含起不含止的实际天数计算，变更日先扣还款，逐段四舍五入。内置节点截至 2025-05-20，之后沿用最后报价，可另行补充。自定义利率按桌面 v3.4 校验，要求大于 0 且不超过 100，最多四位小数。契约中写作 0–100，零值不能回导到该版桌面端。
- [中国银行 LPR 历史报价](https://www.boc.cn/fimarkets/lilv/fd32/201310/t20131031_2591219.html)与[《诉讼费用交纳办法》](https://www.court.gov.cn/zixun/xiangqing/5092.html)供逐项核对。诉讼费估算限财产案件。重要日期只记录输入和人工确认的日期。
- 原生业务数据通过 expo-sqlite 保存在设备应用目录，未增加数据库加密。导出文件含明文。仅使用可信存储，测试阶段请使用合成数据。系统文件选择器可读取不超过 12 MB 的单个文件。应用不读取微信私有数据。
- 组件使用 Expo、React Native、Lucide 与 @noble/hashes。保留各自的许可和仓库根目录 ATTRIBUTION.md 的来源说明。

## 本地构建

在新解压的源码目录进入 mobile/app。准备 Node.js 24、npm 11、JDK 17、Android SDK Platform 36、Build Tools 36.0.0 和 35.0.0、NDK 27.1.12297006 及 CMake 3.22.1。保证 Android 工具能找到 SDK 和 JDK。执行以下命令生成 ARM64 测试包。

```sh
npm ci
npm run check
npx expo install --check
npx expo prebuild --no-install --platform android
cd "android"
./gradlew :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=4
./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=4
```

Windows 使用 gradlew.bat。x86_64 模拟器请改用对应 ABI。调试 APK 在 `android/app/build/outputs/apk/debug/app-debug.apk`，需要 Metro。在 mobile/app 下运行 `npx expo start --localhost`，另一个终端用 `adb reverse tcp:8081 tcp:8081` 后启动应用。离线测试包在 `android/app/build/outputs/apk/release/app-release.apk`，含 JS 与资源。Expo 默认本地工程的 release 变体也使用开发签名，仅供内部测试。发布前另配正式签名和自有应用标识。

iOS 需要 macOS、完整 Xcode、CocoaPods 与模拟器运行时，使用 `npm run ios`。EAS 的 preview 配置用于 Android APK 或 iOS 模拟器，远程构建需要独立授权和项目绑定。详见[真机验收清单](../QA_CHECKLIST.md)。
