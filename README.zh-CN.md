<img src="assets/icon.png" alt="" width="96">

# Merong Docs

[English](README.md)

Merong Docs 为 Paseo 提供只读文档预览。

## 阅览体验

- **工作区文件。** 从聊天链接或文件树打开 Markdown（`.md`、`.markdown`、`.mdown`、`.mkd`、`.mkdn`、`.mdwn`）、`.pdf`、`.docx`、`.xlsx` 和 `.pptx`。在 Paseo 的「打开位置」里，可分别设置聊天链接和文件树打开在主面板还是侧边。各预览器在操作区上方显示文件大小，Markdown 还显示行数。桌面端的 Markdown 排版宽度跟随 Paseo 的「外观 → 内容宽度」。
- **连续页面。** PDF 和带排版的 Office 预览按页上下排列。100% 时每页完整显示，宽度或高度贴合可用区域。拖动滑杆或输入 25% 至 400% 的百分比可调整缩放，鼠标悬停工具栏图标可查看提示。滚轮上下滚动，按住左键拖动平移。按住 `Ctrl` 或 `⌘` 滚动可围绕指针缩放。点击预览后按 `+`、`-`、`0` 放大、缩小或恢复适合页面，鼠标停在预览区时也可按住 `Ctrl` 或 `⌘` 使用这三个按键。点击预览后还可以用方向键平移，或按 `Page Up`、`Page Down` 上下滚动。原生 App 支持双指缩放和单指平移。
- **Excel 工作表。** 在网格中双向滚动，按底部标签切换工作表。网格显示行号和列标，保留合并单元格和基础样式。列宽随内容扩展，长文本换行并增加行高。桌面端可使用同样的缩放和滚动快捷键，按 `0` 恢复 100%。开启「拖动表格」后可用左键向任意方向拖动，也可直接用鼠标中键拖动。手机上可双指缩放、单指平移。
- **外部编辑。** 在 Paseo 桌面客户端中，本机守护进程上的文件可通过「在外部打开」交给系统默认应用打开原件。浏览器和桌面端的远程工作区下载副本。iOS 和 Android 通过系统分享交给其他 App。Android 系统分享不可用时，可从 Paseo 文件菜单下载副本。

Markdown 排版预览中的围栏代码块支持 Bash、PowerShell、Python、TypeScript、Rust 等语言的语法高亮。终端会话可标记为 `console` 或 `terminal`。过长或语言标记无法识别的代码块按纯文本显示。

Markdown 支持文档内链接和带行号的只读源码。桌面与平板的宽面板默认左侧显示排版预览，右侧显示源码。手机和窄面板可手动开启「分屏显示预览和源码」，上方为预览，下方为源码。已打开的分屏会随预览面板宽度自动调整排列。滚动任意一侧时另一侧会跟随。点预览块旁的源码按钮会短暂高亮对应原文，原文在视野外时会滚动到对应位置。源码可直接选择并复制文字。预览也会显示 YAML 文件头，并遵循表格的列对齐设置。

在 Markdown 面板中点「查找」或按 `Ctrl+F` / `Cmd+F`，即可搜索全文，包括尚未加载的部分。查找保持当前视图，在预览里标出命中区块，在源码里高亮具体文字。查找栏显示当前匹配与总数，提供区分大小写、全词和正则选项。按 `Enter` 或 `Shift+Enter` 切换匹配，按 `Escape` 关闭。

PDF 和 Office 排版预览使用与 Markdown 一致的查找控件，输入时直接在页面或幻灯片上高亮匹配内容。查找栏浮在内容区上方，页面保持原缩放。可用鼠标拖选或手指长按选取并复制文字。PDF 的选取和查找需要文件含有文字层。PowerPoint 默认在左侧显示缩略图，可点击跳页，也可用工具栏按钮收起以腾出阅读空间。Excel 查找栏输入 `X604` 等地址可同时定位该单元格并查找匹配文本，也可开启「仅查找单元格地址」直接跳转。可直接选取单元格内的文字，手机上也可点选单元格复制完整内容。右键或长按单元格，可以分别冻结或解除冻结该行、该列。

### 桌面快捷键

在「设置 → 插件 → Merong Docs → 阅读器 → 键盘快捷键」中，可逐项选择预设、输入自定义组合键或选择「不设置」。「默认」恢复单项键位，「恢复全部快捷键」仅恢复快捷键设置。滚轮缩放和强制拖动可选择修饰键，强制拖动也可选空格键。

