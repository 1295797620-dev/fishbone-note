# Fishbone Note (v0.2.0)

一款面向 **ChatGPT**（`chatgpt.com`）与 **Gemini**（`gemini.google.com`）的 **像素动漫风** Chrome 浏览器扩展插件（Manifest V3）。采用极简无窗口悬浮鱼骨图形态，支持一聊一图隔离、`Ctrl + 划词` 半透明穿透捕获、AI 自动识别项目阶段以及一键导出精美 Word (`.docx`) 总结报告。

---

## 核心功能（Phase 1 + Phase 2）

1. **无窗口像素动漫风鱼骨图**
   - 全部悬浮 UI 挂载于独立 `Shadow DOM` 中，与宿主网页样式彻底隔离；空白区域点击穿透，最大限度减少对聊天窗口的遮挡。
   - 拖拽像素鱼头、鱼尾或鱼骨主干即可自由移动；鱼骨头右侧集成紧凑 2×2 像素微按钮：**AI 识别阶段**、**折叠鱼骨图**、**导出 Word**、**API 设置**；鱼尾左侧提供微型 `+` 新增阶段与清空按钮。
2. **Ctrl + 划词捕获（半透明穿透不挡词）**
   - 在对话页面按住 **`Ctrl`** 键并鼠标划词，鱼骨图自动变为 **半透明且鼠标穿透**，不妨碍选中下方文字；松开鼠标即添加到当前激活阶段并弹出像素 RPG Toast 提示。
   - 支持点击展开长文本、按阶段收起/展开鱼刺、删除及拖拽/快捷菜单跨阶段移动。
3. **一聊一图（SPA 会话级数据隔离）**
   - 自动监听 ChatGPT（`/c/<chatId>`）与 Gemini（`/app/<chatId>`）SPA 路由切换，按 `chatId` 在 `chrome.storage.local` 独立存取。
   - 打开新对话渲染全新空白临时鱼骨图，发出首条消息分配正式 `chatId` 后自动将临时态鱼骨图迁移绑定到该会话。
4. **DOM 聊天读取 & AI 自动识别阶段（Background Service Worker 转发）**
   - 通过 `domAdapter.ts` 按顺序提取当前对话 `User` / `Assistant` 文本。
   - 点击鱼头旁齿轮图标配置 **OpenAI 兼容接口** 或 **Google Gemini 原生 API**（Base URL / API Key / Model Name），所有请求通过 MV3 `background` Service Worker 转发，规避 CORS。
   - 点击魔法棒按钮（或可选开启「对话更新后自动防抖识别」）让 AI 自动梳理关键项目阶段，并 **100% 保留和智能归类用户原有 Ctrl 划词**。
5. **一键导出结构化 Word (`.docx`) 总结报告**
   - 点击鱼头或文档按钮，将当前聊天记录 + 鱼骨阶段 + 全部用户划词发给 AI 生成结构化报告 JSON，前端通过 `docx` 库直接构建并下载 `项目总结_YYYY-MM-DD.docx`（含 H1/H2 标题、阶段核心结论汇总表、高亮引用块展示用户划词原句、行动计划表）。

---

## 本地开发与构建

```bash
npm install
npm run build
```

> Windows PowerShell 如遇 `.ps1` 执行策略限制，请改用 `npm.cmd install` 与 `npm.cmd run build`。

---

## 在 Chrome 开发者模式下加载与重载注意点

1. 打开 `chrome://extensions/`，开启右上角 **「开发者模式」**。
2. 首次加载点击 **「加载已解压的扩展程序」**，选择 `dist/` 目录。
3. **从 Phase 1 升级到 Phase 2 时（重要）**：
   - 由于 `manifest.json` 新增了 `background` Service Worker 和 `host_permissions`，请务必在 `chrome://extensions/` 点击 **Fishbone Note** 卡片上的 **刷新图标**（若提示权限更新请点击确认）。
   - 重新加载插件后，**必须手动刷新已打开的 ChatGPT / Gemini 标签页**，否则旧页面上的 Content Script 会提示 `扩展刚重新加载，请刷新当前聊天页面后再试`。
   - 可在 `chrome://extensions/` 的插件卡片中点击 **「检查视图：Service Worker」** 查看后台 AI 请求日志，便于调试自定义 API 接口。
