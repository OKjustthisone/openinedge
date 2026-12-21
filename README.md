# 在 Edge 中打开 (Open in Microsoft Edge) - Chrome 扩展

一款轻量、快速且高效的 Google Chrome 浏览器扩展，实现**一键将当前网页、选中的超链接，或当前窗口的全部标签页在 Microsoft Edge 浏览器中打开**。

---

## ✨ 核心功能

- ⚡ **工具栏一键唤起**：点击扩展栏图标，瞬间将当前标签页在 Edge 浏览器中打开。
- 🗂️ **整窗批量打开**：一键把当前 Chrome 窗口里的所有标签页（例如 10 个页面）一次性发送到 Edge，并支持在新的 Edge 窗口中按原顺序打开。
- 🖱️ **智能右键菜单**：
  - 在网页空白处右键：选择 **“在 Edge 中打开此页面”**。
  - 在网页空白处、标签页上或扩展图标上右键：选择 **“在 Edge 中打开当前窗口所有标签页”**。
  - 在任意超链接上右键：选择 **“在 Edge 中打开此链接”**（直接在 Edge 中打开目标链接，无需在 Chrome 中先行打开）。
- ⌨️ **全局快捷键**：
  - <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>E</kbd>：在 Edge 中打开当前网页。
  - <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>A</kbd>：在 Edge 中打开当前窗口所有标签页。
- ⚙️ **灵活配置项**：
  - **自动关闭标签页**：支持设置在 Edge 打开后是否自动关闭 Chrome 对应的标签页。
  - **批量打开选项**：可设置是否新建 Edge 窗口、批量打开后是否关闭 Chrome 标签页。
  - **右键菜单开关**：可自由开启或关闭右键上下文菜单。
  - **双模式支持**：
    - **系统内置协议模式（默认推荐）**：无需额外安装任何软件，载入扩展即开即用。
    - **Native Messaging 宿主模式（进阶）**：彻底避免浏览器协议确认弹窗；批量打开时可用一条命令将全部标签页放入同一个新 Edge 窗口。

---

## 🚀 安装与使用指南

### 第一步：在 Chrome 中加载扩展

1. 打开 Google Chrome 浏览器，在地址栏输入并回车进入：
   ```text
   chrome://extensions/
   ```
2. 开启右上角的 **「开发者模式」 (Developer mode)** 开关。
3. 点击左上角的 **「加载已解压的扩展程序」 (Load unpacked)** 按钮。
4. 在弹出的文件选择框中，选中本项目所在的根目录：
   ```text
   c:\Users\xin.zhou\Downloads\my app\extension\openinedge
   ```
5. 加载完成后，建议在 Chrome 右上角扩展拼图图标中，将 **「在 Edge 中打开」** 固定到工具栏。

---

### 第二步：日常使用

| 操作方式 | 使用说明 |
| :--- | :--- |
| **一键点击** | 点击工具栏的 Edge 蓝绿图标，当前网页立即在 Edge 中启动。 |
| **快捷键** | 按下 <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>E</kbd> 打开当前网页。 |
| **批量快捷键** | 按下 <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>A</kbd> 打开当前窗口所有标签页。 |
| **右键链接** | 在网页上的任何链接上右键，点击“在 Edge 中打开此链接”。 |
| **右键页面** | 在网页空白处右键，点击“在 Edge 中打开此页面”。 |
| **右键批量** | 在页面空白处、标签页或扩展图标上右键，点击“在 Edge 中打开当前窗口所有标签页”。 |
| **设置页批量** | 进入扩展选项页，在“批量打开”卡片中点击“全部在 Edge 中打开”，可先查看将发送的标签页数量。 |

---

### 第三步：偏好设置（可选）

1. 右键点击扩展栏图标，选择 **「选项」**（或在 `chrome://extensions` 页面点击本扩展的“扩展程序选项”）。
2. 可根据您的使用习惯配置：
   - 是否在打开 Edge 后自动关闭当前 Chrome 标签页。
   - 批量打开时是否创建全新的 Edge 窗口，以及批量打开后是否关闭这些 Chrome 标签页。
   - 自定义快捷键（点击“配置快捷键”跳转）。

> 💡 **批量打开提示**：系统协议模式会逐个唤起 Edge，首次使用可能需要确认系统协议弹窗；如需一键把 10 个甚至更多标签页整齐地放入同一个新 Edge 窗口，建议启用下方的 Native Messaging 宿主模式。Chrome 的 `chrome://`、`chrome-extension://` 等内部页面会被自动跳过。

---

## 🛠️ (进阶可选) 启用 Native Messaging 宿主模式

如果您希望彻底消除 Windows 首次调起外部协议时的“是否打开”确认框：

1. 打开扩展根目录下的 `native-host` 文件夹。
2. 双击运行 `install.bat`。
3. 按照提示输入您的 Chrome 扩展 ID（在 `chrome://extensions` 页面中复制），或直接回车。
4. 进入扩展设置页面，将唤起方式切换为 **「Native Messaging 本地宿主模式」** 并点击“检测宿主状态”即可。

> 批量打开时，Native 模式会用一条 `msedge.exe --new-window URL1 URL2 ...` 命令把所有标签页放进同一个新的 Edge 窗口；如果宿主未安装，扩展会自动回退到系统协议模式逐个唤起。

---

## 📁 目录结构

```text
openinedge/
├── manifest.json              # Chrome Manifest V3 配置文件
├── background.js              # Service Worker 后台脚本（核心事件与协议处理）
├── README.md                  # 说明文档
├── icons/                     # 扩展图标资源
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   ├── icon128.png
│   └── icon.svg
├── options/                   # 设置页面
│   ├── options.html           # 设置页面结构
│   ├── options.css            # Fluent UI 设计风格样式
│   └── options.js             # 设置数据读取与存储逻辑
└── native-host/               # 进阶 Native Messaging 宿主与安装脚本
    ├── open_in_edge.py        # Python 原生消息通信处理
    ├── open_in_edge.bat       # Windows 启动包装脚本
    ├── install.bat            # 一键注册注册表脚本
    └── uninstall.bat          # 卸载清理脚本
```