| 操作 | 默认键位 | 适用范围 |
| --- | --- | --- |
| 强制拖动 | 按住空格键并用左键拖动 | PDF、Word、PowerPoint、Excel |
| 放大 / 缩小 / 重置 | `+` 或 `=`、`-`、`0`，也可配合 `Ctrl` 或 `⌘` | PDF、Word、PowerPoint、Excel |
| 围绕指针缩放 | `Ctrl` / `⌘` + 滚轮 | PDF、Word、PowerPoint、Excel |
| 平移 / 滚动一屏 | 方向键 / `Page Up`、`Page Down` | 已聚焦的 PDF、Word、PowerPoint、Excel 预览区 |
| 打开 / 关闭查找 | `Ctrl+F` 或 `⌘+F` / `Esc` | Markdown、PDF、Word、PowerPoint、Excel |
| 下一个 / 上一个匹配 | `Enter` / `Shift+Enter` | 查找框 |
| 关闭单元格菜单 | `Esc` | Excel 单元格菜单 |

控件仍保留标准按键。例如在页码或倍率框按 `Enter` 确认，聚焦缩放滑杆后可使用方向键及 `Home` / `End`。

| Markdown 预览与源码 | PDF、Office 与快捷键 |
| --- | --- |
| ![Markdown 排版与带行号的源码分屏联动](assets/markdown-en.png) | ![PDF、Word、Excel 和 PowerPoint 预览，以及强制拖动和滚轮缩放的快捷键设置](assets/documents-en.png) |

## 安装

Paseo 客户端和守护进程均需 0.17.5 或更新版本。通过 [npm](https://www.npmjs.com/package/merong-docs) 安装 **Merong Docs**：

```sh
paseo plugin install merong-docs
```

或直接安装本检出的目录：

```sh
paseo plugin install /path/to/merong-docs
```

从 GitHub 构建并安装时，守护进程主机需要 Node.js 22 或更高版本、npm 及下文列出的 Rust 工具。

聊天链接和文件树都使用 Paseo 已保存的文件关联。如果 Paseo 询问打开方式，选择 Merong Docs 并记住。Paseo 使用简体中文时显示中文插件控件，其余语言使用英文。

在手机上，文件直接在 Paseo 的文件面板内预览。点击 Paseo 的 × 关闭预览。

## 数据和限制

插件读取当前工作区内的文件，守护进程通过 Paseo 连接发送预览结果。npm 包内置 WebAssembly 引擎和一份简体中文字体，Word 和 PowerPoint 共用。Word 和 PowerPoint 排版可使用守护进程主机上已安装的字体。原字体缺失或字形不全时可使用兼容字体，内置简体中文字体用于兜底。主机字体差异可能影响换行和分页。首次打开排版预览时，会把整个文件转成 PDF，图片较多的演示文稿可能需要多等几秒。转换进程在开始绘制页面前退出，翻页、搜索和选取文字复用缓存的 PDF。部分嵌入图表可能与原件显示不同或留白。排版不可用时，Word 和 PowerPoint 可查看基本文本。

| 格式 | 文件大小 | 其他限制 |
| --- | --- | --- |
| Markdown | 无固定文件体积上限，回归测试覆盖约 128 MiB | 预览和源码分批读取，行数与全文索引独立加载。 |
| PDF | 192 MiB | 可见页面逐页渲染。 |
| Word 和 PowerPoint | 48 MiB | 排版预览允许解压后 256 MiB，生成的 PDF 上限 64 MiB。 |
| Excel | 64 MiB | 每张表最多 8,192 行、256 列、80,000 个非空单元格和 400,000 字节文本。读取的单个 XML 部件最多 4 MiB。 |

文件大小和行数跟随 Paseo 的界面字号。浏览器和桌面客户端的 Markdown 源码跟随 Paseo 的代码字体、代码字号和语法配色。原生 App 源码使用平台等宽字体并随系统文字缩放。

开发时可运行 `npm ci --include=dev --ignore-scripts`、`npm run typecheck`、`npm test` 和 `npm run test:office`。`npm run test:large` 现场生成接近上限的文件，检查首屏和后续阅读耗时。从源码构建需 Rust 1.92 或更高版本、`wasm32-unknown-unknown` 编译目标及 `wasm-bindgen-cli` 0.2.115。GitHub Actions 在 Linux 上使用 Node.js 22 和 24 验证发布包，测试使用隔离的用户目录、空的命令路径和离线 npm 安装。使用 npm 包时无需另装 Rust 或 Office。

Rust 负责工作簿的 XML、样式和尺寸，Markdown 的标题、引用和表格边界，以及页面 JPEG 编码。客户端通过流式解析保持 Markdown 的交互。PDFium 负责绘制 PDF 页面，并提供选择、复制和搜索用的文字坐标。Word 和 PowerPoint 共用 [office2pdf 0.11.1](https://github.com/developer0hye/office2pdf/tree/v0.11.1)。插件市场介绍备有[简体中文](OVERVIEW.zh-CN.md)与 [English](OVERVIEW.md) 版本。

`npm run pack:release` 生成包含渲染进程和锁定依赖的 npm 压缩包。`npm run check:package` 还会在临时目录安装该包，验证关闭生命周期脚本后仍可安装。
