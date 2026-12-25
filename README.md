# Fishbone Note (v0.2.0)

一款面向 **ChatGPT**（`chatgpt.com`）与 **Gemini**（`gemini.google.com`）的 **像素动漫风** Chrome 浏览器扩展插件（Manifest V3）。采用无窗口轻量化悬浮鱼骨图形态，支持 `Ctrl + M` 一键召唤/关闭零卡顿休眠、一聊一图隔离、`Ctrl + 划词` 半透明穿透与智能阶段匹配、AI 自动识别项目阶段（内置 **DeepSeek / Google Gemini / OpenAI / 自定义** 预设）以及一键导出精美 Word (`.docx`) 总结报告。

---

## 核心功能

1. **无窗口像素动漫风鱼骨图 & `Ctrl + M` 零卡顿开关**
   - 全部悬浮 UI 挂载于独立 `Shadow DOM` 中，与宿主网页样式彻底隔离；空白区域点击穿透，最大限度减少对聊天窗口的遮挡。
   - 拖拽像素鱼头、鱼尾或鱼骨主干即可自由移动；鱼骨头右侧集成紧凑 3×2 像素微按钮：**AI 识别阶段**、**折叠**、**关闭 (`×`)**、**导出 Word** 与 **API 设置**；鱼尾左侧提供微型 `+` 新增阶段与清空按钮。
   - 按 **`Ctrl + M`** 一键召唤鱼骨图，再按 **`Ctrl + M`**（或点击 `×`）彻底关闭并休眠所有监听与 DOM，聊天窗口零卡顿。
2. **Ctrl + 划词捕获（半透明穿透 + 智能阶段识别与一键纠偏）**
   - 在对话页面按住 **`Ctrl`** 键并鼠标划词，鱼骨图自动变为 **半透明且鼠标穿透**，不妨碍选中下方文字。
   - 松开鼠标时自动结合该词句在 AI 回复中的就近章节标题与语义关键词智能匹配所属阶段，并在鼠标旁弹出可交互像素气泡，支持**一键改至其他阶段**或**撤销**。
   - 支持点击展开长文本、按阶段收起/展开鱼刺、删除及拖拽/快捷菜单跨阶段移动。
3. **一聊一图（SPA 会话级数据隔离 + 30 天自动清理）**
   - 自动监听 ChatGPT（`/c/<chatId>`）与 Gemini（`/app/<chatId>`）SPA 路由切换，按 `chatId` 在 `chrome.storage.local` 独立存取。
   - 打开新对话渲染纯内存空白鱼骨图，发出首条消息分配正式 `chatId` 后自动迁移绑定。
   - **自动空间回收**：超过 **30 天未更新** 的历史鱼骨图记录自动清理（绝不影响用户的 API 设置与偏好）。
4. **DOM 聊天读取 & AI 自动识别阶段（MV3 Service Worker 转发）**
   - 通过 `domAdapter.ts` 多层级深度适配器（支持穿透 Open Shadow DOM 与主对话区兜底）按顺序提取 `User` / `Assistant` 文本。
   - 点击鱼头旁齿轮图标配置服务商预设：**DeepSeek**（默认 `https://api.deepseek.com/v1`，支持 `deepseek-chat` / `deepseek-reasoner`）、**Google Gemini**、**OpenAI** 或 **自定义 (Custom)**；API Key 仅保存在浏览器本地 `chrome.storage.local`，所有请求经后台 Service Worker 转发规避 CORS。
   - 点击魔法棒按钮（或可选开启「对话更新后自动防抖识别」）让 AI 自动梳理关键项目阶段，并 **100% 保留和精准归类用户原有 Ctrl 划词**。
5. **一键导出结构化 Word (`.docx`) 总结报告**
   - 点击鱼头或 `Word` 按钮，将当前聊天记录 + 鱼骨阶段 + 全部用户划词交由 AI 生成结构化报告，前端直接通过 `docx` 库排版并自动下载 `项目总结_YYYY-MM-DD.docx`（含 H1/H2 标题、阶段核心结论汇总表、暖黄高亮引用块展示用户划词原句、优先级行动计划表）。
   - 导出成功后自动询问是否删除当前鱼骨图内容，可一键清空释放空间或选择保留。

---

## 本地开发与构建

### 环境要求
- Node.js 18+ / npm 9+
- Google Chrome 或任意 Chromium 内核浏览器

### 安装依赖与构建

```bash
npm install
npm run build
```

> Windows PowerShell 如遇 `.ps1` 执行策略限制，请改用 `npm.cmd install` 与 `npm.cmd run build`。

---

## 在 Chrome 开发者模式下加载

1. 执行 `npm run build`，生成 `dist/` 目录。
2. 打开 Chrome 地址栏访问 `chrome://extensions/`，开启右上角 **「开发者模式」**。
3. 点击 **「加载已解压的扩展程序」**，选择本项目的 `dist/` 目录。
4. 打开或刷新 `https://chatgpt.com` 或 `https://gemini.google.com` 即可使用（按 `Ctrl + M` 随时召唤/关闭；点击鱼头旁齿轮图标填入你的 DeepSeek / Gemini / OpenAI API Key）。

> **升级重载提示**：每次重新构建后，请在 `chrome://extensions/` 点击 **Fishbone Note** 卡片上的刷新图标，并按 `F5` 刷新已打开的聊天标签页。

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。
