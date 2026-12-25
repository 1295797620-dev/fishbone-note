# Fishbone Note

一款面向 **ChatGPT**（`chatgpt.com`）与 **Gemini**（`gemini.google.com`）的 Chrome 浏览器扩展插件（Manifest V3）。在进行复杂项目讨论或科研构思时，帮助你通过悬浮**鱼骨图**实时划词捕获灵感、整理阶段脉络，并一键生成结构化总结 Prompt。

---

## Phase 1 MVP 核心功能

1. **Shadow DOM 悬浮鱼骨图面板**
   - 全部悬浮 UI 挂载于独立 `Shadow DOM` 中，与宿主网页样式彻底隔离，不受深色/浅色主题干扰。
   - 支持自由拖拽移动、视口边界自动限制、一键折叠为悬浮球（显示当前捕获数量徽标）及再次展开。
   - 默认提供 3 个阶段节点：**需求定义**、**方案设计**、**落地执行**；支持新增阶段、双击/按钮重命名、删除阶段，以及点击切换当前“激活阶段”。
2. **Shift + 划词实时捕获**
   - 在 ChatGPT 或 Gemini 对话页面中，**按住 `Shift` 键并用鼠标选中任意非空文本**，松开鼠标即自动添加为当前激活阶段下的一条“鱼刺”。
   - 鼠标附近弹出轻量 Toast 提示（如 `已添加到：方案设计`）。
   - 支持点击展开长文本、删除单条鱼刺，以及**拖拽或通过快捷按钮**将鱼刺移动到其他阶段。
3. **按会话 URL 隔离持久化**
   - 基于 `chrome.storage.local` 持久化数据，自动识别 ChatGPT（`/c/<id>`）和 Gemini（`/app/<id>`）的 SPA 路由切换并按会话隔离存储。
4. **一键导出给 AI 总结**
   - 点击面板顶部或鱼头处的 **「导出给 AI 总结」**，自动将鱼骨图组装为结构化 Markdown 总结指令。
   - 自动复制到剪贴板，并尝试直接填入当前对话的聊天输入框，提示确认发送。

---

## 本地开发与构建

### 环境要求
- Node.js 18+ / npm 9+
- Google Chrome（或任意基于 Chromium 的浏览器）

### 安装依赖与构建

```bash
npm install
npm run build
```

构建成功后，会在项目根目录生成可直接加载的 `dist/` 目录。

如需开发模式（支持 CRXJS 热更新）：

```bash
npm run dev
```

---

## 在 Chrome 开发者模式下加载 `dist` 测试

1. 确认已执行 `npm run build`，项目目录下存在 `dist/` 文件夹（内含 `manifest.json`）。
2. 打开 Chrome 浏览器，在地址栏输入并访问：
   ```text
   chrome://extensions/
   ```
3. 打开页面右上角的 **「开发者模式」（Developer mode）** 开关。
4. 点击左上角的 **「加载已解压的扩展程序」（Load unpacked）**。
5. 选择本项目的 `dist` 目录（例如：`C:\Users\12957\.gemini\antigravity\scratch\fishbone-note\dist`）。
6. 加载完成后，打开或刷新 [https://chatgpt.com](https://chatgpt.com) 或 [https://gemini.google.com](https://gemini.google.com)：
   - 页面右上角会自动出现 **Fishbone Note** 悬浮鱼骨图面板。
   - 点击某个阶段将其设为激活态，在对话内容中**按住 `Shift` 键划词选中文字**，即可看到提示并新增鱼刺。
   - 拖拽鱼刺到其他阶段卡片，或点击「导出给 AI 总结」一键填充并复制总结 Prompt。
   - 点击浏览器工具栏上的 Fishbone Note 图标，可随时重置悬浮面板位置并展开视图。

> **提示**：每次修改源码重新执行 `npm run build` 后，请在 `chrome://extensions/` 中点击 **Fishbone Note** 卡片上的刷新图标，然后刷新 ChatGPT / Gemini 页面即可生效。
