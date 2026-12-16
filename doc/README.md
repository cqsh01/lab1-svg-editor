# Lab 2 第一部分 · VS Code 插件实践报告

[安装与启动](../vscode-extension/README.md) · [示例 SVG](../vscode-extension/examples/demo/example.svg) · [开发与 AI 协作日志](development-log.md)

本文以插件 `0.1.0`（`f617ae5`）为基线，记录文件误标与深层大纲两次修正。第 7 节区分基线样本结果和本轮回归结果。

## 1. 实验目标

在 VS Code 的资源管理器中识别 SVG 文件，在原生大纲中展示元素层级，并支持从大纲跳转到源码。通过这两项功能，分析宿主与扩展如何分工，以及 Phase 1 的解析、模型和遍历设计能否复用。

## 2. 功能实现与运行效果

### 2.1 A.1 SVG 文件标记

在[示例工作区](../vscode-extension/examples/demo/)中，只有文件 `example.svg` 旁显示 `[]`。普通文件 `notes.txt` 和目录 `folder.svg` 的标记位为空。标记由 Explorer 显示，磁盘上的文件名和内容保持原样。[文件标记截图](../vscode-extension/docs/images/svg-badge.png)

第一轮迭代增加了文件名前缀过滤。提供器跳过以 `._` 开头的文件，避免误标 macOS 的 AppleDouble 元数据。该规则也会跳过同前缀的合法 SVG。四组本地样本中，633 个 AppleDouble 文件的误标全部消除，其他 633 个同后缀文件的标记保持原样。[复现、取舍与复测](development-log.md#第一轮迭代--macos-外置盘的-svg-文件误标)

### 2.2 A.2 SVG 大纲与源码定位

展开 `svg → g#flow` 后，点击 `rect#start` 定位到示例第 3 行第 6 列。展开同级的 `g#labels`，其下没有 id 的文字元素显示为 `text`。[大纲定位截图](../vscode-extension/docs/images/svg-outline.png)

### 2.3 未保存编辑与异常输入

在同一个 VS Code 1.105.1 开发宿主窗口中，将第 3 行的 `id="start"` 改成 `id="draft"`，保持未保存。大纲随即显示 [`rect#draft`](../vscode-extension/docs/images/svg-outline-draft.png)。对照下图中的第 8 行和左下角大纲，点击图片可查看原图。

| 删除 `>` 后，XML 不完整 | 撤销删除后，XML 恢复完整 |
| --- | --- |
| [![第 8 行只剩 `</svg`，左下角大纲提示找不到符号](../vscode-extension/docs/images/svg-outline-incomplete.png)](../vscode-extension/docs/images/svg-outline-incomplete.png) | [![第 8 行恢复为 `</svg>`，左下角重新出现 rect#draft 与 text](../vscode-extension/docs/images/svg-outline-recovered.png)](../vscode-extension/docs/images/svg-outline-recovered.png) |
| 左下角显示 `No symbols found in document 'example.svg'`。 | 大纲重新显示 `svg → g#flow → rect#draft` 和 `g#labels → text`。 |

两张图的文件标签上都有未保存圆点。磁盘上的矩形仍叫 `start`，恢复的大纲显示的是 `draft`，说明插件读取了当前编辑内容。整个过程中没有保存文件或重启扩展。

### 2.4 一分钟演示

完成[安装与编译](../vscode-extension/README.md#运行示例)后，在 VS Code 中打开 `vscode-extension/`，按 **F5** 启动扩展。以下操作在新窗口中完成，演示时请关闭自动保存。

| 步骤 | 操作 | 观察结果 |
| --- | --- | --- |
| 1. 文件标记 | 查看资源管理器中的三个条目。 | 只有 `example.svg` 有 `[]`。`notes.txt` 和目录 `folder.svg` 都没有标记。 |
| 2. 大纲定位 | 打开 `example.svg`，展开左下角“大纲”，点击 `svg → g#flow → rect#start`。 | 光标跳到第 3 行第 6 列。展开 `g#labels`，无 id 的子节点显示为 `text`。 |
| 3. 未保存编辑 | 选中第 3 行的 `start`，粘贴 `draft` 替换它，不要保存。 | 大纲更新为 `rect#draft`。 |
| 4. 异常输入 | 只删除第 8 行 `</svg>` 最后的 `>`，等待大纲刷新。 | 大纲清空，编辑器仍可操作。 |
| 5. 撤销与恢复 | 按一次 **⌘Z**，观察大纲后再按一次。Windows 和 Linux 使用 **Ctrl+Z**。 | 第一次恢复 `rect#draft` 和 `text`，第二次恢复 `rect#start`，未保存圆点消失。 |

## 3. 架构设计

### 3.1 模块划分与职责

| 模块 | 职责 |
| --- | --- |
| [extension.ts](../vscode-extension/src/extension.ts) | 在扩展激活时创建并注册两个提供器，登记需要释放的资源。 |
| [SvgDecorationProvider](../vscode-extension/src/SvgDecorationProvider.ts) | 按路径和文件类型返回标记，在文件创建或删除后通知宿主刷新。 |
| [SvgOutlineParser](../vscode-extension/src/SvgOutlineParser.ts) | 读取 XML 事件，用栈建立元素树，保留标签、可选 id 和源码偏移。 |
| [SvgOutlineProvider](../vscode-extension/src/SvgOutlineProvider.ts) | 读取当前编辑器文本，用显式栈把元素树转换成带行列范围的嵌套文档符号。 |

### 3.2 PlantUML 架构图

![模块依赖图。入口创建两个提供器，只有大纲提供器依赖解析器，解析器只导入 saxes。](architecture.svg)

箭头从使用方指向它导入的模块。实线连接扩展内部模块，虚线指向宿主 API 和 XML 库。绿色的解析器只处理文本和偏移量，可以脱离 VS Code 运行。[PlantUML 图源](architecture.puml) · [查看矢量图](architecture.svg)

### 3.3 依赖方向规则

入口模块负责组合两个提供器。两个提供器分别使用 VS Code 接口，彼此独立。大纲提供器依赖解析器，解析器只依赖 XML 解析库 `saxes`，因此可以直接用字符串做单元测试。

### 3.4 变化点与扩展性

两次修改验证了模块划分。过滤 `._` 文件只改动了文件装饰提供器的筛选逻辑。修正深层嵌套只改动了大纲提供器的遍历方法，解析器、注册入口和标记逻辑均可保持原样。两处虽然都使用栈，解析器保存的是等待闭合的标签，提供器保存的是尚未处理完的兄弟节点。两者各自维护遍历状态，无需为它们引入公共基类。

## 4. 设计模式与宿主调用机制（A.3）

### 4.1 文件装饰与 Decorator

经典 Decorator 与被包装对象使用相同接口，通常持有原对象并转发调用。这里由 Explorer 管理文件行，`SvgDecorationProvider` 实现宿主的查询接口，返回 `FileDecoration`。显示效果由宿主组合，提供器无需包装或转发文件行的操作。

### 4.2 大纲转换与 Adapter

`SvgOutlineProvider` 实现 `DocumentSymbolProvider`，内部持有 `SvgOutlineParser`。它把解析器输出的 UTF-16 偏移转换成行列范围，生成 VS Code 能使用的 `DocumentSymbol`。其中 `range` 覆盖整个元素，`selectionRange` 指向开始标签名。

### 4.3 插件注册与宿主调用

VS Code 调用 [`activate`](../vscode-extension/src/extension.ts) 后，扩展分别注册文件装饰提供器和文档符号提供器。Explorer 按 URI 查询标记，Outline 按当前文档请求符号。宿主负责绘制界面、响应点击和定位源码。

![调用时序图。扩展注册两个提供器，宿主分别请求文件标记和文档符号，并根据返回的范围导航。](activation.svg)

注册完成后，文件标记和大纲查询可以独立发生，图中只展示一种顺序。用户将 `start` 改成 `draft` 时，提供器从 `document.getText()` 读取未保存的文本，下一次请求即可返回 `rect#draft`。[PlantUML 图源](activation.puml) · [查看矢量图](activation.svg)

## 5. Phase 1 代码复用评估（A.3）

Phase 1 的 `SvgCodec` 会为缺少 id 的图形分配标识符，图形模型也缺少源码范围。扩展单独保留原始标签、可选 id 和位置，沿用按子节点顺序遍历的思路，将 CLI 的字符串输出改为嵌套符号对象。[解析、模型和遍历的逐项对照](../vscode-extension/README.md#phase-1-复用评估)

## 6. AI 协作与迭代过程摘要

初版通过无 id 的元素检查了复用旧解析器的影响，并用带 `.svg` 后缀的目录检验文件类型判断。清理仓库后，扩展在独立目录中完成安装和复测。各轮的问题原话、人工判断、AI 建议与复测证据见[开发日志](development-log.md)。

## 7. 质量保证与测试结果

自动化回归在 `vscode-extension/` 目录执行。实机截图和基线样本记录另列。

| 检查方式 | 已记录结果 | 验证范围 |
| --- | --- | --- |
| [解析器测试](../vscode-extension/test/parseOutline.test.ts) · `npm test` | 3 项通过 | 元素层级、无 id 节点、源码偏移、残缺 XML 和后续恢复。 |
| [宿主测试](../vscode-extension/test/host/index.ts) · `npm run test:host` | 7 组通过 | 原有 5 组覆盖文件标记、结构与定位、未保存编辑、错误恢复和文件类型。新增 500 层原生命令查询与 10,000 层提供器直接调用。 |
| VS Code 1.105.1 实机演示 | [异常与恢复截图](#23-未保存编辑与异常输入) · [演示步骤](#24-一分钟演示) | 文件标记、点击定位、未保存编辑、XML 残缺与撤销恢复。 |
| 本地通用 SVG 测试集基线（`svg-datasets/`，仅本地保留） | W3C SVG 1.1 `602/606`、`svgo` 夹具 `388/389`、Wikimedia 世界地图 `1/1`、Fluent UI 彩色稿 `12/12` | 覆盖千节点大图、渐变滤镜树、残缺输入与实体膨胀样本。[数据来源与基线结果](development-log.md#2026-12-13--通用-svg-测试集构建与基线边界摸底) |
| 第二轮本地对照 | 1,021 份输入，修改前后输出差异 0 份 | 使用 VS Code 类型的测试替身，比对名称、类型、层级、顺序与源码偏移。两版均有 9 份输入返回空大纲。[深层复现与回归](development-log.md#第二轮迭代--深层-svg-大纲转换) |

## 8. 架构一致性自查

### 8.1 模块划分

对照 [src 目录](../vscode-extension/src/) 与第 3 节的图，四个源文件分别对应入口、两个提供器和解析器。两轮修正均保留了四个模块。图中另两个节点 `vscode` 与 `saxes` 为外部依赖。

### 8.2 依赖方向

逐项核对四个文件的七条 `import`。入口导入 `vscode` 和两个提供器。文件装饰提供器只导入 `vscode`，大纲提供器导入 `vscode` 和解析器。解析器只导入 `saxes`。两个提供器互不导入，解析器不依赖宿主，方向与图中七条箭头一致。在扩展目录执行 `git grep -n '^import' -- src` 可复核。

## 9. 已知局限与改进方向

- **深层大纲**　插件能生成 10,000 层分组的符号树。VS Code 1.105.1 在接收符号树时仍有递归。在本机的额外探测中，原生命令在 2,000 层返回完整结果，在 3,000 和 10,000 层未返回大纲。考虑到宿主可处理的深度因环境而异，插件保留完整符号树，不设固定截断深度。
- **文件标记**　合法的 `._*.svg` 文件也会被跳过。宿主测试直接调用文件装饰提供器，实际注册效果需结合第 2.1 节的界面证据判断。
- **内部实体**　少量文件引用 DTD 中自定义的 XML 实体时，大纲会清空。仅有 `DOCTYPE` 声明的文件仍可解析。
